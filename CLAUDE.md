# CLAUDE.md - PayDori Project Guide

## Project Overview

**PayDori** (formerly Paymbo, Web3DD) - "Onchain payments made easy"
Blockchain-based direct debit and recurring payment platform on Base Sepolia testnet.

**Monorepo** with primary app at `apps/blockdag-debit/`.

## Quick Start

```bash
cd apps/blockdag-debit
npm run dev          # Dev server on http://localhost:3002
npm run build        # Production build
npx tsc --noEmit     # TypeScript check
```

## Tech Stack

- **Framework:** Next.js 16 (App Router) with React 19
- **Styling:** TailwindCSS 4, dark glass morphism theme
- **Web3:** ethers.js 6, wagmi 3, viem 2
- **Database:** Supabase (PostgreSQL) with RLS, audit logging, soft deletes
- **Email:** Resend API (noreply@paydori.com)
- **Language:** TypeScript 5
- **Network:** Base Sepolia Testnet (chain ID 84532)

## Project Structure

```
apps/blockdag-debit/
├── app/                    # Next.js App Router pages
│   ├── page.tsx            # Landing page
│   ├── layout.tsx          # Root layout (WalletProvider wraps all)
│   ├── payer/              # Payer (individual) pages
│   ├── payee/              # Payee (business) pages
│   ├── mandates/           # Mandate CRUD pages
│   ├── payments/           # Payment tracking pages
│   └── api/                # API routes (email, admin debug)
├── components/             # Shared React components
├── contexts/WalletContext  # Wallet state management
├── lib/
│   ├── web3-universal.ts   # Wallet connection (MetaMask, Trust, Coinbase)
│   ├── web3-directdebit.ts # V2 smart contract interactions
│   ├── supabase.ts         # Supabase client
│   ├── database.ts         # DB helper functions
│   ├── email.ts            # Email notification helpers
│   └── id-system.ts        # PAY-XXXXXX / BUS-XXXXXX ID generation
├── supabase/schema.sql     # Full database schema
└── types/                  # TypeScript type definitions
```

## Key Architecture Decisions

### Wallet Connection
- Multi-wallet support via `lib/web3-universal.ts`
- Trust Wallet uses multi-method detection (eth_requestAccounts + polling + event listeners)
- `WalletContext` provides wallet state to all pages
- `WalletDropdown` component handles soft/hard disconnect

### Smart Contracts (V2 - Base Sepolia)
| Contract | Address |
|----------|---------|
| PayerRegistry | `0xC5bc2eD4F1Fe5bc054aF02B680617092aa87C95a` |
| DirectDebitRegistry V2 | `0xf8908ef3feC09E4314310076EE4807892DF47132` |
| PaymentRequestQueue V2 | `0x971A1D47Ee396ABEdDb90347F57bE06ADebAd73A` |
| PriceOracle | `0x5aFFdaBB422AaaE1041d395825007494F7766F42` |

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
- Brand colors: cream `#e8e4d9`, dark navy `#1a2634`
- All pages use consistent dark backgrounds with glass-effect cards
- Trust indicators (verification badges) where applicable

### Code Patterns
- All pages are `'use client'` components (wallet interaction required)
- Pages check wallet connection state and show "Connect Wallet" prompts when disconnected
- Dashboard pages follow consistent layout: stats cards at top, data tables below
- "Back to Dashboard" / "Back to Home" navigation links on sub-pages
- Single currency per mandate (not multi-select)

### Supported Currencies
- USDT, USDC, DAI (stablecoins only)

## Environment Variables

Required in `apps/blockdag-debit/.env.local`:
- `NEXT_PUBLIC_SUPABASE_URL` - Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Supabase anonymous key
- `RESEND_API_KEY` - Resend email API key

## Test Data

| Entity | Address / ID |
|--------|-------------|
| Payee (Wallet A) | `0xE5d037730E2f3d58391E724652B8833077aBe0f2` / BUS-000001 |
| Payer (Wallet B) | `0x017d28301ed6493eDf359576Fa90E844307CDB6D` / PAY-000006 |
| Test Mandate | `0x12E7839015E9450fDC5b29DE82C6cBb1E4Ee53d2` (Recurring, $10/mo) |

## Current Status

**Phase 2 - Testing & Bug Fixes (~40% overall)**

### Completed
- V2 smart contracts deployed
- Payer & payee registration with verification
- Dashboards for payers and payees
- Mandate creation (single currency)
- Multi-wallet connection (MetaMask, Trust Wallet, Coinbase)
- Email notifications via Resend
- Rebrand to PayDori

### Pending
1. Test Trust Wallet connection fix (manual testing needed)
2. Debug mandate visibility on payer dashboard (debug endpoint exists)
3. Payment Request Queue system (contract deployed, UI/backend needed)
4. Production deployment (mainnet, security audit)

## Key Documentation

- `docs/NEXT_SESSION_START_HERE.md` - Session continuity notes
- `docs/V2_ARCHITECTURE_UPDATE_2025-12-31.md` - Architecture plan
- `docs/V2_FINAL_STATUS.md` - V2 deployment status
- `apps/blockdag-debit/supabase/schema.sql` - Database schema
