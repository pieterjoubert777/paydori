import hre from "hardhat";
import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

interface CompleteDeployment {
  network: string;
  chainId?: number;
  deployer: string;
  feeCollector: string;
  contracts: {
    Factory: string;
    UniversalRouter: string;
    LegacyRouter?: string;
    TokenA?: string;
    TokenB?: string;
    TestPool?: string;
  };
  timestamp: string;
}

function saveDeployment(networkName: string, deployment: CompleteDeployment) {
  const deploymentsDir = path.join(__dirname, "..", "deployments");
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir, { recursive: true });
  }

  const deploymentPath = path.join(deploymentsDir, `${networkName}-complete.json`);
  fs.writeFileSync(deploymentPath, JSON.stringify(deployment, null, 2));
  console.log(`\n✅ Saved: deployments/${networkName}-complete.json`);
}

async function main() {
  const [deployer] = await ethers.getSigners();
  const networkName = hre.network.name;
  const deployerAddress = await deployer.getAddress();

  console.log("🚀 Complete PayDori Swap Deployment");
  console.log("Network:", networkName);
  console.log("Deployer:", deployerAddress);

  // 1. Deploy Factory
  console.log("\n📦 Deploying Factory...");
  const FactoryContract = await ethers.getContractFactory("PaydoriFactory");
  const factory = await FactoryContract.deploy(deployerAddress);
  await factory.waitForDeployment();
  const factoryAddress = await factory.getAddress();
  console.log("✅ Factory:", factoryAddress);

  // 2. Deploy UniversalRouter
  console.log("\n🔀 Deploying UniversalRouter...");
  const UniversalRouterContract = await ethers.getContractFactory("PaydoriUniversalRouter");
  const universalRouter = await UniversalRouterContract.deploy(factoryAddress);
  await universalRouter.waitForDeployment();
  const universalRouterAddress = await universalRouter.getAddress();
  console.log("✅ UniversalRouter:", universalRouterAddress);

  // 3. Test with existing tokens (if they exist)
  const existingTokenA = "0x7ff9813dD346c18674ff2CEa421C5Eb14798824e";
  const existingTokenB = "0x4CE92397a4B17A48cd6626012195f5fB10f51836";

  let testPoolAddress = "0x0000000000000000000000000000000000000000";

  try {
    console.log("\n🧪 Testing with existing tokens...");
    testPoolAddress = await factory.getPool(existingTokenA, existingTokenB);

    if (testPoolAddress === ethers.ZeroAddress) {
      console.log("Creating pool for existing tokens...");
      const createTx = await factory.createPool(existingTokenA, existingTokenB);
      await createTx.wait();
      testPoolAddress = await factory.getPool(existingTokenA, existingTokenB);
      console.log("✅ Test pool created:", testPoolAddress);
    } else {
      console.log("✅ Test pool already exists:", testPoolAddress);
    }

    // Test quote
    const [amountOut, fee] = await universalRouter.getAmountOut(
      existingTokenA,
      existingTokenB,
      ethers.parseUnits("1000", 18)
    );
    console.log(`   Quote: 1000 TokenA -> ${ethers.formatUnits(amountOut, 18)} TokenB`);
  } catch (error: any) {
    console.log("⚠️  Could not test with existing tokens:", error.message);
  }

  // Save deployment
  const deployment: CompleteDeployment = {
    network: networkName,
    chainId: hre.network.config.chainId,
    deployer: deployerAddress,
    feeCollector: deployerAddress,
    contracts: {
      Factory: factoryAddress,
      UniversalRouter: universalRouterAddress,
      TokenA: existingTokenA,
      TokenB: existingTokenB,
      TestPool: testPoolAddress !== ethers.ZeroAddress ? testPoolAddress : undefined,
    },
    timestamp: new Date().toISOString(),
  };

  saveDeployment(networkName, deployment);

  console.log("\n" + "=".repeat(70));
  console.log("🎉 DEPLOYMENT COMPLETE");
  console.log("=".repeat(70));
  console.log("\n📝 Update your frontend with:");
  console.log(`Factory: "${factoryAddress}"`);
  console.log(`UniversalRouter: "${universalRouterAddress}"`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});