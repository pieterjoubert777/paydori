import { expect } from "chai";
import { ethers } from "hardhat";
import { DirectDebitMandate } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import { time } from "@nomicfoundation/hardhat-network-helpers";

describe("DirectDebitMandate", function () {
  let mandate: DirectDebitMandate;
  let payer: SignerWithAddress;
  let payee: SignerWithAddress;
  let otherUser: SignerWithAddress;

  let mockUSDT: string;
  let mockUSDC: string;
  let mockDAI: string;

  // Enums
  const MandateType = { RECURRING: 0, ONCE_OFF: 1 };
  const PeriodType = { DAY: 0, WEEK: 1, MONTH: 2, YEAR: 3 };
  const TransactionType = { TT1: 0, TT2: 1, TT3: 2, TT4: 3 };
  const MandateStatus = { PENDING: 0, ACTIVE: 1, SUSPENDED: 2, CANCELLED: 3, EXPIRED: 4 };

  beforeEach(async function () {
    [payer, payee, otherUser] = await ethers.getSigners();

    // Mock token addresses
    mockUSDT = "0x1111111111111111111111111111111111111111";
    mockUSDC = "0x2222222222222222222222222222222222222222";
    mockDAI = "0x3333333333333333333333333333333333333333";
  });

  describe("Recurring Mandate Creation", function () {
    it("should create a recurring mandate with single currency", async function () {
      const currentTime = await time.latest();
      const startDate = currentTime + 86400; // Tomorrow
      const endDate = startDate + 365 * 86400; // 1 year later

      const MandateFactory = await ethers.getContractFactory("DirectDebitMandate");
      mandate = await MandateFactory.deploy(
        payer.address,
        payee.address,
        MandateType.RECURRING,
        ethers.parseUnits("100", 8), // collectionAmount (100 USD)
        ethers.parseUnits("150", 8), // maxAmount (150 USD)
        "USD",
        [mockUSDT],
        startDate,
        endDate,
        1, // paymentDay (1st of month)
        1, // periodUnit (every 1)
        PeriodType.MONTH, // periodType (month)
        0, // firstPaymentDate (none)
        0, // firstPaymentAmount (none)
        0, // onceOffPaymentDate (none)
        "ZA00TEST001",
        "MANDATE-001"
      );

      await mandate.waitForDeployment();

      const details = await mandate.getMandateDetails();
      expect(details.payer).to.equal(payer.address);
      expect(details.payee).to.equal(payee.address);
      expect(details.baseCurrency).to.equal("USD");
      expect(details.allowedCurrencies.length).to.equal(1);
      expect(details.allowedCurrencies[0]).to.equal(mockUSDT);
      expect(details.collectionAmount).to.equal(ethers.parseUnits("100", 8));
      expect(details.maxAmount).to.equal(ethers.parseUnits("150", 8));
      expect(details.mandateType).to.equal(MandateType.RECURRING);
      expect(details.paymentDay).to.equal(1);
      expect(details.periodUnit).to.equal(1);
      expect(details.periodType).to.equal(PeriodType.MONTH);
      expect(details.status).to.equal(MandateStatus.PENDING);
      expect(details.version).to.equal(1);
    });

    it("should create a recurring mandate with multiple currencies", async function () {
      const currentTime = await time.latest();
      const startDate = currentTime + 86400;
      const endDate = startDate + 365 * 86400;

      const MandateFactory = await ethers.getContractFactory("DirectDebitMandate");
      mandate = await MandateFactory.deploy(
        payer.address,
        payee.address,
        MandateType.RECURRING,
        ethers.parseUnits("50", 8),
        ethers.parseUnits("75", 8),
        "USD",
        [mockUSDT, mockUSDC, mockDAI],
        startDate,
        endDate,
        15, // 15th of month
        1,
        PeriodType.MONTH,
        0,
        0,
        0,
        "ZA00TEST002",
        "MANDATE-002"
      );

      await mandate.waitForDeployment();

      const details = await mandate.getMandateDetails();
      expect(details.allowedCurrencies.length).to.equal(3);
      expect(details.allowedCurrencies[0]).to.equal(mockUSDT);
      expect(details.allowedCurrencies[1]).to.equal(mockUSDC);
      expect(details.allowedCurrencies[2]).to.equal(mockDAI);
    });

    it("should create weekly recurring mandate", async function () {
      const currentTime = await time.latest();
      const startDate = currentTime + 86400;
      const endDate = startDate + 90 * 86400;

      const MandateFactory = await ethers.getContractFactory("DirectDebitMandate");
      mandate = await MandateFactory.deploy(
        payer.address,
        payee.address,
        MandateType.RECURRING,
        ethers.parseUnits("25", 8),
        ethers.parseUnits("30", 8),
        "USD",
        [mockUSDT],
        startDate,
        endDate,
        2, // Tuesday (1=Monday, 7=Sunday)
        1, // Every week
        PeriodType.WEEK,
        0,
        0,
        0,
        "ZA00TEST003",
        "MANDATE-003"
      );

      await mandate.waitForDeployment();

      const details = await mandate.getMandateDetails();
      expect(details.periodType).to.equal(PeriodType.WEEK);
      expect(details.paymentDay).to.equal(2);
    });

    it("should create bi-weekly recurring mandate", async function () {
      const currentTime = await time.latest();
      const startDate = currentTime + 86400;
      const endDate = startDate + 180 * 86400;

      const MandateFactory = await ethers.getContractFactory("DirectDebitMandate");
      mandate = await MandateFactory.deploy(
        payer.address,
        payee.address,
        MandateType.RECURRING,
        ethers.parseUnits("200", 8),
        ethers.parseUnits("250", 8),
        "USD",
        [mockUSDT, mockUSDC],
        startDate,
        endDate,
        5, // Friday
        2, // Every 2 weeks
        PeriodType.WEEK,
        0,
        0,
        0,
        "ZA00TEST004",
        "MANDATE-004"
      );

      await mandate.waitForDeployment();

      const details = await mandate.getMandateDetails();
      expect(details.periodUnit).to.equal(2);
      expect(details.periodType).to.equal(PeriodType.WEEK);
    });

    it("should create mandate with first payment", async function () {
      const currentTime = await time.latest();
      const startDate = currentTime + 86400;
      const endDate = startDate + 365 * 86400;
      const firstPaymentDate = startDate + 3600; // 1 hour after start

      const MandateFactory = await ethers.getContractFactory("DirectDebitMandate");
      mandate = await MandateFactory.deploy(
        payer.address,
        payee.address,
        MandateType.RECURRING,
        ethers.parseUnits("100", 8),
        ethers.parseUnits("150", 8),
        "USD",
        [mockUSDT],
        startDate,
        endDate,
        1,
        1,
        PeriodType.MONTH,
        firstPaymentDate,
        ethers.parseUnits("50", 8), // First payment is different amount
        0,
        "ZA00TEST005",
        "MANDATE-005"
      );

      await mandate.waitForDeployment();

      const details = await mandate.getMandateDetails();
      expect(details.firstPaymentDate).to.equal(firstPaymentDate);
      expect(details.firstPaymentAmount).to.equal(ethers.parseUnits("50", 8));
    });
  });

  describe("Once-Off Mandate Creation", function () {
    it("should create a once-off mandate", async function () {
      const currentTime = await time.latest();
      const startDate = currentTime + 86400;
      const endDate = startDate + 30 * 86400;
      const onceOffDate = startDate + 7 * 86400;

      const MandateFactory = await ethers.getContractFactory("DirectDebitMandate");
      mandate = await MandateFactory.deploy(
        payer.address,
        payee.address,
        MandateType.ONCE_OFF,
        ethers.parseUnits("500", 8),
        ethers.parseUnits("500", 8),
        "USD",
        [mockUSDT, mockUSDC],
        startDate,
        endDate,
        0, // Not used for once-off
        0, // Not used for once-off
        PeriodType.DAY, // Not used for once-off
        0,
        0,
        onceOffDate,
        "ZA00TEST006",
        "MANDATE-006"
      );

      await mandate.waitForDeployment();

      const details = await mandate.getMandateDetails();
      expect(details.mandateType).to.equal(MandateType.ONCE_OFF);
      expect(details.onceOffPaymentDate).to.equal(onceOffDate);
    });
  });

  describe("Authorization", function () {
    beforeEach(async function () {
      const currentTime = await time.latest();
      const startDate = currentTime + 86400;
      const endDate = startDate + 365 * 86400;

      const MandateFactory = await ethers.getContractFactory("DirectDebitMandate");
      mandate = await MandateFactory.deploy(
        payer.address,
        payee.address,
        MandateType.RECURRING,
        ethers.parseUnits("100", 8),
        ethers.parseUnits("150", 8),
        "USD",
        [mockUSDT],
        startDate,
        endDate,
        1,
        1,
        PeriodType.MONTH,
        0,
        0,
        0,
        "ZA00TEST007",
        "MANDATE-007"
      );

      await mandate.waitForDeployment();
    });

    it("should authorize mandate", async function () {
      await expect(mandate.connect(payer).authorizePayer())
        .to.emit(mandate, "MandateAuthorized")
        .withArgs(payer.address, await ethers.provider.getBlockNumber() + 1);

      const details = await mandate.getMandateDetails();
      expect(details.status).to.equal(MandateStatus.ACTIVE);
      expect(details.activatedAt).to.be.greaterThan(0);
      expect(await mandate.isActive()).to.be.true;
    });

    it("should fail if non-payer tries to authorize", async function () {
      await expect(mandate.connect(otherUser).authorizePayer()).to.be.revertedWith("Mandate: Only payer");
    });

    it("should fail to authorize twice", async function () {
      await mandate.connect(payer).authorizePayer();

      await expect(mandate.connect(payer).authorizePayer()).to.be.revertedWith("Mandate: Not pending");
    });

    it("should revoke authorization", async function () {
      await mandate.connect(payer).authorizePayer();

      await expect(mandate.connect(payer).revokePayer())
        .to.emit(mandate, "MandateRevoked")
        .withArgs(payer.address, await ethers.provider.getBlockNumber() + 1);

      const details = await mandate.getMandateDetails();
      expect(details.status).to.equal(MandateStatus.CANCELLED);
      expect(await mandate.isActive()).to.be.false;
    });

    it("should allow payee to cancel mandate", async function () {
      await mandate.connect(payer).authorizePayer();

      await expect(mandate.connect(payee).cancelByPayee())
        .to.emit(mandate, "MandateCancelled")
        .withArgs(payee.address, await ethers.provider.getBlockNumber() + 1);

      const details = await mandate.getMandateDetails();
      expect(details.status).to.equal(MandateStatus.CANCELLED);
    });

    it("should fail if non-payee tries to cancel", async function () {
      await mandate.connect(payer).authorizePayer();

      await expect(mandate.connect(otherUser).cancelByPayee()).to.be.revertedWith("Mandate: Only payee");
    });
  });

  describe("Amendment and Version Tracking", function () {
    beforeEach(async function () {
      const currentTime = await time.latest();
      const startDate = currentTime + 86400;
      const endDate = startDate + 365 * 86400;

      const MandateFactory = await ethers.getContractFactory("DirectDebitMandate");
      mandate = await MandateFactory.deploy(
        payer.address,
        payee.address,
        MandateType.RECURRING,
        ethers.parseUnits("100", 8),
        ethers.parseUnits("150", 8),
        "USD",
        [mockUSDT],
        startDate,
        endDate,
        1,
        1,
        PeriodType.MONTH,
        0,
        0,
        0,
        "ZA00TEST008",
        "MANDATE-008"
      );

      await mandate.waitForDeployment();
      await mandate.connect(payer).authorizePayer();
    });

    it("should amend mandate without requiring re-authorization (minor change)", async function () {
      const details = await mandate.getMandateDetails();

      // Minor amendment: only contact email (not implemented in this version)
      // For this test, we'll amend collection amount within max
      const requiresReauth = await mandate.connect(payee).amendMandate.staticCall(
        ethers.parseUnits("120", 8), // New collection amount (within max)
        ethers.parseUnits("150", 8), // Same max
        [mockUSDT], // Same currencies
        details.endDate, // Same end date
        1, // Same payment day
        1, // Same period unit
        PeriodType.MONTH, // Same period type
        "Adjusted collection amount"
      );

      expect(requiresReauth).to.be.false;

      await mandate.connect(payee).amendMandate(
        ethers.parseUnits("120", 8),
        ethers.parseUnits("150", 8),
        [mockUSDT],
        details.endDate,
        1,
        1,
        PeriodType.MONTH,
        "Adjusted collection amount"
      );

      const updatedDetails = await mandate.getMandateDetails();
      expect(updatedDetails.collectionAmount).to.equal(ethers.parseUnits("120", 8));
      expect(updatedDetails.version).to.equal(2);
      expect(updatedDetails.status).to.equal(MandateStatus.ACTIVE);
    });

    it("should require re-authorization for major changes (max amount increase)", async function () {
      const details = await mandate.getMandateDetails();

      const requiresReauth = await mandate.connect(payee).amendMandate.staticCall(
        ethers.parseUnits("100", 8), // Same collection
        ethers.parseUnits("200", 8), // Increased max (was 150)
        [mockUSDT],
        details.endDate,
        1,
        1,
        PeriodType.MONTH,
        "Increased maximum amount"
      );

      expect(requiresReauth).to.be.true;

      await mandate.connect(payee).amendMandate(
        ethers.parseUnits("100", 8),
        ethers.parseUnits("200", 8),
        [mockUSDT],
        details.endDate,
        1,
        1,
        PeriodType.MONTH,
        "Increased maximum amount"
      );

      const updatedDetails = await mandate.getMandateDetails();
      expect(updatedDetails.maxAmount).to.equal(ethers.parseUnits("200", 8));
      expect(updatedDetails.version).to.equal(2);
      expect(updatedDetails.status).to.equal(MandateStatus.PENDING); // Requires re-auth
      expect(await mandate.isActive()).to.be.false;
    });

    it("should require re-authorization for currency changes", async function () {
      const details = await mandate.getMandateDetails();

      const requiresReauth = await mandate.connect(payee).amendMandate.staticCall(
        ethers.parseUnits("100", 8),
        ethers.parseUnits("150", 8),
        [mockUSDT, mockUSDC], // Added new currency
        details.endDate,
        1,
        1,
        PeriodType.MONTH,
        "Added USDC as payment option"
      );

      expect(requiresReauth).to.be.true;

      await mandate.connect(payee).amendMandate(
        ethers.parseUnits("100", 8),
        ethers.parseUnits("150", 8),
        [mockUSDT, mockUSDC],
        details.endDate,
        1,
        1,
        PeriodType.MONTH,
        "Added USDC as payment option"
      );

      const updatedDetails = await mandate.getMandateDetails();
      expect(updatedDetails.allowedCurrencies.length).to.equal(2);
      expect(updatedDetails.status).to.equal(MandateStatus.PENDING);
    });

    it("should track version history", async function () {
      const details = await mandate.getMandateDetails();

      // First amendment
      await mandate.connect(payee).amendMandate(
        ethers.parseUnits("120", 8),
        ethers.parseUnits("150", 8),
        [mockUSDT],
        details.endDate,
        1,
        1,
        PeriodType.MONTH,
        "First amendment"
      );

      // Second amendment
      await mandate.connect(payee).amendMandate(
        ethers.parseUnits("130", 8),
        ethers.parseUnits("150", 8),
        [mockUSDT],
        details.endDate,
        1,
        1,
        PeriodType.MONTH,
        "Second amendment"
      );

      const mandateRef = await mandate.mandateReference();
      const history = await mandate.getMandateHistory(mandateRef);

      expect(history.length).to.equal(2);
      expect(history[0].version).to.equal(2);
      expect(history[0].colleTWHICHonAmount).to.equal(ethers.parseUnits("120", 8));
      expect(history[1].version).to.equal(3);
      expect(history[1].collectionAmount).to.equal(ethers.parseUnits("130", 8));
    });

    it("should fail if non-payee tries to amend", async function () {
      const details = await mandate.getMandateDetails();

      await expect(
        mandate.connect(otherUser).amendMandate(
          ethers.parseUnits("120", 8),
          ethers.parseUnits("150", 8),
          [mockUSDT],
          details.endDate,
          1,
          1,
          PeriodType.MONTH,
          "Unauthorized amendment"
        )
      ).to.be.revertedWith("Mandate: Only payee");
    });

    it("should re-authorize after major amendment", async function () {
      const details = await mandate.getMandateDetails();

      // Make major amendment
      await mandate.connect(payee).amendMandate(
        ethers.parseUnits("100", 8),
        ethers.parseUnits("200", 8),
        [mockUSDT],
        details.endDate,
        1,
        1,
        PeriodType.MONTH,
        "Increased max amount"
      );

      // Status should be PENDING
      expect(await mandate.isActive()).to.be.false;

      // Payer re-authorizes
      await mandate.connect(payer).authorizePayer();

      // Status should be ACTIVE again
      expect(await mandate.isActive()).to.be.true;
      const updatedDetails = await mandate.getMandateDetails();
      expect(updatedDetails.status).to.equal(MandateStatus.ACTIVE);
    });
  });

  describe("Payment Validation", function () {
    beforeEach(async function () {
      const currentTime = await time.latest();
      const startDate = currentTime + 86400;
      const endDate = startDate + 365 * 86400;

      const MandateFactory = await ethers.getContractFactory("DirectDebitMandate");
      mandate = await MandateFactory.deploy(
        payer.address,
        payee.address,
        MandateType.RECURRING,
        ethers.parseUnits("100", 8),
        ethers.parseUnits("150", 8),
        "USD",
        [mockUSDT, mockUSDC],
        startDate,
        endDate,
        1,
        1,
        PeriodType.MONTH,
        0,
        0,
        0,
        "ZA00TEST009",
        "MANDATE-009"
      );

      await mandate.waitForDeployment();
      await mandate.connect(payer).authorizePayer();
    });

    it("should validate payment within max amount", async function () {
      const paymentAmount = ethers.parseUnits("120", 8); // Within max

      const isValid = await mandate.validatePayment(paymentAmount);
      expect(isValid).to.be.true;
    });

    it("should reject payment exceeding max amount", async function () {
      const paymentAmount = ethers.parseUnits("160", 8); // Exceeds max

      const isValid = await mandate.validatePayment(paymentAmount);
      expect(isValid).to.be.false;
    });

    it("should reject payment when mandate not active", async function () {
      await mandate.connect(payer).revokePayer();

      const paymentAmount = ethers.parseUnits("100", 8);
      const isValid = await mandate.validatePayment(paymentAmount);
      expect(isValid).to.be.false;
    });

    it("should get allowed currencies", async function () {
      const currencies = await mandate.getAllowedCurrencies();
      expect(currencies.length).to.equal(2);
      expect(currencies[0]).to.equal(mockUSDT);
      expect(currencies[1]).to.equal(mockUSDC);
    });
  });

  describe("Date Validation", function () {
    beforeEach(async function () {
      const currentTime = await time.latest();
      const startDate = currentTime + 86400;
      const endDate = startDate + 365 * 86400;

      const MandateFactory = await ethers.getContractFactory("DirectDebitMandate");
      mandate = await MandateFactory.deploy(
        payer.address,
        payee.address,
        MandateType.RECURRING,
        ethers.parseUnits("100", 8),
        ethers.parseUnits("150", 8),
        "USD",
        [mockUSDT],
        startDate,
        endDate,
        1,
        1,
        PeriodType.MONTH,
        0,
        0,
        0,
        "ZA00TEST010",
        "MANDATE-010"
      );

      await mandate.waitForDeployment();
      await mandate.connect(payer).authorizePayer();
    });

    it("should validate action date within mandate period", async function () {
      const details = await mandate.getMandateDetails();
      const actionDate = details.startDate + 30n * 86400n; // 30 days after start

      const isValid = await mandate.isValidActionDate(actionDate);
      expect(isValid).to.be.true;
    });

    it("should reject action date before start", async function () {
      const details = await mandate.getMandateDetails();
      const actionDate = details.startDate - 86400n; // 1 day before start

      const isValid = await mandate.isValidActionDate(actionDate);
      expect(isValid).to.be.false;
    });

    it("should reject action date after end", async function () {
      const details = await mandate.getMandateDetails();
      const actionDate = details.endDate + 86400n; // 1 day after end

      const isValid = await mandate.isValidActionDate(actionDate);
      expect(isValid).to.be.false;
    });
  });

  describe("Edge Cases", function () {
    it("should handle mandate with far future dates", async function () {
      const currentTime = await time.latest();
      const startDate = currentTime + 365 * 86400; // 1 year from now
      const endDate = startDate + 10 * 365 * 86400; // 10 years later

      const MandateFactory = await ethers.getContractFactory("DirectDebitMandate");
      mandate = await MandateFactory.deploy(
        payer.address,
        payee.address,
        MandateType.RECURRING,
        ethers.parseUnits("100", 8),
        ethers.parseUnits("150", 8),
        "USD",
        [mockUSDT],
        startDate,
        endDate,
        1,
        1,
        PeriodType.MONTH,
        0,
        0,
        0,
        "ZA00TEST011",
        "MANDATE-011"
      );

      await mandate.waitForDeployment();

      const details = await mandate.getMandateDetails();
      expect(details.startDate).to.equal(startDate);
      expect(details.endDate).to.equal(endDate);
    });

    it("should handle very small payment amounts", async function () {
      const currentTime = await time.latest();
      const startDate = currentTime + 86400;
      const endDate = startDate + 365 * 86400;

      const MandateFactory = await ethers.getContractFactory("DirectDebitMandate");
      mandate = await MandateFactory.deploy(
        payer.address,
        payee.address,
        MandateType.RECURRING,
        ethers.parseUnits("0.01", 8), // 1 cent
        ethers.parseUnits("0.05", 8), // 5 cents max
        "USD",
        [mockUSDT],
        startDate,
        endDate,
        1,
        1,
        PeriodType.MONTH,
        0,
        0,
        0,
        "ZA00TEST012",
        "MANDATE-012"
      );

      await mandate.waitForDeployment();

      const details = await mandate.getMandateDetails();
      expect(details.collectionAmount).to.equal(ethers.parseUnits("0.01", 8));
    });

    it("should handle very large payment amounts", async function () {
      const currentTime = await time.latest();
      const startDate = currentTime + 86400;
      const endDate = startDate + 365 * 86400;

      const MandateFactory = await ethers.getContractFactory("DirectDebitMandate");
      mandate = await MandateFactory.deploy(
        payer.address,
        payee.address,
        MandateType.RECURRING,
        ethers.parseUnits("1000000", 8), // 1 million
        ethers.parseUnits("2000000", 8), // 2 million max
        "USD",
        [mockUSDT],
        startDate,
        endDate,
        1,
        1,
        PeriodType.MONTH,
        0,
        0,
        0,
        "ZA00TEST013",
        "MANDATE-013"
      );

      await mandate.waitForDeployment();

      const details = await mandate.getMandateDetails();
      expect(details.collectionAmount).to.equal(ethers.parseUnits("1000000", 8));
    });
  });
});
