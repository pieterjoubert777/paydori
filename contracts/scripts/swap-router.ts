
import hre from "hardhat";
import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

interface Deployment {
  contracts: {
    TokenA: string;
    TokenB: string;
    Pool: string;
    Router: string;
  };
}

function loadDeployment(networkName: string): Deployment {
  const deploymentPath = path.join(__dirname, "..", "deployments", `${networkName}.json`);
  const deploymentData = fs.readFileSync(deploymentPath, "utf-8");
  return JSON.parse(deploymentData);
}

async function main() {
  const [trader] = await ethers.getSigners();
  const networkName = hre.network.name;

  console.log("Network:", networkName);
  console.log("Trader address:", await trader.getAddress());

  // Load deployment addresses
  const deployment = loadDeployment(networkName);
  const { TokenA, TokenB, Pool, Router } = deployment.contracts;

  console.log("\n📋 Using contracts:");
  console.log("Router:", Router);
  console.log("Pool:", Pool);
  console.log();

  // Connect to contracts
  const tokenA = await ethers.getContractAt("TestToken", TokenA);
  const tokenB = await ethers.getContractAt("TestToken", TokenB);
  const router = await ethers.getContractAt("PaydoriRouter", Router);
  const pool = await ethers.getContractAt("PaydoriSimplePool", Pool);

  // --- BEFORE balances ---
  const traderTokenABefore = await tokenA.balanceOf(await trader.getAddress());
  const traderTokenBBefore = await tokenB.balanceOf(await trader.getAddress());
  const poolReserve0Before = await pool.reserve0();
  const poolReserve1Before = await pool.reserve1();

  console.log("═══════════════════════════════════════");
  console.log("📊 BEFORE SWAP");
  console.log("═══════════════════════════════════════");
  console.log(`Trader TokenA: ${ethers.formatUnits(traderTokenABefore, 18)}`);
  console.log(`Trader TokenB: ${ethers.formatUnits(traderTokenBBefore, 18)}`);
  console.log(`Pool Reserve0 (TokenA): ${ethers.formatUnits(poolReserve0Before, 18)}`);
  console.log(`Pool Reserve1 (TokenB): ${ethers.formatUnits(poolReserve1Before, 18)}`);
  console.log();

  // --- Get a quote from Router ---
  const swapAmount = ethers.parseUnits("1000", 18);
  const [expectedOut, expectedFee] = await router.getAmountOut(Pool, TokenA, swapAmount);

  console.log("═══════════════════════════════════════");
  console.log("💱 SWAP QUOTE (via Router)");
  console.log("═══════════════════════════════════════");
  console.log(`Input: ${ethers.formatUnits(swapAmount, 18)} TokenA`);
  console.log(`Expected Output: ${ethers.formatUnits(expectedOut, 18)} TokenB`);
  console.log(`Expected Fee: ${ethers.formatUnits(expectedFee, 18)} TokenA (0.30%)`);
  console.log(`Effective Price: ${(Number(ethers.formatUnits(swapAmount, 18)) / Number(ethers.formatUnits(expectedOut, 18))).toFixed(6)} TokenA per TokenB`);
  console.log();

  // --- Approve Router to spend trader's TokenA ---
  console.log("Approving Router to spend TokenA...");
  const approveTx = await tokenA.approve(Router, swapAmount);
  await approveTx.wait();
  console.log("✅ Approval complete\n");

  // --- Execute swap through Router ---
  console.log("Executing swap through Router...");
  const deadline = Math.floor(Date.now() / 1000) + 60 * 20; // 20 minutes from now
  const minOut = expectedOut * BigInt(99) / BigInt(100); // 1% slippage

  const swapTx = await router.swapExactTokensForTokens(
    Pool,
    TokenA,
    TokenB,
    swapAmount,
    minOut,
    await trader.getAddress(),
    deadline
  );
  const receipt = await swapTx.wait();
  console.log(`✅ Swap complete! Gas used: ${receipt?.gasUsed.toString()}\n`);

  // --- AFTER balances ---
  const traderTokenAAfter = await tokenA.balanceOf(await trader.getAddress());
  const traderTokenBAfter = await tokenB.balanceOf(await trader.getAddress());
  const poolReserve0After = await pool.reserve0();
  const poolReserve1After = await pool.reserve1();

  console.log("═══════════════════════════════════════");
  console.log("📊 AFTER SWAP");
  console.log("═══════════════════════════════════════");
  console.log(`Trader TokenA: ${ethers.formatUnits(traderTokenAAfter, 18)}`);
  console.log(`Trader TokenB: ${ethers.formatUnits(traderTokenBAfter, 18)}`);
  console.log(`Pool Reserve0 (TokenA): ${ethers.formatUnits(poolReserve0After, 18)}`);
  console.log(`Pool Reserve1 (TokenB): ${ethers.formatUnits(poolReserve1After, 18)}`);
  console.log();

  // --- Delta (changes) ---
  console.log("═══════════════════════════════════════");
  console.log("📈 CHANGES (Δ)");
  console.log("═══════════════════════════════════════");
  console.log(`Trader TokenA: ${ethers.formatUnits(traderTokenAAfter - traderTokenABefore, 18)}`);
  console.log(`Trader TokenB: ${ethers.formatUnits(traderTokenBAfter - traderTokenBBefore, 18)}`);
  console.log(`Pool Reserve0 Δ: ${ethers.formatUnits(poolReserve0After - poolReserve0Before, 18)}`);
  console.log(`Pool Reserve1 Δ: ${ethers.formatUnits(poolReserve1After - poolReserve1Before, 18)}`);
  console.log();

  // --- Sanity checks ---
  console.log("═══════════════════════════════════════");
  console.log("✅ SANITY CHECKS");
  console.log("═══════════════════════════════════════");
  const actualOut = traderTokenBAfter - traderTokenBBefore;

  console.log(`Expected output matches? ${actualOut === expectedOut ? "✅ YES" : "❌ NO"}`);
  console.log(`Reserves updated correctly? ${poolReserve0After > poolReserve0Before && poolReserve1After < poolReserve1Before ? "✅ YES" : "❌ NO"}`);
  console.log();
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});