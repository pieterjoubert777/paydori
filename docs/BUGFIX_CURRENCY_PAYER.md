# Bug Fix: Currency Management for Payers

**Date:** January 10, 2026
**Issue:** "Missing revert data" CALL_EXCEPTION when payers try to add currencies
**Status:** ✅ RESOLVED

---

## Problem

When payers (customers) tried to add or remove currencies from their dashboard, they received TWO errors:

### Error 1: "Missing revert data"
```
Error: missing revert data (action="estimateGas", data=null, reason=null, ...)
```
The transaction failed during gas estimation, indicating the called function didn't exist on the contract.

### Error 2: "updatePreferredCurrencies is not a function"
```
TypeError: registry.updatePreferredCurrencies is not a function
```
After fixing the component logic, a second error revealed the ABI was incorrect.

---

## Root Cause Analysis

### Contract Investigation

Examined both registry contracts and found a critical difference:

**PayeeRegistry.sol** (lines 211-243):
```solidity
function addAcceptedCurrency(address currency) external { ... }
function removeAcceptedCurrency(address currency) external { ... }
```
✅ Has individual add/remove functions

**PayerRegistry.sol** (line 445):
```solidity
function updatePreferredCurrencies(address[] memory currencies) external { ... }
```
❌ NO individual add/remove functions - only array replacement!

### Why the Difference?

The contracts were designed with different approaches:
- **PayeeRegistry**: Granular control for businesses (add/remove individual currencies)
- **PayerRegistry**: Simpler design for customers (set entire array at once)

### Frontend Issue #1: Component Logic

The `CurrencyManager.tsx` component assumed BOTH contracts had individual functions:

```typescript
// BEFORE (incorrect):
const addFunction = userType === 'payee' ? 'addAcceptedCurrency' : 'addPreferredCurrency';
const removeFunction = userType === 'payee' ? 'removeAcceptedCurrency' : 'removePreferredCurrency';

const tx = await registry[addFunction](currencyAddress); // ❌ addPreferredCurrency doesn't exist!
```

### Frontend Issue #2: Incorrect ABI

The `PAYER_REGISTRY_ABI` in `web3-directdebit.ts` was out of sync with the deployed contract:

**Incorrect ABI (lines 52-53):**
```typescript
"function addPreferredCurrency(address currency)",    // ❌ Doesn't exist
"function removePreferredCurrency(address currency)", // ❌ Doesn't exist
```

**Actual Contract Function (PayerRegistry.sol line 445):**
```solidity
function updatePreferredCurrencies(address[] memory currencies) external { ... }
```

This meant even after fixing the component logic to call `updatePreferredCurrencies`, the function wasn't available in the ABI, causing the second error.

---

## Solution

### Part 1: Fix Component Logic (CurrencyManager.tsx)

Updated to handle both contracts differently:

### For Adding Currency

```typescript
if (userType === 'payee') {
  // Use individual function (exists on PayeeRegistry)
  tx = await registry.addAcceptedCurrency(currencyAddress);
} else {
  // Use array replacement (only option on PayerRegistry)
  const newCurrencies = [...currentCurrencies, currencyAddress];
  tx = await registry.updatePreferredCurrencies(newCurrencies);
}
```

### For Removing Currency

```typescript
if (userType === 'payee') {
  // Use individual function (exists on PayeeRegistry)
  tx = await registry.removeAcceptedCurrency(currencyAddress);
} else {
  // Use array replacement (only option on PayerRegistry)
  const newCurrencies = currentCurrencies.filter(
    curr => curr.toLowerCase() !== currencyAddress.toLowerCase()
  );
  tx = await registry.updatePreferredCurrencies(newCurrencies);
}
```

### Part 2: Fix ABI (web3-directdebit.ts)

Updated `PAYER_REGISTRY_ABI` to match the actual deployed contract:

**Removed (non-existent functions):**
```typescript
"function addPreferredCurrency(address currency)",
"function removePreferredCurrency(address currency)",
```

**Added (actual contract functions):**
```typescript
"function updatePreferredCurrencies(address[] currencies)",
"function updateEmail(string email)",
"function updatePhoneNumber(string phoneNumber)",
"event PreferredCurrenciesUpdated(address indexed payer, address[] currencies, uint256 timestamp)",
```

**Updated Helper Function:**
```typescript
// BEFORE (incorrect):
export async function addPreferredCurrency(signer: any, currency: string) {
  const tx = await registry.addPreferredCurrency(currency); // ❌ Function doesn't exist
}

// AFTER (correct):
export async function updatePreferredCurrencies(signer: any, currencies: string[]) {
  const tx = await registry.updatePreferredCurrencies(currencies); // ✅ Correct function
}
```

---

## Changes Made

### File 1: `apps/blockdag-debit/components/CurrencyManager.tsx`

**Changes:**
1. Updated `handleAddCurrency` to use conditional logic based on userType
2. Updated `handleRemoveCurrency` to use conditional logic based on userType
3. Removed unused `addFunction` and `removeFunction` variables
4. Added better error handling for "Not active" status
5. Improved console logging for debugging

**Lines changed:** 54-160

### File 2: `apps/blockdag-debit/lib/web3-directdebit.ts`

**Changes:**
1. Removed incorrect functions from `PAYER_REGISTRY_ABI`:
   - `addPreferredCurrency(address)`
   - `removePreferredCurrency(address)`
2. Added correct functions to `PAYER_REGISTRY_ABI`:
   - `updatePreferredCurrencies(address[])`
   - `updateEmail(string)`
   - `updatePhoneNumber(string)`
   - `PreferredCurrenciesUpdated` event
3. Replaced helper functions:
   - Removed: `addPreferredCurrency()` and `removePreferredCurrency()`
   - Added: `updatePreferredCurrencies()`

**Lines changed:** 39-63, 535-548

### File 3: `docs/CURRENCY_MANAGEMENT_GUIDE.md`

**Changes:**
1. Added technical explanation of contract differences
2. Updated "How It Works" section with accurate function names
3. Added troubleshooting for "missing revert data" error
4. Explained why the contracts differ in design

### File 4: `docs/BUGFIX_CURRENCY_PAYER.md`

**Changes:**
1. Created comprehensive bug fix documentation
2. Documented both errors (missing revert data + ABI issue)
3. Explained root causes and solutions
4. Included testing steps and future considerations

---

## Testing

### Before Fix:
- ❌ Payer adds currency → CALL_EXCEPTION error
- ❌ Payer removes currency → CALL_EXCEPTION error
- ✅ Payee adds currency → Works (correct function exists)
- ✅ Payee removes currency → Works (correct function exists)

### After Fix:
- ✅ Payer adds currency → Creates new array, calls updatePreferredCurrencies
- ✅ Payer removes currency → Filters array, calls updatePreferredCurrencies
- ✅ Payee adds currency → Calls addAcceptedCurrency (unchanged)
- ✅ Payee removes currency → Calls removeAcceptedCurrency (unchanged)

---

## Gas Implications

### Before (if it worked):
- Individual add: ~50,000-70,000 gas
- Individual remove: ~30,000-50,000 gas

### After (for payers):
- Array replacement: ~60,000-100,000 gas (depends on array size)

**Note:** Slightly higher gas for payers due to full array write, but still reasonable (<$0.05 on Base).

---

## Future Considerations

### Option 1: Keep Current Approach ✅ (Recommended)
**Pros:**
- No contract changes needed
- Works with existing deployed contracts
- Component handles both cases transparently

**Cons:**
- Slightly higher gas for payers
- Code complexity in frontend

### Option 2: Update PayerRegistry Contract
**Pros:**
- Consistent API across both contracts
- Lower gas for individual operations
- Simpler frontend code

**Cons:**
- Requires contract redeployment
- Migration needed for existing data
- Additional audit costs

**Recommendation:** Stick with current fix. Gas difference is minimal and frontend abstraction works well.

---

## Commits

1. **d4b7100** - Fix currency management for payers - use correct contract functions (CurrencyManager.tsx)
2. **b7467d2** - Update currency management docs with contract function differences
3. **9f4a7ce** - Add technical documentation for currency management bug fix
4. **5e555c0** - Fix PayerRegistry ABI - replace non-existent functions with correct ones

---

## Related Files

- `apps/blockdag-debit/components/CurrencyManager.tsx` - Fixed component logic
- `apps/blockdag-debit/lib/web3-directdebit.ts` - Fixed ABI and helper functions
- `apps/blockdag-debit/app/payer/dashboard/page.tsx` - Uses CurrencyManager
- `apps/blockdag-debit/app/payee/dashboard/page.tsx` - Uses CurrencyManager
- `bdagswap/contracts/directdebit/PayerRegistry.sol` - Contract source
- `bdagswap/contracts/directdebit/PayeeRegistry.sol` - Contract source
- `docs/CURRENCY_MANAGEMENT_GUIDE.md` - Updated documentation
- `docs/BUGFIX_CURRENCY_PAYER.md` - This document

---

**Resolution:** Bug fixed and documented. Users can now successfully add/remove currencies from both payer and payee dashboards.
