// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./PaydoriSimplePool.sol";

/// @title PaydoriFactory
/// @notice Creates and tracks liquidity pools for token pairs
/// @dev Factory pattern for decentralized pool creation
contract PaydoriFactory {
    address public feeCollector;
    uint16 public defaultFeeBps = 30; // 0.3%

    // tokenA => tokenB => pool address
    mapping(address => mapping(address => address)) public getPool;
    address[] public allPools;

    event PoolCreated(
        address indexed token0,
        address indexed token1,
        address pool,
        uint256 poolCount
    );

    constructor(address _feeCollector) {
        require(_feeCollector != address(0), "Invalid fee collector");
        feeCollector = _feeCollector;
    }

    /// @notice Get total number of pools created
    function allPoolsLength() external view returns (uint256) {
        return allPools.length;
    }

    /// @notice Create a new liquidity pool for a token pair
    /// @param tokenA First token address
    /// @param tokenB Second token address
    /// @return pool Address of the created pool
    function createPool(address tokenA, address tokenB) external returns (address pool) {
        require(tokenA != tokenB, "Factory: Identical tokens");
        require(tokenA != address(0) && tokenB != address(0), "Factory: Zero address");

        // Sort tokens to ensure consistent ordering
        (address token0, address token1) = tokenA < tokenB ? (tokenA, tokenB) : (tokenB, tokenA);

        require(getPool[token0][token1] == address(0), "Factory: Pool exists");

        // Deploy new pool
        pool = address(new PaydoriSimplePool(
            token0,
            token1,
            defaultFeeBps,
            feeCollector
        ));

        // Register pool in both directions
        getPool[token0][token1] = pool;
        getPool[token1][token0] = pool;
        allPools.push(pool);

        emit PoolCreated(token0, token1, pool, allPools.length);
    }

    /// @notice Update default fee for new pools
    /// @dev Only callable by fee collector
    function setDefaultFee(uint16 newFeeBps) external {
        require(msg.sender == feeCollector, "Factory: Unauthorized");
        require(newFeeBps <= 1000, "Factory: Fee too high"); // Max 10%
        defaultFeeBps = newFeeBps;
    }

    /// @notice Update fee collector address
    function setFeeCollector(address newFeeCollector) external {
        require(msg.sender == feeCollector, "Factory: Unauthorized");
        require(newFeeCollector != address(0), "Factory: Zero address");
        feeCollector = newFeeCollector;
    }
}
