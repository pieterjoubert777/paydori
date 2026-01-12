# Mandate Approval Testing - Quick Start Guide

**Date:** January 13, 2026
**Status:** Ready to Begin Testing

---

## What's Ready

✅ **Build Status:** Project builds successfully with no errors
✅ **Test Guide:** Comprehensive testing guide created (`MANDATE_APPROVAL_TEST_GUIDE.md`)
✅ **Execution Tracker:** Test progress log ready (`TEST_EXECUTION_LOG.md`)
✅ **Feature:** Mandate approval UI fully implemented (commit `c37353e`)

---

## Start Testing Now

### Step 1: Start Dev Server

```bash
cd C:\Users\piete\bdagxchange\apps\blockdag-debit
npm run dev
```

The server will start on **http://localhost:3002**

### Step 2: Prepare Your Wallets

You need two separate wallets:

**Wallet A (Payee/Business):**
- Must be registered with PayeeRegistry
- Needs Base Sepolia ETH for gas
- Will create test mandates

**Wallet B (Payer/Customer):**
- Must be registered with PayerRegistry
- Needs Base Sepolia ETH for gas
- Needs test tokens (USDC, USDT, DAI)
- Will approve/reject mandates

### Step 3: Follow the Test Guide

Open `docs/MANDATE_APPROVAL_TEST_GUIDE.md` and follow the phases sequentially:

1. **Phase 1:** Setup & Prerequisites
2. **Phase 2:** Create Test Mandates
3. **Phase 3:** Access Approvals Page
4. **Phase 4-14:** Test all features

### Step 4: Track Your Progress

Update `docs/TEST_EXECUTION_LOG.md` as you complete each phase:
- Mark checkboxes as you complete steps
- Document any issues found
- Note transaction hashes
- Record wallet addresses and IDs

---

## Key URLs

**Main Pages:**
- Home: http://localhost:3002
- Payer Approvals: http://localhost:3002/payer/approvals
- Create Mandate: http://localhost:3002/mandates/create
- ID Migration: http://localhost:3002/migrate-ids
- Payer Dashboard: http://localhost:3002/payer/dashboard

**Wallet Tools:**
- Wallet Diagnostics: http://localhost:3002/wallet-diagnostics

---

## Quick Reference

### Network Details
- **Network:** Base Sepolia Testnet
- **Chain ID:** 84532
- **RPC:** https://sepolia.base.org

### Contract Addresses
```
PayeeRegistry:  0x7ff9813dD346c18674ff2CEa421C5Eb14798824e
PayerRegistry:  0x4CE92397a4B17A48cd6626012195f5fB10f51836
DirectDebitRegistry: 0x460296684EF7b5Bd9b6767eeCc5E39e5BcC410Cc
```

### Test Token Addresses
```
USDC: 0x036CbD53842c5426634e7929541eC2318f3dCF7e
USDT: 0x4E86A4e89Cf81a3E0D5BCcE66b1B4Bf03f2E127E
DAI:  0x68194a729C2450ad26072b3D33ADaCbcef39D574
```

---

## What We're Testing

### Core Features
1. **View pending mandates** - Tab-based dashboard
2. **Review mandate details** - Comprehensive modal
3. **Approve mandates** - With confirmation checkbox
4. **Reject mandates** - Two-step confirmation
5. **Suspend active mandates** - Temporary pause
6. **Cancel mandates** - Permanent termination
7. **Tab navigation** - Filter by status
8. **Empty states** - Helpful messages
9. **Error handling** - Graceful failures
10. **Responsive design** - Mobile to desktop
11. **ID system** - PAY-XXXXXX and BUS-XXXXXX display

---

## Expected Test Duration

- **Full test suite:** 2-3 hours
- **Quick smoke test:** 30 minutes (Phases 1-6)
- **Per phase:** 10-15 minutes average

---

## If You Find Issues

1. **Stop and document** in TEST_EXECUTION_LOG.md
2. **Note the phase and step** where issue occurred
3. **Take screenshots** if visual issue
4. **Copy error messages** from console
5. **We'll fix and re-test** before proceeding

---

## Success Criteria

The testing is successful when:

✅ All 14 phases complete without blocking issues
✅ Approve, reject, suspend, and cancel all work
✅ UI responsive and error-free
✅ Customer IDs display correctly
✅ No console errors during operations

---

## Need Help?

- Check `MANDATE_APPROVAL_TEST_GUIDE.md` for detailed instructions
- Look at "Common Issues & Solutions" section
- Check browser console (F12) for error details
- Review `TEST_EXECUTION_LOG.md` to see where you are

---

**Ready to begin? Start the dev server and open Phase 1 in the test guide!**

🚀 Good luck with testing!
