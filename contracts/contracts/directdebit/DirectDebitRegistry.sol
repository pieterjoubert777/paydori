// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./DirectDebitMandate.sol";
import "./PayeeRegistry.sol";
import "./IPayerRegistry.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/// @title DirectDebitRegistry
/// @notice Factory contract for creating and tracking direct debit mandates
/// @dev Creates DirectDebitMandate instances and tracks them by payer/payee
contract DirectDebitRegistry is Ownable {
    PayeeRegistry public payeeRegistry;
    IPayerRegistry public payerRegistry; // Optional: for payer verification

    // All mandates ever created
    address[] public allMandates;

    // Payer => all their mandates
    mapping(address => address[]) public payerMandates;

    // Payee => all mandates they're receiving from
    mapping(address => address[]) public payeeMandates;

    // Mandate reference => mandate address (for ISO 20022 lookups)
    mapping(string => address) public mandateByReference;

    event MandateCreated(
        address indexed mandate,
        address indexed payer,
        address indexed payee,
        string mandateReference,
        uint256 timestamp
    );

    constructor(address _payeeRegistry, address _payerRegistry) Ownable(msg.sender) {
        require(_payeeRegistry != address(0), "Registry: Invalid payee registry");
        // _payerRegistry can be address(0) for deployments without payer verification

        payeeRegistry = PayeeRegistry(_payeeRegistry);
        if (_payerRegistry != address(0)) {
            payerRegistry = IPayerRegistry(_payerRegistry);
        }
    }

    /// @notice Create a new direct debit mandate (multi-currency version)
    /// @param payer Payer (debtor) address - the customer who will authorize and pay
    /// @param payee Payee (creditor) address - the business receiving payment
    /// @param mandateType RECURRING or ONCE_OFF
    /// @param collectionAmount Standard collection amount
    /// @param maxAmount Maximum amount per payment
    /// @param baseCurrency Base fiat currency (e.g., "USD", "ZAR")
    /// @param allowedCurrencies Array of ERC20 token addresses
    /// @param startDate Mandate start timestamp
    /// @param endDate Mandate end timestamp
    /// @param paymentDay Day of period (1-31 for month, 1-7 for week)
    /// @param periodUnit Frequency multiplier (every X periods)
    /// @param periodType DAY, WEEK, MONTH, YEAR
    /// @param firstPaymentDate First payment date (0 if same as regular)
    /// @param firstPaymentAmount First payment amount (0 if same as collection)
    /// @param onceOffPaymentDate Payment date for once-off mandates
    /// @param txType Transaction type (TT1/TT2/TT3/TT4)
    /// @param creditorSchemeId Payee's creditor scheme ID
    /// @param mandateReference Unique mandate reference
    /// @param mac Maximum Amount Code (for TT3/TT4)
    /// @return mandate Address of the created mandate
    function createMandate(
        address payer,
        address payee,
        DirectDebitMandate.MandateType mandateType,
        uint256 collectionAmount,
        uint256 maxAmount,
        string memory baseCurrency,
        address[] memory allowedCurrencies,
        uint256 startDate,
        uint256 endDate,
        uint8 paymentDay,
        uint8 periodUnit,
        DirectDebitMandate.PeriodType periodType,
        uint256 firstPaymentDate,
        uint256 firstPaymentAmount,
        uint256 onceOffPaymentDate,
        DirectDebitMandate.TransactionType txType,
        string memory creditorSchemeId,
        string memory mandateReference,
        string memory mac
    ) public returns (address mandate) {
        // Validate that msg.sender (the caller) is a verified payee
        // Only verified payees should be able to create mandates for payers
        require(payeeRegistry.isVerifiedPayee(msg.sender), "Registry: Only verified payees can create mandates");

        // Validate the provided payee address matches msg.sender
        require(payee == msg.sender, "Registry: Payee address must match caller");

        // Validate payer is verified (if PayerRegistry is configured)
        if (address(payerRegistry) != address(0)) {
            require(payerRegistry.isRegisteredPayer(payer), "Registry: Payer not registered");
            require(payerRegistry.isVerifiedPayer(payer), "Registry: Payer not verified");
            require(payerRegistry.isActivePayer(payer), "Registry: Payer not active");
        }

        // Ensure unique mandate reference
        require(
            mandateByReference[mandateReference] == address(0),
            "Registry: Reference exists"
        );

        // Create new mandate
        mandate = address(new DirectDebitMandate(
            payer,           // payer (the customer who will authorize)
            payee,
            mandateType,
            collectionAmount,
            maxAmount,
            baseCurrency,
            allowedCurrencies,
            startDate,
            endDate,
            paymentDay,
            periodUnit,
            periodType,
            firstPaymentDate,
            firstPaymentAmount,
            onceOffPaymentDate,
            txType,
            creditorSchemeId,
            mandateReference,
            mac
        ));

        // Track the mandate
        allMandates.push(mandate);
        payerMandates[payer].push(mandate);
        payeeMandates[payee].push(mandate);
        mandateByReference[mandateReference] = mandate;

        emit MandateCreated(mandate, payer, payee, mandateReference, block.timestamp);
    }

    /// @notice Create mandate - simplified version for single currency recurring
    /// @dev Helper function for common use case
    function createRecurringMandate(
        address payer,
        address payee,
        uint256 collectionAmount,
        uint256 maxAmount,
        string memory baseCurrency,
        address[] memory allowedCurrencies,
        uint256 startDate,
        uint256 endDate,
        uint8 paymentDay,
        uint8 periodUnit,
        DirectDebitMandate.PeriodType periodType,
        string memory creditorSchemeId,
        string memory mandateReference
    ) external returns (address mandate) {
        return createMandate(
            payer,
            payee,
            DirectDebitMandate.MandateType.RECURRING,
            collectionAmount,
            maxAmount,
            baseCurrency,
            allowedCurrencies,
            startDate,
            endDate,
            paymentDay,
            periodUnit,
            periodType,
            0,  // firstPaymentDate
            0,  // firstPaymentAmount
            0,  // onceOffPaymentDate
            DirectDebitMandate.TransactionType.TT2_RecurringFixed,
            creditorSchemeId,
            mandateReference,
            ""  // mac
        );
    }

    /// @notice Create mandate - simplified version for once-off payment
    /// @dev Helper function for common use case
    function createOnceOffMandate(
        address payer,
        address payee,
        uint256 amount,
        string memory baseCurrency,
        address[] memory allowedCurrencies,
        uint256 startDate,
        uint256 endDate,
        uint256 onceOffPaymentDate,
        string memory creditorSchemeId,
        string memory mandateReference
    ) external returns (address mandate) {
        return createMandate(
            payer,
            payee,
            DirectDebitMandate.MandateType.ONCE_OFF,
            amount,
            amount,
            baseCurrency,
            allowedCurrencies,
            startDate,
            endDate,
            0,  // paymentDay
            0,  // periodUnit
            DirectDebitMandate.PeriodType.DAY,
            0,  // firstPaymentDate
            0,  // firstPaymentAmount
            onceOffPaymentDate,
            DirectDebitMandate.TransactionType.TT1_SinglePayment,
            creditorSchemeId,
            mandateReference,
            ""  // mac
        );
    }

    /// @notice Get total number of mandates created
    function getAllMandatesCount() external view returns (uint256) {
        return allMandates.length;
    }

    /// @notice Get all mandates (paginated)
    /// @param offset Start index
    /// @param limit Number of results
    function getAllMandates(uint256 offset, uint256 limit)
        external
        view
        returns (address[] memory)
    {
        require(offset < allMandates.length, "Registry: Offset out of bounds");

        uint256 end = offset + limit;
        if (end > allMandates.length) {
            end = allMandates.length;
        }

        uint256 resultLength = end - offset;
        address[] memory result = new address[](resultLength);

        for (uint256 i = 0; i < resultLength; i++) {
            result[i] = allMandates[offset + i];
        }

        return result;
    }

    /// @notice Get all mandates for a payer
    /// @param payer Payer address
    function getPayerMandates(address payer) external view returns (address[] memory) {
        return payerMandates[payer];
    }

    /// @notice Get number of mandates for a payer
    function getPayerMandatesCount(address payer) external view returns (uint256) {
        return payerMandates[payer].length;
    }

    /// @notice Get all mandates for a payee
    /// @param payee Payee address
    function getPayeeMandates(address payee) external view returns (address[] memory) {
        return payeeMandates[payee];
    }

    /// @notice Get number of mandates for a payee
    function getPayeeMandatesCount(address payee) external view returns (uint256) {
        return payeeMandates[payee].length;
    }

    /// @notice Get mandate by reference (for ISO 20022 integration)
    /// @param mandateRef Mandate reference string
    function getMandateByReference(string memory mandateRef) external view returns (address) {
        return mandateByReference[mandateRef];
    }

    /// @notice Validate payment on a mandate (called by PaymentRequestQueue)
    /// @param mandateAddress Address of the mandate
    /// @param amount Payment amount (in base currency)
    /// @param actionDate Payment action date
    /// @return success Whether payment is valid
    function validatePaymentOnMandate(
        address mandateAddress,
        uint256 amount,
        uint256 actionDate
    ) external returns (bool success) {
        DirectDebitMandate mandate = DirectDebitMandate(mandateAddress);
        return mandate.validatePayment(amount, actionDate);
    }

    /// @notice Record successful payment on a mandate (called by PaymentRequestQueue)
    /// @param mandateAddress Address of the mandate
    /// @param amount Payment amount (in base currency)
    function recordPaymentOnMandate(address mandateAddress, uint256 amount) external {
        DirectDebitMandate mandate = DirectDebitMandate(mandateAddress);
        mandate.recordPayment(amount);
    }

    /// @notice Check if mandate allows a specific currency
    /// @param mandateAddress Address of the mandate
    /// @param currency Token address to check
    /// @return bool True if currency is allowed
    function allowsCurrency(address mandateAddress, address currency)
        external
        view
        returns (bool)
    {
        DirectDebitMandate mandate = DirectDebitMandate(mandateAddress);
        return mandate.isCurrencyAllowed(currency);
    }

    /// @notice Get all allowed currencies for a mandate
    /// @param mandateAddress Address of the mandate
    /// @return currencies Array of allowed currency addresses
    function getAllowedCurrencies(address mandateAddress)
        external
        view
        returns (address[] memory currencies)
    {
        DirectDebitMandate mandate = DirectDebitMandate(mandateAddress);
        return mandate.getAllowedCurrencies();
    }

    // ========================================
    // ADMINISTRATIVE FUNCTIONS
    // ========================================

    /// @notice Set or update the PayerRegistry address
    /// @param _payerRegistry Address of the PayerRegistry contract (can be address(0) to disable)
    function setPayerRegistry(address _payerRegistry) external onlyOwner {
        payerRegistry = IPayerRegistry(_payerRegistry);
        emit PayerRegistryUpdated(_payerRegistry);
    }

    /// @notice Event emitted when PayerRegistry is updated
    event PayerRegistryUpdated(address indexed newPayerRegistry);
}
