# PayDori

Onchain payments made easy. Professional recurring payment and direct debit solution for blockchain networks.

---

## Overview

PayDori enables automated crypto payments between payers (individuals) and payees (businesses) with:
- ✅ Payer registration with KYC verification
- ✅ Payee (business) registration
- ✅ Mandate creation (recurring & one-time)
- ✅ Multi-currency support (USDT, USDC, DAI)
- ✅ Spending limits enforcement
- ✅ Payment automation

---

## Quick Start

### Prerequisites
- Node.js 20+
- MetaMask or compatible Web3 wallet
- Access to supported blockchain network

### Installation
```bash
cd apps/blockdag-debit
npm install
```

### Development
```bash
npm run dev
```
App runs on: **http://localhost:3002**

### Build
```bash
npm run build
npm start
```

---

## Features

### For Payers (Individuals)
- **Registration** - Register with name, email, spending limits
- **Dashboard** - View mandates, payments, spending limits
- **Mandate Management** - Create, authorize, pause, cancel mandates
- **Payment History** - Track all automated payments
- **Multi-Currency** - Pay in USDT, USDC, or DAI

### For Payees (Businesses)
- **Registration** - Register business with accepted currencies
- **Dashboard** - View customers, revenue, collections
- **Collection Requests** - Submit payment requests
- **Customer Management** - Track customer mandates
- **Revenue Analytics** - Monitor collection success

---

## Smart Contracts (V2)

### Deployed Contracts

| Contract | Address | Purpose |
|----------|---------|---------|
| PayerRegistry | `0xC5bc2eD4F1Fe5bc054aF02B680617092aa87C95a` | Payer registration & verification |
| DirectDebitRegistry V2 | `0xf8908ef3feC09E4314310076EE4807892DF47132` | Mandate management |
| PaymentRequestQueue V2 | `0x971A1D47Ee396ABEdDb90347F57bE06ADebAd73A` | Payment execution |
| PayeeRegistry | See deployment docs | Payee registration |
| PriceOracle | `0x5aFFdaBB422AaaE1041d395825007494F7766F42` | Exchange rates |

---

## Key Pages

| Route | Description |
|-------|-------------|
| `/` | Landing page with payer/payee CTAs |
| `/payer/register` | Payer registration form |
| `/payer/dashboard` | Payer dashboard with stats |
| `/payee/register` | Payee (business) registration |
| `/payee/dashboard` | Payee dashboard with revenue |
| `/mandates` | Mandate management |
| `/payments` | Payment history |
| `/payments/queue` | Payment queue (payees) |

---

## Technology Stack

- **Framework:** Next.js 16 (App Router)
- **UI:** React 19, TailwindCSS 4
- **Web3:** ethers.js 6, wagmi 3
- **Language:** TypeScript 5
- **Network:** Base Sepolia Testnet (configurable)

---

## Design Philosophy

### Professional Banking Aesthetic

- Dark glass morphism theme
- Professional blue/gray color palette
- Clean typography and generous whitespace
- Trust indicators (verification badges)
- Modern banking layouts

Designed to feel like professional financial software, not typical crypto UI.

---

## V2 Features

### Payer Verification Before Mandates
- DirectDebitRegistry V2 verifies payer status
- Only verified payers can create mandates
- Prevents fraud and ensures KYC compliance

### Spending Limits
- Daily, monthly, total limits per currency
- Automatic enforcement by smart contracts
- Real-time tracking in payer dashboard

### Payment Recording
- All payments recorded in PayerRegistry
- Spending limits updated automatically
- Complete audit trail on-chain

---

## Development

### Project Structure
```
apps/blockdag-debit/
├── app/
│   ├── page.tsx           # Landing page
│   ├── layout.tsx         # Root layout
│   ├── globals.css        # Tailwind styles
│   ├── payer/
│   │   ├── register/      # Payer registration
│   │   └── dashboard/     # Payer dashboard
│   ├── payee/
│   │   ├── register/      # Payee registration
│   │   └── dashboard/     # Payee dashboard
│   ├── mandates/          # Mandate management
│   └── payments/          # Payment tracking
├── lib/
│   ├── web3-directdebit.ts  # V2 contract integration
│   └── web3-universal.ts    # Wallet connection
├── package.json
└── README.md
```

### Key Files

**`lib/web3-directdebit.ts`** - All V2 contract interactions
- PayerRegistry functions
- PayeeRegistry functions
- DirectDebitRegistry V2 functions
- PaymentRequestQueue V2 functions

**`app/payer/dashboard/page.tsx`** - Payer dashboard
**`app/payee/dashboard/page.tsx`** - Payee dashboard

---

## Environment

### Network Configuration
Network configuration is handled in `lib/web3-universal.ts`. Currently configured for Base Sepolia Testnet.

To change networks, update the network constants in the config file.

### Supported Currencies
Stablecoin addresses are configured per network in the contracts.

---

## Testing

### Manual Testing

1. **Connect Wallet**
   ```
   Visit http://localhost:3002
   Click "Connect Wallet"
   Select your wallet (MetaMask, Trust Wallet, etc.)
   ```

2. **Register as Payer**
   ```
   Click "Register as Payer"
   Fill registration form
   Submit transaction
   View dashboard
   ```

3. **Register as Payee**
   ```
   Click "Register as Business"
   Fill business details
   Select accepted currencies
   Submit transaction
   View dashboard
   ```

---

## Documentation

### Related Docs
- `../../docs/V2_ARCHITECTURE_UPDATE_2025-12-31.md` - Architecture plan
- `../../docs/DASHBOARDS_COMPLETE.md` - Dashboard implementation
- `../../docs/V2_FINAL_STATUS.md` - V2 deployment status
- `../../docs/WALLET_SELECTOR_FINAL_STATE.md` - Wallet integration
- `../../docs/PROGRAMMATIC_REVOKE_IMPLEMENTATION.md` - Wallet permissions

---

## Roadmap

### Phase 1: Core Functionality ✅
- [x] V2 smart contracts deployed
- [x] Payer registration
- [x] Payee registration
- [x] Dashboards created
- [x] Professional UI
- [x] Multi-wallet support

### Phase 2: Enhanced Features ⏳
- [ ] Mandate creation UI
- [ ] Payment submission flow
- [ ] Email notifications
- [ ] Advanced analytics

### Phase 3: Production ⏳
- [ ] Mainnet deployment
- [ ] Security audit
- [ ] User testing
- [ ] Marketing launch

---

## Contributing

This is a focused application for Web3 direct debit payments.

---

## License

Proprietary

---

**Version:** 1.0.0
**Port:** 3002
**Network:** Base Sepolia Testnet (configurable)
**Status:** Active Development
**Last Updated:** January 17, 2026
