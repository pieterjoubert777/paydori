// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title PayerRegistry
/// @notice Registry for verified payers (debtors) with spending limits and preferences
/// @dev Uses role-based access control for payer verification and payment tracking
contract PayerRegistry is AccessControl, ReentrancyGuard {
    bytes32 public constant VERIFIER_ROLE = keccak256("VERIFIER_ROLE");
    bytes32 public constant PAYMENT_PROCESSOR_ROLE = keccak256("PAYMENT_PROCESSOR_ROLE");

    // ========================================
    // ENUMS
    // ========================================

    enum PayerType {
        INDIVIDUAL,     // Personal account
        BUSINESS        // Business account
    }

    enum VerificationStatus {
        UNVERIFIED,     // Not yet verified
        PENDING,        // Verification in progress
        VERIFIED,       // Fully verified
        REJECTED,       // Verification rejected
        SUSPENDED       // Temporarily suspended
    }

    // ========================================
    // STRUCTS
    // ========================================

    struct PayerDetails {
        // Identity
        string name;                        // Full name or business name
        string email;                       // Contact email
        string phoneNumber;                 // Optional phone number
        PayerType payerType;                // Individual or business

        // Business-specific (if applicable)
        string businessNumber;              // Business registration number
        string taxId;                       // Tax identification number

        // Preferences
        address[] preferredCurrencies;      // Preferred payment currencies
        uint256 defaultCreditLimit;         // Default spending limit (in USD, 8 decimals)

        // Status
        VerificationStatus status;
        bool isActive;

        // Metadata
        uint256 registeredAt;
        uint256 verifiedAt;
        uint256 lastUpdatedAt;

        // KYC Data Hash (actual data stored off-chain)
        bytes32 kycDataHash;
    }

    struct SpendingLimit {
        uint256 dailyLimit;                 // Daily spending limit
        uint256 monthlyLimit;               // Monthly spending limit
        uint256 totalLimit;                 // Lifetime spending limit
        uint256 dailySpent;                 // Amount spent today
        uint256 monthlySpent;               // Amount spent this month
        uint256 totalSpent;                 // Total amount spent
        uint256 lastResetDay;               // Last day counter was reset
        uint256 lastResetMonth;             // Last month counter was reset
    }

    // ========================================
    // STATE VARIABLES
    // ========================================

    // Payer address => PayerDetails
    mapping(address => PayerDetails) public payers;

    // Payer => Currency => SpendingLimit
    mapping(address => mapping(address => SpendingLimit)) public spendingLimits;

    // Track all registered payers
    address[] public allPayers;

    // Mapping to check if payer is registered
    mapping(address => bool) public registeredPayers;

    // ========================================
    // EVENTS
    // ========================================

    event PayerRegistered(
        address indexed payer,
        string name,
        PayerType payerType,
        uint256 timestamp
    );

    event PayerVerified(
        address indexed payer,
        address indexed verifier,
        uint256 timestamp
    );

    event PayerStatusChanged(
        address indexed payer,
        VerificationStatus oldStatus,
        VerificationStatus newStatus,
        uint256 timestamp
    );

    event PayerDeactivated(
        address indexed payer,
        string reason,
        uint256 timestamp
    );

    event PayerReactivated(
        address indexed payer,
        uint256 timestamp
    );

    event SpendingLimitSet(
        address indexed payer,
        address indexed currency,
        uint256 dailyLimit,
        uint256 monthlyLimit,
        uint256 totalLimit,
        uint256 timestamp
    );

    event PreferredCurrenciesUpdated(
        address indexed payer,
        address[] currencies,
        uint256 timestamp
    );

    event PaymentRecorded(
        address indexed payer,
        address indexed currency,
        uint256 amount,
        uint256 timestamp
    );

    event PayerDetailsUpdated(
        address indexed payer,
        string field,
        uint256 timestamp
    );

    // ========================================
    // ERRORS
    // ========================================

    error AlreadyRegistered();
    error NotRegistered();
    error NotVerified();
    error NotActive();
    error UnauthorizedVerifier();
    error InvalidPayerType();
    error SpendingLimitExceeded();
    error InvalidCurrency();
    error InvalidLimit();
    error EmptyName();
    error EmptyEmail();
    error InvalidStatus();

    // ========================================
    // CONSTRUCTOR
    // ========================================

    constructor() {
        // Grant the contract deployer the default admin role
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        // Grant the deployer the verifier role
        _grantRole(VERIFIER_ROLE, msg.sender);
    }

    // ========================================
    // REGISTRATION FUNCTIONS
    // ========================================

    /// @notice Register as an individual payer
    /// @param name Full name of the individual
    /// @param email Contact email address
    /// @param phoneNumber Phone number (optional, can be empty)
    /// @param preferredCurrencies Array of preferred payment currencies
    /// @param defaultCreditLimit Default monthly spending limit (USD, 8 decimals)
    function registerPayer(
        string memory name,
        string memory email,
        string memory phoneNumber,
        address[] memory preferredCurrencies,
        uint256 defaultCreditLimit
    ) external {
        if (registeredPayers[msg.sender]) revert AlreadyRegistered();
        if (bytes(name).length == 0) revert EmptyName();
        if (bytes(email).length == 0) revert EmptyEmail();

        payers[msg.sender] = PayerDetails({
            name: name,
            email: email,
            phoneNumber: phoneNumber,
            payerType: PayerType.INDIVIDUAL,
            businessNumber: "",
            taxId: "",
            preferredCurrencies: preferredCurrencies,
            defaultCreditLimit: defaultCreditLimit,
            status: VerificationStatus.UNVERIFIED,
            isActive: true,
            registeredAt: block.timestamp,
            verifiedAt: 0,
            lastUpdatedAt: block.timestamp,
            kycDataHash: bytes32(0)
        });

        registeredPayers[msg.sender] = true;
        allPayers.push(msg.sender);

        emit PayerRegistered(msg.sender, name, PayerType.INDIVIDUAL, block.timestamp);
    }

    /// @notice Register as a business payer
    /// @param businessName Legal name of the business
    /// @param email Contact email address
    /// @param phoneNumber Phone number (optional)
    /// @param businessNumber Business registration number
    /// @param taxId Tax identification number
    /// @param preferredCurrencies Array of preferred payment currencies
    /// @param defaultCreditLimit Default monthly spending limit (USD, 8 decimals)
    function registerBusinessPayer(
        string memory businessName,
        string memory email,
        string memory phoneNumber,
        string memory businessNumber,
        string memory taxId,
        address[] memory preferredCurrencies,
        uint256 defaultCreditLimit
    ) external {
        if (registeredPayers[msg.sender]) revert AlreadyRegistered();
        if (bytes(businessName).length == 0) revert EmptyName();
        if (bytes(email).length == 0) revert EmptyEmail();

        payers[msg.sender] = PayerDetails({
            name: businessName,
            email: email,
            phoneNumber: phoneNumber,
            payerType: PayerType.BUSINESS,
            businessNumber: businessNumber,
            taxId: taxId,
            preferredCurrencies: preferredCurrencies,
            defaultCreditLimit: defaultCreditLimit,
            status: VerificationStatus.UNVERIFIED,
            isActive: true,
            registeredAt: block.timestamp,
            verifiedAt: 0,
            lastUpdatedAt: block.timestamp,
            kycDataHash: bytes32(0)
        });

        registeredPayers[msg.sender] = true;
        allPayers.push(msg.sender);

        emit PayerRegistered(msg.sender, businessName, PayerType.BUSINESS, block.timestamp);
    }

    // ========================================
    // VERIFICATION FUNCTIONS
    // ========================================

    /// @notice Verify a payer (admin/verifier only)
    /// @param payer Address of the payer to verify
    /// @param kycDataHash Hash of KYC data (stored off-chain)
    function verifyPayer(
        address payer,
        bytes32 kycDataHash
    ) external onlyRole(VERIFIER_ROLE) {
        if (!registeredPayers[payer]) revert NotRegistered();

        PayerDetails storage details = payers[payer];
        VerificationStatus oldStatus = details.status;

        details.status = VerificationStatus.VERIFIED;
        details.verifiedAt = block.timestamp;
        details.lastUpdatedAt = block.timestamp;
        details.kycDataHash = kycDataHash;

        emit PayerStatusChanged(payer, oldStatus, VerificationStatus.VERIFIED, block.timestamp);
        emit PayerVerified(payer, msg.sender, block.timestamp);
    }

    /// @notice Reject a payer's verification
    /// @param payer Address of the payer to reject
    /// @param reason Reason for rejection
    function rejectPayer(
        address payer,
        string memory reason
    ) external onlyRole(VERIFIER_ROLE) {
        if (!registeredPayers[payer]) revert NotRegistered();

        PayerDetails storage details = payers[payer];
        VerificationStatus oldStatus = details.status;

        details.status = VerificationStatus.REJECTED;
        details.lastUpdatedAt = block.timestamp;

        emit PayerStatusChanged(payer, oldStatus, VerificationStatus.REJECTED, block.timestamp);
    }

    /// @notice Set payer status to pending verification
    /// @param payer Address of the payer
    function setPendingVerification(address payer) external onlyRole(VERIFIER_ROLE) {
        if (!registeredPayers[payer]) revert NotRegistered();

        PayerDetails storage details = payers[payer];
        VerificationStatus oldStatus = details.status;

        details.status = VerificationStatus.PENDING;
        details.lastUpdatedAt = block.timestamp;

        emit PayerStatusChanged(payer, oldStatus, VerificationStatus.PENDING, block.timestamp);
    }

    /// @notice Suspend a payer
    /// @param payer Address of the payer to suspend
    /// @param reason Reason for suspension
    function suspendPayer(
        address payer,
        string memory reason
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (!registeredPayers[payer]) revert NotRegistered();

        PayerDetails storage details = payers[payer];
        VerificationStatus oldStatus = details.status;

        details.status = VerificationStatus.SUSPENDED;
        details.isActive = false;
        details.lastUpdatedAt = block.timestamp;

        emit PayerStatusChanged(payer, oldStatus, VerificationStatus.SUSPENDED, block.timestamp);
        emit PayerDeactivated(payer, reason, block.timestamp);
    }

    // ========================================
    // SPENDING LIMIT FUNCTIONS
    // ========================================

    /// @notice Set spending limits for a specific currency
    /// @param currency ERC20 token address
    /// @param dailyLimit Maximum daily spending
    /// @param monthlyLimit Maximum monthly spending
    /// @param totalLimit Maximum total spending (0 for unlimited)
    function setSpendingLimit(
        address currency,
        uint256 dailyLimit,
        uint256 monthlyLimit,
        uint256 totalLimit
    ) external {
        if (!registeredPayers[msg.sender]) revert NotRegistered();
        if (currency == address(0)) revert InvalidCurrency();
        if (dailyLimit == 0 || monthlyLimit == 0) revert InvalidLimit();
        if (dailyLimit > monthlyLimit) revert InvalidLimit();

        spendingLimits[msg.sender][currency] = SpendingLimit({
            dailyLimit: dailyLimit,
            monthlyLimit: monthlyLimit,
            totalLimit: totalLimit,
            dailySpent: 0,
            monthlySpent: 0,
            totalSpent: 0,
            lastResetDay: block.timestamp / 1 days,
            lastResetMonth: block.timestamp / 30 days
        });

        emit SpendingLimitSet(
            msg.sender,
            currency,
            dailyLimit,
            monthlyLimit,
            totalLimit,
            block.timestamp
        );
    }

    /// @notice Record a payment (called by authorized payment processor)
    /// @param payer Address of the payer
    /// @param currency ERC20 token address
    /// @param amount Payment amount
    function recordPayment(
        address payer,
        address currency,
        uint256 amount
    ) external onlyRole(PAYMENT_PROCESSOR_ROLE) nonReentrant {
        if (!registeredPayers[payer]) revert NotRegistered();

        SpendingLimit storage limit = spendingLimits[payer][currency];

        // Skip limit checks if no limits are set
        if (limit.dailyLimit == 0) {
            emit PaymentRecorded(payer, currency, amount, block.timestamp);
            return;
        }

        // Reset counters if needed
        uint256 currentDay = block.timestamp / 1 days;
        uint256 currentMonth = block.timestamp / 30 days;

        if (currentDay > limit.lastResetDay) {
            limit.dailySpent = 0;
            limit.lastResetDay = currentDay;
        }

        if (currentMonth > limit.lastResetMonth) {
            limit.monthlySpent = 0;
            limit.lastResetMonth = currentMonth;
        }

        // Check limits
        if (limit.dailySpent + amount > limit.dailyLimit) {
            revert SpendingLimitExceeded();
        }
        if (limit.monthlySpent + amount > limit.monthlyLimit) {
            revert SpendingLimitExceeded();
        }
        if (limit.totalLimit > 0 && limit.totalSpent + amount > limit.totalLimit) {
            revert SpendingLimitExceeded();
        }

        // Update spent amounts
        limit.dailySpent += amount;
        limit.monthlySpent += amount;
        limit.totalSpent += amount;

        emit PaymentRecorded(payer, currency, amount, block.timestamp);
    }

    // ========================================
    // UPDATE FUNCTIONS
    // ========================================

    /// @notice Update preferred currencies
    /// @param currencies New array of preferred currencies
    function updatePreferredCurrencies(address[] memory currencies) external {
        if (!registeredPayers[msg.sender]) revert NotRegistered();

        payers[msg.sender].preferredCurrencies = currencies;
        payers[msg.sender].lastUpdatedAt = block.timestamp;

        emit PreferredCurrenciesUpdated(msg.sender, currencies, block.timestamp);
    }

    /// @notice Update contact email
    /// @param email New email address
    function updateEmail(string memory email) external {
        if (!registeredPayers[msg.sender]) revert NotRegistered();
        if (bytes(email).length == 0) revert EmptyEmail();

        payers[msg.sender].email = email;
        payers[msg.sender].lastUpdatedAt = block.timestamp;

        emit PayerDetailsUpdated(msg.sender, "email", block.timestamp);
    }

    /// @notice Update phone number
    /// @param phoneNumber New phone number
    function updatePhoneNumber(string memory phoneNumber) external {
        if (!registeredPayers[msg.sender]) revert NotRegistered();

        payers[msg.sender].phoneNumber = phoneNumber;
        payers[msg.sender].lastUpdatedAt = block.timestamp;

        emit PayerDetailsUpdated(msg.sender, "phoneNumber", block.timestamp);
    }

    /// @notice Deactivate payer account (admin only)
    /// @param payer Address to deactivate
    /// @param reason Reason for deactivation
    function deactivatePayer(
        address payer,
        string memory reason
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (!registeredPayers[payer]) revert NotRegistered();

        payers[payer].isActive = false;
        payers[payer].lastUpdatedAt = block.timestamp;

        emit PayerDeactivated(payer, reason, block.timestamp);
    }

    /// @notice Reactivate payer account (admin only)
    /// @param payer Address to reactivate
    function reactivatePayer(address payer) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (!registeredPayers[payer]) revert NotRegistered();

        payers[payer].isActive = true;
        payers[payer].lastUpdatedAt = block.timestamp;

        emit PayerReactivated(payer, block.timestamp);
    }

    // ========================================
    // VIEW FUNCTIONS
    // ========================================

    /// @notice Check if an address is a registered payer
    /// @param payer Address to check
    /// @return bool True if registered
    function isRegisteredPayer(address payer) external view returns (bool) {
        return registeredPayers[payer];
    }

    /// @notice Check if a payer is verified
    /// @param payer Address to check
    /// @return bool True if verified
    function isVerifiedPayer(address payer) external view returns (bool) {
        return registeredPayers[payer] && payers[payer].status == VerificationStatus.VERIFIED;
    }

    /// @notice Check if a payer is active
    /// @param payer Address to check
    /// @return bool True if active
    function isActivePayer(address payer) external view returns (bool) {
        return registeredPayers[payer] && payers[payer].isActive;
    }

    /// @notice Get payer details
    /// @param payer Address of payer
    /// @return PayerDetails struct
    function getPayerDetails(address payer) external view returns (PayerDetails memory) {
        if (!registeredPayers[payer]) revert NotRegistered();
        return payers[payer];
    }

    /// @notice Get spending limit for a currency
    /// @param payer Address of payer
    /// @param currency ERC20 token address
    /// @return SpendingLimit struct
    function getSpendingLimit(
        address payer,
        address currency
    ) external view returns (SpendingLimit memory) {
        return spendingLimits[payer][currency];
    }

    /// @notice Get remaining daily limit for a currency
    /// @param payer Address of payer
    /// @param currency ERC20 token address
    /// @return uint256 Remaining daily limit
    function getRemainingDailyLimit(
        address payer,
        address currency
    ) external view returns (uint256) {
        SpendingLimit memory limit = spendingLimits[payer][currency];
        if (limit.dailyLimit == 0) return type(uint256).max;

        uint256 currentDay = block.timestamp / 1 days;
        if (currentDay > limit.lastResetDay) {
            return limit.dailyLimit;
        }

        return limit.dailyLimit > limit.dailySpent ? limit.dailyLimit - limit.dailySpent : 0;
    }

    /// @notice Get remaining monthly limit for a currency
    /// @param payer Address of payer
    /// @param currency ERC20 token address
    /// @return uint256 Remaining monthly limit
    function getRemainingMonthlyLimit(
        address payer,
        address currency
    ) external view returns (uint256) {
        SpendingLimit memory limit = spendingLimits[payer][currency];
        if (limit.monthlyLimit == 0) return type(uint256).max;

        uint256 currentMonth = block.timestamp / 30 days;
        if (currentMonth > limit.lastResetMonth) {
            return limit.monthlyLimit;
        }

        return limit.monthlyLimit > limit.monthlySpent ? limit.monthlyLimit - limit.monthlySpent : 0;
    }

    /// @notice Get total number of registered payers
    /// @return uint256 Number of payers
    function getPayerCount() external view returns (uint256) {
        return allPayers.length;
    }

    /// @notice Get payer address by index
    /// @param index Index in allPayers array
    /// @return address Payer address
    function getPayerByIndex(uint256 index) external view returns (address) {
        require(index < allPayers.length, "PayerRegistry: Index out of bounds");
        return allPayers[index];
    }
}
