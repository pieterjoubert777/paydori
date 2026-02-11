// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";

/// @title PayeeRegistry
/// @notice Registry for verified payees (creditors) with multi-currency support
/// @dev Uses role-based access control for payee verification
contract PayeeRegistry is AccessControl {
    bytes32 public constant VERIFIER_ROLE = keccak256("VERIFIER_ROLE");

    struct PayeeDetails {
        string legalName;               // Business/legal name
        string businessNumber;          // Tax ID or registration number
        string creditorSchemeId;        // SEPA creditor scheme ID or SA equivalent
        string contactEmail;            // Contact email address
        address[] acceptedCurrencies;   // Array of ERC20 tokens accepted
        bool isVerified;                // KYC verification status
        bool isActive;                  // Active status (can be deactivated)
        uint256 registeredAt;           // Registration timestamp
        uint256 verifiedAt;             // Verification timestamp
        uint256 updatedAt;              // Last update timestamp
    }

    // Payee address => PayeeDetails
    mapping(address => PayeeDetails) public payees;

    // Payee => Currency => Accepted (for quick lookups)
    mapping(address => mapping(address => bool)) public payeeAcceptsCurrency;

    // Track all registered payees
    address[] public allPayees;

    // ========================================
    // EVENTS
    // ========================================

    event PayeeRegistered(
        address indexed payee,
        string legalName,
        string businessNumber,
        uint256 currencyCount,
        uint256 timestamp
    );

    event PayeeVerified(
        address indexed payee,
        address indexed verifier,
        uint256 timestamp
    );

    event PayeeRevoked(
        address indexed payee,
        address indexed revoker,
        uint256 timestamp
    );

    event PayeeDeactivated(
        address indexed payee,
        address indexed actor,
        uint256 timestamp
    );

    event PayeeReactivated(
        address indexed payee,
        address indexed actor,
        uint256 timestamp
    );

    event CurrencyAdded(
        address indexed payee,
        address indexed currency,
        uint256 timestamp
    );

    event CurrencyRemoved(
        address indexed payee,
        address indexed currency,
        uint256 timestamp
    );

    event PayeeDetailsUpdated(
        address indexed payee,
        string field,
        uint256 timestamp
    );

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
    // REGISTRATION
    // ========================================

    /// @notice Register as a payee (creditor) with multi-currency support
    /// @param legalName Business or legal name
    /// @param businessNumber Tax ID or business registration number
    /// @param creditorSchemeId SEPA creditor scheme ID or equivalent
    /// @param contactEmail Contact email address
    /// @param acceptedCurrencies Array of ERC20 token addresses this payee accepts
    function registerPayee(
        string memory legalName,
        string memory businessNumber,
        string memory creditorSchemeId,
        string memory contactEmail,
        address[] memory acceptedCurrencies
    ) external {
        require(bytes(legalName).length > 0, "PayeeRegistry: Legal name required");
        require(bytes(businessNumber).length > 0, "PayeeRegistry: Business number required");
        require(bytes(contactEmail).length > 0, "PayeeRegistry: Email required");
        require(acceptedCurrencies.length > 0, "PayeeRegistry: At least one currency required");
        require(payees[msg.sender].registeredAt == 0, "PayeeRegistry: Already registered");

        // Validate currencies (no duplicates, no zero addresses)
        for (uint256 i = 0; i < acceptedCurrencies.length; i++) {
            require(acceptedCurrencies[i] != address(0), "PayeeRegistry: Invalid currency");
            require(!payeeAcceptsCurrency[msg.sender][acceptedCurrencies[i]], "PayeeRegistry: Duplicate currency");
            payeeAcceptsCurrency[msg.sender][acceptedCurrencies[i]] = true;
        }

        payees[msg.sender] = PayeeDetails({
            legalName: legalName,
            businessNumber: businessNumber,
            creditorSchemeId: creditorSchemeId,
            contactEmail: contactEmail,
            acceptedCurrencies: acceptedCurrencies,
            isVerified: false,
            isActive: true,
            registeredAt: block.timestamp,
            verifiedAt: 0,
            updatedAt: block.timestamp
        });

        allPayees.push(msg.sender);

        emit PayeeRegistered(
            msg.sender,
            legalName,
            businessNumber,
            acceptedCurrencies.length,
            block.timestamp
        );
    }

    // ========================================
    // VERIFICATION & STATUS MANAGEMENT
    // ========================================

    /// @notice Verify a registered payee (admin/verifier only)
    /// @param payee Address of the payee to verify
    function verifyPayee(address payee) external onlyRole(VERIFIER_ROLE) {
        require(payees[payee].registeredAt > 0, "PayeeRegistry: Not registered");
        require(!payees[payee].isVerified, "PayeeRegistry: Already verified");

        payees[payee].isVerified = true;
        payees[payee].verifiedAt = block.timestamp;
        payees[payee].updatedAt = block.timestamp;

        emit PayeeVerified(payee, msg.sender, block.timestamp);
    }

    /// @notice Revoke verification from a payee (admin/verifier only)
    /// @param payee Address of the payee to revoke
    function revokePayee(address payee) external onlyRole(VERIFIER_ROLE) {
        require(payees[payee].registeredAt > 0, "PayeeRegistry: Not registered");
        require(payees[payee].isVerified, "PayeeRegistry: Not verified");

        payees[payee].isVerified = false;
        payees[payee].verifiedAt = 0;
        payees[payee].updatedAt = block.timestamp;

        emit PayeeRevoked(payee, msg.sender, block.timestamp);
    }

    /// @notice Deactivate a payee account (admin only)
    /// @param payee Address of the payee to deactivate
    function deactivatePayee(address payee) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(payees[payee].registeredAt > 0, "PayeeRegistry: Not registered");
        require(payees[payee].isActive, "PayeeRegistry: Already inactive");

        payees[payee].isActive = false;
        payees[payee].updatedAt = block.timestamp;

        emit PayeeDeactivated(payee, msg.sender, block.timestamp);
    }

    /// @notice Reactivate a payee account (admin only)
    /// @param payee Address of the payee to reactivate
    function reactivatePayee(address payee) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(payees[payee].registeredAt > 0, "PayeeRegistry: Not registered");
        require(!payees[payee].isActive, "PayeeRegistry: Already active");

        payees[payee].isActive = true;
        payees[payee].updatedAt = block.timestamp;

        emit PayeeReactivated(payee, msg.sender, block.timestamp);
    }

    // ========================================
    // CURRENCY MANAGEMENT
    // ========================================

    /// @notice Add an accepted currency
    /// @param currency ERC20 token address to add
    function addAcceptedCurrency(address currency) external {
        require(payees[msg.sender].registeredAt > 0, "PayeeRegistry: Not registered");
        require(payees[msg.sender].isActive, "PayeeRegistry: Not active");
        require(currency != address(0), "PayeeRegistry: Invalid currency");
        require(!payeeAcceptsCurrency[msg.sender][currency], "PayeeRegistry: Already accepted");

        payees[msg.sender].acceptedCurrencies.push(currency);
        payeeAcceptsCurrency[msg.sender][currency] = true;
        payees[msg.sender].updatedAt = block.timestamp;

        emit CurrencyAdded(msg.sender, currency, block.timestamp);
    }

    /// @notice Remove an accepted currency
    /// @param currency ERC20 token address to remove
    function removeAcceptedCurrency(address currency) external {
        require(payees[msg.sender].registeredAt > 0, "PayeeRegistry: Not registered");
        require(payees[msg.sender].isActive, "PayeeRegistry: Not active");
        require(payeeAcceptsCurrency[msg.sender][currency], "PayeeRegistry: Not accepted");
        require(payees[msg.sender].acceptedCurrencies.length > 1, "PayeeRegistry: Need at least one currency");

        // Remove from mapping
        payeeAcceptsCurrency[msg.sender][currency] = false;

        // Remove from array
        _removeFromArray(payees[msg.sender].acceptedCurrencies, currency);

        payees[msg.sender].updatedAt = block.timestamp;

        emit CurrencyRemoved(msg.sender, currency, block.timestamp);
    }

    /// @notice Batch add multiple currencies
    /// @param currencies Array of ERC20 token addresses to add
    function batchAddCurrencies(address[] memory currencies) external {
        require(payees[msg.sender].registeredAt > 0, "PayeeRegistry: Not registered");
        require(payees[msg.sender].isActive, "PayeeRegistry: Not active");
        require(currencies.length > 0, "PayeeRegistry: Empty array");

        for (uint256 i = 0; i < currencies.length; i++) {
            address currency = currencies[i];
            require(currency != address(0), "PayeeRegistry: Invalid currency");

            if (!payeeAcceptsCurrency[msg.sender][currency]) {
                payees[msg.sender].acceptedCurrencies.push(currency);
                payeeAcceptsCurrency[msg.sender][currency] = true;
                emit CurrencyAdded(msg.sender, currency, block.timestamp);
            }
        }

        payees[msg.sender].updatedAt = block.timestamp;
    }

    // ========================================
    // PROFILE UPDATE
    // ========================================

    /// @notice Update contact email
    /// @param newEmail New email address
    function updateContactEmail(string memory newEmail) external {
        require(payees[msg.sender].registeredAt > 0, "PayeeRegistry: Not registered");
        require(bytes(newEmail).length > 0, "PayeeRegistry: Email required");

        payees[msg.sender].contactEmail = newEmail;
        payees[msg.sender].updatedAt = block.timestamp;

        emit PayeeDetailsUpdated(msg.sender, "contactEmail", block.timestamp);
    }

    /// @notice Update legal name
    /// @param newLegalName New legal name
    function updateLegalName(string memory newLegalName) external {
        require(payees[msg.sender].registeredAt > 0, "PayeeRegistry: Not registered");
        require(bytes(newLegalName).length > 0, "PayeeRegistry: Legal name required");

        payees[msg.sender].legalName = newLegalName;
        payees[msg.sender].updatedAt = block.timestamp;

        emit PayeeDetailsUpdated(msg.sender, "legalName", block.timestamp);
    }

    // ========================================
    // VIEW FUNCTIONS
    // ========================================

    /// @notice Check if a payee is verified
    /// @param payee Address to check
    /// @return bool True if payee is verified
    function isVerifiedPayee(address payee) external view returns (bool) {
        return payees[payee].isVerified;
    }

    /// @notice Check if a payee is active
    /// @param payee Address to check
    /// @return bool True if payee is active
    function isActivePayee(address payee) external view returns (bool) {
        return payees[payee].isActive;
    }

    /// @notice Check if a payee accepts a specific currency
    /// @param payee Payee address
    /// @param currency ERC20 token address
    /// @return bool True if payee accepts this currency
    function acceptsCurrency(address payee, address currency) external view returns (bool) {
        return payeeAcceptsCurrency[payee][currency];
    }

    /// @notice Get all accepted currencies for a payee
    /// @param payee Payee address
    /// @return address[] Array of accepted currency addresses
    function getAcceptedCurrencies(address payee) external view returns (address[] memory) {
        return payees[payee].acceptedCurrencies;
    }

    /// @notice Get payee details
    /// @param payee Address to query
    /// @return PayeeDetails struct with all payee information
    function getPayeeDetails(address payee) external view returns (PayeeDetails memory) {
        return payees[payee];
    }

    /// @notice Get total number of registered payees
    /// @return uint256 Total count
    function getAllPayeesCount() external view returns (uint256) {
        return allPayees.length;
    }

    /// @notice Get all registered payees (paginated)
    /// @param offset Start index
    /// @param limit Number of results
    /// @return address[] Array of payee addresses
    function getAllPayees(uint256 offset, uint256 limit)
        external
        view
        returns (address[] memory)
    {
        require(offset < allPayees.length, "PayeeRegistry: Offset out of bounds");

        uint256 end = offset + limit;
        if (end > allPayees.length) {
            end = allPayees.length;
        }

        uint256 resultLength = end - offset;
        address[] memory result = new address[](resultLength);

        for (uint256 i = 0; i < resultLength; i++) {
            result[i] = allPayees[offset + i];
        }

        return result;
    }

    /// @notice Get verified payees only (paginated)
    /// @param offset Start index
    /// @param limit Number of results
    /// @return address[] Array of verified payee addresses
    function getVerifiedPayees(uint256 offset, uint256 limit)
        external
        view
        returns (address[] memory)
    {
        // Count verified payees
        uint256 verifiedCount = 0;
        for (uint256 i = 0; i < allPayees.length; i++) {
            if (payees[allPayees[i]].isVerified) {
                verifiedCount++;
            }
        }

        require(offset < verifiedCount, "PayeeRegistry: Offset out of bounds");

        uint256 end = offset + limit;
        if (end > verifiedCount) {
            end = verifiedCount;
        }

        uint256 resultLength = end - offset;
        address[] memory result = new address[](resultLength);

        uint256 currentIndex = 0;
        uint256 resultIndex = 0;

        for (uint256 i = 0; i < allPayees.length && resultIndex < resultLength; i++) {
            if (payees[allPayees[i]].isVerified) {
                if (currentIndex >= offset) {
                    result[resultIndex] = allPayees[i];
                    resultIndex++;
                }
                currentIndex++;
            }
        }

        return result;
    }

    /// @notice Get count of verified payees
    /// @return uint256 Count of verified payees
    function getVerifiedPayeesCount() external view returns (uint256) {
        uint256 count = 0;
        for (uint256 i = 0; i < allPayees.length; i++) {
            if (payees[allPayees[i]].isVerified) {
                count++;
            }
        }
        return count;
    }

    // ========================================
    // INTERNAL HELPERS
    // ========================================

    /// @notice Remove an address from an array
    /// @param array Storage array to modify
    /// @param value Address to remove
    function _removeFromArray(address[] storage array, address value) internal {
        for (uint256 i = 0; i < array.length; i++) {
            if (array[i] == value) {
                // Move last element to this position
                array[i] = array[array.length - 1];
                // Remove last element
                array.pop();
                break;
            }
        }
    }
}
