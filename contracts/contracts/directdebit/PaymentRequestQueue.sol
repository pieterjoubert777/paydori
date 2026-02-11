// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./DirectDebitRegistry.sol";
import "./DirectDebitMandate.sol";
import "./IPayerRegistry.sol";
import "../oracle/IPriceOracle.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/// @title PaymentRequestQueue
/// @notice Manages payment requests and executes them with multi-currency support
/// @dev Integrates with DirectDebitRegistry and PriceOracle for multi-currency payments
contract PaymentRequestQueue is Ownable {
    DirectDebitRegistry public registry;
    IPriceOracle public priceOracle;
    IPayerRegistry public payerRegistry; // Optional: for spending limit enforcement

    enum PaymentStatus {
        PENDING,    // Submitted but not yet due
        PROCESSING, // Being processed (mid-execution)
        EXECUTED,   // Successfully executed
        FAILED,     // Execution failed
        CANCELLED,  // Cancelled before execution
        RETURNED    // Executed but later returned
    }

    enum SequenceType {
        FRST,       // First payment for mandate
        RCUR,       // Recurring payment
        FNAL,       // Final payment (auto-cancel mandate)
        OOFF        // One-off payment
    }

    struct PaymentRequest {
        uint256 id;
        address mandateAddress;
        address payee;
        address payer;
        uint256 amount;                 // Amount in base fiat currency (8 decimals)
        uint256 actionDate;             // When payment should be executed
        uint256 submittedAt;            // When request was submitted
        uint256 executedAt;             // When payment was executed

        // Multi-currency execution tracking
        address executedCurrency;       // Which token was actually used
        uint256 executedAmount;         // Actual token amount transferred
        uint256 exchangeRate;           // Rate used (base → crypto, 18 decimals)

        PaymentStatus status;
        SequenceType sequenceType;      // ISO 20022 sequence type
        string description;             // Payment description/reference
        string endToEndId;              // ISO 20022 end-to-end ID
        string returnReason;            // PACS.004 return reason code (if returned)
        string failureReason;           // Detailed failure reason
    }

    // Payment ID counter
    uint256 public nextPaymentId = 1;

    // Payment ID => PaymentRequest
    mapping(uint256 => PaymentRequest) public payments;

    // Mandate => count of executed payments (for sequence type tracking)
    mapping(address => uint256) public mandateExecutedCount;

    // All payment IDs (for enumeration)
    uint256[] public allPaymentIds;

    // Mandate => payment IDs
    mapping(address => uint256[]) public mandatePayments;

    // Payee => payment IDs they're collecting
    mapping(address => uint256[]) public payeePayments;

    // Payer => payment IDs they're paying
    mapping(address => uint256[]) public payerPayments;

    // ========================================
    // EVENTS
    // ========================================

    event PaymentSubmitted(
        uint256 indexed paymentId,
        address indexed mandate,
        address indexed payee,
        uint256 amount,
        uint256 actionDate,
        string endToEndId
    );

    event PaymentExecuted(
        uint256 indexed paymentId,
        address indexed mandate,
        address indexed currency,
        uint256 fiatAmount,
        uint256 tokenAmount,
        uint256 exchangeRate,
        uint256 timestamp
    );

    event PaymentFailed(
        uint256 indexed paymentId,
        address indexed mandate,
        string reason,
        uint256 timestamp
    );

    event PaymentCancelled(
        uint256 indexed paymentId,
        address indexed payer,
        string reason,
        uint256 timestamp
    );

    event PaymentReturned(
        uint256 indexed paymentId,
        address indexed payee,
        address indexed currency,
        uint256 amount,
        string reason,
        uint256 timestamp
    );

    event CurrencyAttempted(
        uint256 indexed paymentId,
        address indexed currency,
        bool success,
        string reason
    );

    // ========================================
    // CONSTRUCTOR
    // ========================================

    constructor(address _registry, address _priceOracle, address _payerRegistry) Ownable(msg.sender) {
        require(_registry != address(0), "Queue: Invalid registry");
        require(_priceOracle != address(0), "Queue: Invalid oracle");
        // _payerRegistry can be address(0) for deployments without payer tracking

        registry = DirectDebitRegistry(_registry);
        priceOracle = IPriceOracle(_priceOracle);
        if (_payerRegistry != address(0)) {
            payerRegistry = IPayerRegistry(_payerRegistry);
        }
    }

    // ========================================
    // PAYMENT SUBMISSION
    // ========================================

    /// @notice Submit a payment request
    /// @param mandateAddress Address of the mandate
    /// @param amount Payment amount in base fiat currency (8 decimals, e.g., $100.00 = 10000000000)
    /// @param actionDate When payment should be executed (timestamp)
    /// @param description Payment description
    /// @param endToEndId ISO 20022 end-to-end ID
    /// @return paymentId ID of the created payment request
    function submitPaymentRequest(
        address mandateAddress,
        uint256 amount,
        uint256 actionDate,
        string memory description,
        string memory endToEndId
    ) public returns (uint256 paymentId) {
        // Validate mandate exists and get details
        DirectDebitMandate mandate = DirectDebitMandate(mandateAddress);
        DirectDebitMandate.MandateDetails memory details = mandate.getMandateDetails();

        // Only payee can submit payment requests
        require(msg.sender == details.payee, "Queue: Only payee");

        // Validate mandate is active
        require(mandate.isActive(), "Queue: Mandate not active");

        // Validate amount
        require(amount > 0, "Queue: Zero amount");
        require(amount <= details.maxAmount, "Queue: Exceeds max amount");

        // Validate action date
        require(actionDate >= block.timestamp, "Queue: Action date in past");

        // Determine sequence type
        SequenceType seqType = _determineSequenceType(mandateAddress, details.mandateType);

        // Create payment request
        paymentId = nextPaymentId++;

        payments[paymentId] = PaymentRequest({
            id: paymentId,
            mandateAddress: mandateAddress,
            payee: details.payee,
            payer: details.payer,
            amount: amount,
            actionDate: actionDate,
            submittedAt: block.timestamp,
            executedAt: 0,
            executedCurrency: address(0),
            executedAmount: 0,
            exchangeRate: 0,
            status: PaymentStatus.PENDING,
            sequenceType: seqType,
            description: description,
            endToEndId: endToEndId,
            returnReason: "",
            failureReason: ""
        });

        // Track payment
        allPaymentIds.push(paymentId);
        mandatePayments[mandateAddress].push(paymentId);
        payeePayments[details.payee].push(paymentId);
        payerPayments[details.payer].push(paymentId);

        emit PaymentSubmitted(
            paymentId,
            mandateAddress,
            details.payee,
            amount,
            actionDate,
            endToEndId
        );
    }

    /// @notice Batch submit multiple payment requests
    /// @param mandateAddresses Array of mandate addresses
    /// @param amounts Array of payment amounts (in base fiat)
    /// @param actionDates Array of action dates
    /// @param descriptions Array of descriptions
    /// @param endToEndIds Array of end-to-end IDs
    function batchSubmitPayments(
        address[] memory mandateAddresses,
        uint256[] memory amounts,
        uint256[] memory actionDates,
        string[] memory descriptions,
        string[] memory endToEndIds
    ) external {
        require(
            mandateAddresses.length == amounts.length &&
            amounts.length == actionDates.length &&
            actionDates.length == descriptions.length &&
            descriptions.length == endToEndIds.length,
            "Queue: Array length mismatch"
        );

        for (uint256 i = 0; i < mandateAddresses.length; i++) {
            submitPaymentRequest(
                mandateAddresses[i],
                amounts[i],
                actionDates[i],
                descriptions[i],
                endToEndIds[i]
            );
        }
    }

    // ========================================
    // PAYMENT EXECUTION (MULTI-CURRENCY)
    // ========================================

    /// @notice Execute a single payment with multi-currency fallback
    /// @param paymentId Payment ID to execute
    /// @dev Tries each allowed currency until one succeeds
    function executePayment(uint256 paymentId) public {
        PaymentRequest storage payment = payments[paymentId];

        require(payment.status == PaymentStatus.PENDING, "Queue: Not pending");
        require(block.timestamp >= payment.actionDate, "Queue: Not due yet");

        // Mark as processing
        payment.status = PaymentStatus.PROCESSING;

        DirectDebitMandate mandate = DirectDebitMandate(payment.mandateAddress);
        DirectDebitMandate.MandateDetails memory details = mandate.getMandateDetails();

        // Step 1: Validate payment with mandate
        try registry.validatePaymentOnMandate(
            payment.mandateAddress,
            payment.amount,
            payment.actionDate
        ) returns (bool valid) {
            if (!valid) {
                payment.status = PaymentStatus.FAILED;
                payment.failureReason = "Mandate validation failed";
                emit PaymentFailed(paymentId, payment.mandateAddress, "Validation failed", block.timestamp);
                return;
            }
        } catch Error(string memory reason) {
            payment.status = PaymentStatus.FAILED;
            payment.failureReason = string(abi.encodePacked("Validation error: ", reason));
            emit PaymentFailed(paymentId, payment.mandateAddress, reason, block.timestamp);
            return;
        }

        // Step 2: Try each allowed currency with oracle conversion
        bool success = false;
        address[] memory allowedCurrencies = details.allowedCurrencies;

        for (uint256 i = 0; i < allowedCurrencies.length && !success; i++) {
            address currency = allowedCurrencies[i];

            // Try to execute with this currency
            (bool currencySuccess, uint256 tokenAmount, uint256 rate, string memory attemptReason) =
                _tryExecuteWithCurrency(
                    payment,
                    details,
                    currency
                );

            emit CurrencyAttempted(paymentId, currency, currencySuccess, attemptReason);

            if (currencySuccess) {
                // Success! Record execution details
                payment.executedCurrency = currency;
                payment.executedAmount = tokenAmount;
                payment.exchangeRate = rate;
                success = true;
            }
        }

        if (success) {
            // Step 3: Record payment on mandate
            try registry.recordPaymentOnMandate(payment.mandateAddress, payment.amount) {
                payment.status = PaymentStatus.EXECUTED;
                payment.executedAt = block.timestamp;

                // Record payment in PayerRegistry (if configured)
                if (address(payerRegistry) != address(0)) {
                    try payerRegistry.recordPayment(
                        payment.payer,
                        payment.executedCurrency,
                        payment.executedAmount
                    ) {
                        // Payment recorded successfully in PayerRegistry
                    } catch {
                        // PayerRegistry recording failed (spending limit exceeded or other error)
                        // Don't fail the entire payment, just log it
                        // In production, you might want to emit an event here
                    }
                }

                // Increment executed count for sequence tracking
                mandateExecutedCount[payment.mandateAddress]++;

                // Handle FNAL sequence type - cancel mandate after execution
                if (payment.sequenceType == SequenceType.FNAL) {
                    mandate.cancel();
                }

                emit PaymentExecuted(
                    paymentId,
                    payment.mandateAddress,
                    payment.executedCurrency,
                    payment.amount,
                    payment.executedAmount,
                    payment.exchangeRate,
                    block.timestamp
                );
            } catch Error(string memory reason) {
                payment.status = PaymentStatus.FAILED;
                payment.failureReason = string(abi.encodePacked("Record failed: ", reason));
                emit PaymentFailed(paymentId, payment.mandateAddress, payment.failureReason, block.timestamp);
            }
        } else {
            // All currencies failed
            payment.status = PaymentStatus.FAILED;
            payment.failureReason = "All currencies failed or insufficient funds";
            emit PaymentFailed(paymentId, payment.mandateAddress, payment.failureReason, block.timestamp);
        }
    }

    /// @notice Try to execute payment with a specific currency
    /// @param payment Payment request storage reference
    /// @param details Mandate details
    /// @param currency Token address to try
    /// @return success Whether execution succeeded
    /// @return tokenAmount Token amount transferred (if successful)
    /// @return rate Exchange rate used (if successful)
    /// @return reason Reason for success/failure
    function _tryExecuteWithCurrency(
        PaymentRequest storage payment,
        DirectDebitMandate.MandateDetails memory details,
        address currency
    ) internal returns (bool success, uint256 tokenAmount, uint256 rate, string memory reason) {
        // Step 1: Check oracle support and get conversion
        (bool conversionSuccess, uint256 requiredAmount, uint256 exchangeRate) =
            _getConvertedAmount(details.baseCurrency, currency, payment.amount);

        if (!conversionSuccess) {
            return (false, 0, 0, "Conversion failed");
        }

        tokenAmount = requiredAmount;
        rate = exchangeRate;

        // Step 2: Validate payer has sufficient balance and allowance
        (bool hasBalance, string memory balanceReason) =
            _validatePayerBalance(details.payer, currency, tokenAmount);

        if (!hasBalance) {
            return (false, tokenAmount, rate, balanceReason);
        }

        // Step 3: Execute transfer
        return _executeTransfer(details.payer, details.payee, currency, tokenAmount, rate);
    }

    /// @notice Get converted amount using oracle
    function _getConvertedAmount(
        string memory baseCurrency,
        address currency,
        uint256 baseAmount
    ) internal view returns (bool success, uint256 tokenAmount, uint256 rate) {
        // Check if oracle supports this pair
        try priceOracle.isPairSupported(baseCurrency, currency) returns (bool supported) {
            if (!supported) {
                return (false, 0, 0);
            }
        } catch {
            return (false, 0, 0);
        }

        // Get conversion
        try priceOracle.convertToToken(baseCurrency, currency, baseAmount) returns (uint256 amount) {
            tokenAmount = amount;
        } catch {
            return (false, 0, 0);
        }

        // Get rate
        try priceOracle.getRate(baseCurrency, currency) returns (uint256 exchangeRate) {
            rate = exchangeRate;
            return (true, tokenAmount, rate);
        } catch {
            return (false, 0, 0);
        }
    }

    /// @notice Validate payer has sufficient balance and allowance
    function _validatePayerBalance(
        address payer,
        address currency,
        uint256 amount
    ) internal view returns (bool success, string memory reason) {
        IERC20 token = IERC20(currency);

        uint256 balance = token.balanceOf(payer);
        if (balance < amount) {
            return (false, "Insufficient balance");
        }

        uint256 allowance = token.allowance(payer, address(this));
        if (allowance < amount) {
            return (false, "Insufficient allowance");
        }

        return (true, "");
    }

    /// @notice Execute token transfer
    function _executeTransfer(
        address from,
        address to,
        address currency,
        uint256 amount,
        uint256 rate
    ) internal returns (bool success, uint256 tokenAmount, uint256 exchangeRate, string memory reason) {
        IERC20 token = IERC20(currency);

        try token.transferFrom(from, to, amount) {
            return (true, amount, rate, "Transfer successful");
        } catch {
            return (false, amount, rate, "Transfer failed");
        }
    }

    /// @notice Execute all due payments
    /// @dev Can be called by anyone to process pending payments
    function executeDuePayments() external {
        for (uint256 i = 0; i < allPaymentIds.length; i++) {
            uint256 paymentId = allPaymentIds[i];
            PaymentRequest storage payment = payments[paymentId];

            if (payment.status == PaymentStatus.PENDING && block.timestamp >= payment.actionDate) {
                executePayment(paymentId);
            }
        }
    }

    /// @notice Execute due payments for a specific mandate
    /// @param mandateAddress Mandate address
    function executeDuePaymentsForMandate(address mandateAddress) external {
        uint256[] memory paymentIds = mandatePayments[mandateAddress];

        for (uint256 i = 0; i < paymentIds.length; i++) {
            PaymentRequest storage payment = payments[paymentIds[i]];

            if (payment.status == PaymentStatus.PENDING && block.timestamp >= payment.actionDate) {
                executePayment(paymentIds[i]);
            }
        }
    }

    // ========================================
    // PAYMENT MANAGEMENT
    // ========================================

    /// @notice Cancel a payment request (before execution)
    /// @param paymentId Payment ID to cancel
    /// @param reason Cancellation reason (CAMT.055 reason code)
    function cancelPaymentRequest(uint256 paymentId, string memory reason) external {
        PaymentRequest storage payment = payments[paymentId];

        require(payment.status == PaymentStatus.PENDING, "Queue: Not pending");
        require(msg.sender == payment.payer || msg.sender == payment.payee, "Queue: Not authorized");

        payment.status = PaymentStatus.CANCELLED;

        emit PaymentCancelled(paymentId, msg.sender, reason, block.timestamp);
    }

    /// @notice Return an executed payment (PACS.004)
    /// @param paymentId Payment ID to return
    /// @param reasonCode PACS.004 return reason code (AC01, AC04, AM04, MD01, MD06, MD07, etc.)
    function returnPayment(uint256 paymentId, string memory reasonCode) external {
        PaymentRequest storage payment = payments[paymentId];

        require(payment.status == PaymentStatus.EXECUTED, "Queue: Not executed");
        require(msg.sender == payment.payer, "Queue: Only payer can return");
        require(payment.executedCurrency != address(0), "Queue: No executed currency");

        // Refund using the same currency that was used for payment
        IERC20 token = IERC20(payment.executedCurrency);

        require(
            token.transferFrom(payment.payee, payment.payer, payment.executedAmount),
            "Queue: Refund failed"
        );

        payment.status = PaymentStatus.RETURNED;
        payment.returnReason = reasonCode;

        emit PaymentReturned(
            paymentId,
            payment.payee,
            payment.executedCurrency,
            payment.executedAmount,
            reasonCode,
            block.timestamp
        );
    }

    // ========================================
    // VIEW FUNCTIONS
    // ========================================

    /// @notice Get payment details
    function getPaymentDetails(uint256 paymentId) external view returns (PaymentRequest memory) {
        return payments[paymentId];
    }

    /// @notice Get payment status
    function getPaymentStatus(uint256 paymentId) external view returns (PaymentStatus) {
        return payments[paymentId].status;
    }

    /// @notice Get all payment IDs
    function getAllPaymentIds() external view returns (uint256[] memory) {
        return allPaymentIds;
    }

    /// @notice Get pending payments count
    function getPendingPaymentsCount() external view returns (uint256 count) {
        for (uint256 i = 0; i < allPaymentIds.length; i++) {
            if (payments[allPaymentIds[i]].status == PaymentStatus.PENDING) {
                count++;
            }
        }
    }

    /// @notice Get due payments (actionDate <= now)
    function getDuePayments() external view returns (uint256[] memory) {
        uint256 dueCount = 0;

        // Count due payments
        for (uint256 i = 0; i < allPaymentIds.length; i++) {
            PaymentRequest storage payment = payments[allPaymentIds[i]];
            if (payment.status == PaymentStatus.PENDING && block.timestamp >= payment.actionDate) {
                dueCount++;
            }
        }

        // Collect due payment IDs
        uint256[] memory duePaymentIds = new uint256[](dueCount);
        uint256 index = 0;

        for (uint256 i = 0; i < allPaymentIds.length; i++) {
            PaymentRequest storage payment = payments[allPaymentIds[i]];
            if (payment.status == PaymentStatus.PENDING && block.timestamp >= payment.actionDate) {
                duePaymentIds[index] = allPaymentIds[i];
                index++;
            }
        }

        return duePaymentIds;
    }

    /// @notice Get payments for a mandate
    function getPaymentsForMandate(address mandateAddress) external view returns (uint256[] memory) {
        return mandatePayments[mandateAddress];
    }

    /// @notice Get payments for a payee
    function getPaymentsForPayee(address payee) external view returns (uint256[] memory) {
        return payeePayments[payee];
    }

    /// @notice Get payments for a payer
    function getPaymentsForPayer(address payer) external view returns (uint256[] memory) {
        return payerPayments[payer];
    }

    /// @notice Get execution details for a payment
    /// @param paymentId Payment ID
    /// @return currency Token address used
    /// @return amount Token amount transferred
    /// @return rate Exchange rate used
    function getExecutionDetails(uint256 paymentId)
        external
        view
        returns (address currency, uint256 amount, uint256 rate)
    {
        PaymentRequest storage payment = payments[paymentId];
        return (payment.executedCurrency, payment.executedAmount, payment.exchangeRate);
    }

    // ========================================
    // ADMINISTRATIVE FUNCTIONS
    // ========================================

    /// @notice Set or update the PayerRegistry address
    /// @param _payerRegistry Address of the PayerRegistry contract (can be address(0) to disable)
    function setPayerRegistry(address _payerRegistry) external onlyOwner {
        payerRegistry = IPayerRegistry(_payerRegistry);
        emit PayerRegistryUpdated(_payerRegistry);
    }

    /// @notice Event emitted when PayerRegistry is updated
    event PayerRegistryUpdated(address indexed newPayerRegistry);

    // ========================================
    // INTERNAL HELPERS
    // ========================================

    /// @notice Determine sequence type for a payment
    /// @param mandateAddress Address of the mandate
    /// @param mandateType Mandate type (RECURRING or ONCE_OFF)
    /// @return seqType The determined sequence type
    function _determineSequenceType(
        address mandateAddress,
        DirectDebitMandate.MandateType mandateType
    ) internal view returns (SequenceType seqType) {
        uint256 executedCount = mandateExecutedCount[mandateAddress];

        if (mandateType == DirectDebitMandate.MandateType.ONCE_OFF) {
            // One-off payment
            return SequenceType.OOFF;
        } else {
            // Recurring payment
            if (executedCount == 0) {
                // First payment
                return SequenceType.FRST;
            } else {
                // Recurring payment (RCUR by default, FNAL must be set manually)
                return SequenceType.RCUR;
            }
        }
    }

    /// @notice Mark a payment as final (will cancel mandate after execution)
    /// @param paymentId ID of the payment to mark as final
    function markPaymentAsFinal(uint256 paymentId) external {
        PaymentRequest storage payment = payments[paymentId];
        require(msg.sender == payment.payee, "Queue: Only payee");
        require(payment.status == PaymentStatus.PENDING, "Queue: Not pending");

        payment.sequenceType = SequenceType.FNAL;
    }
}
