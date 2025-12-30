# Payer Registration Specification

**Date:** December 28, 2025
**Version:** 1.0
**Status:** Design Phase
**Priority:** High

---

## Overview

Currently, only **payees** (merchants/service providers) can register in the Direct Debit system. This specification adds **payer registration**, allowing individuals and businesses to register as authorized payers with verified identities, preferences, and credit limits.

---

## Business Justification

### Why Payer Registration?

1. **Identity Verification**
   - Know Your Customer (KYC) compliance
   - Fraud prevention
   - Dispute resolution

2. **Credit Management**
   - Set spending limits
   - Credit scoring potential
   - Risk assessment

3. **User Experience**
   - Personalized dashboards
   - Payment history tracking
   - Saved preferences

4. **Compliance**
   - Regulatory requirements
   - AML (Anti-Money Laundering)
   - Transaction monitoring

5. **Trust & Safety**
   - Verified payer identities
   - Reduced chargebacks
   - Better payee confidence

---

## Smart Contract Specification

### PayerRegistry Contract

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title PayerRegistry
 * @dev Manages registration and verification of payers
 */
contract PayerRegistry is AccessControl, ReentrancyGuard {
    bytes32 public constant VERIFIER_ROLE = keccak256("VERIFIER_ROLE");
    bytes32 public constant ADMIN_ROLE = keccak256("ADMIN_ROLE");

    // Payer Types
    enum PayerType {
        INDIVIDUAL,     // Personal account
        BUSINESS        // Business account
    }

    // Verification Status
    enum VerificationStatus {
        UNVERIFIED,
        PENDING,
        VERIFIED,
        REJECTED,
        SUSPENDED
    }

    // Payer Details
    struct PayerDetails {
        // Identity
        string name;                    // Full name or business name
        string email;                   // Contact email
        string phoneNumber;             // Optional phone
        PayerType payerType;            // Individual or business

        // Business-specific (if applicable)
        string businessNumber;          // Registration number
        string taxId;                   // Tax identification

        // Preferences
        address[] preferredCurrencies;  // Preferred payment currencies
        uint256 defaultCreditLimit;     // Default spending limit (in USD, 8 decimals)

        // Status
        VerificationStatus status;
        bool isActive;

        // Metadata
        uint256 registeredAt;
        uint256 verifiedAt;
        uint256 lastUpdatedAt;

        // KYC Data Hash (stored off-chain, hash on-chain)
        bytes32 kycDataHash;
    }

    // Spending Limits per Currency
    struct SpendingLimit {
        uint256 dailyLimit;
        uint256 monthlyLimit;
        uint256 totalLimit;
        uint256 dailySpent;
        uint256 monthlySpent;
        uint256 totalSpent;
        uint256 lastResetDay;
        uint256 lastResetMonth;
    }

    // Storage
    mapping(address => PayerDetails) public payers;
    mapping(address => mapping(address => SpendingLimit)) public spendingLimits; // payer => currency => limits
    mapping(address => bool) public registeredPayers;

    // Events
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

    // Errors
    error AlreadyRegistered();
    error NotRegistered();
    error NotVerified();
    error NotActive();
    error UnauthorizedVerifier();
    error InvalidPayerType();
    error SpendingLimitExceeded();
    error InvalidCurrency();
    error InvalidLimit();

    constructor(address admin) {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(ADMIN_ROLE, admin);
        _grantRole(VERIFIER_ROLE, admin);
    }

    /**
     * @dev Register as a payer (individual)
     */
    function registerPayer(
        string memory name,
        string memory email,
        string memory phoneNumber,
        address[] memory preferredCurrencies,
        uint256 defaultCreditLimit
    ) external {
        if (registeredPayers[msg.sender]) revert AlreadyRegistered();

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

        emit PayerRegistered(msg.sender, name, PayerType.INDIVIDUAL, block.timestamp);
    }

    /**
     * @dev Register as a business payer
     */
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

        emit PayerRegistered(msg.sender, businessName, PayerType.BUSINESS, block.timestamp);
    }

    /**
     * @dev Verify a payer (admin/verifier only)
     */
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

    /**
     * @dev Reject payer verification
     */
    function rejectPayer(address payer, string memory reason) external onlyRole(VERIFIER_ROLE) {
        if (!registeredPayers[payer]) revert NotRegistered();

        PayerDetails storage details = payers[payer];
        VerificationStatus oldStatus = details.status;

        details.status = VerificationStatus.REJECTED;
        details.lastUpdatedAt = block.timestamp;

        emit PayerStatusChanged(payer, oldStatus, VerificationStatus.REJECTED, block.timestamp);
    }

    /**
     * @dev Set spending limits for a currency
     */
    function setSpendingLimit(
        address currency,
        uint256 dailyLimit,
        uint256 monthlyLimit,
        uint256 totalLimit
    ) external {
        if (!registeredPayers[msg.sender]) revert NotRegistered();
        if (dailyLimit == 0 || monthlyLimit == 0) revert InvalidLimit();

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

        emit SpendingLimitSet(msg.sender, currency, dailyLimit, monthlyLimit, block.timestamp);
    }

    /**
     * @dev Record a payment (called by DirectDebitRegistry)
     */
    function recordPayment(
        address payer,
        address currency,
        uint256 amount
    ) external nonReentrant {
        // TODO: Add access control - only DirectDebitRegistry can call
        if (!registeredPayers[payer]) revert NotRegistered();

        SpendingLimit storage limit = spendingLimits[payer][currency];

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
        if (limit.dailyLimit > 0 && limit.dailySpent + amount > limit.dailyLimit) {
            revert SpendingLimitExceeded();
        }
        if (limit.monthlyLimit > 0 && limit.monthlySpent + amount > limit.monthlyLimit) {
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

    /**
     * @dev Update preferred currencies
     */
    function updatePreferredCurrencies(address[] memory currencies) external {
        if (!registeredPayers[msg.sender]) revert NotRegistered();

        payers[msg.sender].preferredCurrencies = currencies;
        payers[msg.sender].lastUpdatedAt = block.timestamp;

        emit PreferredCurrenciesUpdated(msg.sender, currencies, block.timestamp);
    }

    /**
     * @dev Deactivate payer account
     */
    function deactivatePayer(address payer, string memory reason) external onlyRole(ADMIN_ROLE) {
        if (!registeredPayers[payer]) revert NotRegistered();

        payers[payer].isActive = false;
        payers[payer].lastUpdatedAt = block.timestamp;

        emit PayerDeactivated(payer, reason, block.timestamp);
    }

    /**
     * @dev Reactivate payer account
     */
    function reactivatePayer(address payer) external onlyRole(ADMIN_ROLE) {
        if (!registeredPayers[payer]) revert NotRegistered();

        payers[payer].isActive = true;
        payers[payer].lastUpdatedAt = block.timestamp;

        emit PayerReactivated(payer, block.timestamp);
    }

    // View Functions

    function isRegisteredPayer(address payer) external view returns (bool) {
        return registeredPayers[payer];
    }

    function isVerifiedPayer(address payer) external view returns (bool) {
        return registeredPayers[payer] && payers[payer].status == VerificationStatus.VERIFIED;
    }

    function isActivePayer(address payer) external view returns (bool) {
        return registeredPayers[payer] && payers[payer].isActive;
    }

    function getPayerDetails(address payer) external view returns (PayerDetails memory) {
        if (!registeredPayers[payer]) revert NotRegistered();
        return payers[payer];
    }

    function getSpendingLimit(address payer, address currency) external view returns (SpendingLimit memory) {
        return spendingLimits[payer][currency];
    }

    function getRemainingDailyLimit(address payer, address currency) external view returns (uint256) {
        SpendingLimit memory limit = spendingLimits[payer][currency];
        if (limit.dailyLimit == 0) return type(uint256).max;

        uint256 currentDay = block.timestamp / 1 days;
        if (currentDay > limit.lastResetDay) {
            return limit.dailyLimit;
        }

        return limit.dailyLimit > limit.dailySpent ? limit.dailyLimit - limit.dailySpent : 0;
    }

    function getRemainingMonthlyLimit(address payer, address currency) external view returns (uint256) {
        SpendingLimit memory limit = spendingLimits[payer][currency];
        if (limit.monthlyLimit == 0) return type(uint256).max;

        uint256 currentMonth = block.timestamp / 30 days;
        if (currentMonth > limit.lastResetMonth) {
            return limit.monthlyLimit;
        }

        return limit.monthlyLimit > limit.monthlySpent ? limit.monthlyLimit - limit.monthlySpent : 0;
    }
}
```

---

## UI Specification

### Payer Registration Flow

#### Step 1: Account Type Selection

```
┌─────────────────────────────────────────────────────────┐
│  Register as Payer                                       │
├─────────────────────────────────────────────────────────┤
│                                                           │
│  Choose your account type:                               │
│                                                           │
│  ┌────────────────────────┐  ┌────────────────────────┐│
│  │   👤 Individual        │  │   🏢 Business          ││
│  │                        │  │                        ││
│  │   Personal payments    │  │   Company payments     ││
│  │   and subscriptions    │  │   and invoices         ││
│  │                        │  │                        ││
│  │   [Select Individual]  │  │   [Select Business]    ││
│  └────────────────────────┘  └────────────────────────┘│
└─────────────────────────────────────────────────────────┘
```

#### Step 2: Individual Registration

```
┌─────────────────────────────────────────────────────────┐
│  Individual Payer Registration                           │
├─────────────────────────────────────────────────────────┤
│                                                           │
│  Personal Information                                     │
│  ┌─────────────────────────────────────────────────┐   │
│  │ Full Name *                                      │   │
│  │ [John Smith                              ]       │   │
│  └─────────────────────────────────────────────────┘   │
│                                                           │
│  ┌─────────────────────────────────────────────────┐   │
│  │ Email Address *                                  │   │
│  │ [john.smith@example.com                  ]       │   │
│  └─────────────────────────────────────────────────┘   │
│                                                           │
│  ┌─────────────────────────────────────────────────┐   │
│  │ Phone Number (Optional)                          │   │
│  │ [+1 234 567 8900                         ]       │   │
│  └─────────────────────────────────────────────────┘   │
│                                                           │
│  Payment Preferences                                      │
│  ┌─────────────────────────────────────────────────┐   │
│  │ Preferred Currencies *                           │   │
│  │ [✓] USDT  [✓] USDC  [ ] DAI                     │   │
│  └─────────────────────────────────────────────────┘   │
│                                                           │
│  ┌─────────────────────────────────────────────────┐   │
│  │ Monthly Spending Limit (USD)                     │   │
│  │ [$5,000.00                               ]       │   │
│  │ Set a limit to control your spending             │   │
│  └─────────────────────────────────────────────────┘   │
│                                                           │
│  [Cancel]                    [Register as Payer]         │
└─────────────────────────────────────────────────────────┘
```

#### Step 3: Business Registration

```
┌─────────────────────────────────────────────────────────┐
│  Business Payer Registration                             │
├─────────────────────────────────────────────────────────┤
│                                                           │
│  Business Information                                     │
│  ┌─────────────────────────────────────────────────┐   │
│  │ Business Name *                                  │   │
│  │ [Acme Corporation                        ]       │   │
│  └─────────────────────────────────────────────────┘   │
│                                                           │
│  ┌──────────────────────┐  ┌─────────────────────────┐ │
│  │ Business Number *    │  │ Tax ID *                │ │
│  │ [123456789    ]      │  │ [987654321     ]        │ │
│  └──────────────────────┘  └─────────────────────────┘ │
│                                                           │
│  Contact Information                                      │
│  ┌─────────────────────────────────────────────────┐   │
│  │ Contact Email *                                  │   │
│  │ [accounts@acme.com                       ]       │   │
│  └─────────────────────────────────────────────────┘   │
│                                                           │
│  ┌─────────────────────────────────────────────────┐   │
│  │ Phone Number                                     │   │
│  │ [+1 234 567 8900                         ]       │   │
│  └─────────────────────────────────────────────────┘   │
│                                                           │
│  Payment Preferences                                      │
│  ┌─────────────────────────────────────────────────┐   │
│  │ Preferred Currencies *                           │   │
│  │ [✓] USDT  [✓] USDC  [✓] DAI                     │   │
│  └─────────────────────────────────────────────────┘   │
│                                                           │
│  ┌─────────────────────────────────────────────────┐   │
│  │ Monthly Spending Limit (USD)                     │   │
│  │ [$50,000.00                              ]       │   │
│  └─────────────────────────────────────────────────┘   │
│                                                           │
│  [Cancel]                    [Register Business]         │
└─────────────────────────────────────────────────────────┘
```

#### Step 4: Verification Pending

```
┌─────────────────────────────────────────────────────────┐
│  Registration Successful!                                │
├─────────────────────────────────────────────────────────┤
│                                                           │
│              ✓                                            │
│        Registration                                       │
│         Complete                                          │
│                                                           │
│  Your payer account has been created.                    │
│                                                           │
│  ┌─────────────────────────────────────────────────┐   │
│  │  Status: Pending Verification                    │   │
│  │                                                   │   │
│  │  Your account will be reviewed by our team.      │   │
│  │  This typically takes 1-2 business days.         │   │
│  │                                                   │   │
│  │  You'll receive an email at:                     │   │
│  │  john.smith@example.com                          │   │
│  └─────────────────────────────────────────────────┘   │
│                                                           │
│  What you can do while waiting:                          │
│  • Browse verified payees                                │
│  • Prepare mandate details                               │
│  • Review payment currencies                             │
│                                                           │
│  [Go to Dashboard]           [Browse Payees]             │
└─────────────────────────────────────────────────────────┘
```

---

### Payer Dashboard

```
┌─────────────────────────────────────────────────────────┐
│  Payer Dashboard                    [John Smith ▼]      │
├─────────────────────────────────────────────────────────┤
│                                                           │
│  Account Status: ✓ Verified                              │
│                                                           │
│  ┌──────────────┬──────────────┬──────────────────────┐│
│  │ Active       │ This Month   │ Monthly Limit        ││
│  │ Mandates     │ Spent        │ Remaining            ││
│  │              │              │                      ││
│  │     8        │  $1,234.56   │  $3,765.44           ││
│  └──────────────┴──────────────┴──────────────────────┘│
│                                                           │
│  Spending by Currency (This Month)                       │
│  ┌─────────────────────────────────────────────────┐   │
│  │ USDT  ████████░░  $650.00  (53%)                │   │
│  │ USDC  █████░░░░░  $400.00  (32%)                │   │
│  │ DAI   ██░░░░░░░░  $184.56  (15%)                │   │
│  └─────────────────────────────────────────────────┘   │
│                                                           │
│  Upcoming Payments                                        │
│  ┌─────────────────────────────────────────────────┐   │
│  │ Jan 5  Netflix      $15.99  USDT           ⏱    │   │
│  │ Jan 7  Spotify      $9.99   USDC           ⏱    │   │
│  │ Jan 10 AWS          $45.00  DAI            ⏱    │   │
│  └─────────────────────────────────────────────────┘   │
│                                                           │
│  [View All Mandates]  [Create Mandate]  [Settings]      │
└─────────────────────────────────────────────────────────┘
```

---

### Spending Limits Management

```
┌─────────────────────────────────────────────────────────┐
│  Spending Limits                                         │
├─────────────────────────────────────────────────────────┤
│                                                           │
│  USDT Limits                                             │
│  ┌─────────────────────────────────────────────────┐   │
│  │ Daily Limit          [$500.00        ]           │   │
│  │ Today's spending: $120.00 (24%)                  │   │
│  │ Remaining: $380.00                               │   │
│  │                                                   │   │
│  │ Monthly Limit        [$5,000.00      ]           │   │
│  │ This month: $650.00 (13%)                        │   │
│  │ Remaining: $4,350.00                             │   │
│  │                                                   │   │
│  │ Total Limit (Lifetime)  [$50,000.00  ]           │   │
│  │ All-time: $12,450.00 (25%)                       │   │
│  └─────────────────────────────────────────────────┘   │
│                                                           │
│  USDC Limits                                             │
│  ┌─────────────────────────────────────────────────┐   │
│  │ Daily Limit          [$300.00        ]           │   │
│  │ Monthly Limit        [$3,000.00      ]           │   │
│  │ Total Limit          [$30,000.00     ]           │   │
│  └─────────────────────────────────────────────────┘   │
│                                                           │
│  [Save Changes]                                          │
└─────────────────────────────────────────────────────────┘
```

---

## Integration with Existing Contracts

### DirectDebitRegistry Updates

```solidity
// Add payer verification check
function createMandate(...) external {
    // Existing payee check
    if (!payeeRegistry.isVerifiedPayee(payee)) revert PayeeNotVerified();

    // NEW: Check payer registration
    if (!payerRegistry.isVerifiedPayer(msg.sender)) revert PayerNotVerified();
    if (!payerRegistry.isActivePayer(msg.sender)) revert PayerNotActive();

    // Continue with mandate creation...
}
```

### PaymentRequestQueue Updates

```solidity
// Record payment in payer registry
function executePaymentRequest(uint256 requestId) external {
    // ... existing execution logic ...

    // NEW: Record payment in PayerRegistry
    payerRegistry.recordPayment(
        request.payer,
        executedCurrency,
        executedAmount
    );

    // ... continue ...
}
```

---

## Testing Requirements

### Unit Tests

1. **Registration Tests**
   - Individual registration
   - Business registration
   - Duplicate registration prevention
   - Invalid data handling

2. **Verification Tests**
   - Verify payer
   - Reject payer
   - Only verifier can verify
   - KYC data hash storage

3. **Spending Limit Tests**
   - Set limits
   - Daily limit enforcement
   - Monthly limit enforcement
   - Total limit enforcement
   - Limit resets (daily/monthly)

4. **Payment Recording Tests**
   - Record payments
   - Update spending counters
   - Limit exceeded scenarios

5. **Status Management Tests**
   - Deactivate payer
   - Reactivate payer
   - Status changes

### Integration Tests

1. **Full Flow Test**
   - Register payer
   - Get verified
   - Create mandate
   - Execute payment
   - Check spending limits
   - Verify limit updates

2. **Multi-Currency Test**
   - Set limits for multiple currencies
   - Make payments in different currencies
   - Verify independent tracking

3. **Limit Enforcement Test**
   - Reach daily limit
   - Attempt payment (should fail)
   - Wait for reset
   - Retry payment (should succeed)

---

## Security Considerations

1. **Access Control**
   - Only VERIFIER_ROLE can verify payers
   - Only ADMIN_ROLE can deactivate/reactivate
   - Only DirectDebitRegistry can record payments

2. **Data Privacy**
   - Store KYC data hash on-chain (not actual data)
   - Encrypt sensitive data off-chain
   - GDPR compliance for personal data

3. **Spending Limits**
   - Cannot bypass limits
   - Atomic limit checks and updates
   - Reentrancy protection

4. **Rate Limiting**
   - Prevent spam registrations
   - Cooldown periods for updates

---

## Migration Strategy

### Phase 1: Deploy PayerRegistry
- Deploy new contract
- Grant roles to admin
- Test on testnet

### Phase 2: Update Existing Contracts
- Add PayerRegistry reference to DirectDebitRegistry
- Add payer verification checks
- Add payment recording calls
- Deploy updates

### Phase 3: UI Implementation
- Create registration pages
- Create payer dashboard
- Add spending limit management
- Update mandate creation flow

### Phase 4: Testing
- Comprehensive testing
- User acceptance testing
- Security audit

### Phase 5: Deployment
- Deploy to mainnet
- Monitor initial registrations
- Gather feedback

---

## Success Metrics

### Registration Metrics
- Payer registration rate
- Verification completion rate
- Individual vs business ratio

### Usage Metrics
- Active payers
- Average mandates per payer
- Payment success rate

### Limit Metrics
- Limit hit frequency
- Average limit utilization
- Limit adjustment frequency

---

## Future Enhancements

1. **Credit Scoring**
   - Payment history analysis
   - Credit score calculation
   - Dynamic limit adjustments

2. **Advanced KYC**
   - Document upload
   - Identity verification services
   - Biometric authentication

3. **Multi-Signature Support**
   - Business accounts with multiple signers
   - Approval workflows
   - Spending policies

4. **Notifications**
   - Email/SMS alerts for limits
   - Payment reminders
   - Status updates

---

## Conclusion

Payer registration adds a crucial layer of identity, trust, and control to the Direct Debit system. By verifying both payers and payees, the system becomes more secure, compliant, and user-friendly.

---

**Document Version:** 1.0
**Last Updated:** December 28, 2025
**Next Steps:** Begin smart contract implementation
