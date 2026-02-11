import hre from "hardhat";
import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

interface DirectDebitDeployment {
  network: string;
  chainId: number;
  deployer: string;
  contracts: {
    PayeeRegistry: string;
    PriceOracle: string;
    DirectDebitRegistry: string;
    DirectDebitRegistryV2?: string;
    PaymentRequestQueue: string;
    PaymentRequestQueueV2?: string;
    PayerRegistry: string;
  };
  timestamp: string;
}

function loadDeployment(networkName: string): DirectDebitDeployment {
  const deploymentPath = path.join(__dirname, "..", "deployments", `${networkName}-directdebit.json`);

  if (!fs.existsSync(deploymentPath)) {
    throw new Error(`Deployment file not found: ${deploymentPath}`);
  }

  const deploymentData = fs.readFileSync(deploymentPath, "utf-8");
  return JSON.parse(deploymentData);
}

function saveDeployment(networkName: string, deployment: DirectDebitDeployment) {
  const deploymentsDir = path.join(__dirname, "..", "deployments");
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir, { recursive: true });
  }

  const deploymentPath = path.join(deploymentsDir, `${networkName}-directdebit.json`);
  fs.writeFileSync(deploymentPath, JSON.stringify(deployment, null, 2));

  console.log(`\n✅ Updated deployment file: deployments/${networkName}-directdebit.json`);
}

async function main() {
  const [deployer] = await ethers.getSigners();
  const networkName = hre.network.name;

  console.log("\n=== Deploy Updated Contracts with PayerRegistry Integration ===");
  console.log("Deployer:", await deployer.getAddress());
  console.log("Network:", networkName);
  console.log("Chain ID:", hre.network.config.chainId);

  // Load existing deployment
  const deployment = loadDeployment(networkName);

  console.log("\n📋 Existing Deployment:");
  console.log("   PayeeRegistry:", deployment.contracts.PayeeRegistry);
  console.log("   PriceOracle:", deployment.contracts.PriceOracle);
  console.log("   DirectDebitRegistry (v1):", deployment.contracts.DirectDebitRegistry);
  console.log("   PaymentRequestQueue (v1):", deployment.contracts.PaymentRequestQueue);
  console.log("   PayerRegistry:", deployment.contracts.PayerRegistry);

  // ========================================
  // Deploy PaymentRequestQueue V2
  // ========================================
  console.log("\n📝 Deploying PaymentRequestQueue V2 (with PayerRegistry)...");

  const PaymentRequestQueueFactory = await ethers.getContractFactory("PaymentRequestQueue");
  const paymentQueueV2 = await PaymentRequestQueueFactory.deploy(
    deployment.contracts.DirectDebitRegistry,  // registry
    deployment.contracts.PriceOracle,          // priceOracle
    deployment.contracts.PayerRegistry         // payerRegistry
  );

  console.log("   ⏳ Waiting for deployment transaction...");
  await paymentQueueV2.waitForDeployment();

  const paymentQueueV2Addr = await paymentQueueV2.getAddress();

  console.log("✅ PaymentRequestQueue V2 deployed to:", paymentQueueV2Addr);

  // Get deployment transaction details
  const queueTx = paymentQueueV2.deploymentTransaction();
  if (queueTx) {
    const receipt = await queueTx.wait();
    console.log("   Transaction Hash:", queueTx.hash);
    console.log("   Block:", queueTx.blockNumber);
    console.log("   Gas Used:", receipt?.gasUsed.toString());
  }

  // ========================================
  // Deploy DirectDebitRegistry V2
  // ========================================
  console.log("\n📝 Deploying DirectDebitRegistry V2 (with PayerRegistry)...");

  const DirectDebitRegistryFactory = await ethers.getContractFactory("DirectDebitRegistry");
  const registryV2 = await DirectDebitRegistryFactory.deploy(
    deployment.contracts.PayeeRegistry,        // payeeRegistry
    deployment.contracts.PayerRegistry         // payerRegistry
  );

  console.log("   ⏳ Waiting for deployment transaction...");
  await registryV2.waitForDeployment();

  const registryV2Addr = await registryV2.getAddress();

  console.log("✅ DirectDebitRegistry V2 deployed to:", registryV2Addr);

  // Get deployment transaction details
  const regTx = registryV2.deploymentTransaction();
  if (regTx) {
    const receipt = await regTx.wait();
    console.log("   Transaction Hash:", regTx.hash);
    console.log("   Block:", regTx.blockNumber);
    console.log("   Gas Used:", receipt?.gasUsed.toString());
  }

  // ========================================
  // Grant Roles
  // ========================================
  console.log("\n📝 Granting PAYMENT_PROCESSOR_ROLE to PaymentRequestQueue V2...");

  const PayerRegistry = await ethers.getContractFactory("PayerRegistry");
  const payerRegistry = PayerRegistry.attach(deployment.contracts.PayerRegistry);

  const PAYMENT_PROCESSOR_ROLE = await payerRegistry.PAYMENT_PROCESSOR_ROLE();

  const grantTx = await payerRegistry.grantRole(PAYMENT_PROCESSOR_ROLE, paymentQueueV2Addr);
  console.log("   ⏳ Waiting for transaction confirmation...");
  const grantReceipt = await grantTx.wait();

  console.log("✅ Role granted successfully!");
  console.log("   Transaction Hash:", grantTx.hash);
  console.log("   Gas Used:", grantReceipt?.gasUsed.toString());

  // ========================================
  // Update Deployment File
  // ========================================
  deployment.contracts.PaymentRequestQueueV2 = paymentQueueV2Addr;
  deployment.contracts.DirectDebitRegistryV2 = registryV2Addr;
  deployment.timestamp = new Date().toISOString();

  saveDeployment(networkName, deployment);

  // ========================================
  // Deployment Summary
  // ========================================
  console.log("\n=== Deployment Summary ===");
  console.log("\n✅ V1 Contracts (Original):");
  console.log("   DirectDebitRegistry:", deployment.contracts.DirectDebitRegistry);
  console.log("   PaymentRequestQueue:", deployment.contracts.PaymentRequestQueue);

  console.log("\n✅ V2 Contracts (With PayerRegistry):");
  console.log("   DirectDebitRegistry V2:", registryV2Addr);
  console.log("   PaymentRequestQueue V2:", paymentQueueV2Addr);

  console.log("\n✅ Supporting Contracts:");
  console.log("   PayeeRegistry:", deployment.contracts.PayeeRegistry);
  console.log("   PayerRegistry:", deployment.contracts.PayerRegistry);
  console.log("   PriceOracle:", deployment.contracts.PriceOracle);

  // ========================================
  // Integration Status
  // ========================================
  console.log("\n=== Integration Status ===");
  console.log("✅ PaymentRequestQueue V2:");
  console.log("   - Has PayerRegistry configured");
  console.log("   - Will record payments with spending limit enforcement");
  console.log("   - Has PAYMENT_PROCESSOR_ROLE");

  console.log("\n✅ DirectDebitRegistry V2:");
  console.log("   - Has PayerRegistry configured");
  console.log("   - Will verify payers before mandate creation");

  // ========================================
  // Next Steps
  // ========================================
  console.log("\n=== Next Steps ===");

  console.log("\n1. Verify contracts on block explorer:");
  console.log(`   npx hardhat verify --network ${networkName} ${paymentQueueV2Addr} ${deployment.contracts.DirectDebitRegistry} ${deployment.contracts.PriceOracle} ${deployment.contracts.PayerRegistry}`);
  console.log(`   npx hardhat verify --network ${networkName} ${registryV2Addr} ${deployment.contracts.PayeeRegistry} ${deployment.contracts.PayerRegistry}`);

  console.log("\n2. Test the integration:");
  console.log("   a. Register a test payer");
  console.log("   b. Verify the payer");
  console.log("   c. Set spending limits");
  console.log("   d. Create a mandate (should verify payer)");
  console.log("   e. Submit and execute a payment (should record payment)");
  console.log("   f. Verify spending limits were updated");

  console.log("\n3. Update frontend configuration:");
  console.log("   - Update DirectDebitRegistry address to:", registryV2Addr);
  console.log("   - Update PaymentRequestQueue address to:", paymentQueueV2Addr);

  console.log("\n4. Migration options:");
  console.log("   Option A: Switch immediately to V2 contracts");
  console.log("   Option B: Run V1 and V2 in parallel during transition");
  console.log("   Option C: Migrate mandates from V1 to V2");

  console.log("\n✅ Deployment complete!");
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
