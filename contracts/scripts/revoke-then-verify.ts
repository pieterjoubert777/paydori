import { ethers } from "hardhat";

// This script revokes verification then re-verifies
// This should reset the state properly

const PAYEE_REGISTRY = "0x7ff9813dD346c18674ff2CEa421C5Eb14798824e";
const PAYEE_ADDRESS = "0xE5d037730E2f3d58391E724652B8833077aBe0f2";

const PAYEE_REGISTRY_ABI = [
  "function verifyPayee(address payee)",
  "function revokePayee(address payee)",
  "function getPayeeDetails(address payee) view returns (tuple(string legalName, string businessNumber, string creditorSchemeId, string contactEmail, address[] acceptedCurrencies, bool isActive, bool isVerified, uint256 registeredAt, uint256 verifiedAt, uint256 updatedAt))",
  "function isVerifiedPayee(address payee) view returns (bool)",
];

async function main() {
  const [signer] = await ethers.getSigners();

  console.log("🔄 Revoke and Re-verify Process...");
  console.log("Payee:", PAYEE_ADDRESS);

  const registry = await ethers.getContractAt(PAYEE_REGISTRY_ABI, PAYEE_REGISTRY);

  // Check current status
  console.log("\n📋 Current status:");
  const detailsBefore = await registry.getPayeeDetails(PAYEE_ADDRESS);
  console.log("  Is Verified:", detailsBefore.isVerified);
  console.log("  Verified At:", detailsBefore.verifiedAt.toString());

  // Step 1: Revoke if verified
  if (detailsBefore.isVerified) {
    console.log("\n❌ Step 1: Revoking verification...");
    try {
      const revokeTx = await registry.revokePayee(PAYEE_ADDRESS);
      console.log("Revoke transaction sent:", revokeTx.hash);
      await revokeTx.wait();
      console.log("✅ Revocation confirmed!");
    } catch (error: any) {
      console.error("Failed to revoke:", error.message);
      if (!error.message?.includes("Not verified")) {
        throw error;
      }
    }
  }

  // Check after revoke
  const detailsAfterRevoke = await registry.getPayeeDetails(PAYEE_ADDRESS);
  console.log("\n📋 After revocation:");
  console.log("  Is Verified:", detailsAfterRevoke.isVerified);
  console.log("  Verified At:", detailsAfterRevoke.verifiedAt.toString());

  // Step 2: Verify
  console.log("\n✅ Step 2: Verifying...");
  const verifyTx = await registry.verifyPayee(PAYEE_ADDRESS);
  console.log("Verify transaction sent:", verifyTx.hash);
  await verifyTx.wait();
  console.log("✅ Verification confirmed!");

  // Final check
  console.log("\n📊 Final status:");
  const detailsFinal = await registry.getPayeeDetails(PAYEE_ADDRESS);
  const isVerifiedResult = await registry.isVerifiedPayee(PAYEE_ADDRESS);

  console.log("  Is Verified (struct):", detailsFinal.isVerified);
  console.log("  Is Verified (function):", isVerifiedResult);
  console.log("  Verified At:", detailsFinal.verifiedAt.toString(), "=>",
    new Date(Number(detailsFinal.verifiedAt) * 1000).toLocaleString());

  if (isVerifiedResult && detailsFinal.verifiedAt > 0) {
    console.log("\n🎉 SUCCESS! Payee is now properly verified!");
    console.log("\n📊 View transactions on BaseScan:");
    console.log(`https://sepolia.basescan.org/address/${PAYEE_ADDRESS}`);
    console.log("\n🔄 Refresh dashboard:");
    console.log(`http://localhost:3002/payee/dashboard`);
    console.log("\n💡 Try: Hard refresh (Ctrl+Shift+R) to clear cache");
  } else {
    console.log("\n❌ Verification still incomplete");
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
