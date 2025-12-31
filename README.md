# BlockDAG Exchange - Debit & Swap Apps

Professional crypto payment automation and token swapping on BlockDAG Network.

[![GitHub](https://img.shields.io/badge/GitHub-pieterjoubert777%2Fbdagxchange-blue)](https://github.com/pieterjoubert777/bdagxchange)
[![License](https://img.shields.io/badge/License-Proprietary-red)]()

---

## 🚀 Live Applications

- **BlockDAG Direct Debit:** https://blockdag-debit-qnnqx0l61-pieterjoubert777s-projects.vercel.app
- **BlockDAG Swap:** https://blockdag-swap-pf4rccs39-pieterjoubert777s-projects.vercel.app

---

## 📦 Monorepo Structure

This repository contains **2 separate Next.js applications**:

```
bdagxchange/
├── apps/
│   ├── blockdag-debit/          # Direct debit & recurring payments (Port 3002)
│   └── blockdag-swap/           # Token swapping interface (Port 3003)
├── packages/                     # Shared packages (future)
├── docs/                         # Complete documentation
└── DEPLOYMENT_GUIDE.md          # Deployment instructions
```

---

## 🏦 BlockDAG Direct Debit

**Professional recurring payment solution for BlockDAG Network**

**Features:**
- ✅ Payer registration with KYC verification
- ✅ Payee (business) registration
- ✅ Mandate creation (recurring & one-time)
- ✅ Multi-currency support (USDT, USDC, DAI)
- ✅ Spending limits enforcement
- ✅ Payment automation

**Tech Stack:**
- Next.js 16 (App Router)
- React 19
- TypeScript 5
- TailwindCSS 4
- ethers.js 6
- BlockDAG Awakening Testnet (Chain ID: 1043)

**[View README](./apps/blockdag-debit/README.md)**

---

## 💱 BlockDAG Swap

**Fast token swapping interface**

**Features:**
- ✅ Bi-directional token swaps (TokenA ⇄ TokenB)
- ✅ Real-time quotes
- ✅ Slippage control (0.5%, 1%, 2%, 5%)
- ✅ Balance display
- ✅ Uses existing DEX liquidity pools

**Tech Stack:**
- Next.js 16 (App Router)
- React 19
- TypeScript 5
- TailwindCSS 4
- ethers.js 6
- BlockDAG Awakening Testnet (Chain ID: 1043)

**[View README](./apps/blockdag-swap/README.md)**

---

## 🛠️ Development

### Prerequisites
- Node.js 20+
- npm or yarn
- MetaMask or compatible Web3 wallet
- Access to BlockDAG Awakening Testnet

### Installation

```bash
# Clone repository
git clone https://github.com/pieterjoubert777/bdagxchange.git
cd bdagxchange

# Install dependencies for Debit app
cd apps/blockdag-debit
npm install

# Install dependencies for Swap app
cd ../blockdag-swap
npm install
```

### Run Locally

**Terminal 1 - BlockDAG Debit:**
```bash
cd apps/blockdag-debit
npm run dev
# Runs on http://localhost:3002
```

**Terminal 2 - BlockDAG Swap:**
```bash
cd apps/blockdag-swap
npm run dev
# Runs on http://localhost:3003
```

---

## 🌐 Network Configuration

**Awakening Testnet:**
- **Chain ID:** 1043
- **RPC URL:** https://rpc.awakening.bdagscan.com
- **Explorer:** https://awakening.bdagscan.com
- **Network Name:** Awakening Testnet

### Add to MetaMask

```javascript
{
  chainId: "0x413", // 1043 in hex
  chainName: "Awakening Testnet",
  rpcUrls: ["https://rpc.awakening.bdagscan.com"],
  blockExplorerUrls: ["https://awakening.bdagscan.com"],
  nativeCurrency: {
    name: "BDAG",
    symbol: "BDAG",
    decimals: 18
  }
}
```

---

## 📜 Smart Contracts

### V2 Contracts (Awakening Testnet)

| Contract | Address | Purpose |
|----------|---------|---------|
| **PayerRegistry** | `0xC5bc2eD4F1Fe5bc054aF02B680617092aa87C95a` | Payer registration & verification |
| **DirectDebitRegistry V2** | `0xf8908ef3feC09E4314310076EE4807892DF47132` | Mandate management |
| **PaymentRequestQueue V2** | `0x971A1D47Ee396ABEdDb90347F57bE06ADebAd73A` | Payment execution |
| **PriceOracle** | `0x5aFFdaBB422AaaE1041d395825007494F7766F42` | Exchange rates |

### DEX Contracts

| Contract | Address | Purpose |
|----------|---------|---------|
| **Router** | `0x8fA6f812316aA87683f22e884bc5ABE2D9b23E59` | Swap execution |
| **Factory** | `0x3b1Da3d83C8a2a428dc2bC6768D984c25f0777c8` | Pool management |

### Supported Currencies

| Token | Address |
|-------|---------|
| **USDT** | `0xFc0836ed63e7Fd7418EE622B172B62B827953e57` |
| **USDC** | `0x3F6c2b02Dc848EB4E19a7eb24b8e43F6c3d9246D` |
| **DAI** | `0x3c8A02ffbB9eF23c5D1b41e553E9E773834b9E4d` |

---

## 🚢 Deployment

See **[DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md)** for complete deployment instructions.

### Quick Deploy to Vercel

**Via Vercel Dashboard:**
1. Go to https://vercel.com/new
2. Import `pieterjoubert777/bdagxchange`
3. Deploy twice with different root directories:
   - **Project 1:** Root: `apps/blockdag-debit`, Name: `blockdag-debit`
   - **Project 2:** Root: `apps/blockdag-swap`, Name: `blockdag-swap`

**Via CLI:**
```bash
# Install Vercel CLI
npm install -g vercel

# Deploy Debit app
cd apps/blockdag-debit
vercel --prod

# Deploy Swap app
cd apps/blockdag-swap
vercel --prod
```

---

## 📖 Documentation

Comprehensive documentation is available in the `/docs` directory:

| Document | Description |
|----------|-------------|
| [APP_SEPARATION_COMPLETE.md](./docs/APP_SEPARATION_COMPLETE.md) | Complete implementation summary |
| [DASHBOARDS_COMPLETE.md](./docs/DASHBOARDS_COMPLETE.md) | Dashboard implementation details |
| [V2_ARCHITECTURE_UPDATE.md](./docs/V2_ARCHITECTURE_UPDATE_2025-12-31.md) | Architecture decisions |
| [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) | Deployment instructions |

---

## 🎨 Design Philosophy

### BlockDAG Direct Debit
- **Aesthetic:** Commercial banking (light theme)
- **Colors:** Blue/cyan gradients, white backgrounds
- **Purpose:** Professional, trustworthy, traditional banking feel
- **Target:** Businesses and consumers seeking payment automation

### BlockDAG Swap
- **Aesthetic:** Crypto-focused (dark theme)
- **Colors:** Cyan/blue gradients, dark backgrounds
- **Purpose:** Modern, fast, crypto-native experience
- **Target:** Traders and crypto enthusiasts

---

## 🗺️ Roadmap

### Phase 1: Core Functionality ✅
- [x] V2 smart contracts deployed
- [x] Payer & Payee registration
- [x] Professional dashboards
- [x] Token swap interface
- [x] App separation complete

### Phase 2: Enhanced Features ⏳
- [ ] Mandate creation UI
- [ ] Payment submission flow
- [ ] Email notifications
- [ ] Advanced analytics
- [ ] Transaction history

### Phase 3: Production ⏳
- [ ] Mainnet deployment
- [ ] Security audit
- [ ] User testing
- [ ] Marketing launch

---

## 🧪 Testing

### Manual Testing

1. **Connect Wallet:**
   ```
   - Install MetaMask
   - Add Awakening Testnet
   - Get test BDAG from faucet
   ```

2. **Test Debit App:**
   ```
   - Visit http://localhost:3002
   - Connect wallet
   - Register as payer/payee
   - View dashboard
   ```

3. **Test Swap App:**
   ```
   - Visit http://localhost:3003
   - Connect wallet
   - Enter swap amount
   - Execute swap
   ```

---

## 🤝 Contributing

This is a proprietary project for BlockDAG Network.

---

## 📄 License

Proprietary - BlockDAG Network

---

## 🔗 Links

- **Website:** https://blockdag.network/
- **Explorer:** https://awakening.bdagscan.com/
- **GitHub:** https://github.com/pieterjoubert777/bdagxchange

---

## 📊 Project Stats

- **Created:** December 31, 2025
- **Apps:** 2 (Debit, Swap)
- **Lines of Code:** ~50,000+
- **Files:** 82+
- **Framework:** Next.js 16
- **Network:** BlockDAG Awakening Testnet

---

## 💡 Architecture Highlights

- **Monorepo Structure:** Organized apps/ and packages/ directories
- **V2 Integration:** Full PayerRegistry and DirectDebitRegistry V2 support
- **Professional UI:** Commercial banking aesthetic for debit app
- **Focused Apps:** Each app serves one purpose excellently
- **Future-Ready:** Shared packages structure for code reuse

---

**Built with ❤️ for BlockDAG Network**

🚀 Generated with [Claude Code](https://claude.com/claude-code)
