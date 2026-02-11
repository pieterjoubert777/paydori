import { ethers } from "hardhat";

// INSTRUCTIONS:
// 1. Replace MANDATE_ADDRESS below with the address from Step 2
// 2. Run: npx hardhat run scripts/authorize-mandate.ts --network baseSepolia

const MANDATE_ADDRESS = "REPLACE_WITH_YOUR_MANDATE_ADDRESS"; // ← PUT YOUR MANDATE ADDRESS HERE

const MANDATE_ABI = [
  "function authorize() external",
  "function getMandateDetails() view returns (tuple(address payer, address payee, string baseCurrency, address[] allowedCurrencies, uint256 collectionAmount, uint256 maxAmount, uint256 startDate, uint256 endDate, uint8 mandateType, uint8 paymentDay, uint8 periodUnit, uint8 periodType, uint256 firstPaymentDate, uint256 firstPaymentAmount, uint256 onceOffPaymentDate, uint8 status, uint8 txType, string creditorSchemeId, string mandateReference, string mac, uint256 version, uint256 createdAt, uint256 updatedAt, uint256 activatedAt, address authorizedBy, uint256 authorizedAt))",
  "function isActive() view returns (bool)",
];

async function main() {
  const [signer] = await ethers.getSigners();
  console.log("Authorizing mandate as:", await signer.getAddress());

  if (MANDATE_ADDRESS === "REPLACE_WITH_YOUR_MANDATE_ADDRESS") {
    console.error("\n❌ ERROR: Please replace MANDATE_ADDRESS with your actual mandate address!");
    console.error("The mandate address was shown after creating the mandate in Step 2.");
    process.exit(1);
  }

  // Get mandate contract
  const mandate = await ethers.getContractAt(MANDATE_ABI, MANDATE_ADDRESS);

  // Check current status
  console.log("\nChecking mandate status...");
  const details = await mandate.getMandateDetails();
  console.log("Payer:", details.payer);
  console.log("Payee:", details.payee);
  console.log("Amount:", ethers.formatUnits(details.collectionAmount, 8), "USD");
  console.log("Status:", details.status); // 0=PENDING, 1=ACTIVE

  if (details.status === 1) {
    console.log("\n✅ Mandate is already authorized!");
    return;
  }

  // Authorize mandate
  console.log("\n📝 Authorizing mandate...");
  const tx = await mandate.authorize();
  console.log("Transaction sent:", tx.hash);

  await tx.wait();
  console.log("✅ Transaction confirmed!");

  // Verify
  const isActive = await mandate.isActive();
  console.log("\n🎉 Mandate is now", isActive ? "ACTIVE" : "still pending");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
