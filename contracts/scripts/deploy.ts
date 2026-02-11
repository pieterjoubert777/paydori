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
    Router: string;
  };
  timestamp: string;
}

function loadExistingDeployment(networkName: string): Deployment | null {
  const deploymentPath = path.join(__dirname, "..", "deployments", `${networkName}.json`);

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

function saveDeployment(networkName: string, deployment: Deployment) {
  const deploymentsDir = path.join(__dirname, "..", "deployments");
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir, { recursive: true });
  }

  const deploymentPath = path.join(deploymentsDir, `${networkName}.json`);
  fs.writeFileSync(deploymentPath, JSON.stringify(deployment, null, 2));

  console.log(`\n✅ Deployment addresses saved to: deployments/${networkName}.json`);
}

async function main() {
  const [deployer] = await ethers.getSigners();
  const networkName = hre.network.name;

  console.log("Deployer:", await deployer.getAddress());
  console.log("Network:", networkName);

  const feeCollectorAddress = await deployer.getAddress();
  console.log("FeeCollector:", feeCollectorAddress);

  // Check for existing deployment
  const existingDeployment = loadExistingDeployment(networkName);

  let tokenAAddr: string;
  let tokenBAddr: string;
  let poolAddr: string;
  let routerAddr: string;

  const TokenFactory = await ethers.getContractFactory("TestToken");
  const initialSupply = ethers.parseUnits("1000000", 18);

  // Deploy or reuse TokenA
  if (existingDeployment?.contracts.TokenA) {
    tokenAAddr = existingDeployment.contracts.TokenA;
    console.log("\n✓ Using existing TokenA at:", tokenAAddr);
  } else {
    console.log("\nDeploying TokenA...");
    const tokenA = await TokenFactory.deploy("TokenA", "TKA", initialSupply);
    await tokenA.waitForDeployment();
    tokenAAddr = await tokenA.getAddress();
    console.log("TokenA deployed to:", tokenAAddr);
  }

  // Deploy or reuse TokenB
  if (existingDeployment?.contracts.TokenB) {
    tokenBAddr = existingDeployment.contracts.TokenB;
    console.log("\n✓ Using existing TokenB at:", tokenBAddr);
  } else {
    console.log("\nDeploying TokenB...");
    const tokenB = await TokenFactory.deploy("TokenB", "TKB", initialSupply);
    await tokenB.waitForDeployment();
    tokenBAddr = await tokenB.getAddress();
    console.log("TokenB deployed to:", tokenBAddr);
  }

  // Deploy or reuse Pool
  if (existingDeployment?.contracts.Pool) {
    poolAddr = existingDeployment.contracts.Pool;
    console.log("\n✓ Using existing Pool at:", poolAddr);
  } else {
    console.log("\nDeploying Pool...");
    const PoolFactory = await ethers.getContractFactory("PaydoriSimplePool");
    const pool = await PoolFactory.deploy(
      tokenAAddr,
      tokenBAddr,
      30,
      feeCollectorAddress
    );
    await pool.waitForDeployment();
    poolAddr = await pool.getAddress();
    console.log("Pool deployed to:", poolAddr);
  }

  // Deploy or reuse Router
  if (existingDeployment?.contracts.Router) {
    routerAddr = existingDeployment.contracts.Router;
    console.log("\n✓ Using existing Router at:", routerAddr);
  } else {
    console.log("\nDeploying Router...");
    const RouterFactory = await ethers.getContractFactory("PaydoriRouter");
    const router = await RouterFactory.deploy();
    await router.waitForDeployment();
    routerAddr = await router.getAddress();
    console.log("Router deployed to:", routerAddr);
  }

  // Connect to contracts
  const tokenA = TokenFactory.attach(tokenAAddr);
  const tokenB = TokenFactory.attach(tokenBAddr);
  const PoolFactory = await ethers.getContractFactory("PaydoriSimplePool");
  const pool = PoolFactory.attach(poolAddr);

  // Check if liquidity already exists
  const currentReserve0 = await pool.reserve0();
  const currentReserve1 = await pool.reserve1();

  if (currentReserve0 > 0n && currentReserve1 > 0n) {
    console.log("\n✓ Liquidity already exists");
    console.log("Current reserves:", ethers.formatUnits(currentReserve0, 18), "/", ethers.formatUnits(currentReserve1, 18));
  } else {
    // Add Liquidity
    console.log("\nAdding liquidity...");
    const liquidity = ethers.parseUnits("100000", 18);

    const tx1 = await tokenA.approve(poolAddr, liquidity);
    await tx1.wait();
    console.log("TokenA approved");

    const tx2 = await tokenB.approve(poolAddr, liquidity);
    await tx2.wait();
    console.log("TokenB approved");

    const tx3 = await pool.addLiquidity(liquidity, liquidity);
    await tx3.wait();
    console.log("Liquidity added successfully");
  }

  // Show final reserves
  const r0 = await pool.reserve0();
  const r1 = await pool.reserve1();

  console.log("\n=== Deployment Summary ===");
  console.log("TokenA:", tokenAAddr);
  console.log("TokenB:", tokenBAddr);
  console.log("Pool:", poolAddr);
  console.log("Router:", routerAddr);
  console.log("Reserves:", ethers.formatUnits(r0, 18), "/", ethers.formatUnits(r1, 18));

  // Save deployment addresses
  const deployment: Deployment = {
    network: networkName,
    chainId: hre.network.config.chainId,
    deployer: await deployer.getAddress(),
    feeCollector: feeCollectorAddress,
    contracts: {
      TokenA: tokenAAddr,
      TokenB: tokenBAddr,
      Pool: poolAddr,
      Router: routerAddr,
    },
    timestamp: new Date().toISOString(),
  };

  saveDeployment(networkName, deployment);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});