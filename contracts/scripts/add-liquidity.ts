import { ethers } from "hardhat";

async function main() {
  console.log("🌊 Adding Liquidity to TokenA/TokenB Pool\n");

  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", await deployer.getAddress());

  // Contract addresses from deployment
  const TOKEN_A = "0x7ff9813dD346c18674ff2CEa421C5Eb14798824e";
  const TOKEN_B = "0x4CE92397a4B17A48cd6626012195f5fB10f51836";
  const FACTORY = "0x3b1Da3d83C8a2a428dc2bC6768D984c25f0777c8";

  // Get factory
  const factory = await ethers.getContractAt("PaydoriFactory", FACTORY);

  // Get pool address
  const poolAddress = await factory.getPool(TOKEN_A, TOKEN_B);
  console.log("Pool address:", poolAddress);

  if (poolAddress === ethers.ZeroAddress) {
    throw new Error("Pool does not exist!");
  }

  // Get contracts
  const tokenA = await ethers.getContractAt("TestToken", TOKEN_A);
  const tokenB = await ethers.getContractAt("TestToken", TOKEN_B);
  const pool = await ethers.getContractAt("PaydoriSimplePool", poolAddress);

  // Check current reserves
  const reserve0Before = await pool.reserve0();
  const reserve1Before = await pool.reserve1();
  console.log("\nCurrent reserves:");
  console.log("  Reserve0:", ethers.formatEther(reserve0Before), "tokens");
  console.log("  Reserve1:", ethers.formatEther(reserve1Before), "tokens");

  // Amount to add (100,000 of each token)
  const amount = ethers.parseEther("100000");

  console.log("\nAdding liquidity:");
  console.log("  Amount0:", ethers.formatEther(amount), "TokenA");
  console.log("  Amount1:", ethers.formatEther(amount), "TokenB");

  // Check balances
  const balanceA = await tokenA.balanceOf(deployer.address);
  const balanceB = await tokenB.balanceOf(deployer.address);
  console.log("\nYour balances:");
  console.log("  TokenA:", ethers.formatEther(balanceA));
  console.log("  TokenB:", ethers.formatEther(balanceB));

  if (balanceA < amount || balanceB < amount) {
    console.log("\n⚠️  Insufficient balance. Minting tokens...");

    // Mint if needed
    if (balanceA < amount) {
      const mintTx = await tokenA.mint(deployer.address, amount);
      await mintTx.wait();
      console.log("  ✅ Minted TokenA");
    }

    if (balanceB < amount) {
      const mintTx = await tokenB.mint(deployer.address, amount);
      await mintTx.wait();
      console.log("  ✅ Minted TokenB");
    }
  }

  // Approve pool
  console.log("\nApproving tokens...");
  const approveTxA = await tokenA.approve(poolAddress, amount);
  await approveTxA.wait();
  console.log("  ✅ Approved TokenA");

  const approveTxB = await tokenB.approve(poolAddress, amount);
  await approveTxB.wait();
  console.log("  ✅ Approved TokenB");

  // Add liquidity
  console.log("\nAdding liquidity to pool...");
  const addLiqTx = await pool.addLiquidity(amount, amount);
  const receipt = await addLiqTx.wait();
  console.log("  ✅ Liquidity added!");
  console.log("  Tx:", receipt?.hash);

  // Check new reserves
  const reserve0After = await pool.reserve0();
  const reserve1After = await pool.reserve1();
  console.log("\nNew reserves:");
  console.log("  Reserve0:", ethers.formatEther(reserve0After), "tokens");
  console.log("  Reserve1:", ethers.formatEther(reserve1After), "tokens");

  console.log("\n🎉 Success! The pool now has liquidity and swaps will work!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
