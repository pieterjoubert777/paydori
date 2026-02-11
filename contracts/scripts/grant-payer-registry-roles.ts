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
    PaymentRequestQueue: string;
    PayerRegistry: string;
  };
}

function loadDeployment(networkName: string): DirectDebitDeployment {
  const deploymentPath = path.join(__dirname, "..", "deployments", `${networkName}-directdebit.json`);

  if (!fs.existsSync(deploymentPath)) {
    throw new Error(`Deployment file not found: ${deploymentPath}`);
  }

  const deploymentData = fs.readFileSync(deploymentPath, "utf-8");
  return JSON.parse(deploymentData);
}

async function main() {
  const [deployer] = await ethers.getSigners();
  const networkName = hre.network.name;

  console.log("\n=== Grant PayerRegistry Roles ===");
  console.log("Deployer:", await deployer.getAddress());
  console.log("Network:", networkName);
  console.log("Chain ID:", hre.network.config.chainId);

  // Load deployment
  const deployment = loadDeployment(networkName);

  console.log("\n📋 Deployed Contracts:");
  console.log("   PayerRegistry:", deployment.contracts.PayerRegistry);
  console.log("   PaymentRequestQueue:", deployment.contracts.PaymentRequestQueue);

  // Get PayerRegistry contract
  const PayerRegistry = await ethers.getContractFactory("PayerRegistry");
  const payerRegistry = PayerRegistry.attach(deployment.contracts.PayerRegistry);

  // Get role hash
  const PAYMENT_PROCESSOR_ROLE = await payerRegistry.PAYMENT_PROCESSOR_ROLE();
  console.log("\n🔑 PAYMENT_PROCESSOR_ROLE:", PAYMENT_PROCESSOR_ROLE);

  // Check if role is already granted
  const hasRole = await payerRegistry.hasRole(
    PAYMENT_PROCESSOR_ROLE,
    deployment.contracts.PaymentRequestQueue
  );

  if (hasRole) {
    console.log("\n✅ PaymentRequestQueue already has PAYMENT_PROCESSOR_ROLE");
    console.log("   No action needed.");
    return;
  }

  // Grant role
  console.log("\n📝 Granting PAYMENT_PROCESSOR_ROLE to PaymentRequestQueue...");

  const tx = await payerRegistry.grantRole(
    PAYMENT_PROCESSOR_ROLE,
    deployment.contracts.PaymentRequestQueue
  );

  console.log("   ⏳ Waiting for transaction confirmation...");
  console.log("   Transaction Hash:", tx.hash);

  const receipt = await tx.wait();

  console.log("✅ Role granted successfully!");
  console.log("   Block:", receipt?.blockNumber);
  console.log("   Gas Used:", receipt?.gasUsed.toString());

  // Verify role was granted
  const hasRoleAfter = await payerRegistry.hasRole(
    PAYMENT_PROCESSOR_ROLE,
    deployment.contracts.PaymentRequestQueue
  );

  if (hasRoleAfter) {
    console.log("\n✅ Verification successful!");
    console.log("   PaymentRequestQueue now has PAYMENT_PROCESSOR_ROLE");
  } else {
    console.log("\n❌ Verification failed!");
    console.log("   Role may not have been granted correctly");
  }

  // ========================================
  // Summary
  // ========================================
  console.log("\n=== Summary ===");
  console.log("✅ PAYMENT_PROCESSOR_ROLE granted to PaymentRequestQueue");
  console.log("\n💡 What this enables:");
  console.log("   - PaymentRequestQueue can now call payerRegistry.recordPayment()");
  console.log("   - Spending limits will be enforced automatically");
  console.log("   - Payment history will be tracked per currency");

  console.log("\n=== Next Steps ===");
  console.log("\n1. Update PaymentRequestQueue contract:");
  console.log("   - Add PayerRegistry address to contract");
  console.log("   - Call recordPayment() after successful payment execution");
  console.log("   - This will enforce spending limits");

  console.log("\n2. Update DirectDebitRegistry contract:");
  console.log("   - Add PayerRegistry address to contract");
  console.log("   - Check payer verification in createMandate():");
  console.log("     require(payerRegistry.isVerifiedPayer(msg.sender), \"Payer not verified\");");

  console.log("\n3. Test the integration:");
  console.log("   - Register a payer");
  console.log("   - Verify the payer");
  console.log("   - Set spending limits");
  console.log("   - Create a mandate");
  console.log("   - Execute a payment");
  console.log("   - Verify spending limit is updated");

  console.log("\n✅ Role configuration complete!");
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
