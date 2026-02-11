# CLAUDE.md - PayDori Project Guide

## Project Overview

**PayDori** — "Onchain payments made easy"
Blockchain-based direct debit, recurring payments, and token swap platform.
Chain-agnostic EVM architecture with runtime chain selection.

**Monorepo** with primary app at `apps/paydori/`.

## Quick Start

```bash
cd apps/paydori
npm run dev          # Dev server on http://localhost:3002
npm run build        # Production build
npx tsc --noEmit     # TypeScript check
```

## Tech Stack

- **Framework:** Next.js 16 (App Router) with React 19
- **Styling:** TailwindCSS 4, dark glass morphism theme
- **Web3:** ethers.js 6
- **Database:** Supabase (PostgreSQL) with RLS, audit logging, soft deletes
- **Email:** Resend API (noreply@paydori.com)
- **Language:** TypeScript 5
- **Network:** Base Sepolia Testnet (default, configurable via `NEXT_PUBLIC_CHAIN`)
- **Smart Contracts:** Solidity ^0.8.20 with Hardhat

## Project Structure

```
paydori/                        # (repo root)
├── apps/paydori/               # Unified web app
│   ├── app/                    # Next.js App Router pages
│   │   ├── page.tsx            # Landing page
│   │   ├── layout.tsx          # Root layout (WalletProvider wraps all)
│   │   ├── swap/               # Token swap page
│   │   ├── payer/              # Payer (individual) pages
│   │   ├── payee/              # Payee (business) pages
│   │   ├── mandates/           # Mandate CRUD pages
│   │   ├── payments/           # Payment tracking pages
│   │   └── api/                # API routes (email, admin debug)
│   ├── components/             # Shared React components (Logo, WalletSelectorModal)
│   ├── contexts/WalletContext  # Wallet state management
│   ├── lib/
│   │   ├── chains.ts           # Chain configuration (centralized)
│   │   ├── swap.ts             # Unified swap library (Uniswap V2 + PayDori AMM)
│   │   ├── web3-universal.ts   # Wallet connection (MetaMask, Trust, Coinbase)
│   │   ├── web3-directdebit.ts # V2 smart contract interactions
│   │   ├── supabase.ts         # Supabase client
│   │   ├── database.ts         # DB helper functions
│   │   ├── email.ts            # Email notification helpers
│   │   └── id-system.ts        # PAY-XXXXXX / BUS-XXXXXX ID generation
│   ├── supabase/schema.sql     # Full database schema
│   └── types/                  # TypeScript type definitions
├── contracts/                  # Solidity smart contracts (Hardhat)
│   ├── contracts/              # .sol files (PaydoriFactory, PaydoriRouter, etc.)
│   ├── scripts/                # Deploy scripts
│   └── test/                   # Contract tests
└── docs/                       # Documentation
```

## Chain Configuration

All chain-specific config is centralized in `apps/paydori/lib/chains.ts`:
- Contract addresses, RPC URLs, explorer URLs, tokens
- Active chain selected via `NEXT_PUBLIC_CHAIN` env var
- Supports: `baseSepolia` (default), `base` (future), `awakening`
- Swap type per chain: `uniswap-v2` or `paydori-amm`

## Key Architecture Decisions

### Wallet Connection
- Multi-wallet support via `lib/web3-universal.ts`
- Trust Wallet uses multi-method detection (eth_requestAccounts + polling + event listeners)
- `WalletContext` provides wallet state to all pages
- Shared across all routes (swap, direct debit, dashboards)

### Smart Contracts (Base Sepolia)
| Contract | Address |
|----------|---------|
| PayerRegistry | `0xC5bc2eD4F1Fe5bc054aF02B680617092aa87C95a` |
| DirectDebitRegistry V2 | `0xf8908ef3feC09E4314310076EE4807892DF47132` |
| PaymentRequestQueue V2 | `0x971A1D47Ee396ABEdDb90347F57bE06ADebAd73A` |
| PriceOracle | `0x5aFFdaBB422AaaE1041d395825007494F7766F42` |

See `lib/chains.ts` for swap contract addresses per chain.

### Database (Supabase)
- Tables: payers, payees, mandates, payment_requests, transaction_log, audit_log, consent_log, id_counters
- Row Level Security enabled on all tables
- Soft deletes via `deleted_at` / `is_active` columns
- 7-year data retention for financial compliance
- Auto audit logging via triggers

### ID Format
- Payers: `PAY-XXXXXXXX` (8 digits)
- Payees: `BUS-XXXXXXXX` (8 digits)
- Generated atomically via Supabase functions

## Design Conventions

### UI Theme
- Dark glass morphism with professional banking aesthetic
- Brand colors: cream `#e8e4d9`, dark navy `#1a2634`, green accent `#4a8f7f`
- CSS classes: `glass-card`, `btn-primary`, `input-field`, `slide-in`, `swap-arrow`
- All pages use consistent dark backgrounds with glass-effect cards

### Code Patterns
- All pages are `'use client'` components (wallet interaction required)
- Pages check wallet connection state and show "Connect Wallet" prompts when disconnected
- Dashboard pages follow consistent layout: stats cards at top, data tables below
- "Back to Dashboard" / "Back to Home" navigation links on sub-pages
- Single currency per mandate (not multi-select)

### Supported Currencies
- USDT, USDC, DAI (stablecoins only)

## Environment Variables

Required in `apps/paydori/.env.local`:
- `NEXT_PUBLIC_SUPABASE_URL` - Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Supabase anonymous key
- `RESEND_API_KEY` - Resend email API key
- `NEXT_PUBLIC_CHAIN` - Active chain (optional, defaults to `baseSepolia`)

## Test Data

| Entity | Address / ID |
|--------|-------------|
| Payee (Wallet A) | `0xE5d037730E2f3d58391E724652B8833077aBe0f2` / BUS-000001 |
| Payer (Wallet B) | `0x017d28301ed6493eDf359576Fa90E844307CDB6D` / PAY-000006 |
| Test Mandate | `0x12E7839015E9450fDC5b29DE82C6cBb1E4Ee53d2` (Recurring, $10/mo) |

## Key Documentation

- `apps/paydori/BACKLOG.md` - Feature backlog
- `docs/COMMERCIAL_DESIGN_GUIDE.md` - Commercial design guide
- `docs/UI_UX_DESIGN_SYSTEM.md` - Design system reference
- `apps/paydori/supabase/schema.sql` - Database schema
