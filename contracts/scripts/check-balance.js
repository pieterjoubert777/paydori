const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const address = await deployer.getAddress();
  const balance = await hre.ethers.provider.getBalance(address);

  console.log("Deployer address:", address);
  console.log("Balance:", hre.ethers.formatEther(balance), "ETH");

  if (balance === 0n) {
    console.log("\n❌ No Base Sepolia ETH found!");
    console.log("Get free testnet ETH from: https://www.coinbase.com/faucets/base-ethereum-goerli-faucet");
    process.exit(1);
  } else {
    console.log("✅ Ready to deploy!");
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
