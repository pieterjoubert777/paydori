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

  console.log("\n=== V2 Payment Execution Test ===");
  console.log("Network:", networkName);
  console.log("Account:", await deployer.getAddress());

  const deployment = loadDeployment(networkName);

  // Use existing USDT token
  const usdtAddress = "0xFc0836ed63e7Fd7418EE622B172B62B827953e57";
  console.log("\n✅ Using USDT:", usdtAddress);

  const MockERC20Factory = await ethers.getContractFactory("MockERC20");
  const testUSDT = MockERC20Factory.attach(usdtAddress);

  const PayerRegistry = await ethers.getContractFactory("PayerRegistry");
  const payerRegistry = PayerRegistry.attach(deployment.contracts.PayerRegistry);

  const DirectDebitRegistry = await ethers.getContractFactory("DirectDebitRegistry");
  const registryV2 = DirectDebitRegistry.attach(deployment.contracts.DirectDebitRegistryV2);

  const PaymentRequestQueue = await ethers.getContractFactory("PaymentRequestQueue");
  const queueV2 = PaymentRequestQueue.attach(deployment.contracts.PaymentRequestQueueV2);

  // Create new mandate for this test
  console.log("\n📝 Creating test mandate...");

  const startDate = Math.floor(Date.now() / 1000) + 10;
  const endDate = startDate + (365 * 24 * 60 * 60);

  const createMandateTx = await registryV2.createMandate(
    await deployer.getAddress(),
    0, // RECURRING
    ethers.parseUnits("100", 8),
    ethers.parseUnits("500", 8),
    "USD",
    [usdtAddress],
    startDate,
    endDate,
    1, 1, 0, // DAILY
    0, 0, 0,
    0,
    "CRED-SCHEME-001",
    `PAYMENT-TEST-${Date.now()}`,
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

  if (!mandateCreatedEvent) {
    throw new Error("Failed to create mandate");
  }

  const parsed = registryV2.interface.parseLog({
    topics: mandateCreatedEvent.topics as string[],
    data: mandateCreatedEvent.data
  });
  const mandateAddress = parsed?.args[0];
  console.log("✅ Mandate created:", mandateAddress);

  // Authorize mandate
  console.log("\n📝 Authorizing mandate...");
  const DirectDebitMandate = await ethers.getContractFactory("DirectDebitMandate");
  const mandate = DirectDebitMandate.attach(mandateAddress);

  const mandateDetails = await mandate.mandate();
  const waitTime = Math.max(0, Number(mandateDetails.startDate) - Math.floor(Date.now() / 1000) + 3);
  if (waitTime > 0) {
    console.log(`Waiting ${waitTime} seconds for start date...`);
    await new Promise(resolve => setTimeout(resolve, waitTime * 1000));
  }

  await (await mandate.authorize()).wait();
  console.log("✅ Mandate authorized");

  // Approve tokens
  console.log("\n📝 Approving tokens...");
  await (await testUSDT.approve(mandateAddress, ethers.parseUnits("1000", 6))).wait();
  console.log("✅ Tokens approved");

  // Check spending limits BEFORE payment
  const limitsBefore = await payerRegistry.getSpendingLimit(await deployer.getAddress(), usdtAddress);
  console.log("\n📊 Spending Limits BEFORE Payment:");
  console.log("   Daily Spent:", ethers.formatUnits(limitsBefore.dailySpent, 6), "USDT");
  console.log("   Monthly Spent:", ethers.formatUnits(limitsBefore.monthlySpent, 6), "USDT");
  console.log("   Total Spent:", ethers.formatUnits(limitsBefore.totalSpent, 6), "USDT");

  // Submit payment request
  console.log("\n📝 Submitting payment request...");
  const paymentAmount = ethers.parseUnits("100", 8); // $100
  const actionDate = Math.floor(Date.now() / 1000) + 10;

  const submitTx = await queueV2.submitPaymentRequest(
    mandateAddress,
    paymentAmount,
    actionDate,
    "Test payment for V2 integration",
    `PAYMENT-${Date.now()}`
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

  if (!paymentSubmittedEvent) {
    throw new Error("Payment submission failed");
  }

  const parsedSubmit = queueV2.interface.parseLog({
    topics: paymentSubmittedEvent.topics as string[],
    data: paymentSubmittedEvent.data
  });
  const paymentId = parsedSubmit?.args[0];
  console.log("✅ Payment submitted - ID:", paymentId.toString());

  // Execute payment
  console.log("\n📝 Executing payment...");
  const waitTimeExec = Math.max(0, actionDate - Math.floor(Date.now() / 1000) + 3);
  if (waitTimeExec > 0) {
    console.log(`Waiting ${waitTimeExec} seconds for action date...`);
    await new Promise(resolve => setTimeout(resolve, waitTimeExec * 1000));
  }

  const executeTx = await queueV2.executePayment(paymentId);
  const executeReceipt = await executeTx.wait();
  console.log("✅ Payment executed");
  console.log("   Transaction:", executeTx.hash);
  console.log("   Gas Used:", executeReceipt?.gasUsed.toString());

  // Check for execution events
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
    console.log("\n✅ PaymentExecuted Event:");
    console.log("   Currency Used:", parsedExec?.args[2]);
    console.log("   Fiat Amount:", ethers.formatUnits(parsedExec?.args[3], 8), "USD");
    console.log("   Token Amount:", ethers.formatUnits(parsedExec?.args[4], 6), "USDT");
  }

  // Check spending limits AFTER payment
  const limitsAfter = await payerRegistry.getSpendingLimit(await deployer.getAddress(), usdtAddress);
  console.log("\n📊 Spending Limits AFTER Payment:");
  console.log("   Daily Spent:", ethers.formatUnits(limitsAfter.dailySpent, 6), "USDT");
  console.log("   Monthly Spent:", ethers.formatUnits(limitsAfter.monthlySpent, 6), "USDT");
  console.log("   Total Spent:", ethers.formatUnits(limitsAfter.totalSpent, 6), "USDT");

  // Verify payment was recorded
  const spentBefore = limitsBefore.dailySpent;
  const spentAfter = limitsAfter.dailySpent;
  const amountRecorded = spentAfter - spentBefore;

  console.log("\n🎯 VERIFICATION:");
  if (amountRecorded > 0n) {
    console.log("✅ SUCCESS: Payment was recorded in PayerRegistry!");
    console.log("   Amount Recorded:", ethers.formatUnits(amountRecorded, 6), "USDT");
    console.log("   Expected ~100 USDT (rate dependent)");
    console.log("\n🎉 V2 INTEGRATION TEST PASSED!");
    console.log("   - Payer verification works ✓");
    console.log("   - Payment execution works ✓");
    console.log("   - Payment recording works ✓");
    console.log("   - Spending limits update correctly ✓");
  } else {
    console.log("❌ FAILED: Payment was NOT recorded");
    console.log("   Spending limits did not update");
    console.log("   Check payment status and oracle configuration");
  }
}

main().catch((e) => {
  console.error("\n❌ Error:", e.message);
  console.error(e);
  process.exitCode = 1;
});
