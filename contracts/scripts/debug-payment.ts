import hre from "hardhat";
import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

interface Deployment {
  contracts: {
    PaymentRequestQueueV2: string;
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

  console.log("\n=== Debug Last Payment ===");

  const deployment = loadDeployment(networkName);

  const PaymentRequestQueue = await ethers.getContractFactory("PaymentRequestQueue");
  const queue = PaymentRequestQueue.attach(deployment.contracts.PaymentRequestQueueV2);

  const PriceOracle = await ethers.getContractFactory("PriceOracle");
  const oracle = PriceOracle.attach(deployment.contracts.PriceOracle);

  // Get last payment (ID = 3 from latest test)
  const paymentId = 3;
  const payment = await queue.payments(paymentId);

  console.log("\nPayment Details:");
  console.log("   ID:", payment.id.toString());
  console.log("   Status:", payment.status); // 0=PENDING, 2=EXECUTED, 3=FAILED
  console.log("   Amount (fiat):", ethers.formatUnits(payment.amount, 8), "USD");
  console.log("   Executed Currency:", payment.executedCurrency);
  console.log("   Executed Amount:", payment.executedAmount > 0n ? ethers.formatUnits(payment.executedAmount, 6) : "0");
  console.log("   Exchange Rate:", payment.exchangeRate > 0n ? ethers.formatUnits(payment.exchangeRate, 18) : "0");
  console.log("   Failure Reason:", payment.failureReason || "(none)");

  if (payment.status === 2) {
    console.log("\n✅ Payment was EXECUTED");

    if (payment.executedCurrency === "0x0000000000000000000000000000000000000000") {
      console.log("❌ But no currency was used (all currencies failed)");
    } else {
      console.log("✅ Currency used:", payment.executedCurrency);
      console.log("   Token amount:", ethers.formatUnits(payment.executedAmount, 6));
    }
  } else if (payment.status === 3) {
    console.log("\n❌ Payment FAILED");
    console.log("   Reason:", payment.failureReason);
  }

  // Check if oracle has price for USDT
  console.log("\n=== PriceOracle Check ===");
  const testUSDT = "0xFc0836ed63e7Fd7418EE622B172B62B827953e57"; // Existing USDT

  try {
    const rate = await oracle.getRate("USD", testUSDT);
    console.log("USD/USDT Rate:", ethers.formatUnits(rate, 18));
    console.log("✅ Oracle has rate for USDT");
  } catch (error: any) {
    console.log("❌ Oracle does NOT have rate for USDT");
    console.log("   Error:", error.message);
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
