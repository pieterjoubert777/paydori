// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title IPriceOracle
/// @notice Interface for price oracle that provides exchange rates
/// @dev Rates are returned with 18 decimals precision
interface IPriceOracle {

    /// @notice Get exchange rate from base currency to target token
    /// @param baseCurrency Base fiat currency (e.g., "USD", "ZAR", "EUR")
    /// @param toToken Target ERC20 token address
    /// @return rate Exchange rate with 18 decimals (e.g., 1 USD = 1.5e18 means 1 USD = 1.5 tokens)
    /// @dev Reverts if pair is not supported or rate is stale
    function getRate(
        string calldata baseCurrency,
        address toToken
    ) external view returns (uint256 rate);

    /// @notice Check if a currency pair is supported
    /// @param baseCurrency Base fiat currency
    /// @param toToken Target ERC20 token address
    /// @return bool True if pair is supported and rate is fresh
    function isPairSupported(
        string calldata baseCurrency,
        address toToken
    ) external view returns (bool);

    /// @notice Get the last update time for a pair
    /// @param baseCurrency Base fiat currency
    /// @param toToken Target ERC20 token address
    /// @return timestamp Last update timestamp
    function getLastUpdate(
        string calldata baseCurrency,
        address toToken
    ) external view returns (uint256 timestamp);

    /// @notice Check if a rate is stale
    /// @param baseCurrency Base fiat currency
    /// @param toToken Target ERC20 token address
    /// @return bool True if rate is stale (older than maxStaleness)
    function isStale(
        string calldata baseCurrency,
        address toToken
    ) external view returns (bool);

    /// @notice Calculate token amount needed for a given fiat amount
    /// @param baseCurrency Base fiat currency
    /// @param toToken Target ERC20 token address
    /// @param baseAmount Amount in base currency (with 8 decimals, e.g., $100.00 = 10000000000)
    /// @return tokenAmount Amount of tokens needed (in token's decimals)
    function convertToToken(
        string calldata baseCurrency,
        address toToken,
        uint256 baseAmount
    ) external view returns (uint256 tokenAmount);

    /// @notice Calculate fiat amount for a given token amount
    /// @param baseCurrency Base fiat currency
    /// @param toToken Target ERC20 token address
    /// @param tokenAmount Amount of tokens (in token's decimals)
    /// @return baseAmount Amount in base currency (with 8 decimals)
    function convertToBase(
        string calldata baseCurrency,
        address toToken,
        uint256 tokenAmount
    ) external view returns (uint256 baseAmount);

    /// @notice Event emitted when a price feed is set
    event PriceFeedSet(
        string indexed baseCurrency,
        address indexed token,
        address feed,
        uint256 timestamp
    );

    /// @notice Event emitted when a custom rate is set
    event CustomRateSet(
        string indexed baseCurrency,
        address indexed token,
        uint256 rate,
        uint256 timestamp
    );

    /// @notice Event emitted when max staleness is updated
    event MaxStalenessUpdated(
        uint256 oldValue,
        uint256 newValue,
        uint256 timestamp
    );
}
