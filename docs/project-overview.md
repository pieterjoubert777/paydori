# Crypto Debit Order System - Project Overview

**Last Updated:** December 31, 2025
**Status:** V2 Deployed, Frontend Integration In Progress
**Network:** Awakening Testnet (Chain ID: 1043)

---

## 🚨 Important Architectural Update

**Testing Feedback (December 2025):** The current implementation combines swap and debit order functionality in a single application. Feedback indicates this makes debit order feel like an afterthought. **Recommendation:** Split into 4 separate focused applications.

**See:** `V2_ARCHITECTURE_UPDATE_2025-12-31.md` for detailed architectural plan and options.

**Current V2 Status:**
- ✅ PayerRegistry deployed and operational
- ✅ DirectDebitRegistry V2 with payer verification
- ✅ PaymentRequestQueue V2 with payment recording
- ✅ Payer registration UI created
- ⏳ App split into 4 applications (pending)

---

## Vision

A blockchain-based debit order (direct debit) system enabling recurring and once-off crypto payments between payers (individuals) and payees (institutions). The system brings the convenience of traditional bank debit orders to the crypto ecosystem.

---

## Core Concept

### Traditional Debit Order vs Crypto Debit Order

| Aspect | Traditional (Bank) | Crypto Debit Order |
|--------|-------------------|-------------------|
| **Authorization** | Paper form / OTP | Wallet signature on-chain |
| **Mandate Storage** | Bank database | Smart contract (immutable) |
| **Payment Execution** | Bank ACH system | Smart contract + Oracle |
| **Currency** | Single fiat | Multiple crypto (payer choice) |
| **Settlement** | T+1 to T+3 days | Instant (block confirmation) |
| **Transparency** | Limited | Fully auditable on-chain |
| **Disputes** | Complex process | No disputes (pre-authorized) |

---

## Participants

### Payers (Individuals) ✅ V2 IMPLEMENTED
- **Register on the platform** with name, email, phone, spending limits ✅
- **Verification workflow** (UNVERIFIED → PENDING → VERIFIED) ✅
- Authorize mandates created by payees
- Can suspend or cancel their mandates
- Pay in any crypto currency allowed by the mandate
- Funds auto-debited on action date
- **Frontend UI:** `/payer/register` page created ✅

### Payees (Institutions/Merchants)
- Register with business details and receiving wallet
- Specify accepted crypto currencies
- Create mandates for payers to authorize
- Submit payment requests (individual or batch)
- Receive payments in their chosen crypto

---

## Key Features

### Multi-Currency Support
- **Mandate Amount**: Specified in fiat currency (USD, ZAR, EUR, etc.) as reference
- **Payment**: Executed in any crypto currency allowed by the mandate
- **Exchange Rate**: Fetched from on-chain oracle at execution time
- **Validation**: Payment amount (converted) must not exceed mandate max amount

### Flexible Scheduling
- **Recurring**: Customizable frequency (every X days/weeks/months/years)
- **Once-Off**: Single payment on specified date
- **First Payment**: Can differ from regular amount/date

### Mandate Lifecycle
```
CREATED → PENDING → ACTIVE → SUSPENDED → CANCELLED
              ↑         ↓         ↓
              └─────────┴─────────┘
              (can reactivate from suspended)
```

### Payment Flow
```
1. Payee submits payment request
2. System validates against mandate rules
3. Request queued until action date
4. On action date:
   - Fetch current exchange rate from oracle
   - Try each allowed currency (payer's balances)
   - Execute payment in first currency with sufficient funds
   - If no funds in any currency → fail
5. Payment is final (no disputes)
```

---

## Technical Architecture

### Blockchain
- **Primary**: BlockDAG Awakening Network (Chain ID: 1043)
- **Design**: Generic for multi-chain deployment

### Smart Contracts (V2 Updated)
| Contract | Status | Address (Awakening Testnet) |
|----------|--------|------------------------------|
| `PayerRegistry` | ✅ **DEPLOYED** | `0xC5bc2eD4F1Fe5bc054aF02B680617092aa87C95a` |
| `PayeeRegistry` | ✅ Deployed | (see deployment docs) |
| `DirectDebitRegistry V2` | ✅ **DEPLOYED** | `0xf8908ef3feC09E4314310076EE4807892DF47132` |
| `PaymentRequestQueue V2` | ✅ **DEPLOYED** | `0x971A1D47Ee396ABEdDb90347F57bE06ADebAd73A` |
| `PriceOracle` | ✅ Deployed | `0x5aFFdaBB422AaaE1041d395825007494F7766F42` |

**Key V2 Feature:** DirectDebitRegistry now verifies payer status before allowing mandate creation.

### Integration Methods
| Method | Format | Use Case |
|--------|--------|----------|
| **REST API** | JSON | Primary integration for payees |
| **File Upload** | CSV/XML/JSON | Batch payment requests |
| **Native Blockchain** | Direct calls | Advanced integrations |
| **ISO 20022** | XML | Future phase (bank interop) |

---

## Network Details (BlockDAG Awakening)

- **Chain ID**: 1043
- **RPC**: https://rpc.awakening.bdagscan.com
- **Explorer**: https://awakening.bdagscan.com

### Existing Contracts (DEX - for reference)
- Factory: `0x3b1Da3d83C8a2a428dc2bC6768D984c25f0777c8`
- Router: `0x8fA6f812316aA87683f22e884bc5ABE2D9b23E59`

---

## Development Phases

### Phase 1: Foundation
- PayerRegistry contract
- PayeeRegistry contract
- Basic registration UI
- Wallet connection

### Phase 2: Mandate Management
- MandateRegistry contract
- Create/Amend/Cancel/Suspend mandates
- Payer authorization flow
- Version tracking

### Phase 3: Payment Execution
- PaymentQueue contract
- Oracle integration
- Multi-currency payment logic
- Action date scheduling

### Phase 4: Integration & UI
- REST API layer
- File upload processing
- Batch operations
- Dashboard and reporting

---

## Key Design Decisions

### 1. No Disputes
Payments are final once executed because:
- Payer explicitly authorized the mandate on-chain
- Amount validation happens before execution
- Action date must match expected collection day

### 2. Oracle-Based Rates
Exchange rates from on-chain oracle (not API) because:
- Trustless and verifiable
- Rate locked at execution time
- Auditable proof of rate used

### 3. Multi-Currency Fallback
System tries each allowed currency because:
- Better success rate for payments
- Payer flexibility (hold any supported crypto)
- Reduces failed collections

### 4. Version History On-Chain
Store full amendment history because:
- Link collections to mandate version
- Complete audit trail
- Dispute prevention (prove terms at time of payment)

---

## Out of Scope (Future Phases)

- ISO 20022 message support (PAIN.009, PACS.003, etc.)
- Retry logic for failed payments
- Dispute resolution mechanism
- Fiat on/off ramps
- Cross-chain payments
- Recurring payment auto-submission by system

---

## Success Metrics

| Metric | Target |
|--------|--------|
| Mandate creation success | >99% |
| Payment execution success | >95% |
| Average execution time | <30 seconds |
| Gas efficiency | Optimized batch ops |

---

## Repository Structure

```
/contracts
  /core
    PayerRegistry.sol
    PayeeRegistry.sol
    MandateRegistry.sol
    PaymentQueue.sol
  /oracle
    PriceOracle.sol
    IPriceOracle.sol
  /interfaces
    IMandate.sol
    IPayment.sol
  /libraries
    CurrencyLib.sol
    ValidationLib.sol

/app (Next.js)
  /payer
    /register
    /mandates
    /payments
  /payee
    /register
    /mandates
    /payments
    /upload

/api
  /v1
    /mandates
    /payments
    /files

/lib
  web3-integration.ts
  oracle-client.ts
  file-parser.ts
```

---

## Current Status & Next Steps

### Completed (As of December 31, 2025):
1. ✅ Smart contract architecture finalized
2. ✅ V2 contracts implemented (PayerRegistry integration)
3. ✅ Deployed to BlockDAG Awakening testnet
4. ✅ Payer registration UI built
5. ✅ On-chain testing (75% passing, oracle limitation only)

### In Progress:
- Frontend integration with V2 contracts
- Payer and payee dashboard creation
- Professional UI redesign

### Next Major Decision:
**Choose app split approach** (see `V2_ARCHITECTURE_UPDATE_2025-12-31.md`):
- Option A: Complete V2 in current app (fast, 1-2 weeks)
- Option B: Full 4-app split (comprehensive, 3-4 weeks)
- Option C: Hybrid approach (recommended, 2-3 weeks)

### Recommended Documents:
- `V2_ARCHITECTURE_UPDATE_2025-12-31.md` - Current status and options
- `V2_FINAL_STATUS.md` - V2 deployment complete report
- `ARCHITECTURE_RESTRUCTURE_PLAN.md` - 4-app architectural vision
- `Crypto DO.txt` - Original requirements with testing feedback
