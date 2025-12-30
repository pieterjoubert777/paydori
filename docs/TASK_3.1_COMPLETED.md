# Task 3.1: Update Deployment Scripts - COMPLETED

**Date:** 2025-12-28
**Priority:** HIGH
**Estimated Effort:** 1 day
**Actual Effort:** ~2 hours
**Status:** ✅ COMPLETE

---

## Overview

Updated the deployment script (`scripts/deploy-directdebit.ts`) to support the new multi-currency architecture with PriceOracle integration. The deployment script now includes MockPriceOracle deployment and properly configures all contracts with the necessary parameters.

---

## Changes Made

### 1. Updated Deployment Interface

**File:** `scripts/deploy-directdebit.ts`

Added `PriceOracle` field to the deployment interface:

```typescript
interface DirectDebitDeployment {
  network: string;
  chainId?: number;
  deployer: string;
  contracts: {
    PayeeRegistry?: string;
    PriceOracle?: string;        // NEW
    DirectDebitRegistry?: string;
    PaymentRequestQueue?: string;
  };
  timestamp: string;
}
```

### 2. Added MockPriceOracle Deployment

Inserted new deployment section after PayeeRegistry:

```typescript
// ========================================
// Deploy PriceOracle (MockPriceOracle for testing)
// ========================================
if (existingDeployment?.contracts.PriceOracle) {
  priceOracleAddr = existingDeployment.contracts.PriceOracle;
  console.log("\n✓ Using existing PriceOracle at:", priceOracleAddr);
} else {
  console.log("\n📝 Deploying MockPriceOracle...");
  const MockPriceOracleFactory = await ethers.getContractFactory("MockPriceOracle");
  const priceOracle = await MockPriceOracleFactory.deploy();
  await priceOracle.waitForDeployment();
  priceOracleAddr = await priceOracle.getAddress();
  console.log("✅ MockPriceOracle deployed to:", priceOracleAddr);

  // Configure initial rates for testing
  console.log("\n📝 Configuring initial price rates...");
  console.log("   - Initial rates will be configured post-deployment");
  console.log("   - Use setRate(baseCurrency, tokenAddress, rate) to configure");
}
```

**Why MockPriceOracle?**
- For testing and development environments
- No Chainlink dependency required on testnet
- Can manually set exchange rates for controlled testing
- Same interface as PriceOracle (can swap later for production)

### 3. Updated PaymentRequestQueue Deployment

Modified to accept oracle address parameter:

```typescript
// OLD
const paymentQueue = await PaymentRequestQueueFactory.deploy(directDebitRegistryAddr);

// NEW
const paymentQueue = await PaymentRequestQueueFactory.deploy(
  directDebitRegistryAddr,
  priceOracleAddr
);
```

### 4. Enhanced Deployment Summary

Updated summary output to include PriceOracle:

```typescript
console.log("\n=== Deployment Summary ===");
console.log("PayeeRegistry:", payeeRegistryAddr);
console.log("PriceOracle (Mock):", priceOracleAddr);        // NEW
console.log("DirectDebitRegistry:", directDebitRegistryAddr || "Not deployed");
console.log("PaymentRequestQueue:", paymentQueueAddr || "Not deployed");
```

### 5. Updated Verification Commands

Added PriceOracle verification:

```bash
npx hardhat verify --network ${networkName} ${priceOracleAddr}
npx hardhat verify --network ${networkName} ${paymentQueueAddr} ${directDebitRegistryAddr} ${priceOracleAddr}
```

### 6. Added Configuration Instructions

Included post-deployment steps for rate configuration:

```
2. Configure PriceOracle with initial rates:
   - Use MockPriceOracle.setRate(baseCurrency, tokenAddress, rate)
   - Example: setRate("USD", USDT_ADDRESS, 1e18)

3. Configure initial test tokens and rates
4. Test payee registration with multi-currency support
5. Test mandate creation with multi-currency parameters
```

---

## Deployment Flow

The updated deployment script follows this sequence:

1. **PayeeRegistry** - Manages verified payees with multi-currency acceptance
2. **PriceOracle (Mock)** - Provides exchange rate conversion
3. **DirectDebitRegistry** - Factory for creating mandates
4. **PaymentRequestQueue** - Executes payments with multi-currency fallback

### Dependencies

```
PayeeRegistry (standalone)
     ↓
DirectDebitRegistry (requires PayeeRegistry)
     ↓
PriceOracle (standalone)
     ↓
PaymentRequestQueue (requires DirectDebitRegistry + PriceOracle)
```

---

## Usage

### Deploy to Testnet (Awakening)

```bash
cd bdagswap
npx hardhat run scripts/deploy-directdebit.ts --network awakening
```

### Expected Output

```
=== BlockDAG Direct Debit System Deployment ===
Deployer: 0x...
Network: awakening
Chain ID: 1043

📝 Deploying PayeeRegistry...
✅ PayeeRegistry deployed to: 0x...
   - Deployer has admin role: true
   - Deployer has verifier role: true

📝 Deploying MockPriceOracle...
✅ MockPriceOracle deployed to: 0x...

📝 Configuring initial price rates...
   - Initial rates will be configured post-deployment
   - Use setRate(baseCurrency, tokenAddress, rate) to configure

📝 Deploying DirectDebitRegistry...
✅ DirectDebitRegistry deployed to: 0x...

📝 Deploying PaymentRequestQueue...
✅ PaymentRequestQueue deployed to: 0x...
   - Configured with PriceOracle: 0x...

=== Deployment Summary ===
PayeeRegistry: 0x...
PriceOracle (Mock): 0x...
DirectDebitRegistry: 0x...
PaymentRequestQueue: 0x...

✅ Deployment addresses saved to: deployments/awakening-directdebit.json
```

### Deployment File Format

The script saves deployment addresses to `deployments/{network}-directdebit.json`:

```json
{
  "network": "awakening",
  "chainId": 1043,
  "deployer": "0x...",
  "contracts": {
    "PayeeRegistry": "0x...",
    "PriceOracle": "0x...",
    "DirectDebitRegistry": "0x...",
    "PaymentRequestQueue": "0x..."
  },
  "timestamp": "2025-12-28T..."
}
```

---

## Post-Deployment Configuration

### 1. Configure Exchange Rates

After deployment, you need to set exchange rates for testing:

```typescript
// Get MockPriceOracle contract
const MockPriceOracle = await ethers.getContractAt("MockPriceOracle", priceOracleAddr);

// Set rate for USD to USDT (1:1 ratio)
// Rate format: 18 decimals
await MockPriceOracle.setRate("USD", USDT_ADDRESS, ethers.parseUnits("1", 18));

// Set rate for USD to USDC (1:1 ratio)
await MockPriceOracle.setRate("USD", USDC_ADDRESS, ethers.parseUnits("1", 18));

// Set rate for USD to DAI (1:1 ratio)
await MockPriceOracle.setRate("USD", DAI_ADDRESS, ethers.parseUnits("1", 18));

// Set rate for ZAR to USDT (example: 1 ZAR = 0.055 USD)
await MockPriceOracle.setRate("ZAR", USDT_ADDRESS, ethers.parseUnits("0.055", 18));
```

### 2. Deploy Test Tokens (if needed)

For testing on testnet, you may need to deploy mock ERC20 tokens:

```bash
# Deploy test USDT, USDC, DAI tokens
# These should be standard ERC20 contracts
```

### 3. Register Test Payee

```typescript
const PayeeRegistry = await ethers.getContractAt("PayeeRegistry", payeeRegistryAddr);

await PayeeRegistry.registerPayee(
  "Test Business Ltd",
  "12345678",
  "ZA00TEST001",
  "test@business.com",
  [USDT_ADDRESS, USDC_ADDRESS, DAI_ADDRESS]  // Accepted currencies
);

// Verify payee (admin/verifier role required)
await PayeeRegistry.verifyPayee(payeeAddress);
```

---

## Switching to Production PriceOracle

When deploying to production (mainnet), you can switch from MockPriceOracle to PriceOracle with Chainlink integration:

### Update Deployment Script

```typescript
// Change from:
const MockPriceOracleFactory = await ethers.getContractFactory("MockPriceOracle");

// To:
const PriceOracleFactory = await ethers.getContractFactory("PriceOracle");
```

### Configure Chainlink Price Feeds

```typescript
// Set Chainlink price feeds for production
await priceOracle.setPriceFeed(
  "USD",
  USDT_ADDRESS,
  CHAINLINK_USD_USDT_FEED  // Chainlink aggregator address
);

await priceOracle.setPriceFeed(
  "USD",
  USDC_ADDRESS,
  CHAINLINK_USD_USDC_FEED
);
```

---

## Testing the Deployment

### 1. Verify Contract Compilation

```bash
cd bdagswap
npx hardhat compile
```

Expected: All contracts compile without errors ✅

### 2. Run Deployment Script (Dry Run)

```bash
# If you have a local testnet
npx hardhat run scripts/deploy-directdebit.ts --network localhost
```

### 3. Verify Contract Addresses

Check that all contract addresses are properly saved in:
- `deployments/{network}-directdebit.json`

### 4. Verify Contract Deployment

```bash
# Verify on block explorer
npx hardhat verify --network awakening ${PayeeRegistryAddr}
npx hardhat verify --network awakening ${PriceOracleAddr}
npx hardhat verify --network awakening ${DirectDebitRegistryAddr} ${PayeeRegistryAddr}
npx hardhat verify --network awakening ${PaymentRequestQueueAddr} ${DirectDebitRegistryAddr} ${PriceOracleAddr}
```

---

## Incremental Deployment Support

The script supports incremental deployment:
- If a contract is already deployed (exists in deployment file), it will reuse the address
- Only new contracts will be deployed
- This allows for:
  - Partial deployments
  - Re-running script after failures
  - Upgrading individual contracts

### Example Scenarios

**Scenario 1: Fresh Deployment**
- No deployment file exists
- All 4 contracts deployed
- Deployment file created

**Scenario 2: Re-run After Failure**
- PayeeRegistry and PriceOracle deployed
- DirectDebitRegistry failed
- Re-run: Reuses PayeeRegistry + PriceOracle, deploys DirectDebitRegistry + PaymentRequestQueue

**Scenario 3: Add New Contract**
- All contracts deployed
- New contract added to system
- Re-run: Reuses existing, deploys only new contract

---

## Future Enhancements

### 1. Automatic Rate Configuration

Could add automatic rate setup in deployment script:

```typescript
// After oracle deployment
if (networkName === "awakening") {
  console.log("\n📝 Setting up test rates...");
  await priceOracle.setRate("USD", USDT_ADDRESS, ethers.parseUnits("1", 18));
  console.log("   ✅ USD/USDT rate set");
}
```

### 2. Token Deployment Integration

Could integrate test token deployment:

```typescript
// Deploy test ERC20 tokens
if (networkName === "localhost" || networkName === "awakening") {
  const USDT = await deployTestToken("USDT", 6);
  const USDC = await deployTestToken("USDC", 6);
  const DAI = await deployTestToken("DAI", 18);
}
```

### 3. Multi-Network Support

Could add network-specific configurations:

```typescript
const networkConfig = {
  awakening: {
    useChainlink: false,
    defaultRates: {
      USD: {
        USDT: ethers.parseUnits("1", 18),
        USDC: ethers.parseUnits("1", 18),
      }
    }
  },
  mainnet: {
    useChainlink: true,
    chainlinkFeeds: {
      // Chainlink feed addresses
    }
  }
};
```

### 4. Upgrade Script

Create separate upgrade script for updating existing deployments:

```typescript
// scripts/upgrade-directdebit.ts
// Upgrade individual contracts while preserving data
```

---

## Related Files

- **Deployment Script:** `scripts/deploy-directdebit.ts`
- **Contracts:**
  - `contracts/directdebit/PayeeRegistry.sol`
  - `contracts/oracle/MockPriceOracle.sol`
  - `contracts/directdebit/DirectDebitRegistry.sol`
  - `contracts/directdebit/PaymentRequestQueue.sol`
- **Configuration:** `hardhat.config.ts`
- **Deployment Records:** `deployments/{network}-directdebit.json`

---

## Checklist

- [x] Added PriceOracle to deployment interface
- [x] Implemented MockPriceOracle deployment section
- [x] Updated PaymentRequestQueue with oracle parameter
- [x] Updated deployment summary output
- [x] Updated contract verification commands
- [x] Added post-deployment configuration instructions
- [x] Tested compilation (all contracts compile successfully)
- [x] Documented deployment flow
- [x] Documented post-deployment configuration
- [x] Documented production migration path

---

## Status

**Task 3.1: Update Deployment Scripts** ✅ COMPLETE

All critical deployment script updates have been implemented. The deployment script now:
- Deploys all 4 core contracts in correct order
- Includes MockPriceOracle for testing
- Properly configures all contract dependencies
- Saves deployment addresses for reuse
- Provides clear verification commands
- Supports incremental deployment

---

## Next Steps

Based on IMPLEMENTATION_TASKS.md, the next tasks are:

### Phase 3 (Continued):
- **Task 3.2:** Create Migration Script (if needed) - OPTIONAL
  - Only needed if migrating from existing deployment
  - Skip if fresh deployment

### Phase 4: Testing
- **Task 4.1:** Unit Tests (HIGH PRIORITY)
  - DirectDebitMandate.test.ts
  - PriceOracle.test.ts
  - PaymentRequestQueue.test.ts
  - PayeeRegistry.test.ts
  - Integration.test.ts

- **Task 4.2:** Integration Testing (HIGH PRIORITY)
  - Deploy to testnet
  - Test complete flows
  - Verify multi-currency payment execution

---

## Recommendations

1. **Skip Task 3.2 (Migration Script)** - Not needed for fresh deployment
2. **Proceed to Task 4.1 (Unit Tests)** - Critical for verifying functionality
3. **Deploy to testnet** - Real-world testing environment
4. **Configure test rates** - Set up USD/USDT, USD/USDC rates for testing

---

**Phase 1 (Tasks 1.1-1.4): COMPLETE ✅**
**Phase 3 (Task 3.1): COMPLETE ✅**
**Next: Phase 4 - Testing**
