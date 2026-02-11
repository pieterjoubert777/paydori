import { ethers } from "hardhat";

// Deployed contract addresses
const PRICE_ORACLE = "0xCF8A642629311B4a262F803bf13089B4Faa341f9";

// Base addresses
const BASE_ADDRESSES = {
  USDC: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  USDbC: "0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA",
  DAI: "0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb",
};

async function main() {
  console.log("⚙️  Configuring PriceOracle with custom rates...\n");

  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", await deployer.getAddress());

  // Get PriceOracle contract
  const priceOracle = await ethers.getContractAt("PriceOracle", PRICE_ORACLE);

  // Set initial exchange rates for stablecoins (1 USD = 1 token, with 18 decimals)
  console.log("Setting initial exchange rates...");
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

  console.log("\n✅ Oracle configuration complete!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
