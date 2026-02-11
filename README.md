# PayDori

**Onchain payments made easy.**

A chain-agnostic EVM platform for automated crypto payments, direct debits, and token swaps.

## Features

- **Direct Debit** — Recurring crypto payments with on-chain mandates
- **Token Swap** — Swap tokens via Uniswap V2 or PayDori AMM
- **Multi-Wallet** — MetaMask, Trust Wallet, Coinbase Wallet
- **Multi-Chain** — Base Sepolia (default), Base mainnet, custom EVM chains
- **Multi-Currency** — USDT, USDC, DAI stablecoins

## Project Structure

```
paydori/
├── apps/paydori/       # Unified Next.js web app (port 3002)
├── contracts/          # Solidity smart contracts (Hardhat)
└── docs/               # Documentation
```

## Quick Start

```bash
# Install & run the web app
cd apps/paydori
npm install
npm run dev
```

Visit **http://localhost:3002**

### Smart Contracts

```bash
cd contracts
npm install
npx hardhat compile
npx hardhat test
```

## Chain Configuration

Set active chain via environment variable:

```bash
NEXT_PUBLIC_CHAIN=baseSepolia   # default
NEXT_PUBLIC_CHAIN=base          # mainnet (future)
NEXT_PUBLIC_CHAIN=awakening     # custom chain
```

All chain config is centralized in `apps/paydori/lib/chains.ts`.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 16, React 19, TailwindCSS 4 |
| Web3 | ethers.js 6, Solidity ^0.8.20 |
| Database | Supabase (PostgreSQL) |
| Email | Resend API |
| Contracts | Hardhat, OpenZeppelin, Chainlink |

## Documentation

- [App README](./apps/paydori/README.md) — Full app documentation
- [CLAUDE.md](./CLAUDE.md) — Developer guide
- [Backlog](./apps/paydori/BACKLOG.md) — Feature backlog

## License

Proprietary
