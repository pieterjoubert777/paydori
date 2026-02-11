import { ethers } from "hardhat";

async function main() {
  console.log("🔍 Checking Verifier Roles...\n");

  const PAYER_REGISTRY_ADDRESS = "0x4CE92397a4B17A48cd6626012195f5fB10f51836";
  const PAYER_ADDRESS = "0x017d28301ed6493eDf359576Fa90E844307CDB6D";

  const [signer] = await ethers.getSigners();
  console.log("📝 Current signer:", signer.address);

  const PayerRegistry = await ethers.getContractAt("PayerRegistry", PAYER_REGISTRY_ADDRESS);

  // Check roles
  const VERIFIER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("VERIFIER_ROLE"));
  const DEFAULT_ADMIN_ROLE = ethers.ZeroHash;

  console.log("\n🔑 Checking roles for current signer:");
  const hasVerifierRole = await PayerRegistry.hasRole(VERIFIER_ROLE, signer.address);
  const hasAdminRole = await PayerRegistry.hasRole(DEFAULT_ADMIN_ROLE, signer.address);

  console.log(`   VERIFIER_ROLE: ${hasVerifierRole}`);
  console.log(`   ADMIN_ROLE: ${hasAdminRole}`);

  // Check payer details
  console.log("\n📊 Checking payer details:");
  try {
    const details = await PayerRegistry.getPayerDetails(PAYER_ADDRESS);
    console.log(`   Name: ${details.name}`);
    console.log(`   Email: ${details.email}`);
    console.log(`   Status: ${details.status} (0=UNVERIFIED, 1=PENDING, 2=VERIFIED, 3=REJECTED, 4=SUSPENDED)`);
    console.log(`   Active: ${details.isActive}`);
    console.log(`   Registered: ${new Date(Number(details.registeredAt) * 1000).toLocaleString()}`);
    if (details.verifiedAt > 0) {
      console.log(`   Verified: ${new Date(Number(details.verifiedAt) * 1000).toLocaleString()}`);
    } else {
      console.log(`   Verified: Not yet verified`);
    }
  } catch (error: any) {
    console.log(`   ❌ Error: ${error.message}`);
  }

  // Check verification status
  const isRegistered = await PayerRegistry.isRegisteredPayer(PAYER_ADDRESS);
  const isVerified = await PayerRegistry.isVerifiedPayer(PAYER_ADDRESS);
  const isActive = await PayerRegistry.isActivePayer(PAYER_ADDRESS);

  console.log("\n✅ Status checks:");
  console.log(`   Registered: ${isRegistered}`);
  console.log(`   Verified: ${isVerified}`);
  console.log(`   Active: ${isActive}`);

  if (!hasVerifierRole && !hasAdminRole) {
    console.log("\n⚠️  Warning: Current signer does not have VERIFIER_ROLE!");
    console.log("   They cannot verify payers.");
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
