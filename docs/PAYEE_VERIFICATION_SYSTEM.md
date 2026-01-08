# Payee Verification System

**Date:** January 7, 2026
**Purpose:** Explain the payee verification process and admin controls

---

## 🔐 Why Verification Exists

### **The Problem**
Without verification, anyone could:
- Register fake businesses
- Create fraudulent mandates
- Scam customers with fake subscriptions

### **The Solution**
**Two-step registration process:**
1. ✅ **Registration** - User creates account (self-service)
2. ✅ **Verification** - Admin approves account (manual review)

**Status:**
- **Unverified** 🔴 - Can't create mandates or collect payments
- **Verified** 🟢 - Full access to platform features

---

## 👥 Role-Based Access Control

### **Smart Contract Roles**

```solidity
// PayeeRegistry.sol uses OpenZeppelin's AccessControl

DEFAULT_ADMIN_ROLE  → Can grant/revoke all roles
VERIFIER_ROLE       → Can verify/revoke payees
```

### **Who Has What Role**

**On Deployment:**
```
Contract Deployer (0xE5d037730E2f3d58391E724652B8833077aBe0f2)
├── DEFAULT_ADMIN_ROLE ✅
└── VERIFIER_ROLE ✅
```

**You can grant roles to others:**
```solidity
// Grant verifier role to support team
await payeeRegistry.grantRole(VERIFIER_ROLE, "0xSupportTeamAddress");

// Grant admin role (can grant other roles)
await payeeRegistry.grantRole(DEFAULT_ADMIN_ROLE, "0xCOOAddress");
```

---

## 📝 The Verification Process

### **Step 1: User Registers**
**What happens:**
1. User visits: http://localhost:3002/payee/register
2. Fills in business details (name, number, email, currencies)
3. Clicks "Register Business" → MetaMask confirms
4. Smart contract creates payee record with `isVerified = false`

**On-Chain:**
```solidity
payees[0xUserAddress] = PayeeDetails({
    legalName: "My SaaS Company",
    businessNumber: "123456789",
    contactEmail: "business@example.com",
    isVerified: false,  // ← Not verified yet!
    registeredAt: 1736265600
});
```

**Dashboard shows:**
```
⏳ Awaiting Verification
Your registration is pending admin verification.
You will be notified once approved.
```

### **Step 2: Admin Verifies**

**Option A: Using the Script (Easiest)**
```bash
# Edit scripts/verify-payee.ts
const PAYEE_ADDRESS = "0xE5d037730E2f3d58391E724652B8833077aBe0f2";

# Run
npx hardhat run scripts/verify-payee.ts --network baseSepolia
```

**Option B: Directly via Contract**
```javascript
const payeeRegistry = await ethers.getContractAt(
  "PayeeRegistry",
  "0x7ff9813dD346c18674ff2CEa421C5Eb14798824e"
);

await payeeRegistry.verifyPayee("0xE5d037730E2f3d58391E724652B8833077aBe0f2");
```

**On-Chain:**
```solidity
payees[0xUserAddress].isVerified = true;
payees[0xUserAddress].verifiedAt = block.timestamp;
emit PayeeVerified(0xUserAddress, msg.sender, block.timestamp);
```

**Dashboard now shows:**
```
✅ Business Verified
Your business account is verified and ready to accept payments.
```

---

## 🏢 Production Workflow (Real Business)

### **Phase 1: Testnet (Now)**
**Manual Verification:**
- You (deployer) verify all payees manually
- Good for testing and initial customers
- Run verification script after each registration

### **Phase 2: Early Launch (First 10 Customers)**
**Same Process:**
1. Customer registers
2. You receive email notification (setup webhook)
3. Review business details (Google search, check legitimacy)
4. Run verification script
5. Customer gets email: "Account verified!"

### **Phase 3: Scale (100+ Customers)**
**Automated Verification Options:**

**Option A: KYB (Know Your Business) API**
- Integrate with Stripe Identity, Persona, or Onfido
- Automatically verify business registration numbers
- Only require manual review for edge cases

**Option B: Verification Dashboard**
- Build admin dashboard at `/admin/verify`
- Shows pending payees
- One-click verify/reject
- Upload document requirements

**Option C: Tiered System**
- Small limits ($500/month) → Auto-verify
- Medium limits ($5k/month) → Manual review
- Large limits ($50k+/month) → Full KYB + call

---

## 🚫 Revocation (If Needed)

### **Revoking a Verified Payee**

**Why revoke?**
- Business violates terms of service
- Fraudulent activity detected
- Business requests account closure

**How to revoke:**
```bash
# Using script
const PAYEE_ADDRESS = "0xScammerAddress";
await payeeRegistry.revokePayee(PAYEE_ADDRESS);
```

**Effect:**
- `isVerified` set to `false`
- Can't create new mandates
- Existing mandates continue (protect customer money)
- Can appeal revocation

---

## 🔧 Admin Functions Reference

### **PayeeRegistry Admin Functions**

```solidity
// Verify a payee
function verifyPayee(address payee) external onlyRole(VERIFIER_ROLE)

// Revoke verification
function revokePayee(address payee) external onlyRole(VERIFIER_ROLE)

// Grant verifier role to someone
function grantRole(bytes32 role, address account) external onlyRole(DEFAULT_ADMIN_ROLE)

// Revoke verifier role
function revokeRole(bytes32 role, address account) external onlyRole(DEFAULT_ADMIN_ROLE)

// Check if address is verified
function isVerified(address payee) external view returns (bool)

// Get full payee details
function getPayeeDetails(address payee) external view returns (PayeeDetails)
```

---

## 📊 Verification Analytics

### **Metrics to Track**

**Registration Funnel:**
```
100 visitors → 20 register → 15 verified → 12 active
```

**Time to Verification:**
- **Target:** < 24 hours
- **Current (manual):** Same day if you're online
- **Future (automated):** < 5 minutes with KYB API

**Verification Rate:**
- **Good:** 80%+ of registrations get verified
- **Bad:** < 50% (too strict criteria or fraud detection issues)

---

## 🎯 Best Practices

### **For Testing (Now)**

1. **Self-verification:**
   - Register with your wallet
   - Immediately verify yourself
   - Test full flow

2. **Multi-wallet testing:**
   - Register with second wallet
   - Verify from deployer wallet
   - Test real payee/payer interaction

### **For Production (Later)**

1. **Document Requirements:**
   - What do you need to verify?
   - Business registration certificate?
   - Bank account proof?
   - Director ID?

2. **Verification Checklist:**
   ```
   [ ] Business name matches registration
   [ ] Business number valid (check gov database)
   [ ] Email domain matches business
   [ ] No previous fraud reports
   [ ] Business is active (not closed)
   ```

3. **Communication:**
   - Send email: "We received your registration"
   - If rejected: "We need more info about X"
   - If verified: "Welcome! Here's how to get started"

4. **SLA (Service Level Agreement):**
   - Standard verification: 24 hours
   - Priority (paid tier): 2 hours
   - Enterprise: Instant with pre-approval

---

## 🔐 Security Considerations

### **Admin Key Management**

**Testnet (Now):**
- Single deployer wallet has all roles
- Private key on your machine
- ⚠️ Don't share private key

**Mainnet (Production):**
- Use multi-sig wallet (Gnosis Safe)
- Require 2-of-3 or 3-of-5 signatures for verification
- Store keys in hardware wallets
- Rotate verifier role to multiple team members

**Example Multi-Sig Setup:**
```
Verification requires 2 of:
- CEO (Ledger hardware wallet)
- CTO (Ledger hardware wallet)
- Head of Operations (Trezor)
```

### **Audit Trail**

All verification events are logged on-chain:
```solidity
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
```

**View verification history:**
```javascript
// Get all PayeeVerified events for a specific payee
const filter = payeeRegistry.filters.PayeeVerified(payeeAddress);
const events = await payeeRegistry.queryFilter(filter);

events.forEach(event => {
  console.log(`Verified by: ${event.args.verifier}`);
  console.log(`At: ${new Date(event.args.timestamp * 1000)}`);
});
```

---

## 📱 Future: Verification Dashboard

### **Features to Build**

**Admin Dashboard (`/admin/verify`):**

```
┌─────────────────────────────────────────────────┐
│ Pending Verifications (5)                       │
├─────────────────────────────────────────────────┤
│                                                  │
│ 🏢 Acme SaaS Inc                                │
│    Registration #: 12345678                     │
│    Email: hello@acmesaas.com                    │
│    Registered: 2 hours ago                      │
│    Currencies: USDC, USDT                       │
│                                                  │
│    [✅ Verify]  [❌ Reject]  [📧 Request Info]  │
│                                                  │
├─────────────────────────────────────────────────┤
│ ... more pending ...                            │
└─────────────────────────────────────────────────┘
```

**Auto-checks:**
- ✅ Business number format valid
- ✅ Email domain matches business name
- ✅ No duplicate registrations
- ⚠️ New business (< 6 months old)
- ❌ Address flagged by Chainalysis

---

## 🚀 Next Steps

### **For Testing (This Week)**

1. ✅ Register as payee
2. ✅ Run verification script on yourself
3. ✅ Confirm dashboard shows "Verified ✅"
4. ✅ Create mandate (now possible!)
5. ✅ Complete payment flow

### **For Production (Next Month)**

1. **Define verification criteria**
   - What makes a business legitimate?
   - What documents are required?

2. **Setup notification system**
   - Email when new payee registers
   - Webhook to Slack/Discord

3. **Build verification dashboard**
   - List pending payees
   - One-click verify/reject
   - View audit trail

4. **Consider KYB integration**
   - Research: Stripe Identity, Onfido, Persona
   - Pricing: $1-5 per verification
   - ROI: Scale to 1000s of customers

---

## 💡 Key Takeaways

✅ **Verification protects your platform from fraud**
✅ **Role-based access allows delegation**
✅ **All actions are logged on-chain (transparent)**
✅ **Manual process now, automate later**
✅ **Balance security with user experience**

**Remember:** Every Web2 payment processor (Stripe, PayPal) does verification. This is standard for any platform handling money. Your Web3 platform is no different!

---

**Current Status:**
- ✅ Verification system deployed on Base Sepolia
- ✅ You have VERIFIER_ROLE
- ✅ Script ready: `scripts/verify-payee.ts`
- ⏳ Awaiting your first self-verification test!
