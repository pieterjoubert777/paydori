import hre from "hardhat";
import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

interface Deployment {
  contracts: {
    Factory: string;
    UniversalRouter: string;
    TokenA: string;
    TokenB: string;
  };
  pools: Array<{
    token0: string;
    token1: string;
    poolAddress: string;
  }>;
}

function loadDeployment(networkName: string): Deployment {
  const deploymentPath = path.join(__dirname, "..", "deployments", `${networkName}-factory.json`);
  const deploymentData = fs.readFileSync(deploymentPath, "utf-8");
  return JSON.parse(deploymentData);
}

async function main() {
  const [trader] = await ethers.getSigners();
  const networkName = hre.network.name;

  console.log("Network:", networkName);
  console.log("Trader:", await trader.getAddress());

  const deployment = loadDeployment(networkName);
  const { TokenA, TokenB, UniversalRouter } = deployment.contracts;
  const poolAddress = deployment.pools[0].poolAddress;

  console.log("\n📋 Using contracts:");
  console.log("UniversalRouter:", UniversalRouter);
  console.log("Pool:", poolAddress);

  const tokenA = await ethers.getContractAt("TestToken", TokenA);
  const tokenB = await ethers.getContractAt("TestToken", TokenB);
  const router = await ethers.getContractAt("PaydoriUniversalRouter", UniversalRouter);
  const pool = await ethers.getContractAt("PaydoriSimplePool", poolAddress);

  // BEFORE
  const traderABefore = await tokenA.balanceOf(await trader.getAddress());
  const traderBBefore = await tokenB.balanceOf(await trader.getAddress());

  console.log("\n📊 BEFORE SWAP");
  console.log(`Trader TokenA: ${ethers.formatUnits(traderABefore, 18)}`);
  console.log(`Trader TokenB: ${ethers.formatUnits(traderBBefore, 18)}`);

  // Get quote
  const swapAmount = ethers.parseUnits("1000", 18);
  const [expectedOut, expectedFee] = await router.getAmountOut(TokenA, TokenB, swapAmount);

  console.log("\n💱 SWAP QUOTE");
  console.log(`Input: 1000 TokenA`);
  console.log(`Expected Output: ${ethers.formatUnits(expectedOut, 18)} TokenB`);
  console.log(`Fee: ${ethers.formatUnits(expectedFee, 18)} TokenA`);

  // Approve
  console.log("\n✅ Approving...");
  const approveTx = await tokenA.approve(UniversalRouter, swapAmount);
  await approveTx.wait();

  // Swap
  console.log("🔄 Executing swap...");
  const deadline = Math.floor(Date.now() / 1000) + 60 * 20;
  const minOut = expectedOut * BigInt(99) / BigInt(100);

  const swapTx = await router.swapExactTokensForTokens(
    TokenA,
    TokenB,
    swapAmount,
    minOut,
    await trader.getAddress(),
    deadline
  );
  await swapTx.wait();
  console.log("✅ Swap complete!");

  // AFTER
  const traderAAfter = await tokenA.balanceOf(await trader.getAddress());
  const traderBAfter = await tokenB.balanceOf(await trader.getAddress());

  console.log("\n📊 AFTER SWAP");
  console.log(`Trader TokenA: ${ethers.formatUnits(traderAAfter, 18)}`);
  console.log(`Trader TokenB: ${ethers.formatUnits(traderBAfter, 18)}`);

  console.log("\n📈 CHANGES");
  console.log(`TokenA: ${ethers.formatUnits(traderAAfter - traderABefore, 18)}`);
  console.log(`TokenB: ${ethers.formatUnits(traderBAfter - traderBBefore, 18)}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});