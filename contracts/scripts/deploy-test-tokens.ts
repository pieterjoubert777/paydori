import hre from "hardhat";
import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

interface TestTokenDeployment {
  network: string;
  chainId: number;
  deployer: string;
  tokens: {
    MockUSDC: {
      address: string;
      name: string;
      symbol: string;
      decimals: number;
    };
    MockDAI: {
      address: string;
      name: string;
      symbol: string;
      decimals: number;
    };
    MockUSDbC: {
      address: string;
      name: string;
      symbol: string;
      decimals: number;
    };
  };
  timestamp: string;
}

async function main() {
  const [deployer] = await ethers.getSigners();
  const networkName = hre.network.name;
  const deployerAddress = await deployer.getAddress();

  console.log("🪙 Deploying Test Tokens to Base Sepolia");
  console.log("Network:", networkName);
  console.log("Deployer:", deployerAddress);
  console.log("Chain ID:", (await ethers.provider.getNetwork()).chainId);

  const deployment: TestTokenDeployment = {
    network: networkName,
    chainId: Number((await ethers.provider.getNetwork()).chainId),
    deployer: deployerAddress,
    tokens: {
      MockUSDC: {
        address: "",
        name: "Mock USD Coin",
        symbol: "USDC",
        decimals: 6,
      },
      MockDAI: {
        address: "",
        name: "Mock Dai Stablecoin",
        symbol: "DAI",
        decimals: 18,
      },
      MockUSDbC: {
        address: "",
        name: "Mock Bridged USDC",
        symbol: "USDbC",
        decimals: 6,
      },
    },
    timestamp: new Date().toISOString(),
  };

  // Deploy Mock USDC (6 decimals)
  console.log("\n📦 Deploying Mock USDC...");
  const MockUSDC = await ethers.getContractFactory("contracts/test/MockERC20.sol:MockERC20");
  const mockUSDC = await MockUSDC.deploy("Mock USD Coin", "USDC", 6);
  await mockUSDC.waitForDeployment();
  const mockUSDCAddress = await mockUSDC.getAddress();
  deployment.tokens.MockUSDC.address = mockUSDCAddress;
  console.log("✅ Mock USDC:", mockUSDCAddress);

  // Mint 100,000 USDC to deployer
  console.log("Minting 100,000 USDC to deployer...");
  const mintUSDC = await mockUSDC.mint(
    deployerAddress,
    ethers.parseUnits("100000", 6)
  );
  await mintUSDC.wait();
  console.log("✅ Minted 100,000 USDC");

  // Deploy Mock DAI (18 decimals)
  console.log("\n📦 Deploying Mock DAI...");
  const MockDAI = await ethers.getContractFactory("contracts/test/MockERC20.sol:MockERC20");
  const mockDAI = await MockDAI.deploy("Mock Dai Stablecoin", "DAI", 18);
  await mockDAI.waitForDeployment();
  const mockDAIAddress = await mockDAI.getAddress();
  deployment.tokens.MockDAI.address = mockDAIAddress;
  console.log("✅ Mock DAI:", mockDAIAddress);

  // Mint 100,000 DAI to deployer
  console.log("Minting 100,000 DAI to deployer...");
  const mintDAI = await mockDAI.mint(
    deployerAddress,
    ethers.parseUnits("100000", 18)
  );
  await mintDAI.wait();
  console.log("✅ Minted 100,000 DAI");

  // Deploy Mock USDbC (6 decimals)
  console.log("\n📦 Deploying Mock USDbC...");
  const MockUSDbC = await ethers.getContractFactory("contracts/test/MockERC20.sol:MockERC20");
  const mockUSDbC = await MockUSDbC.deploy("Mock Bridged USDC", "USDbC", 6);
  await mockUSDbC.waitForDeployment();
  const mockUSDbCAddress = await mockUSDbC.getAddress();
  deployment.tokens.MockUSDbC.address = mockUSDbCAddress;
  console.log("✅ Mock USDbC:", mockUSDbCAddress);

  // Mint 100,000 USDbC to deployer
  console.log("Minting 100,000 USDbC to deployer...");
  const mintUSDbC = await mockUSDbC.mint(
    deployerAddress,
    ethers.parseUnits("100000", 6)
  );
  await mintUSDbC.wait();
  console.log("✅ Minted 100,000 USDbC");

  // Save deployment
  const deploymentsDir = path.join(__dirname, "..", "deployments");
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir, { recursive: true });
  }

  const deploymentPath = path.join(deploymentsDir, "test-tokens.json");
  fs.writeFileSync(deploymentPath, JSON.stringify(deployment, null, 2));
  console.log(`\n✅ Saved: deployments/test-tokens.json`);

  // Summary
  console.log("\n✅ Test Token Deployment Complete!");
  console.log("\n📋 Token Addresses:");
  console.log("  Mock USDC:", mockUSDCAddress);
  console.log("  Mock DAI:", mockDAIAddress);
  console.log("  Mock USDbC:", mockUSDbCAddress);

  console.log("\n💰 Your Balances:");
  console.log("  100,000 USDC");
  console.log("  100,000 DAI");
  console.log("  100,000 USDbC");

  console.log("\n🎯 Next Steps:");
  console.log("1. Update frontend config with these token addresses");
  console.log("2. Test swaps in the UI");
  console.log("3. Anyone can mint more tokens using the faucet() function");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
