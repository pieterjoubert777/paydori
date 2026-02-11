// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./IPriceOracle.sol";
import "@chainlink/contracts/src/v0.8/shared/interfaces/AggregatorV3Interface.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";

/// @title PriceOracle
/// @notice Price oracle supporting Chainlink feeds and custom rates
/// @dev Provides exchange rates from fiat currencies to crypto tokens
contract PriceOracle is IPriceOracle, Ownable {

    // ========================================
    // STATE VARIABLES
    // ========================================

    /// @notice Maximum age of price data before considered stale (default: 1 hour)
    uint256 public maxStaleness = 3600;

    /// @notice Minimum staleness check (1 minute) - prevents setting too short
    uint256 public constant MIN_STALENESS = 60;

    /// @notice Maximum staleness check (24 hours) - prevents setting too long
    uint256 public constant MAX_STALENESS = 86400;

    // Hash of base currency string => token address => Chainlink feed address
    mapping(bytes32 => mapping(address => address)) private priceFeeds;

    // Hash of base currency string => token address => custom rate (18 decimals)
    mapping(bytes32 => mapping(address => uint256)) private customRates;

    // Hash of base currency string => token address => last update timestamp
    mapping(bytes32 => mapping(address => uint256)) private customRateTimestamps;

    // ========================================
    // ADDITIONAL EVENTS (not in interface)
    // ========================================

    event PriceFeedRemoved(
        string indexed baseCurrency,
        address indexed token,
        uint256 timestamp
    );

    event CustomRateRemoved(
        string indexed baseCurrency,
        address indexed token,
        uint256 timestamp
    );

    // ========================================
    // CONSTRUCTOR
    // ========================================

    constructor() Ownable(msg.sender) {}

    // ========================================
    // ADMIN FUNCTIONS
    // ========================================

    /// @notice Set Chainlink price feed for a currency pair
    /// @param baseCurrency Base fiat currency (e.g., "USD", "ZAR")
    /// @param token Target ERC20 token address
    /// @param feedAddress Chainlink aggregator address
    function setPriceFeed(
        string calldata baseCurrency,
        address token,
        address feedAddress
    ) external onlyOwner {
        require(bytes(baseCurrency).length > 0, "Oracle: Empty currency");
        require(token != address(0), "Oracle: Invalid token");
        require(feedAddress != address(0), "Oracle: Invalid feed");

        // Verify it's a valid Chainlink feed by checking if we can call latestRoundData
        AggregatorV3Interface feed = AggregatorV3Interface(feedAddress);
        try feed.latestRoundData() returns (
            uint80,
            int256 price,
            uint256,
            uint256,
            uint80
        ) {
            require(price > 0, "Oracle: Invalid feed price");
        } catch {
            revert("Oracle: Feed validation failed");
        }

        bytes32 currencyHash = keccak256(bytes(baseCurrency));
        priceFeeds[currencyHash][token] = feedAddress;

        emit PriceFeedSet(baseCurrency, token, feedAddress, block.timestamp);
    }

    /// @notice Remove Chainlink price feed for a currency pair
    /// @param baseCurrency Base fiat currency
    /// @param token Target ERC20 token address
    function removePriceFeed(
        string calldata baseCurrency,
        address token
    ) external onlyOwner {
        bytes32 currencyHash = keccak256(bytes(baseCurrency));
        require(priceFeeds[currencyHash][token] != address(0), "Oracle: Feed not set");

        delete priceFeeds[currencyHash][token];

        emit PriceFeedRemoved(baseCurrency, token, block.timestamp);
    }

    /// @notice Set custom exchange rate for a currency pair
    /// @param baseCurrency Base fiat currency
    /// @param token Target ERC20 token address
    /// @param rate Exchange rate with 18 decimals
    /// @dev Use this for tokens without Chainlink feeds or for testing
    function setCustomRate(
        string calldata baseCurrency,
        address token,
        uint256 rate
    ) external onlyOwner {
        require(bytes(baseCurrency).length > 0, "Oracle: Empty currency");
        require(token != address(0), "Oracle: Invalid token");
        require(rate > 0, "Oracle: Invalid rate");

        bytes32 currencyHash = keccak256(bytes(baseCurrency));
        customRates[currencyHash][token] = rate;
        customRateTimestamps[currencyHash][token] = block.timestamp;

        emit CustomRateSet(baseCurrency, token, rate, block.timestamp);
    }

    /// @notice Remove custom rate for a currency pair
    /// @param baseCurrency Base fiat currency
    /// @param token Target ERC20 token address
    function removeCustomRate(
        string calldata baseCurrency,
        address token
    ) external onlyOwner {
        bytes32 currencyHash = keccak256(bytes(baseCurrency));
        require(customRates[currencyHash][token] > 0, "Oracle: Rate not set");

        delete customRates[currencyHash][token];
        delete customRateTimestamps[currencyHash][token];

        emit CustomRateRemoved(baseCurrency, token, block.timestamp);
    }

    /// @notice Update maximum staleness period
    /// @param newMaxStaleness New staleness limit in seconds
    function setMaxStaleness(uint256 newMaxStaleness) external onlyOwner {
        require(
            newMaxStaleness >= MIN_STALENESS && newMaxStaleness <= MAX_STALENESS,
            "Oracle: Staleness out of bounds"
        );

        uint256 oldValue = maxStaleness;
        maxStaleness = newMaxStaleness;

        emit MaxStalenessUpdated(oldValue, newMaxStaleness, block.timestamp);
    }

    /// @notice Batch set multiple price feeds
    /// @param baseCurrencies Array of base currencies
    /// @param tokens Array of token addresses
    /// @param feedAddresses Array of Chainlink feed addresses
    function batchSetPriceFeeds(
        string[] calldata baseCurrencies,
        address[] calldata tokens,
        address[] calldata feedAddresses
    ) external onlyOwner {
        require(
            baseCurrencies.length == tokens.length &&
            tokens.length == feedAddresses.length,
            "Oracle: Array length mismatch"
        );

        for (uint256 i = 0; i < baseCurrencies.length; i++) {
            bytes32 currencyHash = keccak256(bytes(baseCurrencies[i]));

            // Basic validation
            require(bytes(baseCurrencies[i]).length > 0, "Oracle: Empty currency");
            require(tokens[i] != address(0), "Oracle: Invalid token");
            require(feedAddresses[i] != address(0), "Oracle: Invalid feed");

            priceFeeds[currencyHash][tokens[i]] = feedAddresses[i];

            emit PriceFeedSet(baseCurrencies[i], tokens[i], feedAddresses[i], block.timestamp);
        }
    }

    // ========================================
    // PUBLIC VIEW FUNCTIONS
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
        address feedAddress = priceFeeds[currencyHash][toToken];

        // Try Chainlink feed first
        if (feedAddress != address(0)) {
            return _getChainlinkRate(feedAddress);
        }

        // Fall back to custom rate
        uint256 customRate = customRates[currencyHash][toToken];
        uint256 rateTimestamp = customRateTimestamps[currencyHash][toToken];

        require(customRate > 0, "Oracle: No rate available");
        require(
            block.timestamp - rateTimestamp < maxStaleness,
            "Oracle: Rate too stale"
        );

        return customRate;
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
        address feedAddress = priceFeeds[currencyHash][toToken];

        // Check Chainlink feed
        if (feedAddress != address(0)) {
            try this._isChainlinkFeedValid(feedAddress) returns (bool valid) {
                return valid;
            } catch {
                return false;
            }
        }

        // Check custom rate
        uint256 customRate = customRates[currencyHash][toToken];
        if (customRate > 0) {
            uint256 rateTimestamp = customRateTimestamps[currencyHash][toToken];
            return block.timestamp - rateTimestamp < maxStaleness;
        }

        return false;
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
        address feedAddress = priceFeeds[currencyHash][toToken];

        // Check Chainlink feed
        if (feedAddress != address(0)) {
            AggregatorV3Interface feed = AggregatorV3Interface(feedAddress);
            try feed.latestRoundData() returns (
                uint80,
                int256,
                uint256,
                uint256 updatedAt,
                uint80
            ) {
                return updatedAt;
            } catch {
                return 0;
            }
        }

        // Check custom rate
        return customRateTimestamps[currencyHash][toToken];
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
        address feedAddress = priceFeeds[currencyHash][toToken];

        // Check Chainlink feed
        if (feedAddress != address(0)) {
            AggregatorV3Interface feed = AggregatorV3Interface(feedAddress);
            try feed.latestRoundData() returns (
                uint80,
                int256,
                uint256,
                uint256 updatedAt,
                uint80
            ) {
                return block.timestamp - updatedAt >= maxStaleness;
            } catch {
                return true;
            }
        }

        // Check custom rate
        uint256 rateTimestamp = customRateTimestamps[currencyHash][toToken];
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
        require(baseAmount > 0, "Oracle: Zero amount");

        // Get rate (18 decimals)
        bytes32 currencyHash = keccak256(bytes(baseCurrency));
        address feedAddress = priceFeeds[currencyHash][toToken];

        uint256 rate;
        if (feedAddress != address(0)) {
            rate = _getChainlinkRate(feedAddress);
        } else {
            rate = customRates[currencyHash][toToken];
            require(rate > 0, "Oracle: No rate available");

            uint256 rateTimestamp = customRateTimestamps[currencyHash][toToken];
            require(
                block.timestamp - rateTimestamp < maxStaleness,
                "Oracle: Rate too stale"
            );
        }

        // Get token decimals
        uint8 tokenDecimals = IERC20Metadata(toToken).decimals();

        // baseAmount is in 8 decimals (e.g., $100.00 = 10000000000)
        // rate is in 18 decimals (e.g., 1 USD = 1.5e18 means 1 USD = 1.5 tokens)
        // tokenAmount should be in token's decimals

        // Formula: tokenAmount = (baseAmount * rate) / (10^8 * 10^18 / 10^tokenDecimals)
        // Simplified: tokenAmount = (baseAmount * rate * 10^tokenDecimals) / (10^8 * 10^18)
        // Which is: tokenAmount = (baseAmount * rate) / 10^(26 - tokenDecimals)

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
        require(tokenAmount > 0, "Oracle: Zero amount");

        // Get rate (18 decimals)
        bytes32 currencyHash = keccak256(bytes(baseCurrency));
        address feedAddress = priceFeeds[currencyHash][toToken];

        uint256 rate;
        if (feedAddress != address(0)) {
            rate = _getChainlinkRate(feedAddress);
        } else {
            rate = customRates[currencyHash][toToken];
            require(rate > 0, "Oracle: No rate available");

            uint256 rateTimestamp = customRateTimestamps[currencyHash][toToken];
            require(
                block.timestamp - rateTimestamp < maxStaleness,
                "Oracle: Rate too stale"
            );
        }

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
    // INTERNAL/HELPER FUNCTIONS
    // ========================================

    /// @notice Get rate from Chainlink feed with normalization
    /// @param feedAddress Chainlink aggregator address
    /// @return rate Normalized rate with 18 decimals
    function _getChainlinkRate(address feedAddress) internal view returns (uint256 rate) {
        AggregatorV3Interface feed = AggregatorV3Interface(feedAddress);

        (
            uint80 roundId,
            int256 price,
            uint256 startedAt,
            uint256 updatedAt,
            uint80 answeredInRound
        ) = feed.latestRoundData();

        // Validation checks
        require(price > 0, "Oracle: Invalid price");
        require(updatedAt > 0, "Oracle: Invalid timestamp");
        require(answeredInRound >= roundId, "Oracle: Stale answer");
        require(
            block.timestamp - updatedAt < maxStaleness,
            "Oracle: Stale price"
        );

        // Normalize to 18 decimals
        uint8 decimals = feed.decimals();

        if (decimals < 18) {
            return uint256(price) * (10 ** (18 - decimals));
        } else if (decimals > 18) {
            return uint256(price) / (10 ** (decimals - 18));
        } else {
            return uint256(price);
        }
    }

    /// @notice External wrapper for Chainlink feed validation (for try-catch)
    /// @param feedAddress Chainlink aggregator address
    /// @return bool True if feed is valid and not stale
    function _isChainlinkFeedValid(address feedAddress) external view returns (bool) {
        AggregatorV3Interface feed = AggregatorV3Interface(feedAddress);

        (
            ,
            int256 price,
            ,
            uint256 updatedAt,

        ) = feed.latestRoundData();

        if (price <= 0) return false;
        if (block.timestamp - updatedAt >= maxStaleness) return false;

        return true;
    }

    // ========================================
    // VIEW HELPERS
    // ========================================

    /// @notice Get price feed address for a pair
    /// @param baseCurrency Base fiat currency
    /// @param token Target ERC20 token address
    /// @return feedAddress Chainlink feed address (address(0) if not set)
    function getPriceFeed(
        string calldata baseCurrency,
        address token
    ) external view returns (address feedAddress) {
        bytes32 currencyHash = keccak256(bytes(baseCurrency));
        return priceFeeds[currencyHash][token];
    }

    /// @notice Get custom rate for a pair
    /// @param baseCurrency Base fiat currency
    /// @param token Target ERC20 token address
    /// @return rate Custom rate (0 if not set)
    function getCustomRate(
        string calldata baseCurrency,
        address token
    ) external view returns (uint256 rate) {
        bytes32 currencyHash = keccak256(bytes(baseCurrency));
        return customRates[currencyHash][token];
    }
}
