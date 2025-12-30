# BlockDAG Direct Debit

Professional recurring payment and direct debit solution for BlockDAG Network.

---

## Overview

BlockDAG Direct Debit enables automated crypto payments between payers (individuals) and payees (businesses) with:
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
- Access to Awakening Testnet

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

### Awakening Testnet (Chain ID: 1043)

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
- **Network:** BlockDAG Awakening Testnet

---

## Design Philosophy

### Commercial Banking Aesthetic

- Light backgrounds (white, #F9FAFB)
- Professional blue/gray color palette
- Clean typography and generous whitespace
- Trust indicators (verification badges)
- Traditional banking layouts

**NOT** crypto-themed - designed to feel like professional banking software.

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
- **Name:** Awakening Testnet
- **Chain ID:** 1043
- **RPC:** https://rpc.awakening.bdagscan.com
- **Explorer:** https://awakening.bdagscan.com

### Supported Currencies
- **USDT:** 0xFc0836ed63e7Fd7418EE622B172B62B827953e57
- **USDC:** 0x3F6c2b02Dc848EB4E19a7eb24b8e43F6c3d9246D
- **DAI:** 0x3c8A02ffbB9eF23c5D1b41e553E9E773834b9E4d

---

## Testing

### Manual Testing

1. **Connect Wallet**
   ```
   Visit http://localhost:3002
   Click "Connect Wallet"
   Switch to Awakening Testnet if prompted
   ```

2. **Register as Payer**
   ```
   Click "I'm a Payer" card
   Fill registration form
   Submit transaction
   View dashboard
   ```

3. **Register as Payee**
   ```
   Click "I'm a Business" card
   Fill business details
   Select accepted currencies
   Submit transaction
   View dashboard
   ```

---

## Known Issues

### Oracle Rate on Testnet
- **Issue:** PriceOracle rates become stale
- **Impact:** Payment execution may fail
- **Workaround:** Core V2 functionality (payer verification) works
- **Resolution:** Will be fixed on mainnet deployment

---

## Documentation

### Related Docs
- `../../docs/V2_ARCHITECTURE_UPDATE_2025-12-31.md` - Architecture plan
- `../../docs/DASHBOARDS_COMPLETE.md` - Dashboard implementation
- `../../docs/V2_FINAL_STATUS.md` - V2 deployment status
- `../../docs/OPTION_C_IMPLEMENTATION_START.md` - App split plan

---

## Roadmap

### Phase 1: Core Functionality ✅
- [x] V2 smart contracts deployed
- [x] Payer registration
- [x] Payee registration
- [x] Dashboards created
- [x] Professional UI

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

This is a focused application for BlockDAG Direct Debit. For swap functionality, see `../blockdag-swap/`.

---

## License

Proprietary - BlockDAG Network

---

## Contact

- **Website:** https://blockdag.network/
- **Explorer:** https://awakening.bdagscan.com/
- **Documentation:** See `/docs` directory

---

**Version:** 1.0.0
**Port:** 3002
**Network:** Awakening Testnet (Chain ID: 1043)
**Status:** Active Development
**Last Updated:** December 31, 2025
