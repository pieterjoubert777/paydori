import { ethers } from "hardhat";

async function main() {
  console.log("🔍 Verifying Payer...\n");

  // Contract addresses
  const PAYER_REGISTRY_ADDRESS = "0x4CE92397a4B17A48cd6626012195f5fB10f51836";

  // Payer to verify (Wallet B)
  const PAYER_ADDRESS = "0x017d28301ed6493eDf359576Fa90E844307CDB6D";

  // Get signer
  const [signer] = await ethers.getSigners();
  console.log("📝 Verifier address:", signer.address);

  // Get PayerRegistry contract
  const PayerRegistry = await ethers.getContractAt("PayerRegistry", PAYER_REGISTRY_ADDRESS);

  // Check current status
  console.log("\n📊 Checking current payer status...");
  const isRegistered = await PayerRegistry.isRegisteredPayer(PAYER_ADDRESS);
  console.log(`   Registered: ${isRegistered}`);

  if (!isRegistered) {
    console.log("\n❌ Error: Payer is not registered!");
    return;
  }

  const isVerified = await PayerRegistry.isVerifiedPayer(PAYER_ADDRESS);
  console.log(`   Verified: ${isVerified}`);

  if (isVerified) {
    console.log("\n✅ Payer is already verified!");
    return;
  }

  // Verify the payer
  console.log("\n🔐 Verifying payer...");
  const kycDataHash = ethers.keccak256(ethers.toUtf8Bytes(`KYC-${PAYER_ADDRESS}-${Date.now()}`));

  const tx = await PayerRegistry.verifyPayer(PAYER_ADDRESS, kycDataHash);
  console.log("   Transaction hash:", tx.hash);

  console.log("   Waiting for confirmation...");
  const receipt = await tx.wait();

  console.log(`   ✅ Confirmed in block ${receipt.blockNumber}`);

  // Verify the change
  console.log("\n📊 Checking updated status...");
  const nowVerified = await PayerRegistry.isVerifiedPayer(PAYER_ADDRESS);
  console.log(`   Verified: ${nowVerified}`);

  if (nowVerified) {
    console.log("\n✅ Success! Payer is now verified and can have mandates created.");
  } else {
    console.log("\n❌ Error: Verification did not work as expected.");
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
