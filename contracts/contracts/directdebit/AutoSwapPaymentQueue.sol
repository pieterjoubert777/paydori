// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./PaymentRequestQueue.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/// @title IUniswapV2Router
/// @notice Uniswap V2 Router interface
interface IUniswapV2Router {
    function swapExactTokensForTokens(
        uint amountIn,
        uint amountOutMin,
        address[] calldata path,
        address to,
        uint deadline
    ) external returns (uint[] memory amounts);

    function swapTokensForExactTokens(
        uint amountOut,
        uint amountInMax,
        address[] calldata path,
        address to,
        uint deadline
    ) external returns (uint[] memory amounts);

    function getAmountsOut(uint amountIn, address[] calldata path)
        external
        view
        returns (uint[] memory amounts);

    function getAmountsIn(uint amountOut, address[] calldata path)
        external
        view
        returns (uint[] memory amounts);
}

/// @title AutoSwapPaymentQueue
/// @notice Payment queue with automatic token swapping via Uniswap V2
/// @dev Extends PaymentRequestQueue to add auto-swap functionality before payment execution
contract AutoSwapPaymentQueue is PaymentRequestQueue {

    // Uniswap V2 Router address (Base mainnet)
    address public immutable uniswapRouter;

    // Frontend fee in basis points (e.g., 5 = 0.05%)
    uint256 public frontendFeeBps = 5;

    // Fee collector address
    address public feeCollector;

    // Max slippage in basis points (e.g., 100 = 1%)
    uint256 public constant MAX_SLIPPAGE_BPS = 500; // 5% max

    // Mandate => auto-swap configuration
    struct SwapConfig {
        bool enabled;              // Is auto-swap enabled for this mandate?
        address preferredToken;    // Token the payer prefers to pay with
        uint256 maxSlippageBps;    // Max acceptable slippage (basis points)
    }

    mapping(address => SwapConfig) public mandateSwapConfig;

    event SwapConfigured(
        address indexed mandate,
        bool enabled,
        address preferredToken,
        uint256 maxSlippageBps
    );

    event PaymentSwapped(
        uint256 indexed paymentId,
        address indexed tokenIn,
        address indexed tokenOut,
        uint256 amountIn,
        uint256 amountOut,
        uint256 fee
    );

    event FeeCollected(
        address indexed token,
        uint256 amount,
        address indexed collector
    );

    constructor(
        address _registry,
        address _priceOracle,
        address _payerRegistry,
        address _uniswapRouter,
        address _feeCollector
    ) PaymentRequestQueue(_registry, _priceOracle, _payerRegistry) {
        require(_uniswapRouter != address(0), "AutoSwap: Invalid router");
        require(_feeCollector != address(0), "AutoSwap: Invalid fee collector");

        uniswapRouter = _uniswapRouter;
        feeCollector = _feeCollector;
    }

    /// @notice Configure auto-swap for a mandate
    /// @param mandateAddress The mandate to configure
    /// @param enabled Enable/disable auto-swap
    /// @param preferredToken Token the payer wants to pay with (address(0) = disabled)
    /// @param maxSlippageBps Maximum acceptable slippage in basis points
    function configureSwap(
        address mandateAddress,
        bool enabled,
        address preferredToken,
        uint256 maxSlippageBps
    ) external {
        DirectDebitMandate mandate = DirectDebitMandate(mandateAddress);
        DirectDebitMandate.MandateDetails memory details = mandate.getMandateDetails();
        require(msg.sender == details.payer, "AutoSwap: Not payer");
        require(maxSlippageBps <= MAX_SLIPPAGE_BPS, "AutoSwap: Slippage too high");

        mandateSwapConfig[mandateAddress] = SwapConfig({
            enabled: enabled,
            preferredToken: preferredToken,
            maxSlippageBps: maxSlippageBps
        });

        emit SwapConfigured(mandateAddress, enabled, preferredToken, maxSlippageBps);
    }

    /// @notice Execute payment with automatic swap if needed
    /// @param paymentId The payment to execute
    function executePaymentWithSwap(uint256 paymentId) external {
        PaymentRequest storage payment = payments[paymentId];
        require(payment.status == PaymentStatus.PENDING, "AutoSwap: Not pending");
        require(block.timestamp >= payment.actionDate, "AutoSwap: Not due yet");

        DirectDebitMandate mandate = DirectDebitMandate(payment.mandateAddress);
        SwapConfig memory swapConfig = mandateSwapConfig[payment.mandateAddress];

        // Get mandate details
        DirectDebitMandate.MandateDetails memory details = mandate.getMandateDetails();

        require(details.payer == payment.payer, "AutoSwap: Payer mismatch");
        require(details.payee == payment.payee, "AutoSwap: Payee mismatch");

        payment.status = PaymentStatus.PROCESSING;

        // Determine payment currency
        address paymentCurrency;
        uint256 tokenAmount;

        // Check if auto-swap is configured
        if (swapConfig.enabled && swapConfig.preferredToken != address(0)) {
            // Payer wants to pay with a different token
            (paymentCurrency, tokenAmount) = _executeSwapAndPay(
                payment,
                details,
                swapConfig.preferredToken,
                swapConfig.maxSlippageBps
            );
        } else {
            // No auto-swap, use standard multi-currency logic
            (paymentCurrency, tokenAmount) = _executeCurrencyFallback(
                payment,
                details
            );
        }

        // Record payment execution
        payment.status = PaymentStatus.EXECUTED;
        payment.executedAt = block.timestamp;
        payment.executedCurrency = paymentCurrency;
        payment.executedAmount = tokenAmount;

        // Update mandate payment count
        mandateExecutedCount[payment.mandateAddress]++;

        // Record payment with PayerRegistry (if available)
        if (address(payerRegistry) != address(0)) {
            try payerRegistry.recordPayment(details.payer, paymentCurrency, tokenAmount) {
                // Payment recorded successfully
            } catch {
                // Continue even if recording fails
            }
        }

        emit PaymentExecuted(
            paymentId,
            payment.mandateAddress,
            paymentCurrency,
            payment.amount,
            tokenAmount,
            payment.exchangeRate,
            block.timestamp
        );
    }

    /// @notice Execute payment with swap
    function _executeSwapAndPay(
        PaymentRequest storage payment,
        DirectDebitMandate.MandateDetails memory details,
        address tokenIn,
        uint256 maxSlippageBps
    ) internal returns (address tokenOut, uint256 amountOut) {
        // Find a suitable token from allowed currencies to receive
        require(details.allowedCurrencies.length > 0, "AutoSwap: No allowed currencies");
        tokenOut = details.allowedCurrencies[0]; // Use first allowed currency

        // Don't swap if tokenIn == tokenOut
        if (tokenIn == tokenOut) {
            return _executeDirectPayment(payment, tokenIn);
        }

        // Calculate required amount in tokenOut using oracle
        amountOut = priceOracle.convertToToken(details.baseCurrency, tokenOut, payment.amount);
        require(amountOut > 0, "AutoSwap: Invalid conversion");

        // Store exchange rate for tracking
        payment.exchangeRate = priceOracle.getRate(details.baseCurrency, tokenOut);

        // Calculate required amount in tokenIn (including fees)
        address[] memory path = new address[](2);
        path[0] = tokenIn;
        path[1] = tokenOut;

        uint256[] memory amountsIn = IUniswapV2Router(uniswapRouter).getAmountsIn(amountOut, path);
        uint256 amountIn = amountsIn[0];

        // Add frontend fee
        uint256 frontendFee = (amountIn * frontendFeeBps) / 10000;
        uint256 totalAmountIn = amountIn + frontendFee;

        // Check payer balance
        IERC20 tokenInContract = IERC20(tokenIn);
        uint256 payerBalance = tokenInContract.balanceOf(payment.payer);
        require(payerBalance >= totalAmountIn, "AutoSwap: Insufficient balance");

        // Pull total amount from payer
        require(
            tokenInContract.transferFrom(payment.payer, address(this), totalAmountIn),
            "AutoSwap: Transfer from payer failed"
        );

        // Collect frontend fee
        if (frontendFee > 0) {
            require(
                tokenInContract.transfer(feeCollector, frontendFee),
                "AutoSwap: Fee transfer failed"
            );
            emit FeeCollected(tokenIn, frontendFee, feeCollector);
        }

        // Approve router to spend tokenIn
        require(
            tokenInContract.approve(uniswapRouter, amountIn),
            "AutoSwap: Approval failed"
        );

        // Calculate minimum amount out with slippage protection
        uint256 minAmountOut = (amountOut * (10000 - maxSlippageBps)) / 10000;

        // Execute swap
        uint256[] memory amounts = IUniswapV2Router(uniswapRouter).swapExactTokensForTokens(
            amountIn,
            minAmountOut,
            path,
            address(this),
            block.timestamp + 300 // 5 minute deadline
        );

        uint256 swappedAmount = amounts[amounts.length - 1];

        emit PaymentSwapped(
            payment.id,
            tokenIn,
            tokenOut,
            amountIn,
            swappedAmount,
            frontendFee
        );

        // Transfer swapped tokens to payee
        IERC20 tokenOutContract = IERC20(tokenOut);
        require(
            tokenOutContract.transfer(payment.payee, swappedAmount),
            "AutoSwap: Payment transfer failed"
        );

        return (tokenOut, swappedAmount);
    }

    /// @notice Execute direct payment without swap
    function _executeDirectPayment(
        PaymentRequest storage payment,
        address currency
    ) internal returns (address, uint256) {
        // Get mandate details for base currency
        DirectDebitMandate mandate = DirectDebitMandate(payment.mandateAddress);
        DirectDebitMandate.MandateDetails memory details = mandate.getMandateDetails();

        // Calculate token amount using oracle
        uint256 tokenAmount = priceOracle.convertToToken(details.baseCurrency, currency, payment.amount);
        require(tokenAmount > 0, "AutoSwap: Invalid conversion");

        // Store exchange rate for tracking
        payment.exchangeRate = priceOracle.getRate(details.baseCurrency, currency);

        // Calculate frontend fee
        uint256 frontendFee = (tokenAmount * frontendFeeBps) / 10000;
        uint256 totalAmount = tokenAmount + frontendFee;

        // Pull from payer
        IERC20 token = IERC20(currency);
        require(
            token.transferFrom(payment.payer, address(this), totalAmount),
            "AutoSwap: Transfer from payer failed"
        );

        // Collect fee
        if (frontendFee > 0) {
            require(
                token.transfer(feeCollector, frontendFee),
                "AutoSwap: Fee transfer failed"
            );
            emit FeeCollected(currency, frontendFee, feeCollector);
        }

        // Transfer to payee
        require(
            token.transfer(payment.payee, tokenAmount),
            "AutoSwap: Payment transfer failed"
        );

        return (currency, tokenAmount);
    }

    /// @notice Standard currency fallback (same as parent)
    function _executeCurrencyFallback(
        PaymentRequest storage payment,
        DirectDebitMandate.MandateDetails memory details
    ) internal returns (address currency, uint256 tokenAmount) {
        require(details.allowedCurrencies.length > 0, "AutoSwap: No currencies");

        // Store exchange rate for tracking (using first currency)
        payment.exchangeRate = priceOracle.getRate(details.baseCurrency, details.allowedCurrencies[0]);

        // Try each allowed currency
        for (uint256 i = 0; i < details.allowedCurrencies.length; i++) {
            currency = details.allowedCurrencies[i];
            tokenAmount = priceOracle.convertToToken(details.baseCurrency, currency, payment.amount);
            require(tokenAmount > 0, "AutoSwap: Invalid conversion");

            // Add frontend fee
            uint256 frontendFee = (tokenAmount * frontendFeeBps) / 10000;
            uint256 totalAmount = tokenAmount + frontendFee;

            IERC20 token = IERC20(currency);
            uint256 balance = token.balanceOf(payment.payer);

            if (balance >= totalAmount) {
                // Sufficient balance, execute payment
                require(
                    token.transferFrom(payment.payer, address(this), totalAmount),
                    "AutoSwap: Transfer failed"
                );

                // Collect fee
                if (frontendFee > 0) {
                    require(
                        token.transfer(feeCollector, frontendFee),
                        "AutoSwap: Fee collection failed"
                    );
                    emit FeeCollected(currency, frontendFee, feeCollector);
                }

                // Pay payee
                require(
                    token.transfer(payment.payee, tokenAmount),
                    "AutoSwap: Payment failed"
                );

                return (currency, tokenAmount);
            }

            emit CurrencyAttempted(payment.id, currency, false, "Insufficient balance");
        }

        revert("AutoSwap: No sufficient balance in any currency");
    }

    /// @notice Update frontend fee (owner only)
    function setFrontendFee(uint256 newFeeBps) external onlyOwner {
        require(newFeeBps <= 100, "AutoSwap: Fee too high"); // Max 1%
        frontendFeeBps = newFeeBps;
    }

    /// @notice Update fee collector (owner only)
    function setFeeCollector(address newCollector) external onlyOwner {
        require(newCollector != address(0), "AutoSwap: Invalid collector");
        feeCollector = newCollector;
    }
}
