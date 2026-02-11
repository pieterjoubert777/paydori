import hre from "hardhat";
import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

interface BaseDeployment {
  network: string;
  chainId: number;
  deployer: string;
  feeCollector: string;
  contracts: {
    // Registries
    PayeeRegistry: string;
    PayerRegistry: string;
    PriceOracle: string;

    // Direct Debit Core
    DirectDebitRegistry: string;
    AutoSwapPaymentQueue: string;

    // Uniswap (existing)
    UniswapRouter: string;
    UniswapFactory: string;

    // Stablecoins (existing on Base)
    USDC: string;
    USDbC: string;
    DAI: string;
  };
  timestamp: string;
}

// Base Mainnet addresses
const BASE_ADDRESSES = {
  UniswapRouter: "0x4752ba5dbc23f44d87826276bf6fd6b1c372ad24",
  UniswapFactory: "0x8909Dc15e40173Ff4699343b6eB8132c65e18eC6",
  USDC: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  USDbC: "0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA",
  DAI: "0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb",
};

function saveDeployment(deployment: BaseDeployment) {
  const deploymentsDir = path.join(__dirname, "..", "deployments");
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir, { recursive: true });
  }

  const deploymentPath = path.join(deploymentsDir, `base-directdebit.json`);
  fs.writeFileSync(deploymentPath, JSON.stringify(deployment, null, 2));
  console.log(`\n✅ Saved: deployments/base-directdebit.json`);
}

async function main() {
  const [deployer] = await ethers.getSigners();
  const networkName = hre.network.name;
  const deployerAddress = await deployer.getAddress();

  console.log("🚀 Deploying Direct Debit + Auto-Swap System to Base");
  console.log("Network:", networkName);
  console.log("Deployer:", deployerAddress);
  console.log("Chain ID:", (await ethers.provider.getNetwork()).chainId);

  const deployment: BaseDeployment = {
    network: networkName,
    chainId: Number((await ethers.provider.getNetwork()).chainId),
    deployer: deployerAddress,
    feeCollector: deployerAddress, // Can be changed later
    contracts: {
      PayeeRegistry: "",
      PayerRegistry: "",
      PriceOracle: "",
      DirectDebitRegistry: "",
      AutoSwapPaymentQueue: "",
      UniswapRouter: BASE_ADDRESSES.UniswapRouter,
      UniswapFactory: BASE_ADDRESSES.UniswapFactory,
      USDC: BASE_ADDRESSES.USDC,
      USDbC: BASE_ADDRESSES.USDbC,
      DAI: BASE_ADDRESSES.DAI,
    },
    timestamp: new Date().toISOString(),
  };

  // ========================================
  // 1. Deploy PayeeRegistry
  // ========================================
  console.log("\n📦 Deploying PayeeRegistry...");
  const PayeeRegistry = await ethers.getContractFactory("PayeeRegistry");
  const payeeRegistry = await PayeeRegistry.deploy();
  await payeeRegistry.waitForDeployment();
  const payeeRegistryAddress = await payeeRegistry.getAddress();
  deployment.contracts.PayeeRegistry = payeeRegistryAddress;
  console.log("✅ PayeeRegistry:", payeeRegistryAddress);

  // ========================================
  // 2. Deploy PayerRegistry
  // ========================================
  console.log("\n📦 Deploying PayerRegistry...");
  const PayerRegistry = await ethers.getContractFactory("PayerRegistry");
  const payerRegistry = await PayerRegistry.deploy();
  await payerRegistry.waitForDeployment();
  const payerRegistryAddress = await payerRegistry.getAddress();
  deployment.contracts.PayerRegistry = payerRegistryAddress;
  console.log("✅ PayerRegistry:", payerRegistryAddress);

  // ========================================
  // 3. Deploy PriceOracle
  // ========================================
  console.log("\n📦 Deploying PriceOracle...");
  const PriceOracle = await ethers.getContractFactory("PriceOracle");
  const priceOracle = await PriceOracle.deploy();
  await priceOracle.waitForDeployment();
  const priceOracleAddress = await priceOracle.getAddress();
  deployment.contracts.PriceOracle = priceOracleAddress;
  console.log("✅ PriceOracle:", priceOracleAddress);

  // ========================================
  // 4. Deploy DirectDebitRegistry
  // ========================================
  console.log("\n📦 Deploying DirectDebitRegistry...");
  const DirectDebitRegistry = await ethers.getContractFactory("DirectDebitRegistry");
  const directDebitRegistry = await DirectDebitRegistry.deploy(
    payeeRegistryAddress,
    payerRegistryAddress
  );
  await directDebitRegistry.waitForDeployment();
  const directDebitRegistryAddress = await directDebitRegistry.getAddress();
  deployment.contracts.DirectDebitRegistry = directDebitRegistryAddress;
  console.log("✅ DirectDebitRegistry:", directDebitRegistryAddress);

  // ========================================
  // 5. Deploy AutoSwapPaymentQueue
  // ========================================
  console.log("\n📦 Deploying AutoSwapPaymentQueue...");
  const AutoSwapPaymentQueue = await ethers.getContractFactory("AutoSwapPaymentQueue");
  const autoSwapQueue = await AutoSwapPaymentQueue.deploy(
    directDebitRegistryAddress,
    priceOracleAddress,
    payerRegistryAddress,
    BASE_ADDRESSES.UniswapRouter,
    deployerAddress // Fee collector
  );
  await autoSwapQueue.waitForDeployment();
  const autoSwapQueueAddress = await autoSwapQueue.getAddress();
  deployment.contracts.AutoSwapPaymentQueue = autoSwapQueueAddress;
  console.log("✅ AutoSwapPaymentQueue:", autoSwapQueueAddress);

  // ========================================
  // 6. Configure Contracts
  // ========================================
  console.log("\n⚙️  Configuring contracts...");

  // Grant PAYMENT_PROCESSOR_ROLE to AutoSwapPaymentQueue
  console.log("Granting PAYMENT_PROCESSOR_ROLE to AutoSwapPaymentQueue...");
  const PAYMENT_PROCESSOR_ROLE = ethers.keccak256(
    ethers.toUtf8Bytes("PAYMENT_PROCESSOR_ROLE")
  );
  const grantTx = await payerRegistry.grantRole(
    PAYMENT_PROCESSOR_ROLE,
    autoSwapQueueAddress
  );
  await grantTx.wait();
  console.log("✅ Role granted");

  // Set initial exchange rates for stablecoins (1 USD = 1 token, with 18 decimals)
  console.log("\nSetting initial exchange rates...");
  const ONE_TO_ONE = ethers.parseUnits("1", 18); // 1:1 rate with 18 decimals

  const setUSDCRate = await priceOracle.setCustomRate("USD", BASE_ADDRESSES.USDC, ONE_TO_ONE);
  await setUSDCRate.wait();
  console.log("✅ USDC rate set to 1:1 USD");

  const setUSDbCRate = await priceOracle.setCustomRate("USD", BASE_ADDRESSES.USDbC, ONE_TO_ONE);
  await setUSDbCRate.wait();
  console.log("✅ USDbC rate set to 1:1 USD");

  const setDAIRate = await priceOracle.setCustomRate("USD", BASE_ADDRESSES.DAI, ONE_TO_ONE);
  await setDAIRate.wait();
  console.log("✅ DAI rate set to 1:1 USD");

  // ========================================
  // 7. Summary
  // ========================================
  console.log("\n✅ Deployment Complete!");
  console.log("\n📋 Contract Addresses:");
  console.log("  PayeeRegistry:", payeeRegistryAddress);
  console.log("  PayerRegistry:", payerRegistryAddress);
  console.log("  PriceOracle:", priceOracleAddress);
  console.log("  DirectDebitRegistry:", directDebitRegistryAddress);
  console.log("  AutoSwapPaymentQueue:", autoSwapQueueAddress);
  console.log("\n🔗 Uniswap Integration:");
  console.log("  Router:", BASE_ADDRESSES.UniswapRouter);
  console.log("  Factory:", BASE_ADDRESSES.UniswapFactory);
  console.log("\n💰 Supported Stablecoins:");
  console.log("  USDC:", BASE_ADDRESSES.USDC);
  console.log("  USDbC:", BASE_ADDRESSES.USDbC);
  console.log("  DAI:", BASE_ADDRESSES.DAI);

  // Save deployment
  saveDeployment(deployment);

  console.log("\n🎯 Next Steps:");
  console.log("1. Update frontend config with new contract addresses");
  console.log("2. Verify contracts on BaseScan");
  console.log("3. Test subscription with auto-swap");
  console.log("4. Create demo for potential customers");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
