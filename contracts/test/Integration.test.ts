import { expect } from "chai";
import { ethers } from "hardhat";
import {
  PaymentRequestQueue,
  DirectDebitRegistry,
  DirectDebitMandate,
  PayeeRegistry,
  MockPriceOracle,
} from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import { time } from "@nomicfoundation/hardhat-network-helpers";

describe("Integration Tests - Complete Payment Flow", function () {
  let paymentQueue: PaymentRequestQueue;
  let registry: DirectDebitRegistry;
  let payeeRegistry: PayeeRegistry;
  let priceOracle: MockPriceOracle;

  let admin: SignerWithAddress;
  let verifier: SignerWithAddress;
  let payer: SignerWithAddress;
  let payee: SignerWithAddress;

  let mockUSDT: any;
  let mockUSDC: any;
  let mockDAI: any;

  const MandateType = { RECURRING: 0, ONCE_OFF: 1 };
  const PeriodType = { DAY: 0, WEEK: 1, MONTH: 2, YEAR: 3 };
  const PaymentStatus = { PENDING: 0, PROCESSING: 1, EXECUTED: 2, FAILED: 3, CANCELLED: 4 };
  const SequenceType = { FRST: 0, RCUR: 1, FNAL: 2, OOFF: 3 };

  beforeEach(async function () {
    [admin, verifier, payer, payee] = await ethers.getSigners();

    // 1. Deploy mock ERC20 tokens
    console.log("  → Deploying mock tokens...");
    const MockERC20Factory = await ethers.getContractFactory("MockERC20");

    mockUSDT = await MockERC20Factory.deploy("Tether USD", "USDT", 6);
    await mockUSDT.waitForDeployment();

    mockUSDC = await MockERC20Factory.deploy("USD Coin", "USDC", 6);
    await mockUSDC.waitForDeployment();

    mockDAI = await MockERC20Factory.deploy("Dai Stablecoin", "DAI", 18);
    await mockDAI.waitForDeployment();

    // 2. Deploy PayeeRegistry
    console.log("  → Deploying PayeeRegistry...");
    const PayeeRegistryFactory = await ethers.getContractFactory("PayeeRegistry");
    payeeRegistry = await PayeeRegistryFactory.deploy();
    await payeeRegistry.waitForDeployment();

    // Grant verifier role
    const VERIFIER_ROLE = await payeeRegistry.VERIFIER_ROLE();
    await payeeRegistry.grantRole(VERIFIER_ROLE, verifier.address);

    // 3. Deploy MockPriceOracle
    console.log("  → Deploying MockPriceOracle...");
    const MockPriceOracleFactory = await ethers.getContractFactory("MockPriceOracle");
    priceOracle = await MockPriceOracleFactory.deploy();
    await priceOracle.waitForDeployment();

    // Set exchange rates
    await priceOracle.setRate("USD", await mockUSDT.getAddress(), ethers.parseUnits("1", 18));
    await priceOracle.setRate("USD", await mockUSDC.getAddress(), ethers.parseUnits("1", 18));
    await priceOracle.setRate("USD", await mockDAI.getAddress(), ethers.parseUnits("1", 18));
    await priceOracle.setRate("ZAR", await mockUSDT.getAddress(), ethers.parseUnits("0.054", 18));

    // 4. Deploy DirectDebitRegistry
    console.log("  → Deploying DirectDebitRegistry...");
    const DirectDebitRegistryFactory = await ethers.getContractFactory("DirectDebitRegistry");
    registry = await DirectDebitRegistryFactory.deploy(await payeeRegistry.getAddress());
    await registry.waitForDeployment();

    // 5. Deploy PaymentRequestQueue
    console.log("  → Deploying PaymentRequestQueue...");
    const PaymentRequestQueueFactory = await ethers.getContractFactory("PaymentRequestQueue");
    paymentQueue = await PaymentRequestQueueFactory.deploy(
      await registry.getAddress(),
      await priceOracle.getAddress()
    );
    await paymentQueue.waitForDeployment();

    // 6. Fund payer with tokens
    await mockUSDT.mint(payer.address, ethers.parseUnits("10000", 6));
    await mockUSDC.mint(payer.address, ethers.parseUnits("10000", 6));
    await mockDAI.mint(payer.address, ethers.parseUnits("10000", 18));
  });

  describe("End-to-End Flow: Monthly Subscription", function () {
    it("should complete full subscription payment flow", async function () {
      console.log("\n  === Monthly Subscription Flow ===");

      // Step 1: Payee registers
      console.log("  Step 1: Payee registration");
      await payeeRegistry
        .connect(payee)
        .registerPayee("Netflix Inc", "TAX123456", "US00NETFLIX", "billing@netflix.com", [
          await mockUSDT.getAddress(),
          await mockUSDC.getAddress(),
          await mockDAI.getAddress(),
        ]);

      let payeeDetails = await payeeRegistry.getPayeeDetails(payee.address);
      expect(payeeDetails.isVerified).to.be.false;

      // Step 2: Admin verifies payee
      console.log("  Step 2: Admin verification");
      await payeeRegistry.connect(verifier).verifyPayee(payee.address);

      payeeDetails = await payeeRegistry.getPayeeDetails(payee.address);
      expect(payeeDetails.isVerified).to.be.true;

      // Step 3: Create mandate
      console.log("  Step 3: Mandate creation");
      const currentTime = await time.latest();
      const startDate = currentTime - 86400;
      const endDate = startDate + 365 * 86400;

      const mandateAddr = await registry
        .connect(payer)
        .createMandate.staticCall(
          payee.address,
          MandateType.RECURRING,
          ethers.parseUnits("29.99", 8), // $29.99/month
          ethers.parseUnits("35", 8), // Max $35
          "USD",
          [await mockUSDT.getAddress(), await mockUSDC.getAddress()],
          startDate,
          endDate,
          1, // 1st of month
          1,
          PeriodType.MONTH,
          0,
          0,
          0,
          "US00NETFLIX",
          "NETFLIX-SUB-001"
        );

      await registry
        .connect(payer)
        .createMandate(
          payee.address,
          MandateType.RECURRING,
          ethers.parseUnits("29.99", 8),
          ethers.parseUnits("35", 8),
          "USD",
          [await mockUSDT.getAddress(), await mockUSDC.getAddress()],
          startDate,
          endDate,
          1,
          1,
          PeriodType.MONTH,
          0,
          0,
          0,
          "US00NETFLIX",
          "NETFLIX-SUB-001"
        );

      const mandate = await ethers.getContractAt("DirectDebitMandate", mandateAddr);
      let mandateDetails = await mandate.getMandateDetails();
      expect(mandateDetails.status).to.equal(0); // PENDING

      // Step 4: Payer authorizes mandate
      console.log("  Step 4: Payer authorization");
      await mandate.connect(payer).authorizePayer();

      mandateDetails = await mandate.getMandateDetails();
      expect(mandateDetails.status).to.equal(1); // ACTIVE

      // Step 5: Payer approves token spending
      console.log("  Step 5: Token approvals");
      await mockUSDT.connect(payer).approve(await paymentQueue.getAddress(), ethers.parseUnits("10000", 6));
      await mockUSDC.connect(payer).approve(await paymentQueue.getAddress(), ethers.parseUnits("10000", 6));

      // Step 6: Payee submits payment request
      console.log("  Step 6: Payment request submission");
      const actionDate = await time.latest();

      await paymentQueue
        .connect(payee)
        .submitPaymentRequest(
          mandateAddr,
          ethers.parseUnits("29.99", 8),
          actionDate,
          SequenceType.FRST,
          "Netflix Premium - January 2025",
          "NETFLIX-JAN-2025"
        );

      // Step 7: Execute payment
      console.log("  Step 7: Payment execution");
      const payeeBalanceBefore = await mockUSDT.balanceOf(payee.address);
      const payerBalanceBefore = await mockUSDT.balanceOf(payer.address);

      await paymentQueue.executePayment(1);

      const payment = await paymentQueue.getPaymentRequest(1);
      expect(payment.status).to.equal(PaymentStatus.EXECUTED);
      expect(payment.executedCurrency).to.equal(await mockUSDT.getAddress());

      const payeeBalanceAfter = await mockUSDT.balanceOf(payee.address);
      const payerBalanceAfter = await mockUSDT.balanceOf(payer.address);

      const expectedAmount = ethers.parseUnits("29.99", 6); // 29.99 USDT
      expect(payeeBalanceAfter - payeeBalanceBefore).to.equal(expectedAmount);
      expect(payerBalanceBefore - payerBalanceAfter).to.equal(expectedAmount);

      console.log("  ✓ Payment completed successfully!");
    });
  });

  describe("End-to-End Flow: Multi-Currency Fallback", function () {
    it("should fallback to alternative currency when primary fails", async function () {
      console.log("\n  === Multi-Currency Fallback Flow ===");

      // Setup: Register payee, create mandate, authorize
      await payeeRegistry
        .connect(payee)
        .registerPayee("Global Service Ltd", "GSL789", "GB00GSL001", "billing@global.com", [
          await mockUSDT.getAddress(),
          await mockUSDC.getAddress(),
          await mockDAI.getAddress(),
        ]);

      await payeeRegistry.connect(verifier).verifyPayee(payee.address);

      const currentTime = await time.latest();
      const startDate = currentTime - 86400;
      const endDate = startDate + 365 * 86400;

      const mandateAddr = await registry
        .connect(payer)
        .createMandate.staticCall(
          payee.address,
          MandateType.RECURRING,
          ethers.parseUnits("100", 8),
          ethers.parseUnits("150", 8),
          "USD",
          [await mockUSDT.getAddress(), await mockUSDC.getAddress(), await mockDAI.getAddress()],
          startDate,
          endDate,
          15,
          1,
          PeriodType.MONTH,
          0,
          0,
          0,
          "GB00GSL001",
          "GSL-SUB-001"
        );

      await registry
        .connect(payer)
        .createMandate(
          payee.address,
          MandateType.RECURRING,
          ethers.parseUnits("100", 8),
          ethers.parseUnits("150", 8),
          "USD",
          [await mockUSDT.getAddress(), await mockUSDC.getAddress(), await mockDAI.getAddress()],
          startDate,
          endDate,
          15,
          1,
          PeriodType.MONTH,
          0,
          0,
          0,
          "GB00GSL001",
          "GSL-SUB-001"
        );

      const mandate = await ethers.getContractAt("DirectDebitMandate", mandateAddr);
      await mandate.connect(payer).authorizePayer();

      // Approve only USDC and DAI (not USDT)
      console.log("  → Approving only USDC and DAI");
      await mockUSDC.connect(payer).approve(await paymentQueue.getAddress(), ethers.parseUnits("10000", 6));
      await mockDAI.connect(payer).approve(await paymentQueue.getAddress(), ethers.parseUnits("10000", 18));

      // Submit payment
      const actionDate = await time.latest();
      await paymentQueue
        .connect(payee)
        .submitPaymentRequest(
          mandateAddr,
          ethers.parseUnits("100", 8),
          actionDate,
          SequenceType.FRST,
          "Payment with fallback",
          "GSL-001"
        );

      // Execute - should use USDC since USDT not approved
      console.log("  → Executing payment (should use USDC)");
      await paymentQueue.executePayment(1);

      const payment = await paymentQueue.getPaymentRequest(1);
      expect(payment.status).to.equal(PaymentStatus.EXECUTED);
      expect(payment.executedCurrency).to.equal(await mockUSDC.getAddress());

      const payeeBalance = await mockUSDC.balanceOf(payee.address);
      expect(payeeBalance).to.equal(ethers.parseUnits("100", 6));

      console.log("  ✓ Fallback to USDC successful!");
    });
  });

  describe("End-to-End Flow: Mandate Amendment with Re-authorization", function () {
    it("should require re-authorization after major mandate change", async function () {
      console.log("\n  === Mandate Amendment Flow ===");

      // Setup
      await payeeRegistry
        .connect(payee)
        .registerPayee("Streaming Co", "SC456", "US00SC001", "billing@streaming.com", [
          await mockUSDT.getAddress(),
        ]);

      await payeeRegistry.connect(verifier).verifyPayee(payee.address);

      const currentTime = await time.latest();
      const startDate = currentTime - 86400;
      const endDate = startDate + 365 * 86400;

      const mandateAddr = await registry
        .connect(payer)
        .createMandate.staticCall(
          payee.address,
          MandateType.RECURRING,
          ethers.parseUnits("9.99", 8),
          ethers.parseUnits("12", 8),
          "USD",
          [await mockUSDT.getAddress()],
          startDate,
          endDate,
          1,
          1,
          PeriodType.MONTH,
          0,
          0,
          0,
          "US00SC001",
          "STREAM-001"
        );

      await registry
        .connect(payer)
        .createMandate(
          payee.address,
          MandateType.RECURRING,
          ethers.parseUnits("9.99", 8),
          ethers.parseUnits("12", 8),
          "USD",
          [await mockUSDT.getAddress()],
          startDate,
          endDate,
          1,
          1,
          PeriodType.MONTH,
          0,
          0,
          0,
          "US00SC001",
          "STREAM-001"
        );

      const mandate = await ethers.getContractAt("DirectDebitMandate", mandateAddr);
      await mandate.connect(payer).authorizePayer();

      console.log("  → Initial mandate: $9.99/month (max $12)");

      // Payee amends mandate to increase max amount
      console.log("  → Payee increases max to $15");
      await mandate.connect(payee).amendMandate(
        ethers.parseUnits("9.99", 8), // Same collection
        ethers.parseUnits("15", 8), // Increased max
        [await mockUSDT.getAddress()],
        endDate,
        1,
        1,
        PeriodType.MONTH,
        "Price increase for premium features"
      );

      let mandateDetails = await mandate.getMandateDetails();
      expect(mandateDetails.status).to.equal(0); // PENDING (requires re-auth)
      expect(mandateDetails.version).to.equal(2);
      expect(await mandate.isActive()).to.be.false;

      console.log("  → Mandate now PENDING (requires re-authorization)");

      // Payer re-authorizes
      console.log("  → Payer re-authorizes mandate");
      await mandate.connect(payer).authorizePayer();

      mandateDetails = await mandate.getMandateDetails();
      expect(mandateDetails.status).to.equal(1); // ACTIVE
      expect(await mandate.isActive()).to.be.true;

      console.log("  ✓ Mandate re-authorized successfully!");

      // Now payment can proceed with new terms
      await mockUSDT.connect(payer).approve(await paymentQueue.getAddress(), ethers.parseUnits("10000", 6));

      const actionDate = await time.latest();
      await paymentQueue
        .connect(payee)
        .submitPaymentRequest(
          mandateAddr,
          ethers.parseUnits("14", 8), // Within new max of $15
          actionDate,
          SequenceType.FRST,
          "Premium subscription",
          "STREAM-PREMIUM-001"
        );

      await paymentQueue.executePayment(1);

      const payment = await paymentQueue.getPaymentRequest(1);
      expect(payment.status).to.equal(PaymentStatus.EXECUTED);
      expect(payment.amount).to.equal(ethers.parseUnits("14", 8));

      console.log("  ✓ Payment with new terms completed!");
    });
  });

  describe("End-to-End Flow: Once-Off Payment", function () {
    it("should execute a once-off payment successfully", async function () {
      console.log("\n  === Once-Off Payment Flow ===");

      await payeeRegistry
        .connect(payee)
        .registerPayee("Online Store", "OS999", "US00OS001", "sales@store.com", [
          await mockUSDT.getAddress(),
          await mockUSDC.getAddress(),
        ]);

      await payeeRegistry.connect(verifier).verifyPayee(payee.address);

      const currentTime = await time.latest();
      const startDate = currentTime - 86400;
      const endDate = startDate + 30 * 86400;
      const onceOffDate = startDate + 7 * 86400;

      const mandateAddr = await registry
        .connect(payer)
        .createMandate.staticCall(
          payee.address,
          MandateType.ONCE_OFF,
          ethers.parseUnits("499.99", 8),
          ethers.parseUnits("499.99", 8),
          "USD",
          [await mockUSDT.getAddress(), await mockUSDC.getAddress()],
          startDate,
          endDate,
          0,
          0,
          PeriodType.DAY,
          0,
          0,
          onceOffDate,
          "US00OS001",
          "ORDER-12345"
        );

      await registry
        .connect(payer)
        .createMandate(
          payee.address,
          MandateType.ONCE_OFF,
          ethers.parseUnits("499.99", 8),
          ethers.parseUnits("499.99", 8),
          "USD",
          [await mockUSDT.getAddress(), await mockUSDC.getAddress()],
          startDate,
          endDate,
          0,
          0,
          PeriodType.DAY,
          0,
          0,
          onceOffDate,
          "US00OS001",
          "ORDER-12345"
        );

      const mandate = await ethers.getContractAt("DirectDebitMandate", mandateAddr);
      await mandate.connect(payer).authorizePayer();

      const mandateDetails = await mandate.getMandateDetails();
      expect(mandateDetails.mandateType).to.equal(MandateType.ONCE_OFF);

      console.log("  → Once-off mandate created for $499.99");

      // Approve and execute
      await mockUSDT.connect(payer).approve(await paymentQueue.getAddress(), ethers.parseUnits("10000", 6));
      await mockUSDC.connect(payer).approve(await paymentQueue.getAddress(), ethers.parseUnits("10000", 6));

      const actionDate = await time.latest();
      await paymentQueue
        .connect(payee)
        .submitPaymentRequest(
          mandateAddr,
          ethers.parseUnits("499.99", 8),
          actionDate,
          SequenceType.OOFF,
          "Electronic purchase - Order #12345",
          "ORDER-12345"
        );

      await paymentQueue.executePayment(1);

      const payment = await paymentQueue.getPaymentRequest(1);
      expect(payment.status).to.equal(PaymentStatus.EXECUTED);
      expect(payment.sequenceType).to.equal(SequenceType.OOFF);

      const payeeBalance = await mockUSDT.balanceOf(payee.address);
      expect(payeeBalance).to.equal(ethers.parseUnits("499.99", 6));

      console.log("  ✓ Once-off payment executed successfully!");
    });
  });

  describe("End-to-End Flow: Multi-Currency with Different Rates", function () {
    it("should handle payments in different currencies with exchange rates", async function () {
      console.log("\n  === Multi-Currency Exchange Rate Flow ===");

      await payeeRegistry
        .connect(payee)
        .registerPayee("South African Service", "SA123", "ZA00SA001", "billing@sa-service.co.za", [
          await mockUSDT.getAddress(),
        ]);

      await payeeRegistry.connect(verifier).verifyPayee(payee.address);

      const currentTime = await time.latest();
      const startDate = currentTime - 86400;
      const endDate = startDate + 365 * 86400;

      // Create mandate in ZAR
      const mandateAddr = await registry
        .connect(payer)
        .createMandate.staticCall(
          payee.address,
          MandateType.RECURRING,
          ethers.parseUnits("500", 8), // 500 ZAR
          ethers.parseUnits("600", 8), // 600 ZAR max
          "ZAR",
          [await mockUSDT.getAddress()],
          startDate,
          endDate,
          1,
          1,
          PeriodType.MONTH,
          0,
          0,
          0,
          "ZA00SA001",
          "SA-SERVICE-001"
        );

      await registry
        .connect(payer)
        .createMandate(
          payee.address,
          MandateType.RECURRING,
          ethers.parseUnits("500", 8),
          ethers.parseUnits("600", 8),
          "ZAR",
          [await mockUSDT.getAddress()],
          startDate,
          endDate,
          1,
          1,
          PeriodType.MONTH,
          0,
          0,
          0,
          "ZA00SA001",
          "SA-SERVICE-001"
        );

      const mandate = await ethers.getContractAt("DirectDebitMandate", mandateAddr);
      await mandate.connect(payer).authorizePayer();

      console.log("  → Mandate created: 500 ZAR/month");
      console.log("  → Exchange rate: 1 ZAR = 0.054 USDT");

      await mockUSDT.connect(payer).approve(await paymentQueue.getAddress(), ethers.parseUnits("10000", 6));

      const actionDate = await time.latest();
      await paymentQueue
        .connect(payee)
        .submitPaymentRequest(
          mandateAddr,
          ethers.parseUnits("500", 8), // 500 ZAR
          actionDate,
          SequenceType.FRST,
          "Monthly service - ZAR payment",
          "SA-ZAR-001"
        );

      await paymentQueue.executePayment(1);

      const payment = await paymentQueue.getPaymentRequest(1);
      expect(payment.status).to.equal(PaymentStatus.EXECUTED);

      // 500 ZAR * 0.054 = 27 USDT
      const expectedUSDT = ethers.parseUnits("27", 6);
      expect(payment.executedAmount).to.equal(expectedUSDT);
      expect(payment.exchangeRate).to.equal(ethers.parseUnits("0.054", 18));

      const payeeBalance = await mockUSDT.balanceOf(payee.address);
      expect(payeeBalance).to.equal(expectedUSDT);

      console.log("  ✓ Payment executed: 500 ZAR → 27 USDT");
    });
  });
});
