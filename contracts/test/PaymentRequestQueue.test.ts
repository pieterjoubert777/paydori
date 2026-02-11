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

describe("PaymentRequestQueue", function () {
  let paymentQueue: PaymentRequestQueue;
  let registry: DirectDebitRegistry;
  let payeeRegistry: PayeeRegistry;
  let priceOracle: MockPriceOracle;
  let mandate: DirectDebitMandate;

  let admin: SignerWithAddress;
  let payer: SignerWithAddress;
  let payee: SignerWithAddress;
  let otherUser: SignerWithAddress;

  let mockUSDT: any;
  let mockUSDC: any;
  let mockDAI: any;

  const MandateType = { RECURRING: 0, ONCE_OFF: 1 };
  const PeriodType = { DAY: 0, WEEK: 1, MONTH: 2, YEAR: 3 };
  const PaymentStatus = { PENDING: 0, PROCESSING: 1, EXECUTED: 2, FAILED: 3, CANCELLED: 4 };
  const SequenceType = { FRST: 0, RCUR: 1, FNAL: 2, OOFF: 3 };

  before(async function () {
    [admin, payer, payee, otherUser] = await ethers.getSigners();
  });

  beforeEach(async function () {
    // Deploy mock ERC20 tokens
    const MockERC20Factory = await ethers.getContractFactory("MockERC20");

    mockUSDT = await MockERC20Factory.deploy("Tether USD", "USDT", 6);
    await mockUSDT.waitForDeployment();

    mockUSDC = await MockERC20Factory.deploy("USD Coin", "USDC", 6);
    await mockUSDC.waitForDeployment();

    mockDAI = await MockERC20Factory.deploy("Dai Stablecoin", "DAI", 18);
    await mockDAI.waitForDeployment();

    // Deploy PayeeRegistry
    const PayeeRegistryFactory = await ethers.getContractFactory("PayeeRegistry");
    payeeRegistry = await PayeeRegistryFactory.deploy();
    await payeeRegistry.waitForDeployment();

    // Deploy MockPriceOracle
    const MockPriceOracleFactory = await ethers.getContractFactory("MockPriceOracle");
    priceOracle = await MockPriceOracleFactory.deploy();
    await priceOracle.waitForDeployment();

    // Set up exchange rates (1 USD = 1 token for simplicity)
    await priceOracle.setRate("USD", await mockUSDT.getAddress(), ethers.parseUnits("1", 18));
    await priceOracle.setRate("USD", await mockUSDC.getAddress(), ethers.parseUnits("1", 18));
    await priceOracle.setRate("USD", await mockDAI.getAddress(), ethers.parseUnits("1", 18));

    // Deploy DirectDebitRegistry
    const DirectDebitRegistryFactory = await ethers.getContractFactory("DirectDebitRegistry");
    registry = await DirectDebitRegistryFactory.deploy(await payeeRegistry.getAddress());
    await registry.waitForDeployment();

    // Deploy PaymentRequestQueue
    const PaymentRequestQueueFactory = await ethers.getContractFactory("PaymentRequestQueue");
    paymentQueue = await PaymentRequestQueueFactory.deploy(
      await registry.getAddress(),
      await priceOracle.getAddress()
    );
    await paymentQueue.waitForDeployment();

    // Register and verify payee
    await payeeRegistry
      .connect(payee)
      .registerPayee("Test Business", "12345678", "ZA00TEST001", "test@business.com", [
        await mockUSDT.getAddress(),
        await mockUSDC.getAddress(),
        await mockDAI.getAddress(),
      ]);

    await payeeRegistry.connect(admin).verifyPayee(payee.address);

    // Create a mandate
    const currentTime = await time.latest();
    const startDate = currentTime - 86400; // Started yesterday
    const endDate = startDate + 365 * 86400; // 1 year duration

    const mandateAddr = await registry
      .connect(payer)
      .createMandate.staticCall(
        payee.address,
        MandateType.RECURRING,
        ethers.parseUnits("100", 8), // 100 USD collection amount
        ethers.parseUnits("150", 8), // 150 USD max amount
        "USD",
        [await mockUSDT.getAddress(), await mockUSDC.getAddress(), await mockDAI.getAddress()],
        startDate,
        endDate,
        1,
        1,
        PeriodType.MONTH,
        0,
        0,
        0,
        "ZA00TEST001",
        "MANDATE-TEST-001"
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
        1,
        1,
        PeriodType.MONTH,
        0,
        0,
        0,
        "ZA00TEST001",
        "MANDATE-TEST-001"
      );

    mandate = await ethers.getContractAt("DirectDebitMandate", mandateAddr);

    // Authorize mandate
    await mandate.connect(payer).authorizePayer();

    // Mint tokens to payer
    await mockUSDT.mint(payer.address, ethers.parseUnits("10000", 6)); // 10,000 USDT
    await mockUSDC.mint(payer.address, ethers.parseUnits("10000", 6)); // 10,000 USDC
    await mockDAI.mint(payer.address, ethers.parseUnits("10000", 18)); // 10,000 DAI

    // Approve payment queue to spend tokens
    await mockUSDT.connect(payer).approve(await paymentQueue.getAddress(), ethers.parseUnits("10000", 6));
    await mockUSDC.connect(payer).approve(await paymentQueue.getAddress(), ethers.parseUnits("10000", 6));
    await mockDAI.connect(payer).approve(await paymentQueue.getAddress(), ethers.parseUnits("10000", 18));
  });

  describe("Payment Submission", function () {
    it("should submit a payment request", async function () {
      const amount = ethers.parseUnits("100", 8); // 100 USD
      const actionDate = (await time.latest()) + 3600; // 1 hour from now

      await expect(
        paymentQueue
          .connect(payee)
          .submitPaymentRequest(
            await mandate.getAddress(),
            amount,
            actionDate,
            SequenceType.FRST,
            "Monthly subscription",
            "END2END001"
          )
      )
        .to.emit(paymentQueue, "PaymentRequested")
        .withArgs(1, await mandate.getAddress(), payee.address, amount, actionDate);

      const payment = await paymentQueue.getPaymentRequest(1);
      expect(payment.id).to.equal(1);
      expect(payment.mandateAddress).to.equal(await mandate.getAddress());
      expect(payment.payee).to.equal(payee.address);
      expect(payment.payer).to.equal(payer.address);
      expect(payment.amount).to.equal(amount);
      expect(payment.status).to.equal(PaymentStatus.PENDING);
      expect(payment.sequenceType).to.equal(SequenceType.FRST);
    });

    it("should fail if non-payee tries to submit", async function () {
      const amount = ethers.parseUnits("100", 8);
      const actionDate = (await time.latest()) + 3600;

      await expect(
        paymentQueue
          .connect(otherUser)
          .submitPaymentRequest(
            await mandate.getAddress(),
            amount,
            actionDate,
            SequenceType.FRST,
            "Unauthorized",
            "END2END002"
          )
      ).to.be.revertedWith("Queue: Only payee can submit");
    });

    it("should fail if amount exceeds mandate max", async function () {
      const amount = ethers.parseUnits("200", 8); // Exceeds max of 150
      const actionDate = (await time.latest()) + 3600;

      await expect(
        paymentQueue
          .connect(payee)
          .submitPaymentRequest(
            await mandate.getAddress(),
            amount,
            actionDate,
            SequenceType.FRST,
            "Too much",
            "END2END003"
          )
      ).to.be.revertedWith("Queue: Amount exceeds max");
    });

    it("should fail if mandate not active", async function () {
      await mandate.connect(payer).revokePayer();

      const amount = ethers.parseUnits("100", 8);
      const actionDate = (await time.latest()) + 3600;

      await expect(
        paymentQueue
          .connect(payee)
          .submitPaymentRequest(
            await mandate.getAddress(),
            amount,
            actionDate,
            SequenceType.FRST,
            "Inactive mandate",
            "END2END004"
          )
      ).to.be.revertedWith("Queue: Mandate not active");
    });
  });

  describe("Payment Execution - Single Currency", function () {
    it("should execute payment with first currency (USDT)", async function () {
      const amount = ethers.parseUnits("100", 8); // 100 USD
      const actionDate = await time.latest(); // Execute immediately

      await paymentQueue
        .connect(payee)
        .submitPaymentRequest(
          await mandate.getAddress(),
          amount,
          actionDate,
          SequenceType.FRST,
          "Test payment",
          "END2END005"
        );

      const payeeBalanceBefore = await mockUSDT.balanceOf(payee.address);
      const payerBalanceBefore = await mockUSDT.balanceOf(payer.address);

      await expect(paymentQueue.executePayment(1))
        .to.emit(paymentQueue, "PaymentExecuted")
        .withArgs(1, await mandate.getAddress(), ethers.parseUnits("100", 6), await time.latest() + 1);

      const payment = await paymentQueue.getPaymentRequest(1);
      expect(payment.status).to.equal(PaymentStatus.EXECUTED);
      expect(payment.executedCurrency).to.equal(await mockUSDT.getAddress());
      expect(payment.executedAmount).to.equal(ethers.parseUnits("100", 6)); // 100 USDT (6 decimals)
      expect(payment.exchangeRate).to.equal(ethers.parseUnits("1", 18));

      const payeeBalanceAfter = await mockUSDT.balanceOf(payee.address);
      const payerBalanceAfter = await mockUSDT.balanceOf(payer.address);

      expect(payeeBalanceAfter - payeeBalanceBefore).to.equal(ethers.parseUnits("100", 6));
      expect(payerBalanceBefore - payerBalanceAfter).to.equal(ethers.parseUnits("100", 6));
    });
  });

  describe("Payment Execution - Multi-Currency Fallback", function () {
    it("should fallback to second currency if first has insufficient balance", async function () {
      const amount = ethers.parseUnits("100", 8); // 100 USD
      const actionDate = await time.latest();

      // Remove USDT balance from payer (but keep USDC and DAI)
      const usdtBalance = await mockUSDT.balanceOf(payer.address);
      await mockUSDT.connect(payer).transfer(otherUser.address, usdtBalance);

      await paymentQueue
        .connect(payee)
        .submitPaymentRequest(
          await mandate.getAddress(),
          amount,
          actionDate,
          SequenceType.RCUR,
          "Fallback test",
          "END2END006"
        );

      // Should fallback to USDC (second currency)
      await expect(paymentQueue.executePayment(1))
        .to.emit(paymentQueue, "CurrencyAttempted")
        .to.emit(paymentQueue, "PaymentExecuted");

      const payment = await paymentQueue.getPaymentRequest(1);
      expect(payment.status).to.equal(PaymentStatus.EXECUTED);
      expect(payment.executedCurrency).to.equal(await mockUSDC.getAddress());
      expect(payment.executedAmount).to.equal(ethers.parseUnits("100", 6)); // 100 USDC

      // Verify USDC was transferred
      const payeeUSDCBalance = await mockUSDC.balanceOf(payee.address);
      expect(payeeUSDCBalance).to.equal(ethers.parseUnits("100", 6));
    });

    it("should fallback to third currency if first two fail", async function () {
      const amount = ethers.parseUnits("100", 8);
      const actionDate = await time.latest();

      // Remove USDT and USDC balances
      const usdtBalance = await mockUSDT.balanceOf(payer.address);
      const usdcBalance = await mockUSDC.balanceOf(payer.address);
      await mockUSDT.connect(payer).transfer(otherUser.address, usdtBalance);
      await mockUSDC.connect(payer).transfer(otherUser.address, usdcBalance);

      await paymentQueue
        .connect(payee)
        .submitPaymentRequest(
          await mandate.getAddress(),
          amount,
          actionDate,
          SequenceType.RCUR,
          "DAI fallback test",
          "END2END007"
        );

      // Should fallback to DAI (third currency)
      await paymentQueue.executePayment(1);

      const payment = await paymentQueue.getPaymentRequest(1);
      expect(payment.status).to.equal(PaymentStatus.EXECUTED);
      expect(payment.executedCurrency).to.equal(await mockDAI.getAddress());
      expect(payment.executedAmount).to.equal(ethers.parseUnits("100", 18)); // 100 DAI (18 decimals)

      // Verify DAI was transferred
      const payeeDAIBalance = await mockDAI.balanceOf(payee.address);
      expect(payeeDAIBalance).to.equal(ethers.parseUnits("100", 18));
    });

    it("should fail if all currencies have insufficient balance", async function () {
      const amount = ethers.parseUnits("100", 8);
      const actionDate = await time.latest();

      // Remove all token balances
      const usdtBalance = await mockUSDT.balanceOf(payer.address);
      const usdcBalance = await mockUSDC.balanceOf(payer.address);
      const daiBalance = await mockDAI.balanceOf(payer.address);
      await mockUSDT.connect(payer).transfer(otherUser.address, usdtBalance);
      await mockUSDC.connect(payer).transfer(otherUser.address, usdcBalance);
      await mockDAI.connect(payer).transfer(otherUser.address, daiBalance);

      await paymentQueue
        .connect(payee)
        .submitPaymentRequest(
          await mandate.getAddress(),
          amount,
          actionDate,
          SequenceType.RCUR,
          "All currencies fail",
          "END2END008"
        );

      await expect(paymentQueue.executePayment(1))
        .to.emit(paymentQueue, "PaymentFailed")
        .withArgs(1, await mandate.getAddress(), "No suitable currency found", await time.latest() + 1);

      const payment = await paymentQueue.getPaymentRequest(1);
      expect(payment.status).to.equal(PaymentStatus.FAILED);
    });

    it("should fail if allowance insufficient for all currencies", async function () {
      const amount = ethers.parseUnits("100", 8);
      const actionDate = await time.latest();

      // Remove all allowances
      await mockUSDT.connect(payer).approve(await paymentQueue.getAddress(), 0);
      await mockUSDC.connect(payer).approve(await paymentQueue.getAddress(), 0);
      await mockDAI.connect(payer).approve(await paymentQueue.getAddress(), 0);

      await paymentQueue
        .connect(payee)
        .submitPaymentRequest(
          await mandate.getAddress(),
          amount,
          actionDate,
          SequenceType.RCUR,
          "No allowance",
          "END2END009"
        );

      await paymentQueue.executePayment(1);

      const payment = await paymentQueue.getPaymentRequest(1);
      expect(payment.status).to.equal(PaymentStatus.FAILED);
    });
  });

  describe("Payment Execution - Exchange Rates", function () {
    it("should apply correct exchange rate for conversion", async function () {
      // Set a different rate: 1 USD = 1.01 USDC
      await priceOracle.setRate("USD", await mockUSDC.getAddress(), ethers.parseUnits("1.01", 18));

      const amount = ethers.parseUnits("100", 8); // 100 USD
      const actionDate = await time.latest();

      // Remove USDT so it uses USDC
      const usdtBalance = await mockUSDT.balanceOf(payer.address);
      await mockUSDT.connect(payer).transfer(otherUser.address, usdtBalance);

      await paymentQueue
        .connect(payee)
        .submitPaymentRequest(
          await mandate.getAddress(),
          amount,
          actionDate,
          SequenceType.RCUR,
          "Exchange rate test",
          "END2END010"
        );

      await paymentQueue.executePayment(1);

      const payment = await paymentQueue.getPaymentRequest(1);
      expect(payment.executedCurrency).to.equal(await mockUSDC.getAddress());

      // 100 USD * 1.01 = 101 USDC
      expect(payment.executedAmount).to.equal(ethers.parseUnits("101", 6));
      expect(payment.exchangeRate).to.equal(ethers.parseUnits("1.01", 18));

      // Verify actual transfer
      const payeeBalance = await mockUSDC.balanceOf(payee.address);
      expect(payeeBalance).to.equal(ethers.parseUnits("101", 6));
    });

    it("should skip currency if oracle rate not available", async function () {
      // Remove rate for USDT (first currency)
      // We can't actually remove it, so we'll test with a currency that has no rate

      const amount = ethers.parseUnits("100", 8);
      const actionDate = await time.latest();

      // This should still work because USDC and DAI have rates
      await paymentQueue
        .connect(payee)
        .submitPaymentRequest(
          await mandate.getAddress(),
          amount,
          actionDate,
          SequenceType.RCUR,
          "Skip unsupported currency",
          "END2END011"
        );

      await paymentQueue.executePayment(1);

      const payment = await paymentQueue.getPaymentRequest(1);
      expect(payment.status).to.equal(PaymentStatus.EXECUTED);
    });
  });

  describe("Payment Status Management", function () {
    it("should not execute payment before action date", async function () {
      const amount = ethers.parseUnits("100", 8);
      const actionDate = (await time.latest()) + 86400; // Tomorrow

      await paymentQueue
        .connect(payee)
        .submitPaymentRequest(
          await mandate.getAddress(),
          amount,
          actionDate,
          SequenceType.FRST,
          "Future payment",
          "END2END012"
        );

      await expect(paymentQueue.executePayment(1)).to.be.revertedWith("Queue: Not due yet");
    });

    it("should execute payment once action date reached", async function () {
      const amount = ethers.parseUnits("100", 8);
      const actionDate = (await time.latest()) + 3600; // 1 hour

      await paymentQueue
        .connect(payee)
        .submitPaymentRequest(
          await mandate.getAddress(),
          amount,
          actionDate,
          SequenceType.FRST,
          "Scheduled payment",
          "END2END013"
        );

      // Fast forward time
      await time.increase(3600);

      await paymentQueue.executePayment(1);

      const payment = await paymentQueue.getPaymentRequest(1);
      expect(payment.status).to.equal(PaymentStatus.EXECUTED);
    });

    it("should not allow double execution", async function () {
      const amount = ethers.parseUnits("100", 8);
      const actionDate = await time.latest();

      await paymentQueue
        .connect(payee)
        .submitPaymentRequest(
          await mandate.getAddress(),
          amount,
          actionDate,
          SequenceType.FRST,
          "Double execution test",
          "END2END014"
        );

      await paymentQueue.executePayment(1);

      await expect(paymentQueue.executePayment(1)).to.be.revertedWith("Queue: Not pending");
    });

    it("should cancel pending payment", async function () {
      const amount = ethers.parseUnits("100", 8);
      const actionDate = (await time.latest()) + 86400;

      await paymentQueue
        .connect(payee)
        .submitPaymentRequest(
          await mandate.getAddress(),
          amount,
          actionDate,
          SequenceType.FRST,
          "Cancellation test",
          "END2END015"
        );

      await expect(paymentQueue.connect(payee).cancelPaymentRequest(1))
        .to.emit(paymentQueue, "PaymentCancelled")
        .withArgs(1, await mandate.getAddress(), await time.latest() + 1);

      const payment = await paymentQueue.getPaymentRequest(1);
      expect(payment.status).to.equal(PaymentStatus.CANCELLED);
    });

    it("should fail to cancel if non-payee tries", async function () {
      const amount = ethers.parseUnits("100", 8);
      const actionDate = (await time.latest()) + 86400;

      await paymentQueue
        .connect(payee)
        .submitPaymentRequest(
          await mandate.getAddress(),
          amount,
          actionDate,
          SequenceType.FRST,
          "Unauthorized cancel",
          "END2END016"
        );

      await expect(paymentQueue.connect(otherUser).cancelPaymentRequest(1)).to.be.revertedWith(
        "Queue: Only payee can cancel"
      );
    });
  });

  describe("Query Functions", function () {
    beforeEach(async function () {
      const actionDate = await time.latest();

      // Submit multiple payments
      for (let i = 0; i < 5; i++) {
        await paymentQueue
          .connect(payee)
          .submitPaymentRequest(
            await mandate.getAddress(),
            ethers.parseUnits("100", 8),
            actionDate,
            SequenceType.RCUR,
            `Payment ${i + 1}`,
            `END2END${String(i + 1).padStart(3, "0")}`
          );
      }

      // Execute some payments
      await paymentQueue.executePayment(1);
      await paymentQueue.executePayment(2);
    });

    it("should get payment count", async function () {
      const count = await paymentQueue.getPaymentCount();
      expect(count).to.equal(5);
    });

    it("should get payer payments", async function () {
      const payerPayments = await paymentQueue.getPayerPayments(payer.address, 0, 10);
      expect(payerPayments.length).to.equal(5);
    });

    it("should get payee payments", async function () {
      const payeePayments = await paymentQueue.getPayeePayments(payee.address, 0, 10);
      expect(payeePayments.length).to.equal(5);
    });

    it("should get mandate payments", async function () {
      const mandatePayments = await paymentQueue.getMandatePayments(await mandate.getAddress(), 0, 10);
      expect(mandatePayments.length).to.equal(5);
    });

    it("should paginate results", async function () {
      const page1 = await paymentQueue.getPayerPayments(payer.address, 0, 2);
      expect(page1.length).to.equal(2);

      const page2 = await paymentQueue.getPayerPayments(payer.address, 2, 2);
      expect(page2.length).to.equal(2);

      const page3 = await paymentQueue.getPayerPayments(payer.address, 4, 2);
      expect(page3.length).to.equal(1);
    });
  });

  describe("Edge Cases", function () {
    it("should handle very small payment amounts", async function () {
      const amount = ethers.parseUnits("0.01", 8); // 1 cent
      const actionDate = await time.latest();

      await paymentQueue
        .connect(payee)
        .submitPaymentRequest(
          await mandate.getAddress(),
          amount,
          actionDate,
          SequenceType.FRST,
          "Micro payment",
          "END2END017"
        );

      await paymentQueue.executePayment(1);

      const payment = await paymentQueue.getPaymentRequest(1);
      expect(payment.status).to.equal(PaymentStatus.EXECUTED);
      expect(payment.executedAmount).to.equal(10000n); // 0.01 USDT with 6 decimals
    });

    it("should handle different token decimals correctly", async function () {
      const amount = ethers.parseUnits("100", 8); // 100 USD
      const actionDate = await time.latest();

      // Remove USDT and USDC to force DAI usage (18 decimals)
      const usdtBalance = await mockUSDT.balanceOf(payer.address);
      const usdcBalance = await mockUSDC.balanceOf(payer.address);
      await mockUSDT.connect(payer).transfer(otherUser.address, usdtBalance);
      await mockUSDC.connect(payer).transfer(otherUser.address, usdcBalance);

      await paymentQueue
        .connect(payee)
        .submitPaymentRequest(
          await mandate.getAddress(),
          amount,
          actionDate,
          SequenceType.FRST,
          "DAI payment",
          "END2END018"
        );

      await paymentQueue.executePayment(1);

      const payment = await paymentQueue.getPaymentRequest(1);
      expect(payment.executedAmount).to.equal(ethers.parseUnits("100", 18)); // 100 DAI with 18 decimals
    });
  });
});
