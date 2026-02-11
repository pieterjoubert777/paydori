import { ethers } from "hardhat";

// This script FORCES verification even if already marked as verified
// Use this if the dashboard still shows "Unverified"

const PAYEE_REGISTRY = "0x7ff9813dD346c18674ff2CEa421C5Eb14798824e";
const PAYEE_ADDRESS = "0xE5d037730E2f3d58391E724652B8833077aBe0f2";

const PAYEE_REGISTRY_ABI = [
  "function verifyPayee(address payee)",
  "function getPayeeDetails(address payee) view returns (tuple(string legalName, string businessNumber, string creditorSchemeId, string contactEmail, address[] acceptedCurrencies, bool isActive, bool isVerified, uint256 registeredAt, uint256 verifiedAt, uint256 updatedAt))",
  "function isVerifiedPayee(address payee) view returns (bool)",
];

async function main() {
  const [signer] = await ethers.getSigners();
  const signerAddress = await signer.getAddress();

  console.log("🔐 FORCE VERIFYING Payee...");
  console.log("Admin:", signerAddress);
  console.log("Payee:", PAYEE_ADDRESS);

  const registry = await ethers.getContractAt(PAYEE_REGISTRY_ABI, PAYEE_REGISTRY);

  // Check current status
  console.log("\n📋 Before verification:");
  const detailsBefore = await registry.getPayeeDetails(PAYEE_ADDRESS);
  console.log("  Is Verified:", detailsBefore.isVerified);
  console.log("  Verified At:", detailsBefore.verifiedAt.toString());

  // FORCE VERIFY (will fail if already verified, but let's try)
  console.log("\n🔐 Attempting to verify...");

  try {
    const tx = await registry.verifyPayee(PAYEE_ADDRESS);
    console.log("Transaction sent:", tx.hash);
    console.log("Waiting for confirmation...");

    await tx.wait();
    console.log("✅ Transaction confirmed!");
  } catch (error: any) {
    if (error.message?.includes("Already verified")) {
      console.log("⚠️ Already verified according to contract");
      console.log("But dashboard might be caching old data...");
      console.log("\n🔄 Try these:");
      console.log("1. Hard refresh browser (Ctrl+Shift+R)");
      console.log("2. Clear browser cache");
      console.log("3. Disconnect and reconnect wallet");
    } else {
      console.error("❌ Verification failed:", error.message);
      throw error;
    }
  }

  // Check final status
  console.log("\n📊 After verification:");
  const detailsAfter = await registry.getPayeeDetails(PAYEE_ADDRESS);
  const isVerifiedResult = await registry.isVerifiedPayee(PAYEE_ADDRESS);

  console.log("  Is Verified (from struct):", detailsAfter.isVerified);
  console.log("  Is Verified (from function):", isVerifiedResult);
  console.log("  Verified At:", detailsAfter.verifiedAt.toString(), "=>",
    detailsAfter.verifiedAt > 0
      ? new Date(Number(detailsAfter.verifiedAt) * 1000).toLocaleString()
      : "STILL ZERO!");

  if (isVerifiedResult && detailsAfter.verifiedAt > 0) {
    console.log("\n✅ VERIFICATION SUCCESSFUL!");
    console.log("Refresh dashboard: http://localhost:3002/payee/dashboard");
  } else {
    console.log("\n❌ VERIFICATION INCOMPLETE");
    console.log("Contact support - there may be a contract issue");
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
