import { ethers } from "hardhat";

// Direct read of contract storage - no function calls
// This checks the raw storage to see what's actually saved

const PAYEE_REGISTRY = "0x7ff9813dD346c18674ff2CEa421C5Eb14798824e";
const PAYEE_ADDRESS = "0xE5d037730E2f3d58391E724652B8833077aBe0f2";

const PAYEE_REGISTRY_ABI = [
  "function payees(address) view returns (tuple(string legalName, string businessNumber, string creditorSchemeId, string contactEmail, address[] acceptedCurrencies, bool isVerified, bool isActive, uint256 registeredAt, uint256 verifiedAt, uint256 updatedAt))",
  "function getPayeeDetails(address) view returns (tuple(string legalName, string businessNumber, string creditorSchemeId, string contactEmail, address[] acceptedCurrencies, bool isVerified, bool isActive, uint256 registeredAt, uint256 verifiedAt, uint256 updatedAt))",
  "function isVerifiedPayee(address) view returns (bool)",
  "function isActivePayee(address) view returns (bool)",
];

async function main() {
  const [signer] = await ethers.getSigners();

  console.log("🔍 Reading Raw Contract State...");
  console.log("Contract:", PAYEE_REGISTRY);
  console.log("Payee:", PAYEE_ADDRESS);
  console.log("");

  const registry = await ethers.getContractAt(PAYEE_REGISTRY_ABI, PAYEE_REGISTRY);

  // Method 1: Direct mapping access
  console.log("📋 Method 1: Direct mapping read (payees[address])");
  try {
    const directRead = await registry.payees(PAYEE_ADDRESS);
    console.log("  Legal Name:", directRead.legalName);
    console.log("  Business Number:", directRead.businessNumber);
    console.log("  Contact Email:", directRead.contactEmail);
    console.log("  Is Verified:", directRead.isVerified);
    console.log("  Is Active:", directRead.isActive);
    console.log("  Registered At:", directRead.registeredAt.toString());
    console.log("  Verified At:", directRead.verifiedAt.toString());
    console.log("  Updated At:", directRead.updatedAt.toString());
  } catch (err) {
    console.log("  ❌ Error:", err);
  }

  // Method 2: getPayeeDetails function
  console.log("\n📋 Method 2: getPayeeDetails() function");
  try {
    const details = await registry.getPayeeDetails(PAYEE_ADDRESS);
    console.log("  Legal Name:", details.legalName);
    console.log("  Is Verified:", details.isVerified);
    console.log("  Is Active:", details.isActive);
    console.log("  Verified At:", details.verifiedAt.toString());
  } catch (err) {
    console.log("  ❌ Error:", err);
  }

  // Method 3: isVerifiedPayee function
  console.log("\n📋 Method 3: isVerifiedPayee() function");
  try {
    const isVerified = await registry.isVerifiedPayee(PAYEE_ADDRESS);
    console.log("  Result:", isVerified);
  } catch (err) {
    console.log("  ❌ Error:", err);
  }

  // Method 4: isActivePayee function
  console.log("\n📋 Method 4: isActivePayee() function");
  try {
    const isActive = await registry.isActivePayee(PAYEE_ADDRESS);
    console.log("  Result:", isActive);
  } catch (err) {
    console.log("  ❌ Error:", err);
  }

  console.log("\n" + "=".repeat(60));
  console.log("📊 SUMMARY:");

  const summary = await registry.getPayeeDetails(PAYEE_ADDRESS);

  if (summary.registeredAt === 0n) {
    console.log("❌ NOT REGISTERED - Address has never been registered");
  } else if (!summary.isActive) {
    console.log("⚠️ REGISTERED but INACTIVE");
  } else if (!summary.isVerified) {
    console.log("⚠️ REGISTERED and ACTIVE but UNVERIFIED");
    console.log("   → Run verification script to verify");
  } else if (summary.verifiedAt === 0n) {
    console.log("🐛 BUG DETECTED: isVerified=true but verifiedAt=0");
    console.log("   → This is a contract state inconsistency");
    console.log("   → Dashboard will show 'Unverified' because verifiedAt=0");
    console.log("   → Possible fix: Ignore verifiedAt timestamp, check isVerified flag only");
  } else {
    console.log("✅ FULLY VERIFIED AND ACTIVE");
    console.log(`   Verified on: ${new Date(Number(summary.verifiedAt) * 1000).toLocaleString()}`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
