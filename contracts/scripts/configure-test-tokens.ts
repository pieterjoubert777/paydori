import { ethers } from "hardhat";

// Deployed contract addresses
const PRICE_ORACLE = "0xCF8A642629311B4a262F803bf13089B4Faa341f9";

// Test token addresses
const TEST_TOKENS = {
  USDC: "0x6F74A75dffc02BaafbDcEDeF4508F2931d0608BE",
  DAI: "0x4BBe9439A8Bb3D2E4762e4163885e2506113A407",
  USDbC: "0xfDd62342b004AfA5456e8f08CB704238ecaa8d69",
};

async function main() {
  console.log("⚙️  Configuring PriceOracle for test tokens...\n");

  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", await deployer.getAddress());

  // Get PriceOracle contract
  const priceOracle = await ethers.getContractAt("PriceOracle", PRICE_ORACLE);

  // Set exchange rates for test tokens (1 USD = 1 token, with 18 decimals)
  console.log("Setting exchange rates for test tokens...");
  const ONE_TO_ONE = ethers.parseUnits("1", 18); // 1:1 rate with 18 decimals

  const setUSDCRate = await priceOracle.setCustomRate("USD", TEST_TOKENS.USDC, ONE_TO_ONE);
  await setUSDCRate.wait();
  console.log("✅ Mock USDC rate set to 1:1 USD");

  const setUSDbCRate = await priceOracle.setCustomRate("USD", TEST_TOKENS.USDbC, ONE_TO_ONE);
  await setUSDbCRate.wait();
  console.log("✅ Mock USDbC rate set to 1:1 USD");

  const setDAIRate = await priceOracle.setCustomRate("USD", TEST_TOKENS.DAI, ONE_TO_ONE);
  await setDAIRate.wait();
  console.log("✅ Mock DAI rate set to 1:1 USD");

  console.log("\n✅ Test token oracle configuration complete!");
  console.log("\n🎯 You can now test swaps with these tokens!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
