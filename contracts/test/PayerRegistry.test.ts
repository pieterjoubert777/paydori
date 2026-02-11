import { expect } from "chai";
import { ethers } from "hardhat";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import { PayerRegistry, MockERC20 } from "../typechain-types";

describe("PayerRegistry", function () {
  let payerRegistry: PayerRegistry;
  let admin: SignerWithAddress;
  let verifier: SignerWithAddress;
  let payer1: SignerWithAddress;
  let payer2: SignerWithAddress;
  let businessPayer: SignerWithAddress;
  let paymentProcessor: SignerWithAddress;
  let otherUser: SignerWithAddress;

  let mockUSDT: MockERC20;
  let mockUSDC: MockERC20;
  let mockDAI: MockERC20;

  const PayerType = { INDIVIDUAL: 0, BUSINESS: 1 };
  const VerificationStatus = {
    UNVERIFIED: 0,
    PENDING: 1,
    VERIFIED: 2,
    REJECTED: 3,
    SUSPENDED: 4
  };

  beforeEach(async function () {
    [admin, verifier, payer1, payer2, businessPayer, paymentProcessor, otherUser] =
      await ethers.getSigners();

    const PayerRegistryFactory = await ethers.getContractFactory("PayerRegistry");
    payerRegistry = await PayerRegistryFactory.deploy();
    await payerRegistry.waitForDeployment();

    const VERIFIER_ROLE = await payerRegistry.VERIFIER_ROLE();
    await payerRegistry.grantRole(VERIFIER_ROLE, verifier.address);

    const PAYMENT_PROCESSOR_ROLE = await payerRegistry.PAYMENT_PROCESSOR_ROLE();
    await payerRegistry.grantRole(PAYMENT_PROCESSOR_ROLE, paymentProcessor.address);

    const MockERC20Factory = await ethers.getContractFactory("MockERC20");
    mockUSDT = await MockERC20Factory.deploy("Tether USD", "USDT", 6);
    await mockUSDT.waitForDeployment();
    mockUSDC = await MockERC20Factory.deploy("USD Coin", "USDC", 6);
    await mockUSDC.waitForDeployment();
    mockDAI = await MockERC20Factory.deploy("Dai Stablecoin", "DAI", 18);
    await mockDAI.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should set correct admin role", async function () {
      const DEFAULT_ADMIN_ROLE = await payerRegistry.DEFAULT_ADMIN_ROLE();
      expect(await payerRegistry.hasRole(DEFAULT_ADMIN_ROLE, admin.address)).to.be.true;
    });

    it("Should initialize with zero payers", async function () {
      expect(await payerRegistry.getPayerCount()).to.equal(0);
    });
  });

  describe("Individual Payer Registration", function () {
    it("Should register an individual payer", async function () {
      const name = "John Smith";
      const email = "john@example.com";
      const phone = "+1234567890";
      const preferredCurrencies = [await mockUSDT.getAddress()];
      const defaultLimit = ethers.parseUnits("5000", 8);

      await payerRegistry.connect(payer1).registerPayer(
        name,
        email,
        phone,
        preferredCurrencies,
        defaultLimit
      );

      expect(await payerRegistry.isRegisteredPayer(payer1.address)).to.be.true;
      expect(await payerRegistry.getPayerCount()).to.equal(1);

      const details = await payerRegistry.getPayerDetails(payer1.address);
      expect(details.name).to.equal(name);
      expect(details.email).to.equal(email);
      expect(details.payerType).to.equal(PayerType.INDIVIDUAL);
      expect(details.isActive).to.be.true;
    });

    it("Should fail if name is empty", async function () {
      await expect(
        payerRegistry.connect(payer1).registerPayer(
          "",
          "email@test.com",
          "",
          [await mockUSDT.getAddress()],
          ethers.parseUnits("5000", 8)
        )
      ).to.be.revertedWithCustomError(payerRegistry, "EmptyName");
    });

    it("Should fail if already registered", async function () {
      const name = "John Smith";
      const email = "john@example.com";

      await payerRegistry.connect(payer1).registerPayer(
        name,
        email,
        "",
        [await mockUSDT.getAddress()],
        ethers.parseUnits("5000", 8)
      );

      await expect(
        payerRegistry.connect(payer1).registerPayer(
          name,
          email,
          "",
          [await mockUSDT.getAddress()],
          ethers.parseUnits("5000", 8)
        )
      ).to.be.revertedWithCustomError(payerRegistry, "AlreadyRegistered");
    });
  });

  describe("Business Payer Registration", function () {
    it("Should register a business payer", async function () {
      const businessName = "Acme Corporation";
      const email = "finance@acme.com";
      const businessNumber = "123456789";
      const taxId = "987654321";

      await payerRegistry.connect(businessPayer).registerBusinessPayer(
        businessName,
        email,
        "",
        businessNumber,
        taxId,
        [await mockUSDT.getAddress()],
        ethers.parseUnits("50000", 8)
      );

      expect(await payerRegistry.isRegisteredPayer(businessPayer.address)).to.be.true;

      const details = await payerRegistry.getPayerDetails(businessPayer.address);
      expect(details.name).to.equal(businessName);
      expect(details.payerType).to.equal(PayerType.BUSINESS);
      expect(details.businessNumber).to.equal(businessNumber);
      expect(details.taxId).to.equal(taxId);
    });
  });

  describe("Verification", function () {
    beforeEach(async function () {
      await payerRegistry.connect(payer1).registerPayer(
        "John Smith",
        "john@example.com",
        "",
        [await mockUSDT.getAddress()],
        ethers.parseUnits("5000", 8)
      );
    });

    it("Should verify a payer", async function () {
      const kycHash = ethers.keccak256(ethers.toUtf8Bytes("kyc-data"));

      await payerRegistry.connect(verifier).verifyPayer(payer1.address, kycHash);

      expect(await payerRegistry.isVerifiedPayer(payer1.address)).to.be.true;

      const details = await payerRegistry.getPayerDetails(payer1.address);
      expect(details.status).to.equal(VerificationStatus.VERIFIED);
      expect(details.kycDataHash).to.equal(kycHash);
    });

    it("Should reject a payer", async function () {
      await payerRegistry.connect(verifier).rejectPayer(payer1.address, "Invalid documents");

      const details = await payerRegistry.getPayerDetails(payer1.address);
      expect(details.status).to.equal(VerificationStatus.REJECTED);
      expect(await payerRegistry.isVerifiedPayer(payer1.address)).to.be.false;
    });

    it("Should suspend a payer", async function () {
      await payerRegistry.connect(admin).suspendPayer(payer1.address, "Suspicious activity");

      const details = await payerRegistry.getPayerDetails(payer1.address);
      expect(details.status).to.equal(VerificationStatus.SUSPENDED);
      expect(details.isActive).to.be.false;
    });
  });

  describe("Spending Limits", function () {
    beforeEach(async function () {
      await payerRegistry.connect(payer1).registerPayer(
        "John Smith",
        "john@example.com",
        "",
        [await mockUSDT.getAddress()],
        ethers.parseUnits("5000", 8)
      );
    });

    it("Should set spending limits", async function () {
      const dailyLimit = ethers.parseUnits("500", 6);
      const monthlyLimit = ethers.parseUnits("5000", 6);
      const totalLimit = ethers.parseUnits("50000", 6);

      await payerRegistry.connect(payer1).setSpendingLimit(
        await mockUSDT.getAddress(),
        dailyLimit,
        monthlyLimit,
        totalLimit
      );

      const limit = await payerRegistry.getSpendingLimit(
        payer1.address,
        await mockUSDT.getAddress()
      );

      expect(limit.dailyLimit).to.equal(dailyLimit);
      expect(limit.monthlyLimit).to.equal(monthlyLimit);
      expect(limit.totalLimit).to.equal(totalLimit);
    });

    it("Should fail if daily limit is zero", async function () {
      await expect(
        payerRegistry.connect(payer1).setSpendingLimit(
          await mockUSDT.getAddress(),
          0,
          ethers.parseUnits("5000", 6),
          ethers.parseUnits("50000", 6)
        )
      ).to.be.revertedWithCustomError(payerRegistry, "InvalidLimit");
    });

    it("Should fail if daily exceeds monthly limit", async function () {
      await expect(
        payerRegistry.connect(payer1).setSpendingLimit(
          await mockUSDT.getAddress(),
          ethers.parseUnits("6000", 6),
          ethers.parseUnits("5000", 6),
          ethers.parseUnits("50000", 6)
        )
      ).to.be.revertedWithCustomError(payerRegistry, "InvalidLimit");
    });
  });

  describe("Payment Recording", function () {
    beforeEach(async function () {
      await payerRegistry.connect(payer1).registerPayer(
        "John Smith",
        "john@example.com",
        "",
        [await mockUSDT.getAddress()],
        ethers.parseUnits("5000", 8)
      );

      await payerRegistry.connect(payer1).setSpendingLimit(
        await mockUSDT.getAddress(),
        ethers.parseUnits("500", 6),
        ethers.parseUnits("5000", 6),
        ethers.parseUnits("50000", 6)
      );
    });

    it("Should record a payment", async function () {
      const amount = ethers.parseUnits("100", 6);

      await payerRegistry.connect(paymentProcessor).recordPayment(
        payer1.address,
        await mockUSDT.getAddress(),
        amount
      );

      const limit = await payerRegistry.getSpendingLimit(
        payer1.address,
        await mockUSDT.getAddress()
      );

      expect(limit.dailySpent).to.equal(amount);
      expect(limit.monthlySpent).to.equal(amount);
      expect(limit.totalSpent).to.equal(amount);
    });

    it("Should fail if daily limit exceeded", async function () {
      const amount = ethers.parseUnits("600", 6);

      await expect(
        payerRegistry.connect(paymentProcessor).recordPayment(
          payer1.address,
          await mockUSDT.getAddress(),
          amount
        )
      ).to.be.revertedWithCustomError(payerRegistry, "SpendingLimitExceeded");
    });

    it("Should only allow payment processor to record", async function () {
      const amount = ethers.parseUnits("100", 6);

      await expect(
        payerRegistry.connect(otherUser).recordPayment(
          payer1.address,
          await mockUSDT.getAddress(),
          amount
        )
      ).to.be.reverted;
    });
  });

  describe("Update Functions", function () {
    beforeEach(async function () {
      await payerRegistry.connect(payer1).registerPayer(
        "John Smith",
        "john@example.com",
        "+123",
        [await mockUSDT.getAddress()],
        ethers.parseUnits("5000", 8)
      );
    });

    it("Should update email", async function () {
      const newEmail = "newemail@example.com";

      await payerRegistry.connect(payer1).updateEmail(newEmail);

      const details = await payerRegistry.getPayerDetails(payer1.address);
      expect(details.email).to.equal(newEmail);
    });

    it("Should update phone number", async function () {
      const newPhone = "+9876543210";

      await payerRegistry.connect(payer1).updatePhoneNumber(newPhone);

      const details = await payerRegistry.getPayerDetails(payer1.address);
      expect(details.phoneNumber).to.equal(newPhone);
    });

    it("Should update preferred currencies", async function () {
      const newCurrencies = [await mockUSDC.getAddress(), await mockDAI.getAddress()];

      await payerRegistry.connect(payer1).updatePreferredCurrencies(newCurrencies);

      const details = await payerRegistry.getPayerDetails(payer1.address);
      expect(details.preferredCurrencies).to.deep.equal(newCurrencies);
    });

    it("Should deactivate payer (admin only)", async function () {
      await payerRegistry.connect(admin).deactivatePayer(payer1.address, "Fraud");

      const details = await payerRegistry.getPayerDetails(payer1.address);
      expect(details.isActive).to.be.false;
      expect(await payerRegistry.isActivePayer(payer1.address)).to.be.false;
    });

    it("Should reactivate payer (admin only)", async function () {
      await payerRegistry.connect(admin).deactivatePayer(payer1.address, "Test");
      await payerRegistry.connect(admin).reactivatePayer(payer1.address);

      const details = await payerRegistry.getPayerDetails(payer1.address);
      expect(details.isActive).to.be.true;
      expect(await payerRegistry.isActivePayer(payer1.address)).to.be.true;
    });
  });

  describe("View Functions", function () {
    beforeEach(async function () {
      await payerRegistry.connect(payer1).registerPayer(
        "John Smith",
        "john@example.com",
        "",
        [await mockUSDT.getAddress()],
        ethers.parseUnits("5000", 8)
      );
    });

    it("Should check if payer is registered", async function () {
      expect(await payerRegistry.isRegisteredPayer(payer1.address)).to.be.true;
      expect(await payerRegistry.isRegisteredPayer(otherUser.address)).to.be.false;
    });

    it("Should check if payer is verified", async function () {
      expect(await payerRegistry.isVerifiedPayer(payer1.address)).to.be.false;

      await payerRegistry.connect(verifier).verifyPayer(
        payer1.address,
        ethers.keccak256(ethers.toUtf8Bytes("kyc"))
      );

      expect(await payerRegistry.isVerifiedPayer(payer1.address)).to.be.true;
    });

    it("Should get payer by index", async function () {
      await payerRegistry.connect(payer2).registerPayer(
        "Alice",
        "alice@example.com",
        "",
        [await mockUSDC.getAddress()],
        ethers.parseUnits("3000", 8)
      );

      expect(await payerRegistry.getPayerByIndex(0)).to.equal(payer1.address);
      expect(await payerRegistry.getPayerByIndex(1)).to.equal(payer2.address);
    });

    it("Should return correct payer count", async function () {
      expect(await payerRegistry.getPayerCount()).to.equal(1);

      await payerRegistry.connect(payer2).registerPayer(
        "Alice",
        "alice@example.com",
        "",
        [await mockUSDC.getAddress()],
        ethers.parseUnits("3000", 8)
      );

      expect(await payerRegistry.getPayerCount()).to.equal(2);
    });
  });
});
