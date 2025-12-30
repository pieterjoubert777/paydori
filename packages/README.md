# Shared Packages

This directory contains shared code used across multiple applications in the BlockDAG ecosystem.

---

## Structure

```
packages/
├── shared-ui/        # Shared React components
├── contracts/        # Smart contract ABIs and addresses
└── README.md        # This file
```

---

## Packages

### `shared-ui/`

**Status:** Placeholder (Future Development)

**Purpose:** Shared React components used across blockdag-debit and blockdag-swap apps.

**Planned Components:**
- WalletConnectButton
- NetworkSwitcher
- TokenSelector
- AmountInput
- TransactionModal
- LoadingSpinner
- ErrorBoundary
- StatusBadge

**Usage (Future):**
```typescript
import { WalletConnectButton } from '@bdagxchange/shared-ui';
```

---

### `contracts/`

**Status:** Placeholder (Future Development)

**Purpose:** Centralized smart contract ABIs, addresses, and type definitions.

**Planned Structure:**
```
contracts/
├── abis/
│   ├── PayerRegistry.json
│   ├── PayeeRegistry.json
│   ├── DirectDebitRegistry.json
│   └── ...
├── addresses/
│   ├── awakening.json
│   └── mainnet.json
├── types/
│   └── contracts.ts
└── index.ts
```

**Usage (Future):**
```typescript
import { PAYER_REGISTRY_ABI, CONTRACTS } from '@bdagxchange/contracts';
```

---

## Current Implementation

**Currently:** Each app (`blockdag-debit`, `blockdag-swap`) contains its own:
- Web3 integration code (`lib/web3-*.ts`)
- Contract ABIs (inline in code)
- Component implementations

**Future:** Shared code will be extracted into these packages to reduce duplication and improve maintainability.

---

## Development Plan

### Phase 1: Extract Common Components
- [x] Create packages directory structure
- [ ] Move wallet connection logic to shared-ui
- [ ] Move network switching to shared-ui
- [ ] Create shared TypeScript types

### Phase 2: Contract Centralization
- [ ] Extract all ABIs to contracts package
- [ ] Create address registry by network
- [ ] Generate TypeScript types from ABIs
- [ ] Update apps to import from @bdagxchange/contracts

### Phase 3: Monorepo Setup
- [ ] Set up Turborepo or Nx
- [ ] Configure workspace dependencies
- [ ] Set up shared build pipeline
- [ ] Configure shared linting/testing

---

## Why Not Implemented Yet?

**Current Focus:** Getting both apps functional and separated

**Reasoning:**
1. Apps need to work independently first
2. Shared packages add complexity
3. Better to extract after patterns emerge
4. Current duplication is manageable (2 apps)

**When to Implement:**
- When adding 3rd or 4th app (Universal Swap/Debit)
- When significant duplication causes maintenance issues
- When team grows and needs better code organization

---

## Related Documentation

- `../apps/blockdag-debit/README.md` - Debit order app
- `../apps/blockdag-swap/README.md` - Swap app
- `../docs/OPTION_C_IMPLEMENTATION_START.md` - App split plan
- `../docs/DASHBOARDS_COMPLETE.md` - Dashboard implementation

---

**Last Updated:** December 31, 2025
**Status:** Placeholder for future development
**Priority:** Low (focus on app functionality first)
