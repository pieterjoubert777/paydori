// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title DirectDebitMandate
/// @notice Represents a single direct debit mandate between payer and payee with multi-currency support
/// @dev Implements state machine: PENDING -> ACTIVE -> SUSPENDED/CANCELLED
contract DirectDebitMandate {

    // ========================================
    // ENUMS
    // ========================================

    enum MandateStatus {
        PENDING,    // Created but not yet activated by payer
        ACTIVE,     // Active and can process payments
        SUSPENDED,  // Temporarily suspended by payer
        CANCELLED   // Permanently cancelled
    }

    enum MandateType {
        RECURRING,  // Recurring payments
        ONCE_OFF    // Single one-off payment
    }

    enum PeriodType {
        DAY,        // Daily recurring
        WEEK,       // Weekly recurring
        MONTH,      // Monthly recurring
        YEAR        // Yearly recurring
    }

    // ISO 20022 Transaction Types (maintained for compatibility)
    enum TransactionType {
        TT1_SinglePayment,           // One-off payment
        TT2_RecurringFixed,          // Fixed recurring amount
        TT3_RecurringVariable,       // Variable recurring (with MAC)
        TT4_CollectionAuthenticated  // South African authenticated collection
    }

    // ========================================
    // STRUCTS
    // ========================================

    struct MandateDetails {
        address payer;
        address payee;

        // Multi-Currency Support
        string baseCurrency;           // Fiat reference (e.g., "USD", "ZAR", "EUR")
        address[] allowedCurrencies;   // Array of ERC20 token addresses

        // Amounts (in base currency, stored as smallest unit × 10^8)
        uint256 collectionAmount;      // Standard collection amount
        uint256 maxAmount;             // Maximum amount per payment

        // Dates
        uint256 startDate;             // Mandate start timestamp
        uint256 endDate;               // Mandate end timestamp (0 = indefinite)

        // Type
        MandateType mandateType;       // RECURRING or ONCE_OFF

        // Recurring Schedule (only for RECURRING type)
        uint8 paymentDay;              // Day of period (1-31 for month, 1-7 for week)
        uint8 periodUnit;              // Frequency multiplier (every X periods)
        PeriodType periodType;         // DAY, WEEK, MONTH, YEAR

        // First Payment (optional, can differ from regular)
        uint256 firstPaymentDate;      // First payment date (0 if same as regular)
        uint256 firstPaymentAmount;    // First payment amount (0 if same as collection)

        // Once-Off (only for ONCE_OFF type)
        uint256 onceOffPaymentDate;    // Payment date for once-off mandates

        // Status
        MandateStatus status;

        // ISO 20022 Compatibility (maintained)
        TransactionType txType;
        string creditorSchemeId;       // Payee's creditor scheme ID
        string mandateReference;       // Unique mandate reference
        string mac;                    // Maximum Amount Code (for TT3/TT4)

        // Versioning
        uint256 version;
        uint256 createdAt;
        uint256 updatedAt;
        uint256 activatedAt;
        address authorizedBy;          // Payer who authorized
        uint256 authorizedAt;          // When authorized
    }

    struct MandateVersion {
        uint256 version;
        uint256 effectiveFrom;
        uint256 maxAmount;
        uint256 collectionAmount;
        address[] allowedCurrencies;
        uint8 paymentDay;
        uint8 periodUnit;
        PeriodType periodType;
        uint256 endDate;
        string amendmentReason;
        address amendedBy;
    }

    // ========================================
    // STATE VARIABLES
    // ========================================

    MandateDetails public mandate;
    address public registry;           // DirectDebitRegistry that created this
    uint256 public totalCollected;     // Total amount collected to date (in base currency)
    uint256 public lastPaymentDate;    // Timestamp of last payment

    // Version history
    MandateVersion[] public mandateHistory;

    // Currency lookup (for quick validation)
    mapping(address => bool) public allowsCurrency;

    // ========================================
    // EVENTS
    // ========================================

    event MandateCreated(
        address indexed payer,
        address indexed payee,
        string mandateReference,
        MandateType mandateType
    );
    event MandateAuthorized(address indexed payer, uint256 timestamp);
    event MandateSuspended(address indexed payer, uint256 timestamp);
    event MandateReactivated(address indexed payer, uint256 timestamp);
    event MandateCancelled(address indexed canceller, uint256 timestamp);
    event MandateAmended(
        uint256 indexed version,
        bool requiresReauth,
        string reason,
        uint256 timestamp
    );
    event PaymentValidated(
        uint256 amount,
        uint256 timestamp,
        address indexed validator
    );

    // ========================================
    // MODIFIERS
    // ========================================

    modifier onlyPayer() {
        require(msg.sender == mandate.payer, "Mandate: Only payer");
        _;
    }

    modifier onlyPayee() {
        require(msg.sender == mandate.payee, "Mandate: Only payee");
        _;
    }

    modifier onlyActive() {
        require(mandate.status == MandateStatus.ACTIVE, "Mandate: Not active");
        _;
    }

    modifier onlyRegistry() {
        require(msg.sender == registry, "Mandate: Only registry");
        _;
    }

    // ========================================
    // CONSTRUCTOR
    // ========================================

    constructor(
        address _payer,
        address _payee,
        MandateType _mandateType,
        uint256 _collectionAmount,
        uint256 _maxAmount,
        string memory _baseCurrency,
        address[] memory _allowedCurrencies,
        uint256 _startDate,
        uint256 _endDate,
        uint8 _paymentDay,
        uint8 _periodUnit,
        PeriodType _periodType,
        uint256 _firstPaymentDate,
        uint256 _firstPaymentAmount,
        uint256 _onceOffPaymentDate,
        TransactionType _txType,
        string memory _creditorSchemeId,
        string memory _mandateReference,
        string memory _mac
    ) {
        require(_payer != address(0), "Mandate: Invalid payer");
        require(_payee != address(0), "Mandate: Invalid payee");
        require(_maxAmount > 0, "Mandate: Invalid max amount");
        require(_maxAmount >= _collectionAmount, "Mandate: Max < collection");
        require(bytes(_baseCurrency).length > 0, "Mandate: Invalid base currency");
        require(_allowedCurrencies.length > 0, "Mandate: No currencies");
        require(bytes(_mandateReference).length > 0, "Mandate: Invalid reference");
        require(_startDate > block.timestamp, "Mandate: Start date must be future");
        require(_endDate > _startDate, "Mandate: End date must be after start");

        // Type-specific validations
        if (_mandateType == MandateType.RECURRING) {
            require(_paymentDay >= 1 && _paymentDay <= 31, "Mandate: Invalid payment day");
            require(_periodUnit >= 1, "Mandate: Period unit must be >= 1");
        } else {
            require(_onceOffPaymentDate >= _startDate, "Mandate: Once-off date before start");
            require(_onceOffPaymentDate <= _endDate, "Mandate: Once-off date after end");
        }

        registry = msg.sender; // Registry is the creator

        mandate = MandateDetails({
            payer: _payer,
            payee: _payee,
            baseCurrency: _baseCurrency,
            allowedCurrencies: _allowedCurrencies,
            collectionAmount: _collectionAmount,
            maxAmount: _maxAmount,
            startDate: _startDate,
            endDate: _endDate,
            mandateType: _mandateType,
            paymentDay: _paymentDay,
            periodUnit: _periodUnit,
            periodType: _periodType,
            firstPaymentDate: _firstPaymentDate,
            firstPaymentAmount: _firstPaymentAmount,
            onceOffPaymentDate: _onceOffPaymentDate,
            status: MandateStatus.PENDING,
            txType: _txType,
            creditorSchemeId: _creditorSchemeId,
            mandateReference: _mandateReference,
            mac: _mac,
            version: 1,
            createdAt: block.timestamp,
            updatedAt: block.timestamp,
            activatedAt: 0,
            authorizedBy: address(0),
            authorizedAt: 0
        });

        // Setup currency lookup
        for (uint i = 0; i < _allowedCurrencies.length; i++) {
            allowsCurrency[_allowedCurrencies[i]] = true;
        }

        // Store initial version
        _storeVersion("Initial creation", msg.sender);

        emit MandateCreated(_payer, _payee, _mandateReference, _mandateType);
    }

    // ========================================
    // AUTHORIZATION & LIFECYCLE
    // ========================================

    /// @notice Payer authorizes the mandate
    function authorize() external onlyPayer {
        require(mandate.status == MandateStatus.PENDING, "Mandate: Not pending");
        require(block.timestamp >= mandate.startDate, "Mandate: Start date not reached");

        mandate.status = MandateStatus.ACTIVE;
        mandate.activatedAt = block.timestamp;
        mandate.authorizedBy = msg.sender;
        mandate.authorizedAt = block.timestamp;
        mandate.updatedAt = block.timestamp;

        emit MandateAuthorized(msg.sender, block.timestamp);
    }

    /// @notice Payer suspends the mandate temporarily
    function suspend() external onlyPayer onlyActive {
        mandate.status = MandateStatus.SUSPENDED;
        mandate.updatedAt = block.timestamp;
        emit MandateSuspended(msg.sender, block.timestamp);
    }

    /// @notice Payer reactivates a suspended mandate
    function reactivate() external onlyPayer {
        require(mandate.status == MandateStatus.SUSPENDED, "Mandate: Not suspended");
        mandate.status = MandateStatus.ACTIVE;
        mandate.updatedAt = block.timestamp;
        emit MandateReactivated(msg.sender, block.timestamp);
    }

    /// @notice Payer or payee cancels the mandate permanently
    function cancel() external {
        require(
            msg.sender == mandate.payer || msg.sender == mandate.payee,
            "Mandate: Only payer or payee"
        );
        require(mandate.status != MandateStatus.CANCELLED, "Mandate: Already cancelled");

        mandate.status = MandateStatus.CANCELLED;
        mandate.updatedAt = block.timestamp;
        emit MandateCancelled(msg.sender, block.timestamp);
    }

    // ========================================
    // AMENDMENTS
    // ========================================

    /// @notice Amend mandate (called by payee)
    /// @dev Re-authorization required if maxAmount increases or new currencies added
    function amendMandate(
        uint256 newCollectionAmount,
        uint256 newMaxAmount,
        address[] calldata newAllowedCurrencies,
        uint256 newEndDate,
        uint8 newPaymentDay,
        uint8 newPeriodUnit,
        PeriodType newPeriodType,
        string calldata amendmentReason
    ) external onlyPayee returns (bool requiresReauth) {
        require(
            mandate.status == MandateStatus.ACTIVE || mandate.status == MandateStatus.PENDING,
            "Mandate: Cannot amend"
        );
        require(newMaxAmount >= newCollectionAmount, "Mandate: Max < collection");
        require(newAllowedCurrencies.length > 0, "Mandate: No currencies");

        // Check if re-authorization required
        requiresReauth = false;

        // Max amount increase → requires re-auth
        if (newMaxAmount > mandate.maxAmount) {
            requiresReauth = true;
        }

        // New currency added → requires re-auth
        for (uint i = 0; i < newAllowedCurrencies.length; i++) {
            if (!allowsCurrency[newAllowedCurrencies[i]]) {
                requiresReauth = true;
                break;
            }
        }

        // Store old version in history
        _storeVersion(amendmentReason, msg.sender);

        // Clear old currency lookup
        for (uint i = 0; i < mandate.allowedCurrencies.length; i++) {
            allowsCurrency[mandate.allowedCurrencies[i]] = false;
        }

        // Apply amendments
        mandate.collectionAmount = newCollectionAmount;
        mandate.maxAmount = newMaxAmount;
        mandate.allowedCurrencies = newAllowedCurrencies;
        mandate.endDate = newEndDate;
        mandate.paymentDay = newPaymentDay;
        mandate.periodUnit = newPeriodUnit;
        mandate.periodType = newPeriodType;
        mandate.version++;
        mandate.updatedAt = block.timestamp;

        // Setup new currency lookup
        for (uint i = 0; i < newAllowedCurrencies.length; i++) {
            allowsCurrency[newAllowedCurrencies[i]] = true;
        }

        // If re-auth required and mandate is active, set to pending
        if (requiresReauth && mandate.status == MandateStatus.ACTIVE) {
            mandate.status = MandateStatus.PENDING;
            mandate.authorizedBy = address(0);
            mandate.authorizedAt = 0;
        }

        emit MandateAmended(mandate.version, requiresReauth, amendmentReason, block.timestamp);

        return requiresReauth;
    }

    // ========================================
    // PAYMENT VALIDATION
    // ========================================

    /// @notice Validate if a payment can be executed (called by PaymentQueue)
    /// @dev Payment execution happens in PaymentQueue with multi-currency logic
    function validatePayment(uint256 amount, uint256 actionDate)
        external
        onlyRegistry
        onlyActive
        returns (bool)
    {
        require(amount > 0, "Mandate: Zero amount");
        require(amount <= mandate.maxAmount, "Mandate: Exceeds max amount");

        // Check end date
        if (mandate.endDate > 0) {
            require(block.timestamp <= mandate.endDate, "Mandate: Expired");
        }

        // Validate action date matches schedule
        require(isValidActionDate(actionDate), "Mandate: Invalid action date");

        emit PaymentValidated(amount, block.timestamp, msg.sender);
        return true;
    }

    /// @notice Record successful payment (called by PaymentQueue after execution)
    function recordPayment(uint256 amount) external onlyRegistry {
        totalCollected += amount;
        lastPaymentDate = block.timestamp;
    }

    // ========================================
    // VALIDATION HELPERS
    // ========================================

    /// @notice Check if action date is valid for this mandate's schedule
    function isValidActionDate(uint256 actionDate) public view returns (bool) {
        // Check basic date range
        if (actionDate < mandate.startDate || actionDate > mandate.endDate) {
            return false;
        }

        if (mandate.mandateType == MandateType.ONCE_OFF) {
            // For once-off, must match exactly
            return _isSameDay(actionDate, mandate.onceOffPaymentDate);
        }

        // For recurring, check if it's a valid collection day
        return _isValidRecurringDate(actionDate);
    }

    /// @notice Check if mandate allows a specific currency
    function isCurrencyAllowed(address currency) external view returns (bool) {
        return allowsCurrency[currency];
    }

    /// @notice Get all allowed currencies
    function getAllowedCurrencies() external view returns (address[] memory) {
        return mandate.allowedCurrencies;
    }

    // ========================================
    // INTERNAL HELPERS
    // ========================================

    /// @notice Store version in history
    function _storeVersion(string memory reason, address amendedBy) internal {
        mandateHistory.push(MandateVersion({
            version: mandate.version,
            effectiveFrom: block.timestamp,
            maxAmount: mandate.maxAmount,
            collectionAmount: mandate.collectionAmount,
            allowedCurrencies: mandate.allowedCurrencies,
            paymentDay: mandate.paymentDay,
            periodUnit: mandate.periodUnit,
            periodType: mandate.periodType,
            endDate: mandate.endDate,
            amendmentReason: reason,
            amendedBy: amendedBy
        }));
    }

    /// @notice Check if two timestamps are on the same day
    function _isSameDay(uint256 a, uint256 b) internal pure returns (bool) {
        return a / 1 days == b / 1 days;
    }

    /// @notice Check if action date is valid for recurring schedule
    function _isValidRecurringDate(uint256 actionDate) internal view returns (bool) {
        // Check first payment date
        if (mandate.firstPaymentDate > 0 && _isSameDay(actionDate, mandate.firstPaymentDate)) {
            return true;
        }

        // Calculate if actionDate falls on a valid payment day
        // This is a simplified check - production should use proper date library
        if (mandate.periodType == PeriodType.MONTH) {
            // For monthly, check if day of month matches
            uint256 dayOfMonth = ((actionDate / 1 days) % 30) + 1;
            return dayOfMonth == mandate.paymentDay;
        } else if (mandate.periodType == PeriodType.WEEK) {
            // For weekly, check if day of week matches
            uint256 dayOfWeek = ((actionDate / 1 days) % 7) + 1;
            return dayOfWeek == mandate.paymentDay;
        } else if (mandate.periodType == PeriodType.DAY) {
            // For daily, check if enough days have passed
            if (lastPaymentDate == 0) return true;
            return actionDate >= lastPaymentDate + (mandate.periodUnit * 1 days);
        } else if (mandate.periodType == PeriodType.YEAR) {
            // For yearly, check if same day of year
            uint256 dayOfYear = ((actionDate / 1 days) % 365) + 1;
            return dayOfYear == mandate.paymentDay;
        }

        return false;
    }

    // ========================================
    // VIEW FUNCTIONS
    // ========================================

    /// @notice Get mandate details
    function getMandateDetails() external view returns (MandateDetails memory) {
        return mandate;
    }

    /// @notice Get mandate version history
    function getMandateHistory() external view returns (MandateVersion[] memory) {
        return mandateHistory;
    }

    /// @notice Get specific version from history
    function getVersion(uint256 versionNumber) external view returns (MandateVersion memory) {
        require(versionNumber > 0 && versionNumber <= mandateHistory.length, "Invalid version");
        return mandateHistory[versionNumber - 1];
    }

    /// @notice Check if mandate is currently active
    function isActive() external view returns (bool) {
        return mandate.status == MandateStatus.ACTIVE;
    }

    /// @notice Check if payment can be executed now
    function canExecutePayment(uint256 amount, uint256 actionDate) external view returns (bool) {
        if (mandate.status != MandateStatus.ACTIVE) return false;
        if (amount > mandate.maxAmount) return false;
        if (mandate.endDate > 0 && block.timestamp > mandate.endDate) return false;
        if (!isValidActionDate(actionDate)) return false;
        return true;
    }
}
