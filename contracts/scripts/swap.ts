import hre from "hardhat";
import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

interface Deployment {
  network: string;
  chainId?: number;
  deployer: string;
  feeCollector: string;
  contracts: {
    TokenA: string;
    TokenB: string;
    Pool: string;
  };
  timestamp: string;
}

function loadDeployment(networkName: string): Deployment {
  const deploymentPath = path.join(__dirname, "..", "deployments", `${networkName}.json`);

  if (!fs.existsSync(deploymentPath)) {
    throw new Error(`No deployment found for network: ${networkName}`);
  }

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
  const { TokenA: TOKEN_A, TokenB: TOKEN_B, Pool: POOL } = deployment.contracts;

  console.log("\n📋 Using deployed contracts:");
  console.log("TokenA:", TOKEN_A);
  console.log("TokenB:", TOKEN_B);
  console.log("Pool:", POOL);
  console.log();

  // Connect to deployed contracts
  const tokenA = await ethers.getContractAt("TestToken", TOKEN_A);
  const tokenB = await ethers.getContractAt("TestToken", TOKEN_B);
  const pool = await ethers.getContractAt("PaydoriSimplePool", POOL);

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

  // --- Get a quote ---
  const swapAmount = ethers.parseUnits("1000", 18); // Swap 1000 TokenA
  const quote = await pool.getAmountOut(swapAmount, true); // true = token0 -> token1
  const expectedOut = quote[0];
  const expectedFee = quote[1];

  console.log("═══════════════════════════════════════");
  console.log("💱 SWAP QUOTE");
  console.log("═══════════════════════════════════════");
  console.log(`Input: ${ethers.formatUnits(swapAmount, 18)} TokenA`);
  console.log(`Expected Output: ${ethers.formatUnits(expectedOut, 18)} TokenB`);
  console.log(`Expected Fee: ${ethers.formatUnits(expectedFee, 18)} TokenA (0.30%)`);
  console.log(`Effective Price: ${(Number(ethers.formatUnits(swapAmount, 18)) / Number(ethers.formatUnits(expectedOut, 18))).toFixed(6)} TokenA per TokenB`);
  console.log();

  // --- Approve pool to spend trader's TokenA ---
  console.log("Approving pool to spend TokenA...");
  const approveTx = await tokenA.approve(POOL, swapAmount);
  await approveTx.wait();
  console.log("✅ Approval complete\n");

  // --- Execute the swap ---
  console.log("Executing swap...");
  const minOut = expectedOut * BigInt(99) / BigInt(100); // 1% slippage tolerance
  const swapTx = await pool.swapToken0ForToken1(swapAmount, minOut);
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