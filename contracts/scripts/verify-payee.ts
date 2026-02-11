import { ethers } from "hardhat";

// INSTRUCTIONS:
// 1. Replace PAYEE_ADDRESS with the wallet address you want to verify
// 2. Run: npx hardhat run scripts/verify-payee.ts --network baseSepolia

const PAYEE_REGISTRY = "0x7ff9813dD346c18674ff2CEa421C5Eb14798824e"; // PayeeRegistry on Base Sepolia
const PAYEE_ADDRESS = "0xE5d037730E2f3d58391E724652B8833077aBe0f2"; // Your wallet address

const PAYEE_REGISTRY_ABI = [
  "function verifyPayee(address payee)",
  "function getPayeeDetails(address payee) view returns (tuple(string legalName, string businessNumber, string creditorSchemeId, string contactEmail, address[] acceptedCurrencies, bool isActive, bool isVerified, uint256 registeredAt, uint256 verifiedAt, uint256 updatedAt))",
  "function isVerified(address payee) view returns (bool)",
];

async function main() {
  const [signer] = await ethers.getSigners();
  const signerAddress = await signer.getAddress();

  console.log("👨‍⚖️ Verifying Payee...");
  console.log("Admin/Verifier:", signerAddress);
  console.log("Payee to verify:", PAYEE_ADDRESS);

  if (PAYEE_ADDRESS === "REPLACE_WITH_PAYEE_WALLET_ADDRESS") {
    console.error("\n❌ ERROR: Please replace PAYEE_ADDRESS with the actual wallet address!");
    console.error("Example: const PAYEE_ADDRESS = '0xE5d037730E2f3d58391E724652B8833077aBe0f2';");
    process.exit(1);
  }

  // Get PayeeRegistry contract
  const registry = await ethers.getContractAt(PAYEE_REGISTRY_ABI, PAYEE_REGISTRY);

  // Check if payee is registered
  console.log("\n📋 Checking registration status...");
  try {
    const details = await registry.getPayeeDetails(PAYEE_ADDRESS);

    if (details.registeredAt === 0n) {
      console.error("❌ This address is not registered as a payee!");
      console.error("Please register first at: http://localhost:3002/payee/register");
      process.exit(1);
    }

    console.log("✅ Payee is registered!");
    console.log("  Legal Name:", details.legalName);
    console.log("  Business Number:", details.businessNumber);
    console.log("  Contact Email:", details.contactEmail);
    console.log("  Registered At:", new Date(Number(details.registeredAt) * 1000).toLocaleString());
    console.log("  Currently Verified:", details.isVerified);

    if (details.isVerified) {
      console.log("\n⚠️ This payee is already verified!");
      console.log("Verified at:", new Date(Number(details.verifiedAt) * 1000).toLocaleString());
      return;
    }
  } catch (err) {
    console.error("Error checking payee details:", err);
    process.exit(1);
  }

  // Verify the payee
  console.log("\n🔐 Verifying payee...");
  console.log("This will:");
  console.log("  1. Mark payee as verified");
  console.log("  2. Record verification timestamp");
  console.log("  3. Emit PayeeVerified event");

  const tx = await registry.verifyPayee(PAYEE_ADDRESS);
  console.log("\nTransaction sent:", tx.hash);
  console.log("Waiting for confirmation...");

  await tx.wait();
  console.log("✅ Transaction confirmed!");

  // Verify the change
  console.log("\n📊 Verifying the change...");
  const isNowVerified = await registry.isVerified(PAYEE_ADDRESS);
  const updatedDetails = await registry.getPayeeDetails(PAYEE_ADDRESS);

  if (isNowVerified) {
    console.log("✅ Payee is now VERIFIED!");
    console.log("Verified at:", new Date(Number(updatedDetails.verifiedAt) * 1000).toLocaleString());
  } else {
    console.log("❌ Verification failed!");
  }

  console.log("\n🎉 SUCCESS! Payee has been verified!");
  console.log("\n📊 View on BaseScan:");
  console.log(`https://sepolia.basescan.org/tx/${tx.hash}`);

  console.log("\n✅ Next Steps:");
  console.log("1. Refresh the dashboard at http://localhost:3002/payee/dashboard");
  console.log("2. Status should now show 'Verified ✅'");
  console.log("3. You can now create mandates and accept payments!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
