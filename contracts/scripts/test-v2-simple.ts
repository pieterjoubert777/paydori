import hre from "hardhat";
import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

interface Deployment {
  contracts: {
    PayerRegistry: string;
    DirectDebitRegistryV2: string;
    PaymentRequestQueueV2: string;
  };
}

function loadDeployment(networkName: string): Deployment {
  const deploymentPath = path.join(__dirname, "..", "deployments", `${networkName}-directdebit.json`);
  const deploymentData = fs.readFileSync(deploymentPath, "utf-8");
  return JSON.parse(deploymentData);
}

async function main() {
  const [deployer] = await ethers.getSigners();
  const networkName = hre.network.name;

  console.log("\n=== V2 Quick Integration Test ===");
  console.log("Network:", networkName);
  console.log("Account:", await deployer.getAddress());

  const deployment = loadDeployment(networkName);

  console.log("\n📋 V2 Contracts:");
  console.log("   PayerRegistry:", deployment.contracts.PayerRegistry);
  console.log("   DirectDebitRegistry V2:", deployment.contracts.DirectDebitRegistryV2);
  console.log("   PaymentRequestQueue V2:", deployment.contracts.PaymentRequestQueueV2);

  // Get PayerRegistry
  const PayerRegistry = await ethers.getContractFactory("PayerRegistry");
  const payerRegistry = PayerRegistry.attach(deployment.contracts.PayerRegistry);

  // ========================================
  // TEST 1: Register Payer
  // ========================================
  console.log("\n=== TEST 1: Register Payer ===");

  const isRegistered = await payerRegistry.isRegisteredPayer(await deployer.getAddress());

  if (!isRegistered) {
    console.log("Registering payer...");
    const tx = await payerRegistry.registerPayer(
      "Integration Test User",
      "test@integration.com",
      "+1234567890",
      [],  // No currencies yet
      ethers.parseUnits("100000", 8)
    );
    await tx.wait();
    console.log("✅ Payer registered");
  } else {
    console.log("✅ Payer already registered");
  }

  // Get details
  const details = await payerRegistry.getPayerDetails(await deployer.getAddress());
  console.log("   Name:", details.name);
  console.log("   Email:", details.email);
  console.log("   Status:", details.status, "(0=UNVERIFIED, 2=VERIFIED)");
  console.log("   Active:", details.isActive);

  // ========================================
  // TEST 2: Verify Payer
  // ========================================
  console.log("\n=== TEST 2: Verify Payer ===");

  const isVerified = await payerRegistry.isVerifiedPayer(await deployer.getAddress());

  if (!isVerified) {
    console.log("Verifying payer...");
    const kycHash = ethers.keccak256(ethers.toUtf8Bytes("kyc-test-data"));
    const tx = await payerRegistry.verifyPayer(await deployer.getAddress(), kycHash);
    await tx.wait();
    console.log("✅ Payer verified");
  } else {
    console.log("✅ Payer already verified");
  }

  const detailsAfter = await payerRegistry.getPayerDetails(await deployer.getAddress());
  console.log("   Verification Status:", detailsAfter.status === 2n ? "VERIFIED ✓" : "NOT VERIFIED");

  // ========================================
  // TEST 3: Test PayerRegistry Functions
  // ========================================
  console.log("\n=== TEST 3: PayerRegistry Status Checks ===");

  const checks = {
    isRegistered: await payerRegistry.isRegisteredPayer(await deployer.getAddress()),
    isVerified: await payerRegistry.isVerifiedPayer(await deployer.getAddress()),
    isActive: await payerRegistry.isActivePayer(await deployer.getAddress()),
  };

  console.log("   isRegisteredPayer():", checks.isRegistered ? "✅ TRUE" : "❌ FALSE");
  console.log("   isVerifiedPayer():", checks.isVerified ? "✅ TRUE" : "❌ FALSE");
  console.log("   isActivePayer():", checks.isActive ? "✅ TRUE" : "❌ FALSE");

  // ========================================
  // TEST 4: Check V2 Contracts Have PayerRegistry
  // ========================================
  console.log("\n=== TEST 4: V2 Contract Configuration ===");

  const DirectDebitRegistry = await ethers.getContractFactory("DirectDebitRegistry");
  const registryV2 = DirectDebitRegistry.attach(deployment.contracts.DirectDebitRegistryV2);

  const PaymentRequestQueue = await ethers.getContractFactory("PaymentRequestQueue");
  const queueV2 = PaymentRequestQueue.attach(deployment.contracts.PaymentRequestQueueV2);

  const registryPayerReg = await registryV2.payerRegistry();
  const queuePayerReg = await queueV2.payerRegistry();

  console.log("   DirectDebitRegistry V2 -> PayerRegistry:", registryPayerReg);
  console.log("   Expected:", deployment.contracts.PayerRegistry);
  console.log("   Match:", registryPayerReg === deployment.contracts.PayerRegistry ? "✅ YES" : "❌ NO");

  console.log("\n   PaymentRequestQueue V2 -> PayerRegistry:", queuePayerReg);
  console.log("   Expected:", deployment.contracts.PayerRegistry);
  console.log("   Match:", queuePayerReg === deployment.contracts.PayerRegistry ? "✅ YES" : "❌ NO");

  // ========================================
  // TEST 5: Verify PAYMENT_PROCESSOR_ROLE
  // ========================================
  console.log("\n=== TEST 5: Role Configuration ===");

  const PAYMENT_PROCESSOR_ROLE = await payerRegistry.PAYMENT_PROCESSOR_ROLE();
  const hasRole = await payerRegistry.hasRole(PAYMENT_PROCESSOR_ROLE, deployment.contracts.PaymentRequestQueueV2);

  console.log("   PAYMENT_PROCESSOR_ROLE:", PAYMENT_PROCESSOR_ROLE);
  console.log("   PaymentRequestQueue V2 has role:", hasRole ? "✅ YES" : "❌ NO");

  // ========================================
  // Summary
  // ========================================
  console.log("\n=== Test Summary ===");

  const allPassed =
    checks.isRegistered &&
    checks.isVerified &&
    checks.isActive &&
    registryPayerReg === deployment.contracts.PayerRegistry &&
    queuePayerReg === deployment.contracts.PayerRegistry &&
    hasRole;

  if (allPassed) {
    console.log("🎉 ALL TESTS PASSED!");
    console.log("\n✅ Key Findings:");
    console.log("   1. Payer can register and be verified");
    console.log("   2. DirectDebitRegistry V2 has PayerRegistry configured");
    console.log("   3. PaymentRequestQueue V2 has PayerRegistry configured");
    console.log("   4. PaymentRequestQueue V2 has PAYMENT_PROCESSOR_ROLE");
    console.log("\n✅ V2 Integration is READY for:");
    console.log("   - Payer verification before mandate creation");
    console.log("   - Payment recording with spending limits");
    console.log("   - Full dual-sided marketplace operation");
  } else {
    console.log("⚠️  Some tests failed. Check the output above.");
  }
}

main().catch((e) => {
  console.error("\n❌ Error:", e.message);
  process.exitCode = 1;
});
