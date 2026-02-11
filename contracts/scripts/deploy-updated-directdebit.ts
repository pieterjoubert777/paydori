import hre from "hardhat";
import { ethers } from "hardhat";

// Existing deployed contracts on Base Sepolia (do NOT redeploy)
const EXISTING_CONTRACTS = {
  PayeeRegistry: "0x7ff9813dD346c18674ff2CEa421C5Eb14798824e",
  PayerRegistry: "0x4CE92397a4B17A48cd6626012195f5fB10f51836",
  PriceOracle: "0xCF8A642629311B4a262F803bf13089B4Faa341f9",
  AutoSwapPaymentQueue: "0xe8017456FE3e4E9be33B5b6cC4FaA4148Eaf60Ba",
};

async function main() {
  const [deployer] = await ethers.getSigners();
  const networkName = hre.network.name;
  const deployerAddress = await deployer.getAddress();

  console.log("🚀 Deploying Updated DirectDebitRegistry to Base Sepolia");
  console.log("Network:", networkName);
  console.log("Deployer:", deployerAddress);
  console.log("Chain ID:", (await ethers.provider.getNetwork()).chainId);

  // Verify we're on Base Sepolia
  const chainId = Number((await ethers.provider.getNetwork()).chainId);
  if (chainId !== 84532) {
    throw new Error(`❌ Wrong network! Expected Base Sepolia (84532), got ${chainId}`);
  }

  // ========================================
  // Deploy Updated DirectDebitRegistry
  // ========================================
  console.log("\n📦 Deploying DirectDebitRegistry with payer parameter fix...");
  console.log("Using existing PayeeRegistry:", EXISTING_CONTRACTS.PayeeRegistry);
  console.log("Using existing PayerRegistry:", EXISTING_CONTRACTS.PayerRegistry);

  const DirectDebitRegistry = await ethers.getContractFactory("DirectDebitRegistry");
  const directDebitRegistry = await DirectDebitRegistry.deploy(
    EXISTING_CONTRACTS.PayeeRegistry,
    EXISTING_CONTRACTS.PayerRegistry
  );
  await directDebitRegistry.waitForDeployment();
  const directDebitRegistryAddress = await directDebitRegistry.getAddress();

  console.log("✅ DirectDebitRegistry deployed:", directDebitRegistryAddress);

  // ========================================
  // Summary
  // ========================================
  console.log("\n✅ Deployment Complete!");
  console.log("\n📋 New Contract Address:");
  console.log("  DirectDebitRegistry:", directDebitRegistryAddress);

  console.log("\n📋 Existing Contracts (unchanged):");
  console.log("  PayeeRegistry:", EXISTING_CONTRACTS.PayeeRegistry);
  console.log("  PayerRegistry:", EXISTING_CONTRACTS.PayerRegistry);
  console.log("  PriceOracle:", EXISTING_CONTRACTS.PriceOracle);
  console.log("  AutoSwapPaymentQueue:", EXISTING_CONTRACTS.AutoSwapPaymentQueue);

  console.log("\n🎯 Next Steps:");
  console.log("1. Update DIRECT_DEBIT_CONTRACTS.DirectDebitRegistry in apps/paydori/lib/web3-directdebit.ts");
  console.log("   OLD: 0x460296684EF7b5Bd9b6767eeCc5E39e5BcC410Cc");
  console.log("   NEW:", directDebitRegistryAddress);
  console.log("\n2. Update DIRECT_DEBIT_REGISTRY_ABI to include payer parameter:");
  console.log('   "function createMandate(address payer, address payee, ...)"');
  console.log("\n3. Test mandate creation flow");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
