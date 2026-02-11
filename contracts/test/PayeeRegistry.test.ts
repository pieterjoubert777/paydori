import { expect } from "chai";
import { ethers } from "hardhat";
import { PayeeRegistry } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("PayeeRegistry", function () {
  let payeeRegistry: PayeeRegistry;
  let admin: SignerWithAddress;
  let verifier: SignerWithAddress;
  let payee1: SignerWithAddress;
  let payee2: SignerWithAddress;
  let user: SignerWithAddress;

  let mockUSDT: string;
  let mockUSDC: string;
  let mockDAI: string;

  beforeEach(async function () {
    // Get signers
    [admin, verifier, payee1, payee2, user] = await ethers.getSigners();

    // Mock token addresses (using actual addresses for testing)
    mockUSDT = "0x1111111111111111111111111111111111111111";
    mockUSDC = "0x2222222222222222222222222222222222222222";
    mockDAI = "0x3333333333333333333333333333333333333333";

    // Deploy PayeeRegistry
    const PayeeRegistryFactory = await ethers.getContractFactory("PayeeRegistry");
    payeeRegistry = await PayeeRegistryFactory.deploy();
    await payeeRegistry.waitForDeployment();

    // Grant verifier role to verifier account
    const VERIFIER_ROLE = await payeeRegistry.VERIFIER_ROLE();
    await payeeRegistry.grantRole(VERIFIER_ROLE, verifier.address);
  });

  describe("Deployment", function () {
    it("should set deployer as admin", async function () {
      const DEFAULT_ADMIN_ROLE = await payeeRegistry.DEFAULT_ADMIN_ROLE();
      expect(await payeeRegistry.hasRole(DEFAULT_ADMIN_ROLE, admin.address)).to.be.true;
    });

    it("should set deployer as verifier", async function () {
      const VERIFIER_ROLE = await payeeRegistry.VERIFIER_ROLE();
      expect(await payeeRegistry.hasRole(VERIFIER_ROLE, admin.address)).to.be.true;
    });
  });

  describe("Payee Registration", function () {
    it("should register a new payee with single currency", async function () {
      await expect(
        payeeRegistry.connect(payee1).registerPayee(
          "Test Business Ltd",
          "12345678",
          "ZA00TEST001",
          "test@business.com",
          [mockUSDT]
        )
      )
        .to.emit(payeeRegistry, "PayeeRegistered")
        .withArgs(payee1.address, "Test Business Ltd", "12345678", 1, await ethers.provider.getBlockNumber() + 1);

      const details = await payeeRegistry.getPayeeDetails(payee1.address);
      expect(details.legalName).to.equal("Test Business Ltd");
      expect(details.businessNumber).to.equal("12345678");
      expect(details.creditorSchemeId).to.equal("ZA00TEST001");
      expect(details.contactEmail).to.equal("test@business.com");
      expect(details.acceptedCurrencies.length).to.equal(1);
      expect(details.acceptedCurrencies[0]).to.equal(mockUSDT);
      expect(details.isVerified).to.be.false;
      expect(details.isActive).to.be.true;
    });

    it("should register a payee with multiple currencies", async function () {
      await payeeRegistry.connect(payee1).registerPayee(
        "Multi Currency Business",
        "87654321",
        "ZA00TEST002",
        "multi@business.com",
        [mockUSDT, mockUSDC, mockDAI]
      );

      const details = await payeeRegistry.getPayeeDetails(payee1.address);
      expect(details.acceptedCurrencies.length).to.equal(3);
      expect(details.acceptedCurrencies[0]).to.equal(mockUSDT);
      expect(details.acceptedCurrencies[1]).to.equal(mockUSDC);
      expect(details.acceptedCurrencies[2]).to.equal(mockDAI);

      // Check currency mappings
      expect(await payeeRegistry.acceptsCurrency(payee1.address, mockUSDT)).to.be.true;
      expect(await payeeRegistry.acceptsCurrency(payee1.address, mockUSDC)).to.be.true;
      expect(await payeeRegistry.acceptsCurrency(payee1.address, mockDAI)).to.be.true;
    });

    it("should fail if legal name is empty", async function () {
      await expect(
        payeeRegistry.connect(payee1).registerPayee("", "12345678", "ZA00TEST001", "test@business.com", [mockUSDT])
      ).to.be.revertedWith("PayeeRegistry: Legal name required");
    });

    it("should fail if business number is empty", async function () {
      await expect(
        payeeRegistry.connect(payee1).registerPayee("Test Business", "", "ZA00TEST001", "test@business.com", [mockUSDT])
      ).to.be.revertedWith("PayeeRegistry: Business number required");
    });

    it("should fail if email is empty", async function () {
      await expect(
        payeeRegistry.connect(payee1).registerPayee("Test Business", "12345678", "ZA00TEST001", "", [mockUSDT])
      ).to.be.revertedWith("PayeeRegistry: Email required");
    });

    it("should fail if no currencies provided", async function () {
      await expect(
        payeeRegistry.connect(payee1).registerPayee("Test Business", "12345678", "ZA00TEST001", "test@business.com", [])
      ).to.be.revertedWith("PayeeRegistry: At least one currency required");
    });

    it("should fail if already registered", async function () {
      await payeeRegistry
        .connect(payee1)
        .registerPayee("Test Business", "12345678", "ZA00TEST001", "test@business.com", [mockUSDT]);

      await expect(
        payeeRegistry
          .connect(payee1)
          .registerPayee("Another Business", "11111111", "ZA00TEST002", "another@business.com", [mockUSDC])
      ).to.be.revertedWith("PayeeRegistry: Already registered");
    });

    it("should fail if currency is zero address", async function () {
      await expect(
        payeeRegistry
          .connect(payee1)
          .registerPayee("Test Business", "12345678", "ZA00TEST001", "test@business.com", [
            ethers.ZeroAddress,
          ])
      ).to.be.revertedWith("PayeeRegistry: Invalid currency");
    });

    it("should fail if duplicate currencies provided", async function () {
      await expect(
        payeeRegistry
          .connect(payee1)
          .registerPayee("Test Business", "12345678", "ZA00TEST001", "test@business.com", [mockUSDT, mockUSDT])
      ).to.be.revertedWith("PayeeRegistry: Duplicate currency");
    });

    it("should track all payees", async function () {
      await payeeRegistry
        .connect(payee1)
        .registerPayee("Business 1", "11111111", "ZA00TEST001", "test1@business.com", [mockUSDT]);
      await payeeRegistry
        .connect(payee2)
        .registerPayee("Business 2", "22222222", "ZA00TEST002", "test2@business.com", [mockUSDC]);

      expect(await payeeRegistry.getAllPayeesCount()).to.equal(2);

      const allPayees = await payeeRegistry.getAllPayees(0, 10);
      expect(allPayees.length).to.equal(2);
      expect(allPayees[0]).to.equal(payee1.address);
      expect(allPayees[1]).to.equal(payee2.address);
    });
  });

  describe("Verification", function () {
    beforeEach(async function () {
      await payeeRegistry
        .connect(payee1)
        .registerPayee("Test Business", "12345678", "ZA00TEST001", "test@business.com", [mockUSDT]);
    });

    it("should verify a registered payee", async function () {
      await expect(payeeRegistry.connect(verifier).verifyPayee(payee1.address))
        .to.emit(payeeRegistry, "PayeeVerified")
        .withArgs(payee1.address, verifier.address, await ethers.provider.getBlockNumber() + 1);

      const details = await payeeRegistry.getPayeeDetails(payee1.address);
      expect(details.isVerified).to.be.true;
      expect(details.verifiedAt).to.be.greaterThan(0);

      expect(await payeeRegistry.isVerifiedPayee(payee1.address)).to.be.true;
    });

    it("should fail if non-verifier tries to verify", async function () {
      await expect(payeeRegistry.connect(user).verifyPayee(payee1.address)).to.be.reverted;
    });

    it("should fail if payee not registered", async function () {
      await expect(payeeRegistry.connect(verifier).verifyPayee(user.address)).to.be.revertedWith(
        "PayeeRegistry: Not registered"
      );
    });

    it("should fail if already verified", async function () {
      await payeeRegistry.connect(verifier).verifyPayee(payee1.address);

      await expect(payeeRegistry.connect(verifier).verifyPayee(payee1.address)).to.be.revertedWith(
        "PayeeRegistry: Already verified"
      );
    });
  });

  describe("Revocation", function () {
    beforeEach(async function () {
      await payeeRegistry
        .connect(payee1)
        .registerPayee("Test Business", "12345678", "ZA00TEST001", "test@business.com", [mockUSDT]);
      await payeeRegistry.connect(verifier).verifyPayee(payee1.address);
    });

    it("should revoke verification", async function () {
      await expect(payeeRegistry.connect(verifier).revokePayee(payee1.address))
        .to.emit(payeeRegistry, "PayeeRevoked")
        .withArgs(payee1.address, verifier.address, await ethers.provider.getBlockNumber() + 1);

      const details = await payeeRegistry.getPayeeDetails(payee1.address);
      expect(details.isVerified).to.be.false;
      expect(details.verifiedAt).to.equal(0);
    });

    it("should fail if non-verifier tries to revoke", async function () {
      await expect(payeeRegistry.connect(user).revokePayee(payee1.address)).to.be.reverted;
    });

    it("should fail if payee not verified", async function () {
      await payeeRegistry
        .connect(payee2)
        .registerPayee("Business 2", "22222222", "ZA00TEST002", "test2@business.com", [mockUSDC]);

      await expect(payeeRegistry.connect(verifier).revokePayee(payee2.address)).to.be.revertedWith(
        "PayeeRegistry: Not verified"
      );
    });
  });

  describe("Currency Management", function () {
    beforeEach(async function () {
      await payeeRegistry
        .connect(payee1)
        .registerPayee("Test Business", "12345678", "ZA00TEST001", "test@business.com", [mockUSDT]);
    });

    it("should add a new accepted currency", async function () {
      await expect(payeeRegistry.connect(payee1).addAcceptedCurrency(mockUSDC))
        .to.emit(payeeRegistry, "CurrencyAdded")
        .withArgs(payee1.address, mockUSDC, await ethers.provider.getBlockNumber() + 1);

      const currencies = await payeeRegistry.getAcceptedCurrencies(payee1.address);
      expect(currencies.length).to.equal(2);
      expect(currencies[1]).to.equal(mockUSDC);
      expect(await payeeRegistry.acceptsCurrency(payee1.address, mockUSDC)).to.be.true;
    });

    it("should fail to add zero address currency", async function () {
      await expect(payeeRegistry.connect(payee1).addAcceptedCurrency(ethers.ZeroAddress)).to.be.revertedWith(
        "PayeeRegistry: Invalid currency"
      );
    });

    it("should fail to add duplicate currency", async function () {
      await expect(payeeRegistry.connect(payee1).addAcceptedCurrency(mockUSDT)).to.be.revertedWith(
        "PayeeRegistry: Already accepted"
      );
    });

    it("should fail if not registered", async function () {
      await expect(payeeRegistry.connect(user).addAcceptedCurrency(mockUSDC)).to.be.revertedWith(
        "PayeeRegistry: Not registered"
      );
    });

    it("should remove an accepted currency", async function () {
      await payeeRegistry.connect(payee1).addAcceptedCurrency(mockUSDC);

      await expect(payeeRegistry.connect(payee1).removeAcceptedCurrency(mockUSDC))
        .to.emit(payeeRegistry, "CurrencyRemoved")
        .withArgs(payee1.address, mockUSDC, await ethers.provider.getBlockNumber() + 1);

      expect(await payeeRegistry.acceptsCurrency(payee1.address, mockUSDC)).to.be.false;
      const currencies = await payeeRegistry.getAcceptedCurrencies(payee1.address);
      expect(currencies.length).to.equal(1);
      expect(currencies[0]).to.equal(mockUSDT);
    });

    it("should fail to remove if not accepted", async function () {
      await expect(payeeRegistry.connect(payee1).removeAcceptedCurrency(mockUSDC)).to.be.revertedWith(
        "PayeeRegistry: Not accepted"
      );
    });

    it("should fail to remove last currency", async function () {
      await expect(payeeRegistry.connect(payee1).removeAcceptedCurrency(mockUSDT)).to.be.revertedWith(
        "PayeeRegistry: Need at least one currency"
      );
    });

    it("should batch add multiple currencies", async function () {
      await payeeRegistry.connect(payee1).batchAddCurrencies([mockUSDC, mockDAI]);

      const currencies = await payeeRegistry.getAcceptedCurrencies(payee1.address);
      expect(currencies.length).to.equal(3);
      expect(await payeeRegistry.acceptsCurrency(payee1.address, mockUSDC)).to.be.true;
      expect(await payeeRegistry.acceptsCurrency(payee1.address, mockDAI)).to.be.true;
    });

    it("should skip duplicates in batch add", async function () {
      await payeeRegistry.connect(payee1).batchAddCurrencies([mockUSDT, mockUSDC]);

      const currencies = await payeeRegistry.getAcceptedCurrencies(payee1.address);
      expect(currencies.length).to.equal(2);
    });

    it("should fail batch add with empty array", async function () {
      await expect(payeeRegistry.connect(payee1).batchAddCurrencies([])).to.be.revertedWith(
        "PayeeRegistry: Empty array"
      );
    });
  });

  describe("Status Management", function () {
    beforeEach(async function () {
      await payeeRegistry
        .connect(payee1)
        .registerPayee("Test Business", "12345678", "ZA00TEST001", "test@business.com", [mockUSDT]);
    });

    it("should deactivate a payee", async function () {
      await expect(payeeRegistry.connect(admin).deactivatePayee(payee1.address))
        .to.emit(payeeRegistry, "PayeeDeactivated")
        .withArgs(payee1.address, admin.address, await ethers.provider.getBlockNumber() + 1);

      const details = await payeeRegistry.getPayeeDetails(payee1.address);
      expect(details.isActive).to.be.false;
      expect(await payeeRegistry.isActivePayee(payee1.address)).to.be.false;
    });

    it("should reactivate a payee", async function () {
      await payeeRegistry.connect(admin).deactivatePayee(payee1.address);

      await expect(payeeRegistry.connect(admin).reactivatePayee(payee1.address))
        .to.emit(payeeRegistry, "PayeeReactivated")
        .withArgs(payee1.address, admin.address, await ethers.provider.getBlockNumber() + 1);

      const details = await payeeRegistry.getPayeeDetails(payee1.address);
      expect(details.isActive).to.be.true;
    });

    it("should fail to deactivate if not admin", async function () {
      await expect(payeeRegistry.connect(user).deactivatePayee(payee1.address)).to.be.reverted;
    });

    it("should fail to deactivate if already inactive", async function () {
      await payeeRegistry.connect(admin).deactivatePayee(payee1.address);

      await expect(payeeRegistry.connect(admin).deactivatePayee(payee1.address)).to.be.revertedWith(
        "PayeeRegistry: Already inactive"
      );
    });

    it("should prevent currency operations when inactive", async function () {
      await payeeRegistry.connect(admin).deactivatePayee(payee1.address);

      await expect(payeeRegistry.connect(payee1).addAcceptedCurrency(mockUSDC)).to.be.revertedWith(
        "PayeeRegistry: Not active"
      );
    });
  });

  describe("Profile Updates", function () {
    beforeEach(async function () {
      await payeeRegistry
        .connect(payee1)
        .registerPayee("Test Business", "12345678", "ZA00TEST001", "test@business.com", [mockUSDT]);
    });

    it("should update contact email", async function () {
      await expect(payeeRegistry.connect(payee1).updateContactEmail("newemail@business.com"))
        .to.emit(payeeRegistry, "PayeeDetailsUpdated")
        .withArgs(payee1.address, "contactEmail", await ethers.provider.getBlockNumber() + 1);

      const details = await payeeRegistry.getPayeeDetails(payee1.address);
      expect(details.contactEmail).to.equal("newemail@business.com");
    });

    it("should update legal name", async function () {
      await expect(payeeRegistry.connect(payee1).updateLegalName("New Business Name Ltd"))
        .to.emit(payeeRegistry, "PayeeDetailsUpdated")
        .withArgs(payee1.address, "legalName", await ethers.provider.getBlockNumber() + 1);

      const details = await payeeRegistry.getPayeeDetails(payee1.address);
      expect(details.legalName).to.equal("New Business Name Ltd");
    });

    it("should fail to update email if empty", async function () {
      await expect(payeeRegistry.connect(payee1).updateContactEmail("")).to.be.revertedWith(
        "PayeeRegistry: Email required"
      );
    });

    it("should fail to update legal name if empty", async function () {
      await expect(payeeRegistry.connect(payee1).updateLegalName("")).to.be.revertedWith(
        "PayeeRegistry: Legal name required"
      );
    });

    it("should fail to update if not registered", async function () {
      await expect(payeeRegistry.connect(user).updateContactEmail("test@test.com")).to.be.revertedWith(
        "PayeeRegistry: Not registered"
      );
    });
  });

  describe("Verified Payees Query", function () {
    beforeEach(async function () {
      await payeeRegistry
        .connect(payee1)
        .registerPayee("Business 1", "11111111", "ZA00TEST001", "test1@business.com", [mockUSDT]);
      await payeeRegistry
        .connect(payee2)
        .registerPayee("Business 2", "22222222", "ZA00TEST002", "test2@business.com", [mockUSDC]);
    });

    it("should get count of verified payees", async function () {
      expect(await payeeRegistry.getVerifiedPayeesCount()).to.equal(0);

      await payeeRegistry.connect(verifier).verifyPayee(payee1.address);
      expect(await payeeRegistry.getVerifiedPayeesCount()).to.equal(1);

      await payeeRegistry.connect(verifier).verifyPayee(payee2.address);
      expect(await payeeRegistry.getVerifiedPayeesCount()).to.equal(2);
    });

    it("should get verified payees list", async function () {
      await payeeRegistry.connect(verifier).verifyPayee(payee1.address);

      const verifiedPayees = await payeeRegistry.getVerifiedPayees(0, 10);
      expect(verifiedPayees.length).to.equal(1);
      expect(verifiedPayees[0]).to.equal(payee1.address);
    });

    it("should paginate verified payees", async function () {
      // Register more payees
      const [, , , , , payee3, payee4, payee5] = await ethers.getSigners();

      await payeeRegistry
        .connect(payee3)
        .registerPayee("Business 3", "33333333", "ZA00TEST003", "test3@business.com", [mockDAI]);
      await payeeRegistry
        .connect(payee4)
        .registerPayee("Business 4", "44444444", "ZA00TEST004", "test4@business.com", [mockUSDT]);
      await payeeRegistry
        .connect(payee5)
        .registerPayee("Business 5", "55555555", "ZA00TEST005", "test5@business.com", [mockUSDC]);

      // Verify all
      await payeeRegistry.connect(verifier).verifyPayee(payee1.address);
      await payeeRegistry.connect(verifier).verifyPayee(payee2.address);
      await payeeRegistry.connect(verifier).verifyPayee(payee3.address);
      await payeeRegistry.connect(verifier).verifyPayee(payee4.address);
      await payeeRegistry.connect(verifier).verifyPayee(payee5.address);

      // Get first 2
      const page1 = await payeeRegistry.getVerifiedPayees(0, 2);
      expect(page1.length).to.equal(2);

      // Get next 2
      const page2 = await payeeRegistry.getVerifiedPayees(2, 2);
      expect(page2.length).to.equal(2);

      // Get remaining
      const page3 = await payeeRegistry.getVerifiedPayees(4, 2);
      expect(page3.length).to.equal(1);
    });
  });
});
