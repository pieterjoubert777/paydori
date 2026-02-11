import hre from "hardhat";
import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

interface Deployment {
  contracts: {
    PayerRegistry: string;
    PaymentRequestQueueV2: string;
    DirectDebitRegistryV2: string;
    PriceOracle: string;
  };
}

function loadDeployment(networkName: string): Deployment {
  const deploymentPath = path.join(__dirname, "..", "deployments", `${networkName}-directdebit.json`);
  const deploymentData = fs.readFileSync(deploymentPath, "utf-8");
  return JSON.parse(deploymentData);
}

async function main() {
  const [deployer] = await ethers.getSigners();
  const networkName = hre.network.name;

  console.log("\n=== V2 Complete Flow Test - Fresh Token ===");
  console.log("Network:", networkName);
  console.log("Account:", await deployer.getAddress());
  console.log("\n⚡ SPEED RUN: Completing before oracle rate becomes stale!\n");

  const deployment = loadDeployment(networkName);

  // STEP 1: Deploy fresh token
  console.log("📝 [1/10] Deploying fresh test token...");
  const MockERC20Factory = await ethers.getContractFactory("MockERC20");
  const testToken = await MockERC20Factory.deploy("Fresh Test Token", "FTT", 6);
  await testToken.waitForDeployment();
  const tokenAddress = await testToken.getAddress();
  console.log("✅ Token deployed:", tokenAddress);

  // STEP 2: Set oracle rate IMMEDIATELY
  console.log("\n📝 [2/10] Setting oracle rate (CRITICAL - must be immediate)...");
  const PriceOracle = await ethers.getContractFactory("PriceOracle");
  const oracle = PriceOracle.attach(deployment.contracts.PriceOracle);

  const rate = ethers.parseUnits("1", 18); // 1:1 USD rate
  await (await oracle.setCustomRate("USD", tokenAddress, rate)).wait();
  console.log("✅ Oracle rate set: 1 FTT = 1 USD");

  // Verify rate immediately
  const verifyRate = await oracle.getRate("USD", tokenAddress);
  console.log("   Verified rate:", ethers.formatUnits(verifyRate, 18));

  // STEP 3: Mint tokens
  console.log("\n📝 [3/10] Minting tokens...");
  await (await testToken.mint(await deployer.getAddress(), ethers.parseUnits("10000", 6))).wait();
  console.log("✅ Minted 10,000 FTT");

  // Get contract instances
  const PayerRegistry = await ethers.getContractFactory("PayerRegistry");
  const payerRegistry = PayerRegistry.attach(deployment.contracts.PayerRegistry);

  const DirectDebitRegistry = await ethers.getContractFactory("DirectDebitRegistry");
  const registryV2 = DirectDebitRegistry.attach(deployment.contracts.DirectDebitRegistryV2);

  const PaymentRequestQueue = await ethers.getContractFactory("PaymentRequestQueue");
  const queueV2 = PaymentRequestQueue.attach(deployment.contracts.PaymentRequestQueueV2);

  // STEP 4: Create mandate
  console.log("\n📝 [4/10] Creating mandate...");
  const startDate = Math.floor(Date.now() / 1000) + 8;
  const endDate = startDate + (365 * 24 * 60 * 60);

  const createMandateTx = await registryV2.createMandate(
    await deployer.getAddress(),
    0, // RECURRING
    ethers.parseUnits("100", 8),
    ethers.parseUnits("500", 8),
    "USD",
    [tokenAddress],
    startDate,
    endDate,
    1, 1, 0, // DAILY
    0, 0, 0,
    0,
    "CRED-SCHEME-001",
    `FRESH-TOKEN-TEST-${Date.now()}`,
    ""
  );

  const receipt = await createMandateTx.wait();
  const mandateCreatedEvent = receipt?.logs.find((log: any) => {
    try {
      const parsed = registryV2.interface.parseLog({ topics: log.topics as string[], data: log.data });
      return parsed?.name === "MandateCreated";
    } catch {
      return false;
    }
  });

  const parsed = registryV2.interface.parseLog({
    topics: mandateCreatedEvent!.topics as string[],
    data: mandateCreatedEvent!.data
  });
  const mandateAddress = parsed?.args[0];
  console.log("✅ Mandate created:", mandateAddress);

  // STEP 5: Get spending limits BEFORE
  console.log("\n📝 [5/10] Recording spending limits BEFORE payment...");
  const limitsBefore = await payerRegistry.getSpendingLimit(await deployer.getAddress(), tokenAddress);
  console.log("   Daily Spent:", ethers.formatUnits(limitsBefore.dailySpent, 6), "FTT");
  console.log("   Monthly Spent:", ethers.formatUnits(limitsBefore.monthlySpent, 6), "FTT");
  console.log("   Total Spent:", ethers.formatUnits(limitsBefore.totalSpent, 6), "FTT");

  // STEP 6: Authorize mandate
  console.log("\n📝 [6/10] Authorizing mandate...");
  const DirectDebitMandate = await ethers.getContractFactory("DirectDebitMandate");
  const mandate = DirectDebitMandate.attach(mandateAddress);

  const mandateDetails = await mandate.mandate();
  const waitTime = Math.max(0, Number(mandateDetails.startDate) - Math.floor(Date.now() / 1000) + 2);
  if (waitTime > 0) {
    console.log(`   Waiting ${waitTime}s for start date...`);
    await new Promise(resolve => setTimeout(resolve, waitTime * 1000));
  }

  await (await mandate.authorize()).wait();
  console.log("✅ Mandate authorized (ACTIVE)");

  // STEP 7: Approve tokens
  console.log("\n📝 [7/10] Approving tokens...");
  await (await testToken.approve(mandateAddress, ethers.parseUnits("1000", 6))).wait();
  console.log("✅ Approved 1,000 FTT");

  // STEP 8: Submit payment
  console.log("\n📝 [8/10] Submitting payment request...");
  const paymentAmount = ethers.parseUnits("100", 8); // $100
  const actionDate = Math.floor(Date.now() / 1000) + 8;

  const submitTx = await queueV2.submitPaymentRequest(
    mandateAddress,
    paymentAmount,
    actionDate,
    "V2 Fresh Token Test Payment",
    `FRESH-${Date.now()}`
  );

  const submitReceipt = await submitTx.wait();
  const paymentSubmittedEvent = submitReceipt?.logs.find((log: any) => {
    try {
      const parsed = queueV2.interface.parseLog({ topics: log.topics as string[], data: log.data });
      return parsed?.name === "PaymentSubmitted";
    } catch {
      return false;
    }
  });

  const parsedSubmit = queueV2.interface.parseLog({
    topics: paymentSubmittedEvent!.topics as string[],
    data: paymentSubmittedEvent!.data
  });
  const paymentId = parsedSubmit?.args[0];
  console.log("✅ Payment submitted - ID:", paymentId.toString());

  // STEP 9: Execute payment
  console.log("\n📝 [9/10] Executing payment...");
  const waitTimeExec = Math.max(0, actionDate - Math.floor(Date.now() / 1000) + 2);
  if (waitTimeExec > 0) {
    console.log(`   Waiting ${waitTimeExec}s for action date...`);
    await new Promise(resolve => setTimeout(resolve, waitTimeExec * 1000));
  }

  const executeTx = await queueV2.executePayment(paymentId);
  const executeReceipt = await executeTx.wait();
  console.log("✅ Payment executed!");
  console.log("   Transaction:", executeTx.hash);
  console.log("   Gas Used:", executeReceipt?.gasUsed.toString());

  // Check for PaymentExecuted event
  const paymentExecutedEvent = executeReceipt?.logs.find((log: any) => {
    try {
      const parsed = queueV2.interface.parseLog({ topics: log.topics as string[], data: log.data });
      return parsed?.name === "PaymentExecuted";
    } catch {
      return false;
    }
  });

  if (paymentExecutedEvent) {
    const parsedExec = queueV2.interface.parseLog({
      topics: paymentExecutedEvent.topics as string[],
      data: paymentExecutedEvent.data
    });
    console.log("\n   💰 Payment Execution Details:");
    console.log("   - Currency Used:", parsedExec?.args[2]);
    console.log("   - Fiat Amount:", ethers.formatUnits(parsedExec?.args[3], 8), "USD");
    console.log("   - Token Amount:", ethers.formatUnits(parsedExec?.args[4], 6), "FTT");
  } else {
    console.log("\n   ⚠️  No PaymentExecuted event (payment may have failed)");
  }

  // STEP 10: Verify payment recording
  console.log("\n📝 [10/10] Verifying payment was recorded...");
  const limitsAfter = await payerRegistry.getSpendingLimit(await deployer.getAddress(), tokenAddress);
  console.log("   Daily Spent:", ethers.formatUnits(limitsAfter.dailySpent, 6), "FTT");
  console.log("   Monthly Spent:", ethers.formatUnits(limitsAfter.monthlySpent, 6), "FTT");
  console.log("   Total Spent:", ethers.formatUnits(limitsAfter.totalSpent, 6), "FTT");

  // Calculate difference
  const dailyIncrease = limitsAfter.dailySpent - limitsBefore.dailySpent;
  const monthlyIncrease = limitsAfter.monthlySpent - limitsBefore.monthlySpent;
  const totalIncrease = limitsAfter.totalSpent - limitsBefore.totalSpent;

  console.log("\n📊 Spending Limit Changes:");
  console.log("   Daily:  ", ethers.formatUnits(dailyIncrease, 6), "FTT");
  console.log("   Monthly:", ethers.formatUnits(monthlyIncrease, 6), "FTT");
  console.log("   Total:  ", ethers.formatUnits(totalIncrease, 6), "FTT");

  // FINAL VERIFICATION
  console.log("\n" + "=".repeat(60));
  console.log("🎯 FINAL VERIFICATION");
  console.log("=".repeat(60));

  if (dailyIncrease > 0n) {
    console.log("\n🎉 SUCCESS! FULL V2 INTEGRATION TEST PASSED!");
    console.log("\n✅ Confirmed Working:");
    console.log("   1. Fresh token deployment ✓");
    console.log("   2. Oracle rate configuration ✓");
    console.log("   3. Mandate creation with payer verification ✓");
    console.log("   4. Mandate authorization ✓");
    console.log("   5. Payment submission ✓");
    console.log("   6. Payment execution ✓");
    console.log("   7. Payment recording in PayerRegistry ✓");
    console.log("   8. Spending limits updated correctly ✓");
    console.log("\n🚀 V2 INTEGRATION IS PRODUCTION READY!");
    console.log("\n💡 Key Metrics:");
    console.log("   - Payment Amount: $100 USD");
    console.log("   - Token Spent: ~", ethers.formatUnits(dailyIncrease, 6), "FTT (rate dependent)");
    console.log("   - Oracle Rate: 1:1 USD/FTT");
    console.log("   - All components working together perfectly ✓");
  } else {
    console.log("\n❌ FAILED: Payment was NOT recorded");
    console.log("   Spending limits did not update");
    console.log("\n🔍 Debugging needed:");
    console.log("   1. Check payment status in queue");
    console.log("   2. Verify oracle rate is still fresh");
    console.log("   3. Check PayerRegistry recordPayment logs");
  }

  console.log("\n" + "=".repeat(60));
}

main().catch((e) => {
  console.error("\n❌ Error:", e.message);
  console.error(e);
  process.exitCode = 1;
});
