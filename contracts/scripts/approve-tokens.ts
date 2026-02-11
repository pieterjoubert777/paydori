import { ethers } from "hardhat";

// Contract addresses on Base Sepolia
const AUTO_SWAP_QUEUE = "0xe8017456FE3e4E9be33B5b6cC4FaA4148Eaf60Ba";
const MOCK_USDC = "0x6F74A75dffc02BaafbDcEDeF4508F2931d0608BE";

const ERC20_ABI = [
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function balanceOf(address owner) view returns (uint256)",
  "function symbol() view returns (string)",
];

async function main() {
  const [signer] = await ethers.getSigners();
  const signerAddress = await signer.getAddress();

  console.log("🔐 Approving token spending...");
  console.log("Your address:", signerAddress);
  console.log("Spender (AutoSwapQueue):", AUTO_SWAP_QUEUE);

  // Get USDC contract
  const usdc = await ethers.getContractAt(ERC20_ABI, MOCK_USDC);

  // Check current balance
  const balance = await usdc.balanceOf(signerAddress);
  console.log("\nYour USDC balance:", ethers.formatUnits(balance, 6));

  // Check current allowance
  const currentAllowance = await usdc.allowance(signerAddress, AUTO_SWAP_QUEUE);
  console.log("Current allowance:", ethers.formatUnits(currentAllowance, 6), "USDC");

  if (currentAllowance > 0n) {
    console.log("\n✅ AutoSwapQueue already has approval!");
    console.log("You can execute payments without re-approving.");
    return;
  }

  // Approve unlimited (common practice for DeFi)
  // Or use specific amount: parseUnits("1000", 6) for 1000 USDC
  const approvalAmount = ethers.MaxUint256; // Unlimited

  console.log("\n📝 Approving unlimited USDC spending...");
  console.log("(This is standard for DeFi apps - you can revoke anytime)");

  const tx = await usdc.approve(AUTO_SWAP_QUEUE, approvalAmount);
  console.log("Transaction sent:", tx.hash);

  await tx.wait();
  console.log("✅ Approval confirmed!");

  // Verify
  const newAllowance = await usdc.allowance(signerAddress, AUTO_SWAP_QUEUE);
  console.log("\n🎉 AutoSwapQueue can now spend your USDC!");
  console.log("Approved amount:", newAllowance === ethers.MaxUint256 ? "Unlimited" : ethers.formatUnits(newAllowance, 6));

  console.log("\n✅ Ready to execute payments!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
