# Payee Verification Guide

## 🔴 Error: "Registry: Payee not verified"

### What This Error Means

When trying to create a mandate, you got this error because your payee (business) account hasn't been **verified** yet. This is a security feature in the smart contract to prevent unauthorized businesses from creating mandates.

---

## ✅ Solution: Verify Your Payee Account

### Step 1: Navigate to Verification Tool

Open: **http://localhost:3002/admin/verify-payee**

### Step 2: Connect Your Admin Wallet

- This **must be the wallet that deployed the contracts** (contract owner)
- Click "Connect Wallet"
- Select your wallet (Trust Wallet, MetaMask, etc.)

### Step 3: Enter Payee Address to Verify

You have two options:

**Option A: Verify Your Own Wallet**
1. Click the blue button "👤 Use My Wallet Address"
2. Your wallet address will auto-fill

**Option B: Verify Another Wallet**
1. Manually enter the payee's wallet address
2. Format: `0x...`

### Step 4: Click "✅ Verify Payee"

- MetaMask/Trust Wallet will prompt for transaction approval
- Approve the transaction
- Wait for blockchain confirmation
- You'll see: "✅ Payee verified successfully!"

---

## 📋 Complete Workflow

### For Businesses (Payees):

1. **Register** → `/payee/register`
   - Fill in business details
   - Submit registration
   - Anyone can do this

2. **Get Verified** → Contact admin or use `/admin/verify-payee`
   - Only contract owner can verify
   - Blockchain transaction required
   - One-time process

3. **Create Mandates** → `/mandates/create`
   - Now works without errors
   - Can create unlimited mandates

### For Customers (Payers):

1. **Register** → `/payer/register`
   - Fill in personal details
   - Submit registration

2. **Approve Mandates** → Dashboard
   - View pending mandates
   - Approve/reject mandates

3. **Payments** → Automatic
   - Payments collected per schedule
   - Can view payment history

---

## 🔐 Security: Why Verification is Required

### Purpose:
- **Prevents spam**: Not anyone can create mandates
- **Business validation**: Ensures legitimate businesses
- **Regulatory compliance**: KYB (Know Your Business) process
- **Fraud prevention**: Admin review before activation

### Who Can Verify:
- Only the **contract owner** (the wallet that deployed the contracts)
- This is enforced by the smart contract (`Ownable: caller is not the owner`)

### What Gets Verified:
- The payee's wallet address
- Their business registration details
- Their ability to create mandates

---

## 🧪 Testing on Development

### If You Deployed the Contracts:

You **are** the contract owner and can verify accounts:

1. Navigate to `/admin/verify-payee`
2. Connect with the **same wallet** that deployed contracts
3. Click "Use My Wallet Address"
4. Click "Verify Payee"
5. Approve the transaction
6. Done! ✅

### If You Didn't Deploy the Contracts:

You need to:
- Contact whoever deployed the contracts
- Ask them to verify your payee address
- Provide them your wallet address
- They use `/admin/verify-payee` to verify you

---

## 📊 Checking Verification Status

### On Payee Dashboard

Navigate to: **http://localhost:3002/payee/dashboard**

**If Verified:**
- Status badge shows: "✅ Verified" (green)
- No warning messages
- Can create mandates

**If Not Verified:**
- Status badge shows: "⚠️ Unverified" (gray)
- Red warning card appears
- Link to admin verification tool
- Cannot create mandates

---

## 🔧 Troubleshooting

### "Ownable: caller is not the owner"

**Problem:** You're not the contract owner

**Solution:**
- Use the wallet that deployed the contracts
- OR ask the contract owner to verify your account

### "Already verified"

**Problem:** Account is already verified

**Solution:**
- You're good to go! Try creating a mandate again
- Check dashboard shows "Verified" status

### "Not registered"

**Problem:** Wallet address isn't registered as a payee

**Solution:**
- Register first at `/payee/register`
- Then get verified

### Transaction Fails

**Problem:** Gas issues or network problems

**Solution:**
- Ensure you have enough ETH for gas
- Check you're on Base Sepolia network (Chain ID: 84532)
- Try again with higher gas limit

---

## 💡 Production Deployment

In production, you would typically:

1. **Admin Dashboard**: Build a proper admin interface
2. **KYB Process**: Integrate business verification services
3. **Document Upload**: Require business registration documents
4. **Manual Review**: Admin manually reviews and approves
5. **Multi-Sig**: Use multi-signature wallet for admin operations

For now, the `/admin/verify-payee` page serves as a simple verification tool.

---

## 📝 Quick Reference

| Page | URL | Purpose |
|------|-----|---------|
| **Payee Registration** | `/payee/register` | Register new business |
| **Payee Dashboard** | `/payee/dashboard` | View verification status |
| **Admin Verification** | `/admin/verify-payee` | Verify payee accounts |
| **Create Mandate** | `/mandates/create` | Create new mandate (requires verification) |

---

## ✅ After Verification

Once your payee account is verified:

1. Dashboard status badge changes to "Verified" ✅
2. Warning message disappears
3. You can create mandates without errors
4. Business ID (BUS-XXXXXX) works normally
5. Can accept recurring payments from customers

---

## 🎯 Next Steps

1. ✅ Get your payee account verified
2. ✅ Create your first mandate
3. ✅ Test with a payer account
4. ✅ Execute test payment
5. ✅ Deploy to production

---

**Last Updated:** January 10, 2026
**Issue:** Payee not verified
**Status:** Verification tool created ✅
**Admin URL:** http://localhost:3002/admin/verify-payee
