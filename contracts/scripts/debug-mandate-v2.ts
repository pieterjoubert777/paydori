import hre from "hardhat";
import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

interface Deployment {
  contracts: {
    DirectDebitRegistryV2: string;
    PayerRegistry: string;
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

  console.log("\n=== Debug Last Mandate ===");
  console.log("Account:", await deployer.getAddress());

  const deployment = loadDeployment(networkName);

  // Use the mandate address from the test output
  const lastMandateAddr = "0x4f6ccBb7456CDFEb8Eea38901FD1F9D8ee3074a4";
  console.log("\n📋 Checking Mandate:", lastMandateAddr);

  const DirectDebitMandate = await ethers.getContractFactory("DirectDebitMandate");
  const mandateContract = DirectDebitMandate.attach(lastMandateAddr);

  // Get mandate details (accessing public state variable)
  const mandateDetails = await mandateContract.mandate();

  const payer = mandateDetails.payer;
  const payee = mandateDetails.payee;
  const status = mandateDetails.status;
  const startDate = mandateDetails.startDate;
  const endDate = mandateDetails.endDate;

  const now = Math.floor(Date.now() / 1000);

  console.log("\nMandate Details:");
  console.log("   Payer:", payer);
  console.log("   Payee:", payee);
  console.log("   Status:", status); // 0=PENDING, 1=ACTIVE, 2=SUSPENDED, 3=CANCELLED
  console.log("   Start Date:", new Date(Number(startDate) * 1000).toISOString());
  console.log("   End Date:", new Date(Number(endDate) * 1000).toISOString());
  console.log("   Current Time:", new Date(now * 1000).toISOString());
  console.log("   Can Start:", now >= startDate ? "✅ YES" : `❌ NO (wait ${Number(startDate) - now}s)`);

  // Check payer status
  const PayerRegistry = await ethers.getContractFactory("PayerRegistry");
  const payerRegistry = PayerRegistry.attach(deployment.contracts.PayerRegistry);

  const isVerified = await payerRegistry.isVerifiedPayer(payer);
  const isActive = await payerRegistry.isActivePayer(payer);

  console.log("\nPayer Status:");
  console.log("   Verified:", isVerified ? "✅" : "❌");
  console.log("   Active:", isActive ? "✅" : "❌");

  // Try to understand why authorization might fail
  console.log("\n🔍 Authorization Requirements:");
  console.log("   1. Status must be PENDING:", status === 0n ? "✅" : "❌");
  console.log("   2. Current time >= start date:", now >= startDate ? "✅" : "❌");
  console.log("   3. Caller must be payer:", (await deployer.getAddress()) === payer ? "✅" : "❌");

  if (status === 0n && now >= startDate && (await deployer.getAddress()) === payer) {
    console.log("\n✅ All requirements met - should be able to authorize");

    console.log("\nAttempting authorization...");
    try {
      const tx = await mandateContract.authorize();
      const receipt = await tx.wait();
      console.log("✅ Authorization successful!");
      console.log("   Transaction:", tx.hash);
      console.log("   Gas Used:", receipt?.gasUsed.toString());

      // Check new status
      const updatedMandate = await mandateContract.mandate();
      console.log("   New Status:", updatedMandate.status === 1n ? "ACTIVE ✅" : `${updatedMandate.status}`);
    } catch (error: any) {
      console.log("❌ Authorization failed:");
      console.log("   Error:", error.message);

      // Try to get revert reason
      if (error.data) {
        console.log("   Data:", error.data);
      }
    }
  } else {
    console.log("\n❌ Cannot authorize - requirements not met");
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
