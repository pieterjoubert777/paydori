import hre from "hardhat";
import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

interface PayerRegistryDeployment {
  network: string;
  chainId?: number;
  deployer: string;
  contracts: {
    PayerRegistry: string;
  };
  timestamp: string;
}

function loadExistingDirectDebitDeployment(networkName: string): any | null {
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

function updateDirectDebitDeployment(networkName: string, payerRegistryAddress: string) {
  const deploymentsDir = path.join(__dirname, "..", "deployments");
  const deploymentPath = path.join(deploymentsDir, `${networkName}-directdebit.json`);

  // Load existing deployment
  const existingDeployment = loadExistingDirectDebitDeployment(networkName);

  if (existingDeployment) {
    // Add PayerRegistry to existing deployment
    existingDeployment.contracts.PayerRegistry = payerRegistryAddress;
    existingDeployment.timestamp = new Date().toISOString();

    fs.writeFileSync(deploymentPath, JSON.stringify(existingDeployment, null, 2));
    console.log(`\n✅ Updated deployment file: deployments/${networkName}-directdebit.json`);
  }
}

function savePayerRegistryDeployment(networkName: string, deployment: PayerRegistryDeployment) {
  const deploymentsDir = path.join(__dirname, "..", "deployments");
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir, { recursive: true });
  }

  const deploymentPath = path.join(deploymentsDir, `${networkName}-payer-registry.json`);
  fs.writeFileSync(deploymentPath, JSON.stringify(deployment, null, 2));

  console.log(`\n✅ Deployment saved to: deployments/${networkName}-payer-registry.json`);
}

async function main() {
  const [deployer] = await ethers.getSigners();
  const networkName = hre.network.name;

  console.log("\n=== PayerRegistry Deployment ===");
  console.log("Deployer:", await deployer.getAddress());
  console.log("Network:", networkName);
  console.log("Chain ID:", hre.network.config.chainId);

  // Check for existing Direct Debit deployment
  const existingDeployment = loadExistingDirectDebitDeployment(networkName);

  if (existingDeployment) {
    console.log("\n📋 Existing Direct Debit Contracts:");
    console.log("   PayeeRegistry:", existingDeployment.contracts.PayeeRegistry);
    console.log("   PriceOracle:", existingDeployment.contracts.PriceOracle);
    console.log("   DirectDebitRegistry:", existingDeployment.contracts.DirectDebitRegistry);
    console.log("   PaymentRequestQueue:", existingDeployment.contracts.PaymentRequestQueue);
  } else {
    console.log("\n⚠️  Warning: No existing Direct Debit deployment found.");
    console.log("   Deploy the main system first using: npx hardhat run scripts/deploy-directdebit.ts --network awakening");
  }

  // ========================================
  // Deploy PayerRegistry
  // ========================================
  console.log("\n📝 Deploying PayerRegistry...");

  const PayerRegistryFactory = await ethers.getContractFactory("PayerRegistry");
  const payerRegistry = await PayerRegistryFactory.deploy();

  console.log("   ⏳ Waiting for deployment transaction...");
  await payerRegistry.waitForDeployment();

  const payerRegistryAddr = await payerRegistry.getAddress();

  console.log("✅ PayerRegistry deployed to:", payerRegistryAddr);
  console.log("   - Deployer has DEFAULT_ADMIN_ROLE and VERIFIER_ROLE by default");
  console.log("   - Ready to accept payer registrations");

  // Get deployment transaction details
  const deployTx = payerRegistry.deploymentTransaction();
  if (deployTx) {
    console.log("\n📊 Deployment Transaction:");
    console.log("   Hash:", deployTx.hash);
    console.log("   Block:", deployTx.blockNumber);
    console.log("   Gas Used:", await deployTx.wait().then(r => r?.gasUsed.toString()));
  }

  // ========================================
  // Save Deployment
  // ========================================
  const deployment: PayerRegistryDeployment = {
    network: networkName,
    chainId: hre.network.config.chainId,
    deployer: await deployer.getAddress(),
    contracts: {
      PayerRegistry: payerRegistryAddr,
    },
    timestamp: new Date().toISOString(),
  };

  savePayerRegistryDeployment(networkName, deployment);

  // Update main Direct Debit deployment file
  if (existingDeployment) {
    updateDirectDebitDeployment(networkName, payerRegistryAddr);
  }

  // ========================================
  // Deployment Summary
  // ========================================
  console.log("\n=== Deployment Summary ===");
  console.log("✅ PayerRegistry:", payerRegistryAddr);

  // ========================================
  // Roles Information
  // ========================================
  console.log("\n=== Roles Configuration ===");
  console.log("Current deployer has the following roles:");
  console.log("   - DEFAULT_ADMIN_ROLE (can grant/revoke all roles)");
  console.log("   - VERIFIER_ROLE (can verify/reject payers)");
  console.log("\nTo grant PAYMENT_PROCESSOR_ROLE to PaymentRequestQueue:");
  console.log(`   await payerRegistry.grantRole(PAYMENT_PROCESSOR_ROLE, "${existingDeployment?.contracts.PaymentRequestQueue || 'PAYMENT_QUEUE_ADDRESS'}")`);

  // ========================================
  // Next Steps
  // ========================================
  console.log("\n=== Next Steps ===");

  console.log("\n1. Verify contract on block explorer:");
  console.log(`   npx hardhat verify --network ${networkName} ${payerRegistryAddr}`);

  if (existingDeployment) {
    console.log("\n2. Grant PAYMENT_PROCESSOR_ROLE to PaymentRequestQueue:");
    console.log(`   const PAYMENT_PROCESSOR_ROLE = await payerRegistry.PAYMENT_PROCESSOR_ROLE()`);
    console.log(`   await payerRegistry.grantRole(PAYMENT_PROCESSOR_ROLE, "${existingDeployment.contracts.PaymentRequestQueue}")`);

    console.log("\n3. Update DirectDebitRegistry to check payer verification:");
    console.log("   - Modify createMandate() to call payerRegistry.isVerifiedPayer(msg.sender)");
    console.log("   - Add PayerRegistry address to DirectDebitRegistry constructor/setter");

    console.log("\n4. Update PaymentRequestQueue to record payments:");
    console.log("   - Call payerRegistry.recordPayment() after successful payment execution");
    console.log("   - This will enforce spending limits");
  }

  console.log("\n5. Test payer registration:");
  console.log("   - Call registerPayer() or registerBusinessPayer()");
  console.log("   - Verify payer using verifyPayer()");
  console.log("   - Set spending limits using setSpendingLimit()");

  console.log("\n6. Update UI:");
  console.log("   - Add payer registration page");
  console.log("   - Add spending limit management");
  console.log("   - Update mandate creation to check payer status");

  // ========================================
  // Contract Configuration
  // ========================================
  console.log("\n=== Contract Configuration ===");
  console.log("PayerRegistry functions:");
  console.log("   - registerPayer(name, email, phone, currencies[], defaultLimit)");
  console.log("   - registerBusinessPayer(name, email, phone, businessNum, taxId, currencies[], limit)");
  console.log("   - verifyPayer(payer, kycDataHash) [VERIFIER_ROLE]");
  console.log("   - setSpendingLimit(currency, daily, monthly, total)");
  console.log("   - recordPayment(payer, currency, amount) [PAYMENT_PROCESSOR_ROLE]");

  console.log("\n✅ PayerRegistry deployment complete!");
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
