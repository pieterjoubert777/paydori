// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/// @title PaydoriSimplePool
/// @notice Minimal constant-product AMM pool for two ERC20 tokens.
///         - Protocol-owned liquidity
///         - x * y = k pricing
///         - Simple fee mechanism
contract PaydoriSimplePool is Ownable {
    IERC20 public immutable token0;
    IERC20 public immutable token1;

    uint112 public reserve0;
    uint112 public reserve1;

    // fee in basis points (e.g. 30 = 0.30%)
    uint16 public feeBps;
    address public feeCollector;

    event LiquidityAdded(uint256 amount0, uint256 amount1);
    event Swap(
        address indexed sender,
        address indexed tokenIn,
        uint256 amountIn,
        address indexed tokenOut,
        uint256 amountOut,
        uint256 fee
    );

    constructor(
        address _token0,
        address _token1,
        uint16 _feeBps,
        address _feeCollector
    ) Ownable(msg.sender) {
        require(_token0 != _token1, "Tokens must differ");
        require(_feeCollector != address(0), "Invalid collector");

        token0 = IERC20(_token0);
        token1 = IERC20(_token1);
        feeBps = _feeBps;
        feeCollector = _feeCollector;
    }

    /// @notice Owner adds protocol-owned liquidity
    function addLiquidity(uint256 amount0, uint256 amount1) external onlyOwner {
        require(amount0 > 0 && amount1 > 0, "Zero amount");

        token0.transferFrom(msg.sender, address(this), amount0);
        token1.transferFrom(msg.sender, address(this), amount1);

        reserve0 += uint112(amount0);
        reserve1 += uint112(amount1);

        emit LiquidityAdded(amount0, amount1);
    }

    /// @notice Quote how much output you get for an input amount
    /// @param amountIn amount of token in
    /// @param zeroForOne true if token0 -> token1, false if token1 -> token0
    function getAmountOut(
        uint256 amountIn,
        bool zeroForOne
    ) public view returns (uint256 amountOut, uint256 fee) {
        require(amountIn > 0, "Zero input");

        fee = (amountIn * feeBps) / 10000;
        uint256 amountAfterFee = amountIn - fee;

        (uint112 r0, uint112 r1) = (reserve0, reserve1);
        require(r0 > 0 && r1 > 0, "No liquidity");

        uint256 x = zeroForOne ? r0 : r1;
        uint256 y = zeroForOne ? r1 : r0;

        uint256 newX = x + amountAfterFee;
        uint256 k = x * y;
        uint256 newY = k / newX;

        amountOut = y - newY;
    }

    /// @notice Swap token0 for token1
    function swapToken0ForToken1(uint256 amountIn, uint256 minOut) external {
        (uint256 out, uint256 fee) = getAmountOut(amountIn, true);
        require(out >= minOut, "Slippage too high");

        // Pull token0 from user
        token0.transferFrom(msg.sender, address(this), amountIn);

        // Send token1 to user
        token1.transfer(msg.sender, out);

        // Send fee in token0 to collector
        if (fee > 0) {
            token0.transfer(feeCollector, fee);
        }

        // Update reserves
        reserve0 += uint112(amountIn - fee);
        reserve1 -= uint112(out);

        emit Swap(msg.sender, address(token0), amountIn, address(token1), out, fee);
    }

    /// @notice Swap token1 for token0
    function swapToken1ForToken0(uint256 amountIn, uint256 minOut) external {
        (uint256 out, uint256 fee) = getAmountOut(amountIn, false);
        require(out >= minOut, "Slippage too high");

        // Pull token1 from user
        token1.transferFrom(msg.sender, address(this), amountIn);

        // Send token0 to user
        token0.transfer(msg.sender, out);

        // Send fee in token1 to collector
        if (fee > 0) {
            token1.transfer(feeCollector, fee);
        }

        // Update reserves
        reserve1 += uint112(amountIn - fee);
        reserve0 -= uint112(out);

        emit Swap(msg.sender, address(token1), amountIn, address(token0), out, fee);
    }
}
