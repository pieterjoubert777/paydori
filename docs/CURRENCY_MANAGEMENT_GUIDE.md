# Currency Management Guide

## Overview

Both payees (businesses) and payers (customers) can now view and manage their allowed/preferred currencies directly from their dashboards.

---

## For Payees (Businesses)

### Accessing Currency Management

Navigate to: **http://localhost:3002/payee/dashboard**

Scroll down to the **"Accepted Currencies"** section.

### What You'll See

- **Grid of 4 currencies**: USDC, DAI, USDT, USDbC
- **Visual indicators**: Active currencies have a blue border and cyan background
- **Action buttons**:
  - Green "✅ Active - Click to Remove" for enabled currencies
  - Blue "➕ Add Currency" for disabled currencies

### Adding a Currency

1. Find the currency you want to add (e.g., USDC)
2. Click the blue **"➕ Add Currency"** button
3. Your wallet will prompt for transaction approval
4. Approve the transaction
5. Wait for blockchain confirmation
6. The currency is now marked as "✅ Active"

### Removing a Currency

1. Find the currency you want to remove
2. Click the green **"✅ Active - Click to Remove"** button
3. Confirm the removal in the popup dialog
4. Approve the blockchain transaction
5. The currency is now disabled

### Use Case

**Why manage currencies?**
- Control which tokens you accept for payments
- Add new stablecoins as they become available
- Remove currencies you no longer want to accept
- Match your business's payment preferences

**Example:**
- You initially accepted only USDC
- Customer wants to pay in DAI
- Add DAI to your accepted currencies
- Customer can now create mandates with DAI

---

## For Payers (Customers)

### Accessing Currency Management

Navigate to: **http://localhost:3002/payer/dashboard**

Scroll down to the **"Preferred Currencies"** section.

### What You'll See

Same as payees:
- Grid of 4 currencies
- Visual indicators for active currencies
- Add/Remove buttons

### Adding a Currency

Same process as payees:
1. Click "➕ Add Currency"
2. Approve transaction
3. Currency is now in your preferred list

### Removing a Currency

Same process as payees:
1. Click "✅ Active - Click to Remove"
2. Confirm removal
3. Approve transaction

### Use Case

**Why manage preferred currencies?**
- Specify which tokens you prefer to pay with
- Businesses can see your preferences
- Better matching with mandate requirements
- Flexibility in payment options

**Example:**
- You hold mostly USDT
- Mark USDT as preferred
- Businesses creating mandates for you can see you prefer USDT
- Payments can be made in the currency you already have

---

## Available Currencies

| Currency | Symbol | Contract Address | Network |
|----------|--------|------------------|---------|
| **USD Coin** | USDC | `0x6F74A75dffc02BaafbDcEDeF4508F2931d0608BE` | Base Sepolia |
| **Dai Stablecoin** | DAI | `0x4BBe9439A8Bb3D2E4762e4163885e2506113A407` | Base Sepolia |
| **Tether** | USDT | `0xF19f4490A7fCCfEf2DaB8199ACDB2Dc1B9027C18` | Base Sepolia |
| **USD Base Coin** | USDbC | `0xfDd62342b004AfA5456e8f08CB704238ecaa8d69` | Base Sepolia |

---

## How It Works (Technical)

### For Payees

**Smart Contract Functions:**
```solidity
function addAcceptedCurrency(address currency)
function removeAcceptedCurrency(address currency)
function getPayeeDetails(address payee) returns (..., address[] acceptedCurrencies, ...)
```

**Process:**
1. User clicks "Add Currency"
2. Frontend calls `PayeeRegistry.addAcceptedCurrency(tokenAddress)`
3. Blockchain transaction executes
4. `CurrencyAdded` event emitted
5. Dashboard refreshes to show updated list

### For Payers

**Smart Contract Functions:**
```solidity
function updatePreferredCurrencies(address[] memory currencies)
function getPayerDetails(address payer) returns (..., address[] preferredCurrencies, ...)
```

**IMPORTANT:** The PayerRegistry contract does NOT have individual `addPreferredCurrency` or `removePreferredCurrency` functions. Instead, it uses `updatePreferredCurrencies` which replaces the entire array.

**Process:**
1. User clicks "Add Currency"
2. Frontend creates new array: `[...existingCurrencies, newCurrency]`
3. Frontend calls `PayerRegistry.updatePreferredCurrencies(newArray)`
4. Blockchain transaction executes
5. Dashboard refreshes to show updated list

**Why Different?**
- **PayeeRegistry**: Individual add/remove functions for granular control (businesses need fine-grained management)
- **PayerRegistry**: Array replacement for simpler contract design (customers typically set preferences once)

The CurrencyManager component handles both cases transparently, so users don't notice the difference.

---

## Component Features

### Visual Feedback

**Active Currency:**
- Blue border (`2px solid #00d4ff`)
- Cyan background (`rgba(0, 212, 255, 0.1)`)
- Green button "✅ Active - Click to Remove"

**Inactive Currency:**
- Gray border (`1px solid rgba(255, 255, 255, 0.1)`)
- Dark background (`rgba(19, 24, 35, 0.6)`)
- Blue button "➕ Add Currency"

### Status Messages

**Success:**
```
✅ USDC added successfully!
✅ DAI removed successfully!
```

**Error:**
```
❌ Failed to add USDC: [error message]
❌ Transaction cancelled
```

**Info:**
```
ℹ️ USDC is already in your list
⏳ Adding USDC...
⏳ Waiting for confirmation...
```

---

## Quick Actions Update

### Payer Dashboard Changes

**Before:**
- View Approved Mandates
- ⚙️ Manage Spending Limits ❌ (didn't make sense)
- Payment History

**After:**
- 📋 View Approved Mandates
- ✅ Pending Approvals (Coming Soon)
- 💰 Payment History

**Reasoning:**
- Spending limits are controlled by mandates
- Separate spending limit management was redundant
- "Pending Approvals" is more relevant for payers

---

## Troubleshooting

### "Missing revert data" or CALL_EXCEPTION

**Problem:** Getting "missing revert data" error when adding currency

**Cause:** You are not registered as a payer/payee yet

**Solution:**
1. Navigate to the registration page (`/payer/register` or `/payee/register`)
2. Complete the registration process first
3. Then try adding currencies again

### "Not active" Error

**Problem:** Account exists but is deactivated

**Solution:**
- Contact support to reactivate your account
- Admin may have suspended your account for review

### "Transaction Failed"

**Problem:** Blockchain transaction was rejected

**Solutions:**
- Ensure you have enough ETH for gas fees
- Check you're on Base Sepolia network (Chain ID: 84532)
- Try again with higher gas limit

### "Currency already in list"

**Problem:** Trying to add a currency that's already active

**Solution:** Refresh the page to see current status

### "Failed to remove currency"

**Problem:** Smart contract rejected removal

**Possible Causes:**
- Active mandates using this currency
- Blockchain network issue

**Solution:**
- Check console for detailed error
- Try again later

### Changes Not Showing

**Problem:** Added currency but not visible

**Solution:**
- Wait for blockchain confirmation (5-10 seconds)
- Page auto-refreshes after transaction
- Manual refresh if needed (F5)

---

## Testing

### Test Flow (Payee):

1. Navigate to `/payee/dashboard`
2. Scroll to "Accepted Currencies"
3. Click "Add Currency" on DAI
4. Approve transaction in wallet
5. See status: "⏳ Adding DAI..."
6. Wait for confirmation
7. See status: "✅ DAI added successfully!"
8. DAI now shows "✅ Active"
9. Click "Active - Click to Remove"
10. Confirm removal
11. Approve transaction
12. DAI removed from list

### Test Flow (Payer):

Same as above, but:
- Navigate to `/payer/dashboard`
- Section is called "Preferred Currencies"

---

## Best Practices

### For Payees

1. **Accept multiple currencies** - Gives customers flexibility
2. **Start with major stablecoins** - USDC and USDT most common
3. **Test with small amounts first** - Before accepting in production
4. **Monitor currency stability** - Remove unstable tokens

### For Payers

1. **Select currencies you actually hold** - Avoid adding currencies you don't have
2. **Update as your portfolio changes** - Keep list current
3. **Match business requirements** - Check what businesses accept
4. **Consider transaction fees** - Some currencies may have lower fees

---

## Production Considerations

### Security

- ✅ Only wallet owner can modify their own currencies
- ✅ Smart contract enforces permissions
- ✅ Transactions are atomic (all-or-nothing)
- ✅ Event logs for audit trail

### Gas Costs

- Adding currency: ~50,000-100,000 gas
- Removing currency: ~30,000-50,000 gas
- Estimate: $0.01-$0.05 per transaction on Base

### Limitations

- Cannot add custom tokens (only predefined list)
- No bulk add/remove (one at a time)
- Requires gas for each operation

### Future Enhancements

- [ ] Bulk currency management
- [ ] Currency analytics (most used, etc.)
- [ ] Auto-accept popular currencies
- [ ] Currency conversion rates display
- [ ] Transaction history per currency

---

**Last Updated:** January 10, 2026
**Feature:** Currency Management
**Status:** ✅ Fully Implemented
**Pages:**
- `/payee/dashboard` - Accepted Currencies
- `/payer/dashboard` - Preferred Currencies
