# PayDori

Onchain payments made easy. Professional recurring payment, direct debit, and token swap solution for EVM-compatible blockchain networks.

---

## Overview

PayDori enables automated crypto payments between payers (individuals) and payees (businesses) with:
- Payer registration with KYC verification
- Payee (business) registration
- Mandate creation (recurring & one-time)
- Multi-currency support (USDT, USDC, DAI)
- Spending limits enforcement
- Payment automation
- Token swaps (Uniswap V2 + PayDori AMM)
- Chain-agnostic architecture (Base Sepolia, Base mainnet, custom chains)

---

## Quick Start

### Prerequisites
- Node.js 20+
- MetaMask or compatible Web3 wallet
- Access to supported blockchain network

### Installation
```bash
cd apps/paydori
npm install
```

### Development
```bash
npm run dev
```
App runs on: **http://localhost:3002**

### Chain Selection
Set the active chain via environment variable:
```bash
NEXT_PUBLIC_CHAIN=baseSepolia  # default
NEXT_PUBLIC_CHAIN=base         # mainnet (future)
NEXT_PUBLIC_CHAIN=awakening    # custom chain
```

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

### Token Swap
- **Multi-chain swap** - Uniswap V2 (Base) or PayDori AMM (custom chains)
- **Token selection** - Swap between all configured tokens per chain
- **Live quotes** - Real-time price quotes with 0.5% slippage tolerance
- **Fee collection** - Configurable frontend fee (5 bps on Base)

---

## Smart Contracts

### Direct Debit Contracts (Base Sepolia)

| Contract | Address | Purpose |
|----------|---------|---------|
| PayerRegistry | `0xC5bc2eD4F1Fe5bc054aF02B680617092aa87C95a` | Payer registration & verification |
| DirectDebitRegistry V2 | `0xf8908ef3feC09E4314310076EE4807892DF47132` | Mandate management |
| PaymentRequestQueue V2 | `0x971A1D47Ee396ABEdDb90347F57bE06ADebAd73A` | Payment execution |
| PayeeRegistry | See deployment docs | Payee registration |
| PriceOracle | `0x5aFFdaBB422AaaE1041d395825007494F7766F42` | Exchange rates |

### Swap Contracts

See `lib/chains.ts` for per-chain contract addresses (factory, router, Uniswap V2).

---

## Key Pages

| Route | Description |
|-------|-------------|
| `/` | Landing page with payer/payee CTAs |
| `/swap` | Token swap interface |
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
- **Web3:** ethers.js 6
- **Language:** TypeScript 5
- **Network:** Base Sepolia Testnet (configurable via `NEXT_PUBLIC_CHAIN`)

---

## Design System

### PayDori Brand
- **Navy background:** `#1a2634`
- **Cream text:** `#e8e4d9`
- **Green accent:** `#4a8f7f` (buttons, highlights)
- **Glass morphism** cards with backdrop blur
- Professional banking aesthetic

### CSS Classes
- `glass-card` - Glassmorphism card with backdrop blur
- `btn-primary` - Green gradient button
- `input-field` - Dark input with cream border focus
- `slide-in` - Slide-in animation
- `swap-arrow` - Animated swap direction button
- `status-dot` / `status-connected` - Connection indicators

---

## Project Structure
```
apps/paydori/
├── app/
│   ├── page.tsx           # Landing page
│   ├── layout.tsx         # Root layout
│   ├── globals.css        # Design system styles
│   ├── swap/page.tsx      # Token swap
│   ├── payer/
│   │   ├── register/      # Payer registration
│   │   └── dashboard/     # Payer dashboard
│   ├── payee/
│   │   ├── register/      # Payee registration
│   │   └── dashboard/     # Payee dashboard
│   ├── mandates/          # Mandate management
│   └── payments/          # Payment tracking
├── lib/
│   ├── chains.ts            # Chain configuration (centralized)
│   ├── swap.ts              # Unified swap library
│   ├── web3-directdebit.ts  # Direct debit contract interactions
│   └── web3-universal.ts    # Wallet connection
├── contexts/
│   └── WalletContext.tsx     # Shared wallet state
├── components/
│   ├── Logo.tsx              # PayDori logo component
│   └── WalletSelectorModal.tsx  # Multi-wallet selector
├── package.json
└── README.md
```

---

## Architecture

### Chain Configuration (`lib/chains.ts`)
All chain-specific settings (RPC URLs, contract addresses, tokens, swap type) are centralized in `chains.ts`. The active chain is selected via `NEXT_PUBLIC_CHAIN` environment variable.

### Wallet Context (`contexts/WalletContext.tsx`)
Shared wallet state across all pages. Supports MetaMask, Trust Wallet, and Coinbase Wallet with auto-reconnect.

### Swap Library (`lib/swap.ts`)
Unified swap interface that dispatches to the correct protocol based on the active chain's `swapType`:
- `uniswap-v2`: Uses Uniswap V2 Router
- `paydori-amm`: Uses PayDori's custom AMM (Factory + Router)

---

## License

Proprietary

---

**Version:** 2.0.0
**Port:** 3002
**Network:** Configurable (Base Sepolia default)
**Status:** Active Development
