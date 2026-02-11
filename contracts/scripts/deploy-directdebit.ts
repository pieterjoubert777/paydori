import hre from "hardhat";
import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

interface DirectDebitDeployment {
  network: string;
  chainId?: number;
  deployer: string;
  contracts: {
    PayeeRegistry?: string;
    PriceOracle?: string;
    DirectDebitRegistry?: string;
    PaymentRequestQueue?: string;
  };
  timestamp: string;
}

function loadExistingDeployment(networkName: string): DirectDebitDeployment | null {
  const deploymentPath = path.join(__dirname, "..", "deployments", `${networkName}-directdebit.json`);

  if (!fs.existsSync(deploymentPath)) {
    return null;
  }

  try {
    const deploymentData = fs.readFileSync(deploymentPath, "utf-8");
    return JSON.parse(deploymentData);
  } catch (e) {
    return null;
  }
}

function saveDeployment(networkName: string, deployment: DirectDebitDeployment) {
  const deploymentsDir = path.join(__dirname, "..", "deployments");
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir, { recursive: true });
  }

  const deploymentPath = path.join(deploymentsDir, `${networkName}-directdebit.json`);
  fs.writeFileSync(deploymentPath, JSON.stringify(deployment, null, 2));

  console.log(`\n✅ Deployment addresses saved to: deployments/${networkName}-directdebit.json`);
}

async function main() {
  const [deployer] = await ethers.getSigners();
  const networkName = hre.network.name;

  console.log("\n=== PayDori Direct Debit System Deployment ===");
  console.log("Deployer:", await deployer.getAddress());
  console.log("Network:", networkName);
  console.log("Chain ID:", hre.network.config.chainId);

  // Check for existing deployment
  const existingDeployment = loadExistingDeployment(networkName);

  let payeeRegistryAddr: string;
  let priceOracleAddr: string;
  let directDebitRegistryAddr: string | undefined;
  let paymentQueueAddr: string | undefined;

  // ========================================
  // Deploy PayeeRegistry
  // ========================================
  if (existingDeployment?.contracts.PayeeRegistry) {
    payeeRegistryAddr = existingDeployment.contracts.PayeeRegistry;
    console.log("\n✓ Using existing PayeeRegistry at:", payeeRegistryAddr);
  } else {
    console.log("\n📝 Deploying PayeeRegistry...");
    const PayeeRegistryFactory = await ethers.getContractFactory("PayeeRegistry");
    const payeeRegistry = await PayeeRegistryFactory.deploy();
    await payeeRegistry.waitForDeployment();
    payeeRegistryAddr = await payeeRegistry.getAddress();
    console.log("✅ PayeeRegistry deployed to:", payeeRegistryAddr);
    console.log("   - Deployer has admin and verifier roles by default");
  }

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

    // Example: Set USD/USDT rate (1 USD = 1 USDT)
    // Rate format: 18 decimals precision
    // 1 USD (8 decimals) = 1 USDT (6 decimals)
    // Rate = 1e18 (1:1 ratio)

    // Note: Add actual token addresses when deploying to real network
    // For now, these are placeholder configurations
    console.log("   - Initial rates will be configured post-deployment");
    console.log("   - Use setRate(baseCurrency, tokenAddress, rate) to configure");
  }

  // ========================================
  // Deploy DirectDebitRegistry (Phase 1, Task 1.2)
  // ========================================
  if (existingDeployment?.contracts.DirectDebitRegistry) {
    directDebitRegistryAddr = existingDeployment.contracts.DirectDebitRegistry;
    console.log("\n✓ Using existing DirectDebitRegistry at:", directDebitRegistryAddr);
  } else {
    console.log("\n📝 Deploying DirectDebitRegistry...");
    const DirectDebitRegistryFactory = await ethers.getContractFactory("DirectDebitRegistry");
    const directDebitRegistry = await DirectDebitRegistryFactory.deploy(payeeRegistryAddr);
    await directDebitRegistry.waitForDeployment();
    directDebitRegistryAddr = await directDebitRegistry.getAddress();
    console.log("✅ DirectDebitRegistry deployed to:", directDebitRegistryAddr);
  }

  // ========================================
  // Deploy PaymentRequestQueue (Phase 1, Task 1.4)
  // ========================================
  if (existingDeployment?.contracts.PaymentRequestQueue) {
    paymentQueueAddr = existingDeployment.contracts.PaymentRequestQueue;
    console.log("\n✓ Using existing PaymentRequestQueue at:", paymentQueueAddr);
  } else {
    console.log("\n📝 Deploying PaymentRequestQueue...");
    const PaymentRequestQueueFactory = await ethers.getContractFactory("PaymentRequestQueue");
    const paymentQueue = await PaymentRequestQueueFactory.deploy(directDebitRegistryAddr, priceOracleAddr);
    await paymentQueue.waitForDeployment();
    paymentQueueAddr = await paymentQueue.getAddress();
    console.log("✅ PaymentRequestQueue deployed to:", paymentQueueAddr);
    console.log("   - Configured with PriceOracle:", priceOracleAddr);
  }

  // ========================================
  // Deployment Summary
  // ========================================
  console.log("\n=== Deployment Summary ===");
  console.log("PayeeRegistry:", payeeRegistryAddr);
  console.log("PriceOracle (Mock):", priceOracleAddr);
  console.log("DirectDebitRegistry:", directDebitRegistryAddr || "Not deployed");
  console.log("PaymentRequestQueue:", paymentQueueAddr || "Not deployed");

  // Save deployment addresses
  const deployment: DirectDebitDeployment = {
    network: networkName,
    chainId: hre.network.config.chainId,
    deployer: await deployer.getAddress(),
    contracts: {
      PayeeRegistry: payeeRegistryAddr,
      PriceOracle: priceOracleAddr,
      DirectDebitRegistry: directDebitRegistryAddr,
      PaymentRequestQueue: paymentQueueAddr,
    },
    timestamp: new Date().toISOString(),
  };

  saveDeployment(networkName, deployment);

  // ========================================
  // Next Steps
  // ========================================
  console.log("\n=== Next Steps ===");
  console.log("1. Verify contracts on block explorer:");
  console.log(`   npx hardhat verify --network ${networkName} ${payeeRegistryAddr}`);
  console.log(`   npx hardhat verify --network ${networkName} ${priceOracleAddr}`);
  if (directDebitRegistryAddr) {
    console.log(`   npx hardhat verify --network ${networkName} ${directDebitRegistryAddr} ${payeeRegistryAddr}`);
  }
  if (paymentQueueAddr) {
    console.log(`   npx hardhat verify --network ${networkName} ${paymentQueueAddr} ${directDebitRegistryAddr} ${priceOracleAddr}`);
  }
  console.log("\n2. Configure PriceOracle with initial rates:");
  console.log("   - Use MockPriceOracle.setRate(baseCurrency, tokenAddress, rate)");
  console.log("   - Example: setRate(\"USD\", USDT_ADDRESS, 1e18)");
  console.log("\n3. Configure initial test tokens and rates");
  console.log("4. Test payee registration with multi-currency support");
  console.log("5. Test mandate creation with multi-currency parameters");
  console.log("\n6. Next: Phase 4 - Testing (Tasks 4.1, 4.2)");
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
