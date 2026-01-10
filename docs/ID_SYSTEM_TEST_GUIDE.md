# ID System Testing Guide

## Overview
The Direct Debit platform now includes a human-readable ID system:
- **BUS-XXXXXX** - Business/Payee IDs
- **PAY-XXXXXX** - Payer IDs
- IDs are sequential and stored in browser localStorage

## Testing Steps

### 1. Check Current ID System Status

Navigate to: http://localhost:3002/migrate-ids

This page shows:
- Number of payees with IDs
- Number of payers with IDs
- Number of tracked mandates

### 2. Register Test Accounts

#### Register as Payee (Business)
1. Navigate to: http://localhost:3002/payee/register
2. Connect wallet (Trust Wallet or MetaMask)
3. Fill in business details:
   - Legal Name: "Test Business Inc"
   - Business Number: "TEST-12345"
   - Contact Email: "test@business.com"
   - Select accepted currencies (USDC, USDT, etc.)
4. Submit registration
5. After successful registration, you should receive a **BUS-000001** ID (or next sequential)

#### Register as Payer (Customer)
1. **Use a different wallet** (or browser incognito mode)
2. Navigate to: http://localhost:3002/payer/register
3. Connect wallet
4. Fill in payer details:
   - Full Name: "John Doe"
   - Email: "john@example.com"
   - Phone: "+1234567890"
   - Select preferred currencies
   - Set spending limit: 10000
5. Submit registration
6. After successful registration, you should receive a **PAY-000001** ID (or next sequential)

### 3. Verify IDs on Dashboards

#### Payee Dashboard
1. Navigate to: http://localhost:3002/payee/dashboard
2. Your Business ID should be displayed prominently (BUS-XXXXXX)

#### Payer Dashboard
1. Navigate to: http://localhost:3002/payer/dashboard
2. Your Payer ID should be displayed prominently (PAY-XXXXXX)

### 4. Test Mandate Creation with IDs

1. Connect as the **business/payee** wallet
2. Navigate to: http://localhost:3002/mandates/create
3. You should see:
   - Your Business ID (BUS-XXXXXX) displayed below the payee wallet address
   - Wallet address is auto-filled and disabled

4. Enter the **payer's wallet address** in the "Payer (Customer) Wallet Address" field
5. If the payer is registered, you should see:
   - Customer ID (PAY-XXXXXX) displayed below the payer address
   - Green badge with the customer ID

6. If the payer is NOT registered, you should see:
   - Warning message: "⚠️ Customer not registered yet. They can still use this mandate after registering."
   - Orange warning badge

7. Fill in remaining mandate details:
   - Collection Amount: 50
   - Maximum Amount: 60
   - Base Currency: USD
   - Select accepted currencies (click USDC)
   - Start Date: Tomorrow
   - End Date: One year from now
   - Payment Day: 1
   - Period: Every 1 Month(s)

8. Submit the mandate

9. After successful creation:
   - Mandate should be registered in the ID system
   - Check console for: "✅ Mandate registered in ID system"

### 5. Verify Mandate Tracking

1. Navigate to: http://localhost:3002/migrate-ids
2. The "Tracked Mandates" counter should have increased
3. Console should show mandate details with both payer and payee IDs

### 6. Test Migration Tool (if needed)

If you registered accounts BEFORE the ID system was implemented:

1. Navigate to: http://localhost:3002/migrate-ids
2. Click "Migrate My Registrations"
3. System will:
   - Check if you're registered as payer or payee
   - Assign sequential IDs if not already assigned
   - Display your new IDs

## Expected Behavior

### ID Format
- Payee IDs: `BUS-000001`, `BUS-000002`, etc.
- Payer IDs: `PAY-000001`, `PAY-000002`, etc.
- IDs are sequential and unique

### ID Display
- **Business ID Badge**: Cyan background (rgba(0, 212, 255, 0.1))
- **Customer ID Badge**: Green background (rgba(0, 255, 136, 0.1))
- **Warning Badge**: Orange background (rgba(255, 152, 0, 0.1))

### Mandate Registration
- After mandate creation, mandate is stored with:
  - Mandate address (smart contract)
  - Mandate reference (MNDT-XXXXXX)
  - Payer address
  - Payee address
  - Payer ID (PAY-XXXXXX)
  - Payee ID (BUS-XXXXXX)

## Troubleshooting

### "No ID displayed"
- Run the migration tool at http://localhost:3002/migrate-ids
- Click "Migrate My Registrations"

### "Customer not registered" warning
- This is expected if the payer hasn't registered yet
- The mandate can still be created
- Payer can register later and approve the mandate

### IDs not persisting
- IDs are stored in browser localStorage
- Clearing browser data will reset IDs
- Use the export/import feature in the migration tool for backup

### Different IDs in different browsers
- IDs are browser-specific (localStorage)
- In production, IDs should be stored in a backend database
- For now, export data from one browser and import to another

## Console Debugging

Open browser console (F12) and check for:
- `✅ Mandate registered in ID system`
- `[PayerDashboard] Loaded payer details:` with ID
- `[PayeeDashboard] Loaded payee details:` with ID

## Network Requirements

- **Network**: Base Sepolia (Chain ID: 84532)
- **RPC**: https://sepolia.base.org
- **Block Explorer**: https://sepolia.basescan.org

## Test Wallets

For testing, you'll need:
1. **Wallet 1 (Payee)**: For business registration
2. **Wallet 2 (Payer)**: For customer registration
3. Both wallets should be on Base Sepolia network
4. Both wallets should have some test ETH for gas fees

---

**Last Updated:** January 10, 2026
**Feature Status:** ✅ Fully Implemented
**Next Steps:** Deploy to production with backend database for ID persistence
