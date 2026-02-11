
import hre from "hardhat";
import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("🔧 Deploying NEW Fixed Router");
  console.log("Deployer:", await deployer.getAddress());

  // Deploy the FIXED PaydoriRouter
  const RouterFactory = await ethers.getContractFactory("PaydoriRouter");
  const newRouter = await RouterFactory.deploy();
  await newRouter.waitForDeployment();
  const newRouterAddress = await newRouter.getAddress();

  console.log("✅ NEW Router deployed to:", newRouterAddress);
  console.log("\n📝 Update your frontend web3.ts:");
  console.log(`Router: "${newRouterAddress}",`);

  // Test it
  const pool = "0xCF8A642629311B4a262F803bf13089B4Faa341f9";
  const tokenA = "0x7ff9813dD346c18674ff2CEa421C5Eb14798824e";
  const tokenB = "0x4CE92397a4B17A48cd6626012195f5fB10f51836";

  try {
    const [amountOut, fee] = await newRouter.getAmountOut(
      pool,
      tokenB, // Try REVERSE direction (B -> A)
      ethers.parseUnits("1000", 18)
    );
    console.log("\n✅ REVERSE SWAP TEST PASSED!");
    console.log(`   1000 TokenB -> ${ethers.formatUnits(amountOut, 18)} TokenA`);
  } catch (error: any) {
    console.error("\n❌ Reverse swap still broken:", error.message);
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});