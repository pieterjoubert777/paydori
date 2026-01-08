# End-to-End Payment Flow Test Guide 🧪

**Complete Direct Debit test:** Business registers → Creates subscription → Customer pays

---

## 📋 **Quick Summary**

**You'll create:** A $50/month recurring subscription
**What happens:** USDC automatically transfers from payer to payee
**Time needed:** 15-20 minutes
**Tools:** Browser + MetaMask + Terminal

---

## ✅ **Prerequisites**

- [x] MetaMask on Base Sepolia (Chain ID: 84532)
- [x] 100,000 USDC in wallet (Mock token)
- [x] ~0.008 ETH for gas
- [x] Apps running (localhost:3002)
- [x] All contracts deployed

**Your wallet:** `0xE5d037730E2f3d58391E724652B8833077aBe0f2`

---

## 🧪 **The 8-Step Test Flow**

### **STEP 1: Register as Payee** 🏢
**Via Browser:** http://localhost:3002/payee/register

**Fill in:**
```
Legal Name:          My SaaS Company
Business Number:     123456789
Creditor Scheme ID:  CRED-001
Contact Email:       business@example.com
Accepted Currencies: USDC (select from dropdown)
```

**Click:** "Register Payee" → Confirm in MetaMask
**Result:** ✅ "Payee registered successfully"

---

### **STEP 2: Verify Payee** ✅
**Via Terminal:**

1. **Edit the script:**
   ```bash
   # Open: bdagswap/scripts/verify-payee.ts
   # Replace: "REPLACE_WITH_PAYEE_WALLET_ADDRESS"
   # With: Your wallet address (0xE5d037730E2f3d58391E724652B8833077aBe0f2)
   ```

2. **Run:**
   ```bash
   cd bdagswap
   npx hardhat run scripts/verify-payee.ts --network baseSepolia
   ```

3. **Confirm in MetaMask**

**Result:** ✅ "Payee is now VERIFIED!"

**Why this step?** By default, new payees are "Unverified" and need admin approval. Since you're the contract deployer, you have VERIFIER_ROLE and can verify yourself.

---

### **STEP 3: Create Mandate** 📝
**Via Browser:** http://localhost:3002/mandates/create

**Fill in:**
```
Mandate Type:        Recurring
Payee Address:       [Auto-fills with your address]
Payer Address:       [Use YOUR same address - for testing]
Collection Amount:   50
Maximum Amount:      60
Base Currency:       USD
Allowed Currencies:  USDC
Start Date:          [Tomorrow]
End Date:            [1 year from now]
Payment Day:         1
Period Unit:         1
Period Type:         MONTH
Mandate Reference:   SUB-2026-001
Creditor Scheme ID:  CRED-001
```

**Click:** "Create Mandate" → Confirm in MetaMask
**Result:** ✅ Success message with **mandate address**

**⚠️ IMPORTANT: Copy the mandate address!**
```
Mandate Address: 0x__________________ ← SAVE THIS!
```

---

### **STEP 4: Register as Payer** 👤
**Via Browser:** http://localhost:3002/payer/register

**Fill in:**
```
Name:                  John Customer
Email:                 customer@example.com
Phone:                 +1234567890
Preferred Currencies:  USDC
Max Spending Limit:    1000
```

**Click:** "Register Payer" → Confirm in MetaMask
**Result:** ✅ "Payer registered successfully"

---

### **STEP 5: Authorize Mandate** ✍️
**Via Terminal:**

1. **Edit the script:**
   ```bash
   # Open: bdagswap/scripts/authorize-mandate.ts
   # Replace: "REPLACE_WITH_YOUR_MANDATE_ADDRESS"
   # With: Your actual mandate address from Step 2
   ```

2. **Run:**
   ```bash
   cd bdagswap
   npx hardhat run scripts/authorize-mandate.ts --network baseSepolia
   ```

3. **Confirm in MetaMask**

**Result:** ✅ "Mandate is now ACTIVE"

---

### **STEP 6: Approve Token Spending** 💳
**Via Terminal:**

```bash
cd bdagswap
npx hardhat run scripts/approve-tokens.ts --network baseSepolia
```

**What this does:** Gives AutoSwapPaymentQueue permission to pull USDC from your wallet

**Confirm in MetaMask**

**Result:** ✅ "AutoSwapQueue can now spend your USDC!"

---

### **STEP 7: Execute Payment** 💸
**Via Terminal:**

1. **Edit the script:**
   ```bash
   # Open: bdagswap/scripts/execute-payment.ts
   # Replace: "REPLACE_WITH_YOUR_MANDATE_ADDRESS"
   # With: Your actual mandate address from Step 2
   ```

2. **Run:**
   ```bash
   cd bdagswap
   npx hardhat run scripts/execute-payment.ts --network baseSepolia
   ```

3. **Confirm TWO transactions in MetaMask:**
   - First: Submit payment request
   - Second: Execute payment

**What happens:**
```
1. Contract submits payment request ($50 USD)
2. Contract pulls USDC from your wallet
3. Contract sends USDC to payee (you)
4. Contract collects 0.05% fee
5. ✅ Payment complete!
```

**Result:**
```
✅ Payment executed!
💰 USDC Balance changed
📊 Transaction hash shown
```

---

### **STEP 8: Verify on BaseScan** 🔍
**Via Browser:**

1. **Copy transaction hash** from Step 6 output
2. **Visit:** `https://sepolia.basescan.org/tx/[TRANSACTION_HASH]`
3. **Check:**
   - Status: Success ✅
   - From: Your address
   - To: AutoSwapPaymentQueue
   - Token transfers visible

**What to look for:**
- USDC transfer from payer → contract
- USDC transfer from contract → payee
- Fee collection (0.05%)

**Result:** ✅ On-chain proof of payment!

---

## 🎉 **SUCCESS CRITERIA**

You've successfully tested the platform if:

- [x] Payee registered on-chain
- [x] Payee verified by admin
- [x] Mandate created and stored
- [x] Payer registered on-chain
- [x] Mandate authorized (ACTIVE status)
- [x] Tokens approved for spending
- [x] Payment executed successfully
- [x] Transaction visible on BaseScan
- [x] USDC balances changed correctly

---

## 📊 **What You Just Proved**

### **Technical Success:**
✅ Smart contracts work end-to-end
✅ Frontend → Contracts integration works
✅ Token transfers execute correctly
✅ Oracle pricing works
✅ Gas costs are reasonable (~$0.01 total)
✅ All transactions confirmed on Base Sepolia

### **Business Success:**
✅ Complete subscription flow functional
✅ User experience is smooth
✅ Platform ready for real customers
✅ AutoSwap infrastructure tested
✅ First-mover advantage on Base validated

---

## 🔄 **Testing Additional Scenarios**

Once the basic flow works, try:

### **Scenario 2: Different Payer**
- Use a second wallet as payer
- Create mandate with different addresses
- Test actual customer → business flow

### **Scenario 3: Multiple Payments**
- Execute payment again with same mandate
- Verify recurring functionality
- Check payment history

### **Scenario 4: Multiple Currencies**
- Create mandate accepting USDC + DAI
- Test currency fallback logic
- Verify oracle conversions

### **Scenario 5: Payment Failure**
- Try payment with insufficient balance
- Verify error handling
- Check failed payment status

---

## 🐛 **Troubleshooting**

### **"Transaction Failed" during registration**
- Check you're on Base Sepolia (Chain ID: 84532)
- Verify you have gas (ETH)
- Try refreshing MetaMask

### **"Mandate not found"**
- Double-check you copied the full address (0x...)
- Verify it's 42 characters long
- Check you're on correct network

### **"Insufficient allowance"**
- Re-run approve-tokens.ts
- Check approval succeeded
- Verify AutoSwapPaymentQueue address is correct

### **"Payment execution failed"**
- Verify mandate is ACTIVE (not PENDING)
- Check you have USDC balance
- Ensure tokens are approved
- Try manual execution via contract

### **Can't see transaction on BaseScan**
- Wait 10-15 seconds for indexing
- Refresh the page
- Check you're on sepolia.basescan.org (not mainnet)

---

## 📸 **Document Your Success**

### **Screenshots to Take:**
1. ✅ Payee registration success
2. ✅ Mandate created (with address)
3. ✅ Payer registration success
4. ✅ Terminal output showing "Payment executed!"
5. ✅ BaseScan transaction page
6. ✅ USDC balance before/after

### **For Demo Video:**
- Show full flow in 2-3 minutes
- Highlight "set once, forget forever"
- Emphasize no manual approval each month
- Show BaseScan verification

---

## 🚀 **After Testing Successfully**

### **Next Steps:**

1. **Create Demo Video** (This week)
   - Record full flow
   - Add voiceover explaining unique value
   - Upload to YouTube/Loom

2. **Deploy to Mainnet** (Next week)
   - Get 0.05 ETH on Base Mainnet
   - Deploy all contracts
   - Use real USDC/DAI
   - Test with real Uniswap pools

3. **Beta Launch** (Week 3-4)
   - Reach out to 50 Web3 SaaS companies
   - Offer free setup for first 10
   - Get 5 beta customers
   - Collect testimonials

4. **Scale** (Month 2+)
   - Build case studies
   - Apply for Base grants
   - SEO for "crypto subscriptions"
   - Partnership with crypto payroll companies

---

## 💰 **Revenue Reminder**

**Your platform enables:**
- Web3 SaaS: Recurring subscriptions in crypto
- Crypto Payroll: Multi-currency payments
- Creator Economy: Subscriptions with any token

**Revenue potential:**
- 100 customers × $100/month avg
- = $10,000/month
- = **$120,000/year**

**With AutoSwap (unique feature):**
- No competitor has this
- First-mover on Base
- Coinbase ecosystem credibility

---

## ✅ **Test Completion Checklist**

Before moving to mainnet:

- [ ] All 8 steps completed successfully
- [ ] Transaction verified on BaseScan
- [ ] USDC transfers confirmed
- [ ] Screenshots taken
- [ ] No errors in any step
- [ ] Comfortable with UI flow
- [ ] Ready to demo to others

Once complete:
- [ ] Demo video created (2-3 min)
- [ ] Landing page live
- [ ] First customer outreach drafted
- [ ] Mainnet deployment planned

---

## 🎯 **You're Testing Real Business Value**

This isn't just a technical demo - you're testing:

1. ✅ **Product-Market Fit:** Does this solve a real problem?
2. ✅ **User Experience:** Is it easy enough for businesses to use?
3. ✅ **Technical Reliability:** Do contracts work as expected?
4. ✅ **Competitive Advantage:** Is AutoSwap truly unique?

**If all 8 steps work → You have a viable product!**

---

## 📞 **Need Help?**

If you get stuck:
1. Check error message in MetaMask
2. Look at transaction on BaseScan
3. Verify contract addresses match
4. Check network is Base Sepolia (84532)
5. Review troubleshooting section above

**Common issues are usually:**
- Wrong network
- Need to approve tokens
- Mandate not authorized
- Out of gas

---

## 🎉 **Ready to Start?**

**Open http://localhost:3002 and begin with Step 1!**

Good luck! 🚀

---

**Guide Version:** 1.0
**Last Updated:** January 7, 2026
**Platform Status:** Ready for Testing ✅
