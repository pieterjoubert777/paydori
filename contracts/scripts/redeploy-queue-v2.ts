import hre from "hardhat";
import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

interface Deployment {
  network: string;
  chainId: number;
  deployer: string;
  contracts: {
    PayerRegistry: string;
    PriceOracle: string;
    DirectDebitRegistryV2: string;
    PaymentRequestQueueV2?: string;
  };
  timestamp: string;
}

function loadDeployment(networkName: string): Deployment {
  const deploymentPath = path.join(__dirname, "..", "deployments", `${networkName}-directdebit.json`);
  const deploymentData = fs.readFileSync(deploymentPath, "utf-8");
  return JSON.parse(deploymentData);
}

function saveDeployment(networkName: string, deployment: Deployment) {
  const deploymentsDir = path.join(__dirname, "..", "deployments");
  const deploymentPath = path.join(deploymentsDir, `${networkName}-directdebit.json`);
  fs.writeFileSync(deploymentPath, JSON.stringify(deployment, null, 2));
  console.log(`\n✅ Updated deployment file`);
}

async function main() {
  const [deployer] = await ethers.getSigners();
  const networkName = hre.network.name;

  console.log("\n=== Redeploy PaymentRequestQueue V2 with Correct Registry ===");
  console.log("Deployer:", await deployer.getAddress());

  const deployment = loadDeployment(networkName);

  console.log("\n📋 Configuration:");
  console.log("   DirectDebitRegistry V2:", deployment.contracts.DirectDebitRegistryV2);
  console.log("   PriceOracle:", deployment.contracts.PriceOracle);
  console.log("   PayerRegistry:", deployment.contracts.PayerRegistry);

  // Deploy PaymentRequestQueue V2 with CORRECT registry (V2)
  console.log("\n📝 Deploying PaymentRequestQueue V2 (with Registry V2)...");

  const PaymentRequestQueueFactory = await ethers.getContractFactory("PaymentRequestQueue");
  const paymentQueueV2 = await PaymentRequestQueueFactory.deploy(
    deployment.contracts.DirectDebitRegistryV2,  // Use V2 registry ⭐
    deployment.contracts.PriceOracle,
    deployment.contracts.PayerRegistry
  );

  await paymentQueueV2.waitForDeployment();
  const paymentQueueV2Addr = await paymentQueueV2.getAddress();

  console.log("✅ PaymentRequestQueue V2 deployed:", paymentQueueV2Addr);

  const deployTx = paymentQueueV2.deploymentTransaction();
  if (deployTx) {
    const receipt = await deployTx.wait();
    console.log("   Transaction:", deployTx.hash);
    console.log("   Gas Used:", receipt?.gasUsed.toString());
  }

  // Grant PAYMENT_PROCESSOR_ROLE
  console.log("\n📝 Granting PAYMENT_PROCESSOR_ROLE...");

  const PayerRegistry = await ethers.getContractFactory("PayerRegistry");
  const payerRegistry = PayerRegistry.attach(deployment.contracts.PayerRegistry);

  const PAYMENT_PROCESSOR_ROLE = await payerRegistry.PAYMENT_PROCESSOR_ROLE();
  const grantTx = await payerRegistry.grantRole(PAYMENT_PROCESSOR_ROLE, paymentQueueV2Addr);
  const grantReceipt = await grantTx.wait();

  console.log("✅ Role granted");
  console.log("   Transaction:", grantTx.hash);
  console.log("   Gas Used:", grantReceipt?.gasUsed.toString());

  // Update deployment
  deployment.contracts.PaymentRequestQueueV2 = paymentQueueV2Addr;
  deployment.timestamp = new Date().toISOString();

  saveDeployment(networkName, deployment);

  console.log("\n=== Deployment Complete ===");
  console.log("✅ PaymentRequestQueue V2:", paymentQueueV2Addr);
  console.log("   - Uses DirectDebitRegistry V2 ✓");
  console.log("   - Uses PayerRegistry ✓");
  console.log("   - Has PAYMENT_PROCESSOR_ROLE ✓");

  console.log("\n🔄 Previous Queue V2:", deployment.contracts.PaymentRequestQueueV2);
  console.log("🆕 New Queue V2:", paymentQueueV2Addr);

  console.log("\n✅ Ready to test!");
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
