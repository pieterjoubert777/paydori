import hre from "hardhat";
import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

interface Deployment {
  contracts: {
    PriceOracle: string;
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

  console.log("\n=== Update USDT Oracle Rate ===");
  console.log("Deployer:", await deployer.getAddress());

  const deployment = loadDeployment(networkName);

  const PriceOracle = await ethers.getContractFactory("PriceOracle");
  const oracle = PriceOracle.attach(deployment.contracts.PriceOracle);

  const usdtAddress = "0xFc0836ed63e7Fd7418EE622B172B62B827953e57";

  // Check current rate
  console.log("\n📊 Current Status:");
  try {
    const rate = await oracle.getRate("USD", usdtAddress);
    console.log("✅ Current Rate:", ethers.formatUnits(rate, 18));
  } catch (error: any) {
    console.log("❌ Current Rate Error:", error.message);
  }

  // Try to update rate
  console.log("\n📝 Updating USD/USDT rate...");
  try {
    const newRate = ethers.parseUnits("1", 18); // 1:1 rate

    // Try estimating gas first to see if it will fail
    try {
      await oracle.setCustomRate.estimateGas("USD", usdtAddress, newRate);
      console.log("✅ Gas estimation succeeded");
    } catch (gasError: any) {
      console.log("❌ Gas estimation failed:");
      console.log("   ", gasError.message);
      if (gasError.data) {
        console.log("   Data:", gasError.data);
      }
    }

    const tx = await oracle.setCustomRate("USD", usdtAddress, newRate);
    const receipt = await tx.wait();

    console.log("✅ Rate updated successfully!");
    console.log("   Transaction:", tx.hash);
    console.log("   Gas Used:", receipt?.gasUsed.toString());

    // Verify
    const updatedRate = await oracle.getRate("USD", usdtAddress);
    console.log("   New Rate:", ethers.formatUnits(updatedRate, 18));
  } catch (error: any) {
    console.log("❌ Failed to update rate:");
    console.log("   Error:", error.message);
    if (error.data) {
      console.log("   Data:", error.data);
    }
    if (error.reason) {
      console.log("   Reason:", error.reason);
    }

    // Check if it's a permission issue
    const owner = await oracle.owner();
    console.log("\n📋 Debug Info:");
    console.log("   Oracle Owner:", owner);
    console.log("   Deployer:", await deployer.getAddress());
    console.log("   Is Owner:", owner.toLowerCase() === (await deployer.getAddress()).toLowerCase());
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
