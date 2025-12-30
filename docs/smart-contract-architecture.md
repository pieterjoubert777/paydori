# Smart Contract Architecture

## Overview

This document defines the smart contract architecture for the Crypto Debit Order system. The design prioritizes simplicity, gas efficiency, and multi-chain compatibility.

---

## Contract Overview

| Contract | Purpose | Key Functions |
|----------|---------|---------------|
| `PayerRegistry` | Payer registration | register, update, getDetails |
| `PayeeRegistry` | Payee registration + accepted currencies | register, update, addCurrency |
| `MandateRegistry` | Mandate lifecycle | create, authorize, amend, suspend, cancel |
| `PaymentQueue` | Payment processing | submit, execute, batchSubmit |
| `PriceOracle` | Exchange rate feeds | getRate, getSupportedPairs |

---

## Data Structures

### Payer

```solidity
struct Payer {
    address walletAddress;
    string name;                    // Optional display name
    bool isRegistered;
    uint256 registeredAt;
    uint256 updatedAt;
}

mapping(address => Payer) public payers;
```

### Payee

```solidity
struct Payee {
    address walletAddress;          // Receiving wallet
    string businessName;
    string businessId;              // Registration number
    string contactEmail;
    address[] acceptedCurrencies;   // Token addresses (ERC20)
    bool isVerified;                // Optional KYC verification
    bool isActive;
    uint256 registeredAt;
    uint256 updatedAt;
}

mapping(address => Payee) public payees;
mapping(address => bool) public isAcceptedCurrency; // Quick lookup
```

### Mandate

```solidity
struct Mandate {
    bytes32 mandateId;              // Unique identifier
    address payer;
    address payee;
    
    // Dates
    uint256 startDate;
    uint256 endDate;
    
    // Type
    MandateType mandateType;        // RECURRING or ONCE_OFF
    
    // Amounts (in base fiat currency, stored as smallest unit × 10^8)
    uint256 collectionAmount;       // Standard collection amount
    uint256 maxAmount;              // Maximum allowed per collection
    string baseCurrency;            // Fiat reference (e.g., "USD", "ZAR")
    
    // Allowed payment currencies
    address[] allowedCurrencies;    // ERC20 token addresses
    
    // Recurring schedule (only for RECURRING type)
    uint8 paymentDay;               // Day of period (1-31 for month, 1-7 for week)
    uint8 periodUnit;               // Frequency multiplier (1, 2, 3, etc.)
    PeriodType periodType;          // DAY, WEEK, MONTH, YEAR
    
    // First payment (optional, can differ from regular)
    uint256 firstPaymentDate;
    uint256 firstPaymentAmount;
    
    // Once-off (only for ONCE_OFF type)
    uint256 onceOffPaymentDate;
    
    // Status
    MandateStatus status;
    
    // Versioning
    uint256 version;
    uint256 createdAt;
    uint256 updatedAt;
    address authorizedBy;           // Payer's signature confirmation
    uint256 authorizedAt;
}

// Version history for amendments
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

mapping(bytes32 => Mandate) public mandates;
mapping(bytes32 => MandateVersion[]) public mandateHistory;
mapping(address => bytes32[]) public payerMandates;
mapping(address => bytes32[]) public payeeMandates;
```

### Payment Request

```solidity
struct PaymentRequest {
    bytes32 requestId;              // Unique identifier
    bytes32 mandateId;              // Reference to mandate
    uint256 mandateVersion;         // Version at time of request
    
    // Amount
    uint256 requestedAmount;        // In base fiat currency
    
    // Scheduling
    uint256 actionDate;             // When to execute
    
    // Execution details (populated after execution)
    address executedCurrency;       // Which crypto was used
    uint256 executedAmount;         // Actual crypto amount paid
    uint256 exchangeRate;           // Rate used (base → crypto)
    
    // Status
    PaymentStatus status;
    string failureReason;           // If failed
    
    // Timestamps
    uint256 submittedAt;
    uint256 executedAt;
    
    // Metadata
    string reference;               // Payee's reference (invoice #, etc.)
}

mapping(bytes32 => PaymentRequest) public payments;
mapping(bytes32 => bytes32[]) public mandatePayments;  // mandate → payments
bytes32[] public paymentQueue;                         // Pending payments
```

---

## Enums

```solidity
enum MandateType {
    RECURRING,
    ONCE_OFF
}

enum MandateStatus {
    PENDING,        // Created, awaiting payer authorization
    ACTIVE,         // Authorized and active
    SUSPENDED,      // Temporarily paused (by payer or payee)
    CANCELLED       // Permanently cancelled
}

enum PeriodType {
    DAY,
    WEEK,
    MONTH,
    YEAR
}

enum PaymentStatus {
    QUEUED,         // Waiting for action date
    PROCESSING,     // Currently being executed
    COMPLETED,      // Successfully executed
    FAILED          // Failed (insufficient funds in all currencies)
}
```

---

## Contract: PayerRegistry

### Purpose
Register and manage payers who can authorize mandates.

### Functions

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract PayerRegistry {
    
    // Events
    event PayerRegistered(address indexed payer, uint256 timestamp);
    event PayerUpdated(address indexed payer, uint256 timestamp);
    
    // Register as a payer
    function register(string calldata name) external {
        require(!payers[msg.sender].isRegistered, "Already registered");
        
        payers[msg.sender] = Payer({
            walletAddress: msg.sender,
            name: name,
            isRegistered: true,
            registeredAt: block.timestamp,
            updatedAt: block.timestamp
        });
        
        emit PayerRegistered(msg.sender, block.timestamp);
    }
    
    // Update payer details
    function updateName(string calldata name) external {
        require(payers[msg.sender].isRegistered, "Not registered");
        
        payers[msg.sender].name = name;
        payers[msg.sender].updatedAt = block.timestamp;
        
        emit PayerUpdated(msg.sender, block.timestamp);
    }
    
    // View functions
    function getPayer(address payer) external view returns (Payer memory) {
        return payers[payer];
    }
    
    function isRegisteredPayer(address payer) external view returns (bool) {
        return payers[payer].isRegistered;
    }
}
```

---

## Contract: PayeeRegistry

### Purpose
Register payees with their accepted currencies and business details.

### Functions

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";

contract PayeeRegistry is Ownable {
    
    // Events
    event PayeeRegistered(address indexed payee, uint256 timestamp);
    event PayeeUpdated(address indexed payee, uint256 timestamp);
    event CurrencyAdded(address indexed payee, address currency);
    event CurrencyRemoved(address indexed payee, address currency);
    event PayeeVerified(address indexed payee, address verifier);
    
    // Register as a payee
    function register(
        string calldata businessName,
        string calldata businessId,
        string calldata contactEmail,
        address[] calldata acceptedCurrencies
    ) external {
        require(!payees[msg.sender].isActive, "Already registered");
        require(acceptedCurrencies.length > 0, "Need at least one currency");
        
        payees[msg.sender] = Payee({
            walletAddress: msg.sender,
            businessName: businessName,
            businessId: businessId,
            contactEmail: contactEmail,
            acceptedCurrencies: acceptedCurrencies,
            isVerified: false,
            isActive: true,
            registeredAt: block.timestamp,
            updatedAt: block.timestamp
        });
        
        // Update quick lookup
        for (uint i = 0; i < acceptedCurrencies.length; i++) {
            payeeAcceptsCurrency[msg.sender][acceptedCurrencies[i]] = true;
        }
        
        emit PayeeRegistered(msg.sender, block.timestamp);
    }
    
    // Add accepted currency
    function addAcceptedCurrency(address currency) external {
        require(payees[msg.sender].isActive, "Not registered");
        require(!payeeAcceptsCurrency[msg.sender][currency], "Already accepted");
        
        payees[msg.sender].acceptedCurrencies.push(currency);
        payeeAcceptsCurrency[msg.sender][currency] = true;
        payees[msg.sender].updatedAt = block.timestamp;
        
        emit CurrencyAdded(msg.sender, currency);
    }
    
    // Remove accepted currency
    function removeAcceptedCurrency(address currency) external {
        require(payees[msg.sender].isActive, "Not registered");
        require(payeeAcceptsCurrency[msg.sender][currency], "Not accepted");
        require(payees[msg.sender].acceptedCurrencies.length > 1, "Need at least one");
        
        payeeAcceptsCurrency[msg.sender][currency] = false;
        _removeFromArray(payees[msg.sender].acceptedCurrencies, currency);
        payees[msg.sender].updatedAt = block.timestamp;
        
        emit CurrencyRemoved(msg.sender, currency);
    }
    
    // Admin: Verify payee (optional KYC)
    function verifyPayee(address payee) external onlyOwner {
        require(payees[payee].isActive, "Payee not registered");
        
        payees[payee].isVerified = true;
        
        emit PayeeVerified(payee, msg.sender);
    }
    
    // View functions
    function getPayee(address payee) external view returns (Payee memory) {
        return payees[payee];
    }
    
    function isRegisteredPayee(address payee) external view returns (bool) {
        return payees[payee].isActive;
    }
    
    function acceptsCurrency(address payee, address currency) external view returns (bool) {
        return payeeAcceptsCurrency[payee][currency];
    }
    
    function getAcceptedCurrencies(address payee) external view returns (address[] memory) {
        return payees[payee].acceptedCurrencies;
    }
    
    // Internal helper
    mapping(address => mapping(address => bool)) public payeeAcceptsCurrency;
    
    function _removeFromArray(address[] storage arr, address value) internal {
        for (uint i = 0; i < arr.length; i++) {
            if (arr[i] == value) {
                arr[i] = arr[arr.length - 1];
                arr.pop();
                break;
            }
        }
    }
}
```

---

## Contract: MandateRegistry

### Purpose
Create, authorize, amend, suspend, and cancel mandates.

### Re-Authorization Rules

| Amendment | Requires Re-auth |
|-----------|------------------|
| maxAmount increase | ✅ Yes |
| Adding currencies | ✅ Yes |
| maxAmount decrease | ❌ No |
| collectionAmount change | ❌ No |
| endDate change | ❌ No |
| paymentDay change | ❌ No |
| periodUnit/Type change | ❌ No |

### Key Logic

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

contract MandateRegistry is ReentrancyGuard {
    
    IPayerRegistry public payerRegistry;
    IPayeeRegistry public payeeRegistry;
    
    // Events
    event MandateCreated(bytes32 indexed mandateId, address indexed payer, address indexed payee);
    event MandateAuthorized(bytes32 indexed mandateId, address indexed payer);
    event MandateAmended(bytes32 indexed mandateId, uint256 newVersion, bool requiresReauth);
    event MandateSuspended(bytes32 indexed mandateId, address suspendedBy);
    event MandateReactivated(bytes32 indexed mandateId, address reactivatedBy);
    event MandateCancelled(bytes32 indexed mandateId, address cancelledBy);
    
    // Create mandate (called by payee)
    function createMandate(
        address payer,
        MandateType mandateType,
        uint256 collectionAmount,
        uint256 maxAmount,
        string calldata baseCurrency,
        address[] calldata allowedCurrencies,
        uint256 startDate,
        uint256 endDate,
        // Recurring params (ignored for ONCE_OFF)
        uint8 paymentDay,
        uint8 periodUnit,
        PeriodType periodType,
        uint256 firstPaymentDate,
        uint256 firstPaymentAmount,
        // Once-off params (ignored for RECURRING)
        uint256 onceOffPaymentDate
    ) external returns (bytes32 mandateId) {
        // Validations
        require(payeeRegistry.isRegisteredPayee(msg.sender), "Payee not registered");
        require(payerRegistry.isRegisteredPayer(payer), "Payer not registered");
        require(maxAmount >= collectionAmount, "Max must be >= collection amount");
        require(allowedCurrencies.length > 0, "Need at least one currency");
        require(startDate >= block.timestamp, "Start date must be future");
        require(endDate > startDate, "End date must be after start");
        
        // Validate currencies against payee's accepted list
        for (uint i = 0; i < allowedCurrencies.length; i++) {
            require(
                payeeRegistry.acceptsCurrency(msg.sender, allowedCurrencies[i]),
                "Currency not accepted by payee"
            );
        }
        
        // Generate unique ID
        mandateId = keccak256(abi.encodePacked(
            payer,
            msg.sender,
            block.timestamp,
            block.number
        ));
        
        // Create mandate
        mandates[mandateId] = Mandate({
            mandateId: mandateId,
            payer: payer,
            payee: msg.sender,
            startDate: startDate,
            endDate: endDate,
            mandateType: mandateType,
            collectionAmount: collectionAmount,
            maxAmount: maxAmount,
            baseCurrency: baseCurrency,
            allowedCurrencies: allowedCurrencies,
            paymentDay: paymentDay,
            periodUnit: periodUnit,
            periodType: periodType,
            firstPaymentDate: firstPaymentDate,
            firstPaymentAmount: firstPaymentAmount,
            onceOffPaymentDate: onceOffPaymentDate,
            status: MandateStatus.PENDING,
            version: 1,
            createdAt: block.timestamp,
            updatedAt: block.timestamp,
            authorizedBy: address(0),
            authorizedAt: 0
        });
        
        // Track
        payerMandates[payer].push(mandateId);
        payeeMandates[msg.sender].push(mandateId);
        
        // Store initial version
        _storeVersion(mandateId, "Initial creation");
        
        emit MandateCreated(mandateId, payer, msg.sender);
    }
    
    // Authorize mandate (called by payer - wallet signature)
    function authorizeMandate(bytes32 mandateId) external {
        Mandate storage mandate = mandates[mandateId];
        
        require(mandate.payer == msg.sender, "Not the payer");
        require(mandate.status == MandateStatus.PENDING, "Not pending authorization");
        
        mandate.status = MandateStatus.ACTIVE;
        mandate.authorizedBy = msg.sender;
        mandate.authorizedAt = block.timestamp;
        mandate.updatedAt = block.timestamp;
        
        emit MandateAuthorized(mandateId, msg.sender);
    }
    
    // Amend mandate (called by payee)
    function amendMandate(
        bytes32 mandateId,
        uint256 newCollectionAmount,
        uint256 newMaxAmount,
        address[] calldata newAllowedCurrencies,
        uint256 newEndDate,
        uint8 newPaymentDay,
        uint8 newPeriodUnit,
        PeriodType newPeriodType,
        string calldata amendmentReason
    ) external {
        Mandate storage mandate = mandates[mandateId];
        
        require(mandate.payee == msg.sender, "Not the payee");
        require(
            mandate.status == MandateStatus.ACTIVE || 
            mandate.status == MandateStatus.PENDING,
            "Cannot amend"
        );
        
        // Check if re-authorization required
        bool requiresReauth = false;
        
        // Max amount increase requires re-auth
        if (newMaxAmount > mandate.maxAmount) {
            requiresReauth = true;
        }
        
        // Adding new currencies requires re-auth
        for (uint i = 0; i < newAllowedCurrencies.length; i++) {
            bool found = false;
            for (uint j = 0; j < mandate.allowedCurrencies.length; j++) {
                if (newAllowedCurrencies[i] == mandate.allowedCurrencies[j]) {
                    found = true;
                    break;
                }
            }
            if (!found) {
                requiresReauth = true;
                break;
            }
        }
        
        // Store old version
        _storeVersion(mandateId, amendmentReason);
        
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
        
        // If re-auth required, set back to pending
        if (requiresReauth && mandate.status == MandateStatus.ACTIVE) {
            mandate.status = MandateStatus.PENDING;
            mandate.authorizedBy = address(0);
            mandate.authorizedAt = 0;
        }
        
        emit MandateAmended(mandateId, mandate.version, requiresReauth);
    }
    
    // Suspend mandate (payer or payee)
    function suspendMandate(bytes32 mandateId) external {
        Mandate storage mandate = mandates[mandateId];
        
        require(
            mandate.payer == msg.sender || mandate.payee == msg.sender,
            "Not authorized"
        );
        require(mandate.status == MandateStatus.ACTIVE, "Not active");
        
        mandate.status = MandateStatus.SUSPENDED;
        mandate.updatedAt = block.timestamp;
        
        emit MandateSuspended(mandateId, msg.sender);
    }
    
    // Reactivate mandate (payer only)
    function reactivateMandate(bytes32 mandateId) external {
        Mandate storage mandate = mandates[mandateId];
        
        require(mandate.payer == msg.sender, "Not the payer");
        require(mandate.status == MandateStatus.SUSPENDED, "Not suspended");
        
        mandate.status = MandateStatus.ACTIVE;
        mandate.updatedAt = block.timestamp;
        
        emit MandateReactivated(mandateId, msg.sender);
    }
    
    // Cancel mandate (payer or payee)
    function cancelMandate(bytes32 mandateId) external {
        Mandate storage mandate = mandates[mandateId];
        
        require(
            mandate.payer == msg.sender || mandate.payee == msg.sender,
            "Not authorized"
        );
        require(mandate.status != MandateStatus.CANCELLED, "Already cancelled");
        
        mandate.status = MandateStatus.CANCELLED;
        mandate.updatedAt = block.timestamp;
        
        emit MandateCancelled(mandateId, msg.sender);
    }
    
    // Internal: Store version history
    function _storeVersion(bytes32 mandateId, string memory reason) internal {
        Mandate storage m = mandates[mandateId];
        
        mandateHistory[mandateId].push(MandateVersion({
            version: m.version,
            effectiveFrom: block.timestamp,
            maxAmount: m.maxAmount,
            collectionAmount: m.collectionAmount,
            allowedCurrencies: m.allowedCurrencies,
            paymentDay: m.paymentDay,
            periodUnit: m.periodUnit,
            periodType: m.periodType,
            endDate: m.endDate,
            amendmentReason: reason,
            amendedBy: msg.sender
        }));
    }
    
    // View functions
    function getMandate(bytes32 mandateId) external view returns (Mandate memory);
    function getMandateHistory(bytes32 mandateId) external view returns (MandateVersion[] memory);
    function getPayerMandates(address payer) external view returns (bytes32[] memory);
    function getPayeeMandates(address payee) external view returns (bytes32[] memory);
    function isValidActionDate(bytes32 mandateId, uint256 actionDate) public view returns (bool);
}
```

---

## Contract: PaymentQueue

### Purpose
Queue and execute payment requests with multi-currency support.

### Execution Logic

1. Payee submits payment request with action date
2. Request queued until action date
3. On action date, executor calls `executeDuePayments()`
4. For each due payment:
   - Validate mandate is still ACTIVE
   - Validate action date matches expected collection day
   - Fetch exchange rate from oracle
   - Try each allowed currency in order
   - Execute transfer with first currency that has sufficient balance
   - If no currency has funds → FAILED

### Key Logic

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

contract PaymentQueue is ReentrancyGuard {
    
    IMandateRegistry public mandateRegistry;
    IPriceOracle public priceOracle;
    
    // Events
    event PaymentSubmitted(bytes32 indexed requestId, bytes32 indexed mandateId, uint256 amount);
    event PaymentQueued(bytes32 indexed requestId, uint256 actionDate);
    event PaymentExecuted(bytes32 indexed requestId, address currency, uint256 amount, uint256 rate);
    event PaymentFailed(bytes32 indexed requestId, string reason);
    
    // Submit payment request (called by payee)
    function submitPaymentRequest(
        bytes32 mandateId,
        uint256 requestedAmount,
        uint256 actionDate,
        string calldata reference
    ) external returns (bytes32 requestId) {
        Mandate memory mandate = mandateRegistry.getMandate(mandateId);
        
        // Validations
        require(mandate.payee == msg.sender, "Not the payee");
        require(mandate.status == MandateStatus.ACTIVE, "Mandate not active");
        require(requestedAmount <= mandate.maxAmount, "Exceeds max amount");
        require(actionDate >= block.timestamp, "Action date must be future");
        require(actionDate >= mandate.startDate, "Before mandate start");
        require(actionDate <= mandate.endDate, "After mandate end");
        require(
            mandateRegistry.isValidActionDate(mandateId, actionDate),
            "Invalid action date for schedule"
        );
        
        // Generate request ID
        requestId = keccak256(abi.encodePacked(
            mandateId,
            requestedAmount,
            actionDate,
            block.timestamp
        ));
        
        // Create request
        payments[requestId] = PaymentRequest({
            requestId: requestId,
            mandateId: mandateId,
            mandateVersion: mandate.version,
            requestedAmount: requestedAmount,
            actionDate: actionDate,
            executedCurrency: address(0),
            executedAmount: 0,
            exchangeRate: 0,
            status: PaymentStatus.QUEUED,
            failureReason: "",
            submittedAt: block.timestamp,
            executedAt: 0,
            reference: reference
        });
        
        // Add to queue
        paymentQueue.push(requestId);
        mandatePayments[mandateId].push(requestId);
        
        emit PaymentSubmitted(requestId, mandateId, requestedAmount);
        emit PaymentQueued(requestId, actionDate);
    }
    
    // Batch submit (for file uploads)
    function batchSubmitPayments(
        bytes32[] calldata mandateIds,
        uint256[] calldata amounts,
        uint256[] calldata actionDates,
        string[] calldata references
    ) external returns (bytes32[] memory requestIds);
    
    // Execute due payments (called by keeper/scheduler)
    function executeDuePayments(uint256 maxPayments) external nonReentrant;
    
    // Internal execution logic
    function _executePayment(bytes32 requestId) internal {
        PaymentRequest storage request = payments[requestId];
        Mandate memory mandate = mandateRegistry.getMandate(request.mandateId);
        
        request.status = PaymentStatus.PROCESSING;
        
        // Validate mandate still active
        if (mandate.status != MandateStatus.ACTIVE) {
            request.status = PaymentStatus.FAILED;
            request.failureReason = "Mandate not active";
            emit PaymentFailed(requestId, "Mandate not active");
            return;
        }
        
        // Try each allowed currency
        bool success = false;
        
        for (uint i = 0; i < mandate.allowedCurrencies.length; i++) {
            address currency = mandate.allowedCurrencies[i];
            
            // Get exchange rate from oracle
            uint256 rate = priceOracle.getRate(mandate.baseCurrency, currency);
            require(rate > 0, "No rate available");
            
            // Calculate crypto amount needed
            uint256 cryptoAmount = (request.requestedAmount * rate) / 1e18;
            
            // Check payer balance and allowance
            IERC20 token = IERC20(currency);
            uint256 balance = token.balanceOf(mandate.payer);
            uint256 allowance = token.allowance(mandate.payer, address(this));
            
            if (balance >= cryptoAmount && allowance >= cryptoAmount) {
                // Execute transfer
                bool transferred = token.transferFrom(
                    mandate.payer,
                    mandate.payee,
                    cryptoAmount
                );
                
                if (transferred) {
                    request.executedCurrency = currency;
                    request.executedAmount = cryptoAmount;
                    request.exchangeRate = rate;
                    request.status = PaymentStatus.COMPLETED;
                    request.executedAt = block.timestamp;
                    
                    emit PaymentExecuted(requestId, currency, cryptoAmount, rate);
                    success = true;
                    break;
                }
            }
        }
        
        // If no currency worked
        if (!success) {
            request.status = PaymentStatus.FAILED;
            request.failureReason = "Insufficient funds in all currencies";
            emit PaymentFailed(requestId, "Insufficient funds in all currencies");
        }
    }
    
    // Cancel queued payment (by payee, before execution)
    function cancelPayment(bytes32 requestId) external;
    
    // View functions
    function getPayment(bytes32 requestId) external view returns (PaymentRequest memory);
    function getMandatePayments(bytes32 mandateId) external view returns (bytes32[] memory);
    function getQueuedPayments() external view returns (bytes32[] memory);
    function getDuePayments() external view returns (bytes32[] memory);
}
```

---

## Contract: PriceOracle

### Purpose
Provide exchange rates for fiat→crypto conversion using Chainlink.

### Implementation

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@chainlink/contracts/src/v0.8/interfaces/AggregatorV3Interface.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract PriceOracle is IPriceOracle, Ownable {
    
    // Mapping: baseCurrency => token => Chainlink feed
    mapping(string => mapping(address => address)) public priceFeeds;
    
    // Register a price feed
    function setPriceFeed(
        string calldata baseCurrency,
        address token,
        address feedAddress
    ) external onlyOwner {
        priceFeeds[baseCurrency][token] = feedAddress;
    }
    
    // Get rate from Chainlink (fiat → crypto)
    function getRate(
        string calldata fromCurrency,
        address toCurrency
    ) external view override returns (uint256) {
        address feedAddress = priceFeeds[fromCurrency][toCurrency];
        require(feedAddress != address(0), "Price feed not configured");
        
        AggregatorV3Interface feed = AggregatorV3Interface(feedAddress);
        
        (
            ,
            int256 price,
            ,
            uint256 updatedAt,
            
        ) = feed.latestRoundData();
        
        // Check freshness (max 1 hour old)
        require(block.timestamp - updatedAt < 3600, "Stale price");
        require(price > 0, "Invalid price");
        
        // Normalize to 18 decimals
        uint8 decimals = feed.decimals();
        if (decimals < 18) {
            return uint256(price) * 10**(18 - decimals);
        } else if (decimals > 18) {
            return uint256(price) / 10**(decimals - 18);
        }
        return uint256(price);
    }
    
    function isPairSupported(
        string calldata fromCurrency,
        address toCurrency
    ) external view override returns (bool) {
        return priceFeeds[fromCurrency][toCurrency] != address(0);
    }
}
```

---

## Security Features

### Access Control
| Action | Who Can Do It |
|--------|---------------|
| Create mandate | Payee only |
| Authorize mandate | Payer only |
| Amend mandate | Payee only |
| Suspend mandate | Payer or Payee |
| Reactivate mandate | Payer only |
| Cancel mandate | Payer or Payee |
| Submit payment | Payee only |
| Cancel payment | Payee only (before execution) |

### Validation Layers
1. Registry checks (payer/payee registered)
2. Mandate status checks
3. Amount limits (≤ maxAmount)
4. Date validations (action date = expected collection day)
5. Currency validations (in allowed list)

### Oracle Security
- Freshness check (max 1 hour old)
- Positive price validation
- Admin-only configuration

---

## Events Summary

| Event | Trigger |
|-------|---------|
| PayerRegistered | New payer registers |
| PayeeRegistered | New payee registers |
| CurrencyAdded | Payee adds currency |
| MandateCreated | Payee creates mandate |
| MandateAuthorized | Payer authorizes |
| MandateAmended | Payee amends |
| MandateSuspended | Payer/payee suspends |
| MandateCancelled | Payer/payee cancels |
| PaymentSubmitted | Payee submits request |
| PaymentQueued | Request enters queue |
| PaymentExecuted | Successful execution |
| PaymentFailed | Execution failed |

---

## Deployment Order

1. `PayerRegistry`
2. `PayeeRegistry`
3. `PriceOracle` (configure Chainlink feeds)
4. `MandateRegistry` (link registries)
5. `PaymentQueue` (link mandate registry + oracle)
