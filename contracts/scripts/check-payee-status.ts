import { ethers } from "hardhat";

const PAYEE_REGISTRY = "0x7ff9813dD346c18674ff2CEa421C5Eb14798824e";
const PAYEE_ADDRESS = "0xE5d037730E2f3d58391E724652B8833077aBe0f2";

const PAYEE_REGISTRY_ABI = [
  "function getPayeeDetails(address payee) view returns (tuple(string legalName, string businessNumber, string creditorSchemeId, string contactEmail, address[] acceptedCurrencies, bool isActive, bool isVerified, uint256 registeredAt, uint256 verifiedAt, uint256 updatedAt))",
  "function isVerified(address payee) view returns (bool)",
];

async function main() {
  const [signer] = await ethers.getSigners();

  console.log("🔍 Checking Payee Status...");
  console.log("Payee Address:", PAYEE_ADDRESS);

  const registry = await ethers.getContractAt(PAYEE_REGISTRY_ABI, PAYEE_REGISTRY);

  // Check using isVerified function
  const isVerifiedResult = await registry.isVerified(PAYEE_ADDRESS);
  console.log("\n📊 isVerified() function:", isVerifiedResult);

  // Check using getPayeeDetails
  const details = await registry.getPayeeDetails(PAYEE_ADDRESS);
  console.log("\n📋 Full Payee Details:");
  console.log("  Legal Name:", details.legalName);
  console.log("  Business Number:", details.businessNumber);
  console.log("  Contact Email:", details.contactEmail);
  console.log("  Is Active:", details.isActive);
  console.log("  Is Verified:", details.isVerified);
  console.log("  Registered At:", details.registeredAt.toString(), "=>", new Date(Number(details.registeredAt) * 1000).toLocaleString());
  console.log("  Verified At:", details.verifiedAt.toString(), "=>", details.verifiedAt > 0 ? new Date(Number(details.verifiedAt) * 1000).toLocaleString() : "NOT VERIFIED (timestamp is 0)");
  console.log("  Updated At:", details.updatedAt.toString(), "=>", new Date(Number(details.updatedAt) * 1000).toLocaleString());

  if (!details.isVerified || details.verifiedAt === 0n) {
    console.log("\n❌ PAYEE IS NOT PROPERLY VERIFIED");
    console.log("Need to run verification!");
  } else {
    console.log("\n✅ PAYEE IS VERIFIED");
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
