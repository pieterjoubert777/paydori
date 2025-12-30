# Implementation Tasks - Align Code with Documentation

**Created:** 2025-12-28
**Status:** Pending Implementation
**Priority:** Critical - Core features missing

---

## Overview

This document outlines the tasks required to align the current implementation with the updated documentation. Tasks are organized by priority and include dependencies.

---

## PHASE 1: CRITICAL UPDATES (Week 1-2)

### Task 1.1: Add Multi-Currency Support to DirectDebitMandate

**Priority:** CRITICAL
**Estimated Effort:** 2-3 days
**Dependencies:** None

#### Changes Required:

**File:** `contracts/directdebit/DirectDebitMandate.sol`

1. **Update MandateDetails struct:**
```solidity
struct MandateDetails {
    address payer;
    address payee;

    // CHANGE: Replace single token with multi-currency support
    // OLD: address token;
    // NEW:
    string baseCurrency;           // "USD", "ZAR", "EUR", etc.
    address[] allowedCurrencies;   // Array of ERC20 token addresses

    uint256 collectionAmount;      // Add separate collection amount
    uint256 maxAmount;

    // Add mandate type
    MandateType mandateType;       // RECURRING or ONCE_OFF

    uint256 startDate;
    uint256 endDate;

    // CHANGE: Replace frequency with structured schedule
    // OLD: uint256 frequency;
    // NEW:
    uint8 paymentDay;              // Day of period (1-31 for month, 1-7 for week)
    uint8 periodUnit;              // Frequency multiplier (1, 2, 3, etc.)
    PeriodType periodType;         // DAY, WEEK, MONTH, YEAR

    // Add first payment options
    uint256 firstPaymentDate;
    uint256 firstPaymentAmount;

    // Add once-off payment date
    uint256 onceOffPaymentDate;

    // Keep existing ISO 20022 fields
    TransactionType txType;
    MandateStatus status;
    uint256 createdAt;
    uint256 activatedAt;
    string creditorSchemeId;
    string mandateReference;
    string mac;

    // Add versioning
    uint256 version;
    uint256 updatedAt;
}
```

2. **Add new enums:**
```solidity
enum MandateType {
    RECURRING,
    ONCE_OFF
}

enum PeriodType {
    DAY,
    WEEK,
    MONTH,
    YEAR
}
```

3. **Update constructor** to accept new parameters

4. **Update executePayment function:**
   - Remove token transfer logic (move to PaymentRequestQueue)
   - Function becomes validation only
   - Returns allowed currencies for payment execution

5. **Add version tracking:**
```solidity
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

mapping(bytes32 => MandateVersion[]) public mandateHistory;
```

6. **Add amendment functions with re-authorization:**
```solidity
function amendMandate(
    uint256 newCollectionAmount,
    uint256 newMaxAmount,
    address[] calldata newAllowedCurrencies,
    uint256 newEndDate,
    uint8 newPaymentDay,
    uint8 newPeriodUnit,
    PeriodType newPeriodType,
    string calldata amendmentReason
) external onlyPayee returns (bool requiresReauth);
```

7. **Add validation helper:**
```solidity
function isValidActionDate(uint256 actionDate) external view returns (bool);
```

#### Testing Requirements:
- [ ] Test mandate creation with multiple currencies
- [ ] Test amendment with re-auth logic
- [ ] Test version history storage
- [ ] Test recurring schedule validation
- [ ] Test once-off date validation

---

### Task 1.2: Create PriceOracle Contract

**Priority:** CRITICAL
**Estimated Effort:** 2 days
**Dependencies:** None

#### Implementation:

**File:** `contracts/oracle/PriceOracle.sol` (NEW)

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@chainlink/contracts/src/v0.8/interfaces/AggregatorV3Interface.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

interface IPriceOracle {
    function getRate(
        string calldata fromCurrency,
        address toCurrency
    ) external view returns (uint256);

    function isPairSupported(
        string calldata fromCurrency,
        address toCurrency
    ) external view returns (bool);
}

contract PriceOracle is IPriceOracle, Ownable {

    // Mapping: baseCurrency => token => Chainlink feed address
    mapping(string => mapping(address => address)) public priceFeeds;

    // Custom rates for pairs without Chainlink
    mapping(string => mapping(address => uint256)) public customRates;
    mapping(string => mapping(address => uint256)) public customRateTimestamps;

    uint256 public maxStaleness = 3600; // 1 hour

    event PriceFeedSet(string baseCurrency, address token, address feed);
    event CustomRateSet(string baseCurrency, address token, uint256 rate);

    constructor() Ownable(msg.sender) {}

    function setPriceFeed(
        string calldata baseCurrency,
        address token,
        address feedAddress
    ) external onlyOwner {
        priceFeeds[baseCurrency][token] = feedAddress;
        emit PriceFeedSet(baseCurrency, token, feedAddress);
    }

    function setCustomRate(
        string calldata baseCurrency,
        address token,
        uint256 rate
    ) external onlyOwner {
        customRates[baseCurrency][token] = rate;
        customRateTimestamps[baseCurrency][token] = block.timestamp;
        emit CustomRateSet(baseCurrency, token, rate);
    }

    function getRate(
        string calldata fromCurrency,
        address toCurrency
    ) external view override returns (uint256) {
        address feedAddress = priceFeeds[fromCurrency][toCurrency];

        if (feedAddress != address(0)) {
            return _getChainlinkRate(feedAddress);
        }

        uint256 customRate = customRates[fromCurrency][toCurrency];
        uint256 rateTimestamp = customRateTimestamps[fromCurrency][toCurrency];

        require(customRate > 0, "No rate available");
        require(
            block.timestamp - rateTimestamp < maxStaleness,
            "Rate too stale"
        );

        return customRate;
    }

    function isPairSupported(
        string calldata fromCurrency,
        address toCurrency
    ) external view override returns (bool) {
        if (priceFeeds[fromCurrency][toCurrency] != address(0)) {
            return true;
        }

        if (customRates[fromCurrency][toCurrency] > 0) {
            uint256 rateTimestamp = customRateTimestamps[fromCurrency][toCurrency];
            return block.timestamp - rateTimestamp < maxStaleness;
        }

        return false;
    }

    function _getChainlinkRate(address feedAddress) internal view returns (uint256) {
        AggregatorV3Interface feed = AggregatorV3Interface(feedAddress);

        (
            ,
            int256 price,
            ,
            uint256 updatedAt,

        ) = feed.latestRoundData();

        require(
            block.timestamp - updatedAt < maxStaleness,
            "Stale price"
        );
        require(price > 0, "Invalid price");

        uint8 decimals = feed.decimals();

        if (decimals < 18) {
            return uint256(price) * 10**(18 - decimals);
        } else if (decimals > 18) {
            return uint256(price) / 10**(decimals - 18);
        }

        return uint256(price);
    }
}
```

**File:** `contracts/oracle/IPriceOracle.sol` (NEW)

#### Testing Requirements:
- [ ] Test Chainlink feed integration
- [ ] Test custom rate setting and staleness
- [ ] Test rate normalization to 18 decimals
- [ ] Test with multiple currency pairs

---

### Task 1.3: Update PaymentRequestQueue with Multi-Currency Logic

**Priority:** CRITICAL
**Estimated Effort:** 3 days
**Dependencies:** Task 1.1, Task 1.2

#### Changes Required:

**File:** `contracts/directdebit/PaymentRequestQueue.sol`

1. **Add oracle reference:**
```solidity
IPriceOracle public priceOracle;

constructor(address _registry, address _priceOracle) {
    registry = DirectDebitRegistry(_registry);
    priceOracle = IPriceOracle(_priceOracle);
}
```

2. **Update payment execution with multi-currency fallback:**
```solidity
function executePayment(uint256 paymentId) public {
    PaymentRequest storage request = payments[paymentId];

    require(request.status == PaymentStatus.PENDING, "Not pending");
    require(block.timestamp >= request.actionDate, "Not due yet");

    request.status = PaymentStatus.PROCESSING;

    DirectDebitMandate mandate = DirectDebitMandate(request.mandateAddress);
    DirectDebitMandate.MandateDetails memory details = mandate.getMandateDetails();

    // Validate mandate still active
    if (!mandate.isActive()) {
        request.status = PaymentStatus.FAILED;
        emit PaymentFailed(paymentId, request.mandateAddress, "Mandate not active", block.timestamp);
        return;
    }

    bool success = false;

    // Try each allowed currency
    for (uint i = 0; i < details.allowedCurrencies.length && !success; i++) {
        address currency = details.allowedCurrencies[i];

        // Get exchange rate
        uint256 rate;
        try priceOracle.getRate(details.baseCurrency, currency) returns (uint256 r) {
            rate = r;
        } catch {
            continue; // Skip if no rate available
        }

        if (rate == 0) continue;

        // Calculate crypto amount needed
        // requestedAmount is in base currency with 8 decimals
        // rate is in 18 decimals
        uint256 cryptoAmount = (request.amount * rate) / 1e8;

        // Check payer balance and allowance
        IERC20 token = IERC20(currency);
        uint256 balance = token.balanceOf(details.payer);
        uint256 allowance = token.allowance(details.payer, address(this));

        if (balance >= cryptoAmount && allowance >= cryptoAmount) {
            // Execute transfer
            try token.transferFrom(
                details.payer,
                details.payee,
                cryptoAmount
            ) {
                // Store execution details
                request.executedCurrency = currency;
                request.executedAmount = cryptoAmount;
                request.exchangeRate = rate;
                request.status = PaymentStatus.EXECUTED;
                request.executedAt = block.timestamp;

                emit PaymentExecuted(paymentId, request.mandateAddress, cryptoAmount, block.timestamp);
                success = true;
            } catch {
                continue; // Transfer failed, try next currency
            }
        }
    }

    if (!success) {
        request.status = PaymentStatus.FAILED;
        emit PaymentFailed(paymentId, request.mandateAddress, "Insufficient funds in all currencies", block.timestamp);
    }
}
```

3. **Update PaymentRequest struct:**
```solidity
struct PaymentRequest {
    uint256 id;
    address mandateAddress;
    address payee;
    address payer;
    uint256 amount;                // In base fiat currency (8 decimals)
    uint256 actionDate;
    uint256 submittedAt;
    uint256 executedAt;

    // Add execution details
    address executedCurrency;      // Which crypto was used
    uint256 executedAmount;        // Actual crypto amount paid
    uint256 exchangeRate;          // Rate used (base → crypto)

    PaymentStatus status;
    SequenceType sequenceType;
    string description;
    string endToEndId;
    string returnReason;
}
```

#### Testing Requirements:
- [ ] Test multi-currency fallback logic
- [ ] Test oracle rate fetching
- [ ] Test payment execution with first available currency
- [ ] Test failure when all currencies lack funds
- [ ] Test exchange rate calculation

---

### Task 1.4: Update PayeeRegistry with Multi-Currency Support

**Priority:** HIGH
**Estimated Effort:** 1 day
**Dependencies:** None

#### Changes Required:

**File:** `contracts/directdebit/PayeeRegistry.sol`

1. **Update PayeeDetails struct:**
```solidity
struct PayeeDetails {
    string legalName;
    string businessNumber;
    string creditorSchemeId;
    string contactEmail;              // ADD
    address[] acceptedCurrencies;     // ADD
    bool isVerified;
    bool isActive;                    // ADD
    uint256 registeredAt;
    uint256 verifiedAt;
    uint256 updatedAt;                // ADD
}
```

2. **Update register function:**
```solidity
function registerPayee(
    string memory legalName,
    string memory businessNumber,
    string memory creditorSchemeId,
    string memory contactEmail,
    address[] memory acceptedCurrencies
) external {
    require(bytes(legalName).length > 0, "Legal name required");
    require(acceptedCurrencies.length > 0, "At least one currency required");
    require(payees[msg.sender].registeredAt == 0, "Already registered");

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

    // Update quick lookup
    for (uint i = 0; i < acceptedCurrencies.length; i++) {
        payeeAcceptsCurrency[msg.sender][acceptedCurrencies[i]] = true;
    }

    allPayees.push(msg.sender);

    emit PayeeRegistered(msg.sender, legalName, businessNumber, block.timestamp);
}
```

3. **Add currency management functions:**
```solidity
mapping(address => mapping(address => bool)) public payeeAcceptsCurrency;

function addAcceptedCurrency(address currency) external {
    require(payees[msg.sender].isActive, "Not registered");
    require(!payeeAcceptsCurrency[msg.sender][currency], "Already accepted");

    payees[msg.sender].acceptedCurrencies.push(currency);
    payeeAcceptsCurrency[msg.sender][currency] = true;
    payees[msg.sender].updatedAt = block.timestamp;

    emit CurrencyAdded(msg.sender, currency);
}

function removeAcceptedCurrency(address currency) external {
    require(payees[msg.sender].isActive, "Not registered");
    require(payeeAcceptsCurrency[msg.sender][currency], "Not accepted");
    require(payees[msg.sender].acceptedCurrencies.length > 1, "Need at least one");

    payeeAcceptsCurrency[msg.sender][currency] = false;
    _removeFromArray(payees[msg.sender].acceptedCurrencies, currency);
    payees[msg.sender].updatedAt = block.timestamp;

    emit CurrencyRemoved(msg.sender, currency);
}

function acceptsCurrency(address payee, address currency) external view returns (bool) {
    return payeeAcceptsCurrency[payee][currency];
}
```

#### Testing Requirements:
- [ ] Test registration with multiple currencies
- [ ] Test adding currency
- [ ] Test removing currency
- [ ] Test currency lookup

---

### Task 1.5: Update DirectDebitRegistry

**Priority:** HIGH
**Estimated Effort:** 1 day
**Dependencies:** Task 1.1, Task 1.4

#### Changes Required:

**File:** `contracts/directdebit/DirectDebitRegistry.sol`

1. **Update createMandate function signature:**
```solidity
function createMandate(
    address payee,
    MandateType mandateType,
    uint256 collectionAmount,
    uint256 maxAmount,
    string memory baseCurrency,
    address[] memory allowedCurrencies,
    uint256 startDate,
    uint256 endDate,
    uint8 paymentDay,
    uint8 periodUnit,
    PeriodType periodType,
    uint256 firstPaymentDate,
    uint256 firstPaymentAmount,
    uint256 onceOffPaymentDate,
    string memory creditorSchemeId,
    string memory mandateReference
) public returns (address mandate) {
    // Validate payee is verified
    require(payeeRegistry.isVerifiedPayee(payee), "Payee not verified");

    // Validate currencies against payee's accepted list
    for (uint i = 0; i < allowedCurrencies.length; i++) {
        require(
            payeeRegistry.acceptsCurrency(payee, allowedCurrencies[i]),
            "Currency not accepted by payee"
        );
    }

    // Create mandate with new parameters
    mandate = address(new DirectDebitMandate(
        msg.sender,  // payer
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
        creditorSchemeId,
        mandateReference
    ));

    // Track
    allMandates.push(mandate);
    payerMandates[msg.sender].push(mandate);
    payeeMandates[payee].push(mandate);
    mandateByReference[mandateReference] = mandate;

    emit MandateCreated(mandate, msg.sender, payee, mandateReference, block.timestamp);
}
```

2. **Add helper for currency validation:**
```solidity
function allowsCurrency(address mandateAddress, address currency)
    external view returns (bool)
{
    DirectDebitMandate mandate = DirectDebitMandate(mandateAddress);
    DirectDebitMandate.MandateDetails memory details = mandate.getMandateDetails();

    for (uint i = 0; i < details.allowedCurrencies.length; i++) {
        if (details.allowedCurrencies[i] == currency) {
            return true;
        }
    }
    return false;
}
```

#### Testing Requirements:
- [ ] Test mandate creation with multi-currency
- [ ] Test currency validation against payee's accepted list
- [ ] Test mandate retrieval

---

## PHASE 2: PAYER REGISTRY (Week 2)

### Task 2.1: Create PayerRegistry Contract (Optional)

**Priority:** MEDIUM
**Estimated Effort:** 1 day
**Dependencies:** None

#### Implementation:

**File:** `contracts/core/PayerRegistry.sol` (NEW)

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract PayerRegistry {

    struct Payer {
        address walletAddress;
        string name;
        bool isRegistered;
        uint256 registeredAt;
        uint256 updatedAt;
    }

    mapping(address => Payer) public payers;
    address[] public payerList;

    event PayerRegistered(address indexed payer, string name, uint256 timestamp);
    event PayerUpdated(address indexed payer, string name, uint256 timestamp);

    function register(string calldata name) external {
        require(!payers[msg.sender].isRegistered, "Already registered");

        payers[msg.sender] = Payer({
            walletAddress: msg.sender,
            name: name,
            isRegistered: true,
            registeredAt: block.timestamp,
            updatedAt: block.timestamp
        });

        payerList.push(msg.sender);

        emit PayerRegistered(msg.sender, name, block.timestamp);
    }

    function updateName(string calldata name) external {
        require(payers[msg.sender].isRegistered, "Not registered");

        payers[msg.sender].name = name;
        payers[msg.sender].updatedAt = block.timestamp;

        emit PayerUpdated(msg.sender, name, block.timestamp);
    }

    function getPayer(address payer) external view returns (Payer memory) {
        return payers[payer];
    }

    function isRegisteredPayer(address payer) external view returns (bool) {
        return payers[payer].isRegistered;
    }

    function getPayerCount() external view returns (uint256) {
        return payerList.length;
    }
}
```

**Note:** This is optional. Current implementation allows payers to interact without registration, which may be acceptable. Decision needed on whether payer registration adds value.

---

## PHASE 3: DEPLOYMENT & MIGRATION (Week 3)

### Task 3.1: Update Deployment Scripts

**Priority:** HIGH
**Estimated Effort:** 1 day
**Dependencies:** All Phase 1 tasks

#### Changes Required:

**File:** `scripts/deploy-directdebit.ts`

1. **Add PriceOracle deployment:**
```typescript
// Deploy PriceOracle
console.log("\n📝 Deploying PriceOracle...");
const PriceOracleFactory = await ethers.getContractFactory("PriceOracle");
const priceOracle = await PriceOracleFactory.deploy();
await priceOracle.waitForDeployment();
const priceOracleAddr = await priceOracle.getAddress();
console.log("✅ PriceOracle deployed to:", priceOracleAddr);

// Configure initial price feeds
console.log("\n📝 Configuring price feeds...");
// Add Chainlink feeds for USD/USDT, USD/USDC, etc.
// Or set custom rates for testing
```

2. **Update PaymentRequestQueue deployment:**
```typescript
const PaymentRequestQueueFactory = await ethers.getContractFactory("PaymentRequestQueue");
const paymentQueue = await PaymentRequestQueueFactory.deploy(
    directDebitRegistryAddr,
    priceOracleAddr  // Add oracle parameter
);
```

3. **Add migration helper:**
```typescript
// scripts/migrate-mandates.ts
// Helper to migrate existing mandates to new structure
```

#### Testing Requirements:
- [ ] Test deployment on testnet
- [ ] Verify all contracts on block explorer
- [ ] Test contract interactions

---

### Task 3.2: Create Migration Script (if needed)

**Priority:** MEDIUM
**Estimated Effort:** 2 days
**Dependencies:** Task 3.1

If existing mandates need to be migrated, create a migration script.

**File:** `scripts/migrate-to-multicurrency.ts` (NEW)

---

## PHASE 4: TESTING (Week 3-4)

### Task 4.1: Unit Tests

**Priority:** HIGH
**Estimated Effort:** 3 days
**Dependencies:** All Phase 1 tasks

Create comprehensive unit tests:

**Files:** `test/`

1. **test/DirectDebitMandate.test.ts**
   - [ ] Test mandate creation with multi-currency
   - [ ] Test amendment with version tracking
   - [ ] Test re-authorization logic
   - [ ] Test recurring schedule validation
   - [ ] Test once-off date validation

2. **test/PriceOracle.test.ts**
   - [ ] Test Chainlink integration
   - [ ] Test custom rates
   - [ ] Test staleness checks
   - [ ] Test rate normalization

3. **test/PaymentRequestQueue.test.ts**
   - [ ] Test multi-currency payment execution
   - [ ] Test currency fallback logic
   - [ ] Test oracle integration
   - [ ] Test payment with each currency type
   - [ ] Test insufficient funds in all currencies

4. **test/PayeeRegistry.test.ts**
   - [ ] Test registration with currencies
   - [ ] Test add/remove currency
   - [ ] Test currency validation

5. **test/Integration.test.ts**
   - [ ] End-to-end mandate creation and payment
   - [ ] Multi-currency payment flow
   - [ ] Amendment and re-authorization flow

---

### Task 4.2: Integration Testing

**Priority:** HIGH
**Estimated Effort:** 2 days
**Dependencies:** Task 4.1

Test complete flows on testnet:
- [ ] Payee registration with multiple currencies
- [ ] Mandate creation with multi-currency support
- [ ] Payer authorization
- [ ] Payment submission and execution with currency fallback
- [ ] Mandate amendment with re-authorization

---

## PHASE 5: UI UPDATES (Week 4-5)

### Task 5.1: Update Payee Registration UI

**Priority:** HIGH
**Estimated Effort:** 2 days
**Dependencies:** Task 1.4

**File:** `app/payee/register/page.tsx`

Add multi-currency selection to registration form.

---

### Task 5.2: Update Mandate Creation UI

**Priority:** HIGH
**Estimated Effort:** 3 days
**Dependencies:** Task 1.1, Task 1.5

**File:** `app/mandates/create/page.tsx`

Update form to include:
- [ ] Base currency selection (USD, ZAR, EUR, etc.)
- [ ] Multi-currency selection for allowed payments
- [ ] Separate collection amount and max amount
- [ ] Structured recurring schedule (paymentDay, periodUnit, periodType)
- [ ] First payment options
- [ ] Once-off payment date

---

### Task 5.3: Create Payment Execution Dashboard

**Priority:** MEDIUM
**Estimated Effort:** 2 days
**Dependencies:** Task 1.3

Show:
- [ ] Which currency was used for payment
- [ ] Exchange rate applied
- [ ] Fiat equivalent amount

---

## PHASE 6: DOCUMENTATION (Week 5)

### Task 6.1: Update API Documentation

**Priority:** MEDIUM
**Estimated Effort:** 1 day
**Dependencies:** All implementation tasks

Update documentation with:
- [ ] New contract interfaces
- [ ] Multi-currency examples
- [ ] Oracle integration guide

---

### Task 6.2: Create Migration Guide

**Priority:** MEDIUM
**Estimated Effort:** 1 day
**Dependencies:** Task 3.2

Document migration process for existing users.

---

## SUMMARY

### Timeline Overview

| Phase | Duration | Key Deliverables |
|-------|----------|------------------|
| Phase 1: Critical Updates | Week 1-2 | Multi-currency, Oracle, Updated contracts |
| Phase 2: Payer Registry | Week 2 | PayerRegistry contract (optional) |
| Phase 3: Deployment | Week 3 | Migration scripts, deployment |
| Phase 4: Testing | Week 3-4 | Unit & integration tests |
| Phase 5: UI Updates | Week 4-5 | Updated UI components |
| Phase 6: Documentation | Week 5 | Updated docs & guides |

**Total Estimated Time:** 5 weeks

---

### Priority Breakdown

**CRITICAL (Must have for alignment):**
- Task 1.1: Multi-currency support in mandates
- Task 1.2: PriceOracle contract
- Task 1.3: Multi-currency payment execution
- Task 1.4: Payee registry updates
- Task 1.5: DirectDebitRegistry updates

**HIGH (Important features):**
- Task 3.1: Deployment scripts
- Task 4.1: Unit tests
- Task 4.2: Integration tests
- Task 5.1: Payee registration UI
- Task 5.2: Mandate creation UI

**MEDIUM (Nice to have):**
- Task 2.1: PayerRegistry (optional)
- Task 3.2: Migration script
- Task 5.3: Payment dashboard
- Task 6.1-6.2: Documentation

---

## Decision Points

Before starting implementation, decide:

1. **Keep or replace factory pattern?**
   - Current: Each mandate is a separate contract
   - Docs: All mandates stored as structs in single registry
   - **Recommendation:** Keep factory pattern, just update mandate struct

2. **PayerRegistry required?**
   - Current: Payers don't register
   - Docs: PayerRegistry exists
   - **Recommendation:** Optional - add only if KYC/verification needed

3. **Keep ISO 20022 features?**
   - Current: TT1-TT4, sequence types, return mechanism
   - Docs: Simpler RECURRING/ONCE_OFF
   - **Recommendation:** Keep both - map ISO types to doc types

4. **Migration strategy?**
   - Option A: Deploy new contracts, migrate data
   - Option B: Upgrade existing contracts (if upgradeable)
   - **Recommendation:** Deploy new, provide migration script for critical data

---

## Next Steps

1. Review and approve this task list
2. Prioritize tasks based on business needs
3. Assign tasks to developers
4. Set up tracking (GitHub issues/project board)
5. Begin implementation with Phase 1 critical tasks

---

**Questions or concerns? Review each task and flag any issues before starting implementation.**
