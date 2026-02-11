// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "./PaydoriSimplePool.sol";

/// @title PaydoriRouter
/// @notice User-facing contract for interacting with PayDori swap pools
/// @dev Handles token approvals and provides unified interface for swaps
contract PaydoriRouter {
    /// @notice Swap exact amount of input token for output token
    /// @param pool Address of the pool contract
    /// @param tokenIn Address of input token
    /// @param tokenOut Address of output token
    /// @param amountIn Exact amount of input tokens to swap
    /// @param amountOutMin Minimum amount of output tokens (slippage protection)
    /// @param to Recipient address
    /// @param deadline Transaction must execute before this timestamp
    /// @return amountOut Actual amount of output tokens received
    function swapExactTokensForTokens(
        address pool,
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 amountOutMin,
        address to,
        uint256 deadline
    ) external returns (uint256 amountOut) {
        require(deadline >= block.timestamp, "Router: EXPIRED");
        require(to != address(0), "Router: Invalid recipient");

        PaydoriSimplePool poolContract = PaydoriSimplePool(pool);

        // Validate token pair
        require(
            tokenIn == address(poolContract.token0()) || tokenIn == address(poolContract.token1()),
            "Router: Invalid tokenIn"
        );
        require(
            tokenOut == address(poolContract.token0()) || tokenOut == address(poolContract.token1()),
            "Router: Invalid tokenOut"
        );
        require(tokenIn != tokenOut, "Router: Same tokens");

        // Determine swap direction
        bool zeroForOne = tokenIn == address(poolContract.token0());

        // Get quote
        (uint256 expectedOut, ) = poolContract.getAmountOut(amountIn, zeroForOne);
        require(expectedOut >= amountOutMin, "Router: Insufficient output amount");

        // Transfer tokens from user to this contract
        IERC20(tokenIn).transferFrom(msg.sender, address(this), amountIn);

        // Approve pool to spend tokens
        IERC20(tokenIn).approve(pool, amountIn);

        // Record balance before swap
        uint256 balanceBefore = IERC20(tokenOut).balanceOf(address(this));

        // Execute swap based on direction
        if (zeroForOne) {
            poolContract.swapToken0ForToken1(amountIn, amountOutMin);
        } else {
            poolContract.swapToken1ForToken0(amountIn, amountOutMin);
        }

        // Calculate actual output received
        amountOut = IERC20(tokenOut).balanceOf(address(this)) - balanceBefore;
        require(amountOut >= amountOutMin, "Router: Insufficient output");

        // Transfer output tokens to recipient
        IERC20(tokenOut).transfer(to, amountOut);

        return amountOut;
    }

    /// @notice Get expected output amount for a given input (view function for quotes)
    /// @param pool Address of the pool contract
    /// @param tokenIn Address of input token
    /// @param amountIn Amount of input tokens
    /// @return amountOut Expected amount of output tokens
    /// @return fee Fee amount in input tokens
    function getAmountOut(
        address pool,
        address tokenIn,
        uint256 amountIn
    ) external view returns (uint256 amountOut, uint256 fee) {
        PaydoriSimplePool poolContract = PaydoriSimplePool(pool);

        bool zeroForOne = tokenIn == address(poolContract.token0());
        return poolContract.getAmountOut(amountIn, zeroForOne);
    }

    /// @notice Add liquidity to a pool (owner-only through pool contract)
    /// @dev This is a convenience function - actual access control is in the pool
    function addLiquidity(
        address pool,
        uint256 amount0,
        uint256 amount1,
        address from
    ) external returns (bool) {
        PaydoriSimplePool poolContract = PaydoriSimplePool(pool);

        address token0 = address(poolContract.token0());
        address token1 = address(poolContract.token1());

        // Transfer tokens from sender to this contract
        IERC20(token0).transferFrom(from, address(this), amount0);
        IERC20(token1).transferFrom(from, address(this), amount1);

        // Approve pool
        IERC20(token0).approve(pool, amount0);
        IERC20(token1).approve(pool, amount1);

        // Add liquidity (will revert if caller is not pool owner)
        poolContract.addLiquidity(amount0, amount1);

        return true;
    }
}
