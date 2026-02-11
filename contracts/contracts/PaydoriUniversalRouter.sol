// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "./PaydoriSimplePool.sol";
import "./PaydoriFactory.sol";

/// @title PaydoriUniversalRouter
/// @notice Universal router that works with any pool from the factory
/// @dev Automatically finds the right pool for any token pair
contract PaydoriUniversalRouter {
    PaydoriFactory public immutable factory;

    event Swap(
        address indexed user,
        address indexed tokenIn,
        address indexed tokenOut,
        uint256 amountIn,
        uint256 amountOut,
        address pool
    );

    constructor(address _factory) {
        require(_factory != address(0), "Router: Invalid factory");
        factory = PaydoriFactory(_factory);
    }

    /// @notice Swap tokens through the appropriate pool
    /// @param tokenIn Input token address
    /// @param tokenOut Output token address
    /// @param amountIn Amount of input tokens
    /// @param amountOutMin Minimum output (slippage protection)
    /// @param to Recipient address
    /// @param deadline Transaction deadline
    /// @return amountOut Actual amount received
    function swapExactTokensForTokens(
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 amountOutMin,
        address to,
        uint256 deadline
    ) external returns (uint256 amountOut) {
        require(deadline >= block.timestamp, "Router: EXPIRED");
        require(to != address(0), "Router: Invalid recipient");
        require(tokenIn != tokenOut, "Router: Same tokens");

        // Find the pool for this pair
        address pool = factory.getPool(tokenIn, tokenOut);
        require(pool != address(0), "Router: Pool does not exist");

        PaydoriSimplePool poolContract = PaydoriSimplePool(pool);

        // Determine swap direction
        bool zeroForOne = tokenIn == address(poolContract.token0());

        // Get quote
        (uint256 expectedOut, ) = poolContract.getAmountOut(amountIn, zeroForOne);
        require(expectedOut >= amountOutMin, "Router: Insufficient output");

        // Transfer tokens from user
        IERC20(tokenIn).transferFrom(msg.sender, address(this), amountIn);

        // Approve pool
        IERC20(tokenIn).approve(pool, amountIn);

        // Record balance before swap
        uint256 balanceBefore = IERC20(tokenOut).balanceOf(address(this));

        // Execute swap
        if (zeroForOne) {
            poolContract.swapToken0ForToken1(amountIn, amountOutMin);
        } else {
            poolContract.swapToken1ForToken0(amountIn, amountOutMin);
        }

        // Calculate actual output
        amountOut = IERC20(tokenOut).balanceOf(address(this)) - balanceBefore;
        require(amountOut >= amountOutMin, "Router: Insufficient output");

        // Transfer to recipient
        IERC20(tokenOut).transfer(to, amountOut);

        emit Swap(msg.sender, tokenIn, tokenOut, amountIn, amountOut, pool);

        return amountOut;
    }

    /// @notice Get quote for any token pair
    /// @param tokenIn Input token
    /// @param tokenOut Output token
    /// @param amountIn Input amount
    /// @return amountOut Expected output
    /// @return fee Fee amount
    function getAmountOut(
        address tokenIn,
        address tokenOut,
        uint256 amountIn
    ) external view returns (uint256 amountOut, uint256 fee) {
        address pool = factory.getPool(tokenIn, tokenOut);
        require(pool != address(0), "Router: Pool does not exist");

        PaydoriSimplePool poolContract = PaydoriSimplePool(pool);
        bool zeroForOne = tokenIn == address(poolContract.token0());

        return poolContract.getAmountOut(amountIn, zeroForOne);
    }

    /// @notice Check if a pool exists for a token pair
    function poolExists(address tokenA, address tokenB) external view returns (bool) {
        return factory.getPool(tokenA, tokenB) != address(0);
    }

    /// @notice Get pool address for a token pair
    function getPool(address tokenA, address tokenB) external view returns (address) {
        return factory.getPool(tokenA, tokenB);
    }
}
