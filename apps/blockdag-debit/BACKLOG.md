# BlockDAG Debit - Feature Backlog

## High Priority - GDPR/Legal Compliance

### 1. Fix Self-Service Access Control (Contract Change Required)
**Problem:** Several functions that should be self-service currently require admin permissions:
- `updateEmail()` - Payers cannot update their own email
- `updatePhoneNumber()` - Payers cannot update their own phone
- `suspendPayer()` / `deactivatePayee()` - Users cannot deactivate themselves

**Correct Access Control Design:**
| Function | Should Be | Current |
|----------|-----------|---------|
| `registerPayer()` | Self-service | ✓ Works |
| `registerPayee()` | Self-service | ✓ Works |
| `updateEmail()` | Self-service | ❌ Admin only |
| `updatePhoneNumber()` | Self-service | ❌ Admin only |
| `updatePreferredCurrencies()` | Self-service | ❌ Admin only |
| `selfDeactivate()` | Self-service | ❌ Doesn't exist |
| `verifyPayer()` | Admin (optional) | ✓ Correct |
| `verifyPayee()` | Admin (required) | ✓ Correct |
| `revokePayer()` | Admin only | ✓ Correct |

**Verification Philosophy:**
- **Payers:** Verification should be OPTIONAL. Payers are spending their own money (self-custody). Registration alone should allow them to authorize mandates.
- **Payees:** Verification should be REQUIRED before receiving payments. This protects payers from fraudulent businesses and ensures KYC/AML compliance for money receivers.

**Solution:**
Remove admin-only modifiers from self-service functions and add `msg.sender` validation:

```solidity
// In PayerRegistry.sol - Self-service update (no admin required)
function updateEmail(string memory _email) external {
    require(payers[msg.sender].isActive, "Not registered or inactive");
    payers[msg.sender].email = _email;
    payers[msg.sender].lastUpdatedAt = block.timestamp;
    emit PayerEmailUpdated(msg.sender, _email, block.timestamp);
}

function updatePhoneNumber(string memory _phone) external {
    require(payers[msg.sender].isActive, "Not registered or inactive");
    payers[msg.sender].phoneNumber = _phone;
    payers[msg.sender].lastUpdatedAt = block.timestamp;
    emit PayerPhoneUpdated(msg.sender, _phone, block.timestamp);
}

function selfDeactivate() external {
    require(payers[msg.sender].isActive, "Not active");
    payers[msg.sender].isActive = false;
    emit PayerSelfDeactivated(msg.sender, block.timestamp);
}
```

**Steps:**
1. Audit PayerRegistry.sol and PayeeRegistry.sol for incorrect access control
2. Remove `onlyOwner`/`onlyAdmin` from self-service functions
3. Add `msg.sender` validation instead
4. Add self-deactivation functions
5. Compile and deploy new contracts to Base Sepolia
6. Update contract addresses in `lib/web3-directdebit.ts`
7. Update ABIs
8. Update frontend to use self-service functions

**Effort:** Medium (contract redeployment required)

---

### 2. Self-Deactivation Functions (Contract Change Required)
**Problem:** Users cannot deactivate their own profiles. The current `suspendPayer` and `deactivatePayee` functions require admin permissions, which conflicts with GDPR user rights.

**Solution:**
Add self-deactivation functions to smart contracts:

```solidity
// In PayerRegistry.sol
function selfDeactivate() external {
    require(payers[msg.sender].isActive, "Not active");
    payers[msg.sender].isActive = false;
    emit PayerSelfDeactivated(msg.sender, block.timestamp);
}

// In PayeeRegistry.sol
function selfDeactivate() external {
    require(payees[msg.sender].isActive, "Not active");
    payees[msg.sender].isActive = false;
    emit PayeeSelfDeactivated(msg.sender, block.timestamp);
}
```

**Steps:**
1. Modify PayerRegistry.sol and PayeeRegistry.sol
2. Add new events for self-deactivation
3. Compile and deploy new contracts to Base Sepolia
4. Update contract addresses in `lib/web3-directdebit.ts`
5. Update ABIs with new function signatures
6. Update frontend to call `selfDeactivate()` instead of admin functions

**Effort:** Medium (contract redeployment required)

---

### 2. Off-chain PII Storage (GDPR Compliance) - Future Architecture
**Problem:** Personal data (name, email, business number, phone) is currently stored directly on-chain in smart contracts. Blockchain immutability conflicts with GDPR Article 17 (Right to Erasure).

**Solution:**
- Redesign smart contracts to store only wallet addresses on-chain
- Move PII to off-chain database (PostgreSQL/MongoDB)
- Link on-chain records to off-chain data via wallet address
- When user deletes profile, delete off-chain PII while on-chain record remains (contains no PII)

**Affected Contracts:**
- `PayerRegistry` - stores name, email, phone
- `PayeeRegistry` - stores legalName, businessNumber, contactEmail

**Effort:** Major - requires contract redeployment and migration

---

### 3. Payer Deletion - Notify Payees
**Problem:** When a payer deletes their profile, payees with active mandates are not notified.

**Solution:**
- On payer profile deletion, query all active mandates for that payer
- Send notification to each payee (email and/or on-platform notification)
- Notification should include: payer ID, affected mandate references, date of deletion
- Consider automatically suspending affected mandates

**Implementation:**
- Add notification system (email service integration)
- Query `DirectDebitRegistry.getPayerMandates(payerAddress)`
- For each mandate, get payee address and send notification

**Effort:** Medium

---

### 4. Currency Removal - Mandate Re-authorization
**Problem:** When a payee removes an accepted currency, existing mandates using that currency as payment currency become invalid but payers are not notified.

**Solution:**
- On currency removal, query all mandates where `baseCurrency` or `allowedCurrencies` includes the removed currency
- Notify affected payers that mandate terms have changed
- Require payers to re-authorize the mandate with updated currency options
- Optionally: auto-suspend mandates until re-authorized

**Implementation:**
- Add currency change tracking
- Query mandates by payee and filter by currency
- Send re-authorization request to payers
- Update mandate status to "PENDING_REAUTHORIZATION" (may need contract change)

**Effort:** Medium-High

---

## High Priority - GDPR/Legal Compliance (continued)

### 5. Privacy Notice at Registration
**Problem:** Users are not informed that their personal data will be stored on an immutable blockchain before they register.

**Solution:**
- Add clear privacy notice on payer and payee registration pages
- Explain that:
  - Personal data (name, email, etc.) will be stored on blockchain
  - Blockchain data cannot be deleted due to immutability
  - "Delete profile" marks data as inactive but bytes remain on-chain
  - Historical transactions retained for legal/audit requirements
- Require explicit consent checkbox before registration
- Link to full privacy policy

**Affected Pages:**
- `/payer/register`
- `/payee/register`

**Effort:** Low

---

## Medium Priority - User Experience

### 6. Email Notifications System
**Problem:** No email notification infrastructure exists.

**Solution:**
- Integrate email service (SendGrid, AWS SES, etc.)
- Notification triggers:
  - New mandate created (notify payer)
  - Mandate authorized/rejected (notify payee)
  - Payment executed (notify both parties)
  - Profile deletion (notify affected parties)
  - Currency changes affecting mandates

**Effort:** Medium

---

### 7. Payment Reminders
**Problem:** Payers may not know when payments are due.

**Solution:**
- Send reminder X days before payment due date
- Allow payers to configure reminder preferences
- Show upcoming payments on dashboard

**Effort:** Low-Medium

---

## Low Priority - Enhancements

### 8. Mandate Amendment Flow
**Problem:** Changing mandate terms requires cancellation and recreation.

**Solution:**
- Implement mandate amendment that preserves history
- Require payer re-authorization for material changes
- Track amendment history

**Effort:** High (contract changes needed)

---

### 9. Dispute Resolution
**Problem:** No mechanism for disputing payments.

**Solution:**
- Add dispute status to payments
- Implement dispute workflow
- Time-limited resolution period

**Effort:** High

---

## Notes

### GDPR Compliance Considerations
- **Article 17(3) exemptions** may apply for:
  - (b) Legal obligation - financial record-keeping requirements
  - (e) Legal claims - transaction history for disputes
- Consider adding clear privacy notice during registration explaining blockchain limitations
- Consult legal counsel for specific jurisdiction requirements

### Blockchain Limitations
- On-chain data cannot be deleted, only marked inactive
- Consider encryption with deletable keys for sensitive data
- Future contract deployments should minimize on-chain PII
