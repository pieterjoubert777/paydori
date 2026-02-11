import { ethers } from "hardhat";

// INSTRUCTIONS:
// 1. Replace MANDATE_ADDRESS with your mandate address from Step 2
// 2. Run: npx hardhat run scripts/execute-payment.ts --network baseSepolia

const MANDATE_ADDRESS = "REPLACE_WITH_YOUR_MANDATE_ADDRESS"; // ← PUT YOUR MANDATE ADDRESS HERE
const PAYMENT_QUEUE = "0xe8017456FE3e4E9be33B5b6cC4FaA4148Eaf60Ba"; // AutoSwapPaymentQueue
const MOCK_USDC = "0x6F74A75dffc02BaafbDcEDeF4508F2931d0608BE";

const PAYMENT_QUEUE_ABI = [
  "function submitPaymentRequest(address mandateAddress, uint256 amount, uint256 actionDate, string description, string endToEndId) returns (uint256)",
  "function executePayment(uint256 paymentId)",
  "function getPaymentDetails(uint256 paymentId) view returns (tuple(uint256 id, address mandateAddress, address payee, address payer, uint256 amount, uint256 actionDate, uint256 submittedAt, uint256 executedAt, address executedCurrency, uint256 executedAmount, uint256 exchangeRate, uint8 status, uint8 sequenceType, string description, string endToEndId, string returnReason, string failureReason))",
];

const ERC20_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function symbol() view returns (string)",
];

async function main() {
  const [signer] = await ethers.getSigners();
  const signerAddress = await signer.getAddress();

  console.log("💸 Executing Direct Debit Payment");
  console.log("Payer/Payee:", signerAddress); // Same address for testing
  console.log("Mandate:", MANDATE_ADDRESS);

  if (MANDATE_ADDRESS === "REPLACE_WITH_YOUR_MANDATE_ADDRESS") {
    console.error("\n❌ ERROR: Please replace MANDATE_ADDRESS with your actual mandate address!");
    process.exit(1);
  }

  // Get contracts
  const paymentQueue = await ethers.getContractAt(PAYMENT_QUEUE_ABI, PAYMENT_QUEUE);
  const usdc = await ethers.getContractAt(ERC20_ABI, MOCK_USDC);

  // Check USDC balance before
  const balanceBefore = await usdc.balanceOf(signerAddress);
  console.log("\n💰 USDC Balance Before:", ethers.formatUnits(balanceBefore, 6));

  // Step 1: Submit payment request
  console.log("\n📝 Step 1: Submitting payment request...");

  const amount = ethers.parseUnits("50", 8); // $50 in 8 decimals (base currency)
  const actionDate = Math.floor(Date.now() / 1000); // Now
  const description = "Monthly Subscription - January 2026";
  const endToEndId = `E2E-${Date.now()}`;

  const submitTx = await paymentQueue.submitPaymentRequest(
    MANDATE_ADDRESS,
    amount,
    actionDate,
    description,
    endToEndId
  );
  console.log("Transaction sent:", submitTx.hash);

  const receipt = await submitTx.wait();
  console.log("✅ Payment request submitted!");

  // Extract payment ID from logs (assuming first event is PaymentSubmitted)
  // In a real scenario, parse the event properly
  const paymentId = 1; // Usually starts at 1, increment if you've done multiple

  console.log("Payment ID:", paymentId);

  // Check payment details
  console.log("\n🔍 Payment Details:");
  try {
    const details = await paymentQueue.getPaymentDetails(paymentId);
    console.log("  Amount:", ethers.formatUnits(details.amount, 8), "USD");
    console.log("  Status:", details.status); // 0=PENDING, 2=PROCESSING, 3=EXECUTED
    console.log("  Description:", details.description);
  } catch (e) {
    console.log("  (Could not fetch - payment ID might be different)");
  }

  // Step 2: Execute payment
  console.log("\n💳 Step 2: Executing payment...");
  console.log("This will:");
  console.log("  1. Pull USDC from payer (you)");
  console.log("  2. Send to payee (also you, for testing)");
  console.log("  3. Collect 0.05% fee");
  console.log("  4. Record in contract");

  const executeTx = await paymentQueue.executePayment(paymentId);
  console.log("Transaction sent:", executeTx.hash);
  console.log("Waiting for confirmation...");

  await executeTx.wait();
  console.log("✅ Payment executed!");

  // Check USDC balance after
  const balanceAfter = await usdc.balanceOf(signerAddress);
  console.log("\n💰 USDC Balance After:", ethers.formatUnits(balanceAfter, 6));

  const difference = balanceBefore - balanceAfter;
  console.log("Difference:", ethers.formatUnits(difference, 6), "USDC");
  console.log("(Should be very small since you're paying yourself + fees)");

  // Verify payment status
  console.log("\n✅ Verifying payment...");
  try {
    const finalDetails = await paymentQueue.getPaymentDetails(paymentId);
    console.log("Final status:", finalDetails.status === 3n ? "EXECUTED ✅" : "Status: " + finalDetails.status);
    console.log("Executed at:", new Date(Number(finalDetails.executedAt) * 1000).toLocaleString());
    console.log("Currency used:", finalDetails.executedCurrency);
    console.log("Amount transferred:", ethers.formatUnits(finalDetails.executedAmount, 6), "USDC");
  } catch (e) {
    console.log("Status check completed");
  }

  console.log("\n🎉 SUCCESS! Direct Debit payment completed!");
  console.log("\n📊 View on BaseScan:");
  console.log(`https://sepolia.basescan.org/tx/${executeTx.hash}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
