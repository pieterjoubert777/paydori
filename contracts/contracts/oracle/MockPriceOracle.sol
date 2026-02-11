// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./IPriceOracle.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";

/// @title MockPriceOracle
/// @notice Simple mock price oracle for testing (no Chainlink dependency)
/// @dev Only supports custom rates - useful for testing and development
contract MockPriceOracle is IPriceOracle, Ownable {

    // ========================================
    // STATE VARIABLES
    // ========================================

    /// @notice Maximum age of price data before considered stale
    uint256 public maxStaleness = 3600; // 1 hour

    // Hash of base currency string => token address => rate (18 decimals)
    mapping(bytes32 => mapping(address => uint256)) private rates;

    // Hash of base currency string => token address => last update timestamp
    mapping(bytes32 => mapping(address => uint256)) private rateTimestamps;

    // ========================================
    // EVENTS (inherited from IPriceOracle interface)
    // ========================================

    // ========================================
    // CONSTRUCTOR
    // ========================================

    constructor() Ownable(msg.sender) {}

    // ========================================
    // ADMIN FUNCTIONS
    // ========================================

    /// @notice Set exchange rate for a currency pair
    /// @param baseCurrency Base fiat currency (e.g., "USD", "ZAR")
    /// @param token Target ERC20 token address
    /// @param rate Exchange rate with 18 decimals
    function setRate(
        string calldata baseCurrency,
        address token,
        uint256 rate
    ) external onlyOwner {
        require(bytes(baseCurrency).length > 0, "MockOracle: Empty currency");
        require(token != address(0), "MockOracle: Invalid token");
        require(rate > 0, "MockOracle: Invalid rate");

        bytes32 currencyHash = keccak256(bytes(baseCurrency));
        rates[currencyHash][token] = rate;
        rateTimestamps[currencyHash][token] = block.timestamp;

        emit CustomRateSet(baseCurrency, token, rate, block.timestamp);
    }

    /// @notice Batch set multiple rates
    /// @param baseCurrencies Array of base currencies
    /// @param tokens Array of token addresses
    /// @param rateValues Array of rates (18 decimals)
    function batchSetRates(
        string[] calldata baseCurrencies,
        address[] calldata tokens,
        uint256[] calldata rateValues
    ) external onlyOwner {
        require(
            baseCurrencies.length == tokens.length &&
            tokens.length == rateValues.length,
            "MockOracle: Array length mismatch"
        );

        for (uint256 i = 0; i < baseCurrencies.length; i++) {
            require(bytes(baseCurrencies[i]).length > 0, "MockOracle: Empty currency");
            require(tokens[i] != address(0), "MockOracle: Invalid token");
            require(rateValues[i] > 0, "MockOracle: Invalid rate");

            bytes32 currencyHash = keccak256(bytes(baseCurrencies[i]));
            rates[currencyHash][tokens[i]] = rateValues[i];
            rateTimestamps[currencyHash][tokens[i]] = block.timestamp;

            emit CustomRateSet(baseCurrencies[i], tokens[i], rateValues[i], block.timestamp);
        }
    }

    /// @notice Update maximum staleness period
    /// @param newMaxStaleness New staleness limit in seconds
    function setMaxStaleness(uint256 newMaxStaleness) external onlyOwner {
        require(newMaxStaleness > 0, "MockOracle: Invalid staleness");

        uint256 oldValue = maxStaleness;
        maxStaleness = newMaxStaleness;

        emit MaxStalenessUpdated(oldValue, newMaxStaleness, block.timestamp);
    }

    // ========================================
    // PUBLIC VIEW FUNCTIONS (IPriceOracle)
    // ========================================

    /// @notice Get exchange rate from base currency to target token
    /// @param baseCurrency Base fiat currency
    /// @param toToken Target ERC20 token address
    /// @return rate Exchange rate with 18 decimals
    function getRate(
        string calldata baseCurrency,
        address toToken
    ) external view override returns (uint256 rate) {
        bytes32 currencyHash = keccak256(bytes(baseCurrency));
        rate = rates[currencyHash][toToken];
        uint256 rateTimestamp = rateTimestamps[currencyHash][toToken];

        require(rate > 0, "MockOracle: No rate available");
        require(
            block.timestamp - rateTimestamp < maxStaleness,
            "MockOracle: Rate too stale"
        );

        return rate;
    }

    /// @notice Check if a currency pair is supported
    /// @param baseCurrency Base fiat currency
    /// @param toToken Target ERC20 token address
    /// @return bool True if pair is supported and rate is fresh
    function isPairSupported(
        string calldata baseCurrency,
        address toToken
    ) external view override returns (bool) {
        bytes32 currencyHash = keccak256(bytes(baseCurrency));
        uint256 rate = rates[currencyHash][toToken];

        if (rate == 0) return false;

        uint256 rateTimestamp = rateTimestamps[currencyHash][toToken];
        return block.timestamp - rateTimestamp < maxStaleness;
    }

    /// @notice Get the last update time for a pair
    /// @param baseCurrency Base fiat currency
    /// @param toToken Target ERC20 token address
    /// @return timestamp Last update timestamp
    function getLastUpdate(
        string calldata baseCurrency,
        address toToken
    ) external view override returns (uint256 timestamp) {
        bytes32 currencyHash = keccak256(bytes(baseCurrency));
        return rateTimestamps[currencyHash][toToken];
    }

    /// @notice Check if a rate is stale
    /// @param baseCurrency Base fiat currency
    /// @param toToken Target ERC20 token address
    /// @return bool True if rate is stale
    function isStale(
        string calldata baseCurrency,
        address toToken
    ) external view override returns (bool) {
        bytes32 currencyHash = keccak256(bytes(baseCurrency));
        uint256 rateTimestamp = rateTimestamps[currencyHash][toToken];

        if (rateTimestamp == 0) return true;

        return block.timestamp - rateTimestamp >= maxStaleness;
    }

    /// @notice Calculate token amount needed for a given fiat amount
    /// @param baseCurrency Base fiat currency
    /// @param toToken Target ERC20 token address
    /// @param baseAmount Amount in base currency (with 8 decimals)
    /// @return tokenAmount Amount of tokens needed (in token's decimals)
    function convertToToken(
        string calldata baseCurrency,
        address toToken,
        uint256 baseAmount
    ) external view override returns (uint256 tokenAmount) {
        require(baseAmount > 0, "MockOracle: Zero amount");

        bytes32 currencyHash = keccak256(bytes(baseCurrency));
        uint256 rate = rates[currencyHash][toToken];
        uint256 rateTimestamp = rateTimestamps[currencyHash][toToken];

        require(rate > 0, "MockOracle: No rate available");
        require(
            block.timestamp - rateTimestamp < maxStaleness,
            "MockOracle: Rate too stale"
        );

        // Get token decimals
        uint8 tokenDecimals = IERC20Metadata(toToken).decimals();

        // baseAmount is in 8 decimals (e.g., $100.00 = 10000000000)
        // rate is in 18 decimals
        // tokenAmount should be in token's decimals

        if (tokenDecimals <= 26) {
            tokenAmount = (baseAmount * rate) / (10 ** (26 - tokenDecimals));
        } else {
            tokenAmount = (baseAmount * rate) * (10 ** (tokenDecimals - 26));
        }

        return tokenAmount;
    }

    /// @notice Calculate fiat amount for a given token amount
    /// @param baseCurrency Base fiat currency
    /// @param toToken Target ERC20 token address
    /// @param tokenAmount Amount of tokens (in token's decimals)
    /// @return baseAmount Amount in base currency (with 8 decimals)
    function convertToBase(
        string calldata baseCurrency,
        address toToken,
        uint256 tokenAmount
    ) external view override returns (uint256 baseAmount) {
        require(tokenAmount > 0, "MockOracle: Zero amount");

        bytes32 currencyHash = keccak256(bytes(baseCurrency));
        uint256 rate = rates[currencyHash][toToken];
        uint256 rateTimestamp = rateTimestamps[currencyHash][toToken];

        require(rate > 0, "MockOracle: No rate available");
        require(
            block.timestamp - rateTimestamp < maxStaleness,
            "MockOracle: Rate too stale"
        );

        // Get token decimals
        uint8 tokenDecimals = IERC20Metadata(toToken).decimals();

        // Reverse calculation
        if (tokenDecimals <= 26) {
            baseAmount = (tokenAmount * (10 ** (26 - tokenDecimals))) / rate;
        } else {
            baseAmount = (tokenAmount / (10 ** (tokenDecimals - 26))) / rate;
        }

        return baseAmount;
    }

    // ========================================
    // VIEW HELPERS
    // ========================================

    /// @notice Get stored rate for a pair
    /// @param baseCurrency Base fiat currency
    /// @param token Target ERC20 token address
    /// @return rate Stored rate (0 if not set)
    function getStoredRate(
        string calldata baseCurrency,
        address token
    ) external view returns (uint256 rate) {
        bytes32 currencyHash = keccak256(bytes(baseCurrency));
        return rates[currencyHash][token];
    }
}
