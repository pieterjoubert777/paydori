# BlockDAG Swap

Fast token swapping on BlockDAG Network using existing liquidity pools.

---

## Overview

BlockDAG Swap is a simple, focused token swapping interface for the BlockDAG ecosystem:
- ✅ Swap tokens on BlockDAG Network
- ✅ Uses existing DEX liquidity (no custom pools)
- ✅ Real-time quotes
- ✅ Slippage protection
- ✅ Bi-directional swaps (TokenA ⇄ TokenB)

---

## Quick Start

### Prerequisites
- Node.js 20+
- MetaMask or compatible Web3 wallet
- Access to Awakening Testnet

### Installation
```bash
cd apps/blockdag-swap
npm install
```

### Development
```bash
npm run dev
```
App runs on: **http://localhost:3003**

### Build
```bash
npm run build
npm start
```

---

## Features

### Token Swapping
- **Bi-directional** - Swap TokenA → TokenB or TokenB → TokenA
- **Real-time Quotes** - Get instant swap quotes
- **Slippage Control** - Configurable slippage tolerance (0.5%, 1%, 2%, 5%)
- **Balance Display** - See current token balances
- **Max Button** - Quickly swap full balance
- **Transaction History** - Track swap history (coming soon)

### User Experience
- Clean, focused swap interface
- No distractions or additional features
- Fast load times
- Responsive design (mobile/desktop)
- Network auto-detection

---

## Smart Contracts

### Awakening Testnet (Chain ID: 1043)

| Contract | Address | Purpose |
|----------|---------|---------|
| TokenA | From deployment | First token in pair |
| TokenB | From deployment | Second token in pair |
| Router | `0x8fA6f812316aA87683f22e884bc5ABE2D9b23E59` | Swap execution |
| Factory | `0x3b1Da3d83C8a2a428dc2bC6768D984c25f0777c8` | Pool management |

**Note:** This app uses **existing DEX liquidity pools**. We do NOT create or manage liquidity ourselves.

---

## Key Pages

| Route | Description |
|-------|-------------|
| `/` | Swap interface (only page) |

**Simple by design** - no complex navigation, just swap.

---

## Technology Stack

- **Framework:** Next.js 16 (App Router)
- **UI:** React 19, TailwindCSS 4
- **Web3:** ethers.js 6, wagmi 3
- **Language:** TypeScript 5
- **Network:** BlockDAG Awakening Testnet

---

## Design Philosophy

### Crypto-Focused Aesthetic

- Dark backgrounds (#0a0e1a)
- Cyan/blue gradient accents
- Glassmorphism effects
- Modern crypto UI patterns
- Fast and clean

**Focus:** Pure swapping experience with no distractions.

---

## Liquidity Strategy

### Use Existing Pools

**Decision:** DO NOT create custom liquidity pools

**Reasons:**
1. Insufficient capital for meaningful liquidity
2. High impermanent loss risk
3. Maintenance overhead
4. Better to leverage existing ecosystem

**Approach:**
- Route through existing DEX pools
- Use DEX Router for best rates
- Let market makers provide liquidity
- Focus on UX, not liquidity provision

---

## Development

### Project Structure
```
apps/blockdag-swap/
├── app/
│   ├── page.tsx           # Swap interface
│   ├── layout.tsx         # Root layout
│   ├── globals.css        # Tailwind styles
│   └── favicon.ico
├── lib/
│   └── web3-universal.ts  # Wallet & swap logic
├── package.json
└── README.md
```

### Key Files

**`app/page.tsx`** - Main swap interface with:
- Wallet connection
- Token balance display
- Amount input with quote
- Slippage settings
- Swap execution

**`lib/web3-universal.ts`** - Web3 integration:
- `connectWallet()` - MetaMask connection
- `getTokenBalance()` - Token balance queries
- `getQuote()` - Swap quote calculation
- `approveToken()` - Token approval
- `executeSwap()` - Swap execution

---

## Environment

### Network Configuration
- **Name:** Awakening Testnet
- **Chain ID:** 1043
- **RPC:** https://rpc.awakening.bdagscan.com
- **Explorer:** https://awakening.bdagscan.com

### Contract Addresses
See `lib/web3-universal.ts` for current addresses.

---

## Usage

### How to Swap

1. **Connect Wallet**
   ```
   Visit http://localhost:3003
   Click "Connect Wallet"
   Approve MetaMask connection
   ```

2. **Enter Amount**
   ```
   Type amount in "From" field
   Or click "MAX" to swap all
   See quote in "To" field
   ```

3. **Adjust Settings** (Optional)
   ```
   Click ⚙️ icon
   Select slippage tolerance
   ```

4. **Execute Swap**
   ```
   Click "Swap" button
   Approve token spending (first time)
   Confirm swap transaction
   Wait for confirmation
   ```

5. **View Result**
   ```
   Success message shows
   Balances update automatically
   ```

---

## Features Explained

### Slippage Protection

**What is it?**
- Maximum price movement you'll accept
- Protects against front-running
- Higher slippage = more likely to succeed

**Options:**
- 0.5% - Low slippage (may fail in volatile markets)
- 1.0% - Recommended for most swaps
- 2.0% - Higher tolerance
- 5.0% - Maximum tolerance (use with caution)

### Reverse Swap

Click the **⇅** button to reverse swap direction:
- TokenA → TokenB becomes TokenB → TokenA
- Useful for quick round-trips
- Clears inputs when toggled

---

## Testing

### Manual Testing

1. **Test Wallet Connection**
   ```bash
   - Connect wallet
   - Verify network is Awakening (1043)
   - Check balances display
   ```

2. **Test Quote**
   ```bash
   - Enter amount in "From" field
   - Verify "To" amount updates
   - Check fee calculation (0.3%)
   ```

3. **Test Swap**
   ```bash
   - Enter amount
   - Click "Swap"
   - Approve token (first time)
   - Confirm transaction
   - Verify balances update
   ```

4. **Test Reverse**
   ```bash
   - Click ⇅ button
   - Verify direction changes
   - Test quote in reverse direction
   ```

---

## Comparison with Debit App

| Aspect | BlockDAG Swap | BlockDAG Debit |
|--------|---------------|----------------|
| **Port** | 3003 | 3002 |
| **Focus** | Token swapping | Recurring payments |
| **Design** | Dark, crypto | Light, banking |
| **Complexity** | Simple (1 page) | Complex (dashboards) |
| **Users** | Traders | Businesses & consumers |
| **Link** | Has link to Debit app | Has link to Swap app |

**Cross-linking:** Each app has a link to the other in the footer.

---

## Known Issues

### Current Limitations
- No liquidity pool creation (by design)
- No portfolio tracking (future)
- No transaction history UI (future)
- No multi-chain support (future)

### Future Enhancements
- Price charts (TradingView)
- Swap history table
- Token selector UI
- Gas optimization suggestions

---

## Documentation

### Related Docs
- `../../docs/V2_ARCHITECTURE_UPDATE_2025-12-31.md` - Architecture plan
- `../../docs/OPTION_C_IMPLEMENTATION_START.md` - App split plan
- `../blockdag-debit/README.md` - Debit order app

---

## Roadmap

### Phase 1: Basic Swapping ✅
- [x] Swap interface created
- [x] Wallet connection
- [x] Quote functionality
- [x] Slippage settings
- [x] Swap execution

### Phase 2: Enhanced Features ⏳
- [ ] Transaction history
- [ ] Price charts
- [ ] Token selector
- [ ] Portfolio tracking

### Phase 3: Advanced ⏳
- [ ] DEX aggregation (best rates)
- [ ] Multi-path routing
- [ ] Gas optimization
- [ ] Advanced order types

---

## Contributing

This is a focused application for BlockDAG token swapping. For recurring payments, see `../blockdag-debit/`.

---

## License

Proprietary - BlockDAG Network

---

## Contact

- **Website:** https://blockdag.network/
- **Explorer:** https://awakening.bdagscan.com/
- **Debit App:** https://blockdag-debit-qnnqx0l61-pieterjoubert777s-projects.vercel.app

---

**Version:** 1.0.0
**Port:** 3003
**Network:** Awakening Testnet (Chain ID: 1043)
**Status:** Active Development
**Last Updated:** December 31, 2025
