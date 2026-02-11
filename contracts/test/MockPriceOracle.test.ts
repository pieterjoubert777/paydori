import { expect } from "chai";
import { ethers } from "hardhat";
import { MockPriceOracle } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("MockPriceOracle", function () {
  let oracle: MockPriceOracle;
  let owner: SignerWithAddress;
  let user: SignerWithAddress;

  let mockUSDT: string;
  let mockUSDC: string;
  let mockDAI: string;

  beforeEach(async function () {
    [owner, user] = await ethers.getSigners();

    // Mock token addresses
    mockUSDT = "0x1111111111111111111111111111111111111111";
    mockUSDC = "0x2222222222222222222222222222222222222222";
    mockDAI = "0x3333333333333333333333333333333333333333";

    // Deploy MockPriceOracle
    const MockPriceOracleFactory = await ethers.getContractFactory("MockPriceOracle");
    oracle = await MockPriceOracleFactory.deploy();
    await oracle.waitForDeployment();
  });

  describe("Deployment", function () {
    it("should set deployer as owner", async function () {
      expect(await oracle.owner()).to.equal(owner.address);
    });

    it("should start with no rates configured", async function () {
      expect(await oracle.isPairSupported("USD", mockUSDT)).to.be.false;
    });
  });

  describe("Rate Management", function () {
    it("should set a rate", async function () {
      const rate = ethers.parseUnits("1", 18); // 1 USD = 1 USDT

      await expect(oracle.setRate("USD", mockUSDT, rate))
        .to.emit(oracle, "RateSet")
        .withArgs("USD", mockUSDT, rate, await ethers.provider.getBlockNumber() + 1);

      const storedRate = await oracle.getRate("USD", mockUSDT);
      expect(storedRate).to.equal(rate);
    });

    it("should update an existing rate", async function () {
      const oldRate = ethers.parseUnits("1", 18);
      const newRate = ethers.parseUnits("1.01", 18);

      await oracle.setRate("USD", mockUSDT, oldRate);
      expect(await oracle.getRate("USD", mockUSDT)).to.equal(oldRate);

      await oracle.setRate("USD", mockUSDT, newRate);
      expect(await oracle.getRate("USD", mockUSDT)).to.equal(newRate);
    });

    it("should fail if non-owner tries to set rate", async function () {
      await expect(oracle.connect(user).setRate("USD", mockUSDT, ethers.parseUnits("1", 18))).to.be.reverted;
    });

    it("should fail to set zero rate", async function () {
      await expect(oracle.setRate("USD", mockUSDT, 0)).to.be.revertedWith("Oracle: Rate must be positive");
    });

    it("should fail to set rate with zero token address", async function () {
      await expect(oracle.setRate("USD", ethers.ZeroAddress, ethers.parseUnits("1", 18))).to.be.revertedWith(
        "Oracle: Invalid token address"
      );
    });

    it("should set multiple rates for same base currency", async function () {
      const rateUSDT = ethers.parseUnits("1", 18);
      const rateUSDC = ethers.parseUnits("1.001", 18);
      const rateDAI = ethers.parseUnits("0.999", 18);

      await oracle.setRate("USD", mockUSDT, rateUSDT);
      await oracle.setRate("USD", mockUSDC, rateUSDC);
      await oracle.setRate("USD", mockDAI, rateDAI);

      expect(await oracle.getRate("USD", mockUSDT)).to.equal(rateUSDT);
      expect(await oracle.getRate("USD", mockUSDC)).to.equal(rateUSDC);
      expect(await oracle.getRate("USD", mockDAI)).to.equal(rateDAI);
    });

    it("should set rates for different base currencies", async function () {
      const usdRate = ethers.parseUnits("1", 18);
      const zarRate = ethers.parseUnits("0.055", 18); // 1 ZAR = 0.055 USD worth of USDT

      await oracle.setRate("USD", mockUSDT, usdRate);
      await oracle.setRate("ZAR", mockUSDT, zarRate);

      expect(await oracle.getRate("USD", mockUSDT)).to.equal(usdRate);
      expect(await oracle.getRate("ZAR", mockUSDT)).to.equal(zarRate);
    });
  });

  describe("Rate Queries", function () {
    beforeEach(async function () {
      await oracle.setRate("USD", mockUSDT, ethers.parseUnits("1", 18));
      await oracle.setRate("USD", mockUSDC, ethers.parseUnits("1.001", 18));
    });

    it("should get existing rate", async function () {
      const rate = await oracle.getRate("USD", mockUSDT);
      expect(rate).to.equal(ethers.parseUnits("1", 18));
    });

    it("should fail to get non-existent rate", async function () {
      await expect(oracle.getRate("EUR", mockUSDT)).to.be.revertedWith("Oracle: Rate not set");
    });

    it("should check if pair is supported", async function () {
      expect(await oracle.isPairSupported("USD", mockUSDT)).to.be.true;
      expect(await oracle.isPairSupported("USD", mockUSDC)).to.be.true;
      expect(await oracle.isPairSupported("EUR", mockUSDT)).to.be.false;
      expect(await oracle.isPairSupported("USD", mockDAI)).to.be.false;
    });
  });

  describe("Conversion Functions", function () {
    beforeEach(async function () {
      // 1 USD = 1 USDT (1:1 ratio)
      await oracle.setRate("USD", mockUSDT, ethers.parseUnits("1", 18));

      // 1 USD = 1.001 USDC (slightly more USDC per USD)
      await oracle.setRate("USD", mockUSDC, ethers.parseUnits("1.001", 18));

      // 1 ZAR = 0.055 USD worth of USDT (ZAR is weaker)
      await oracle.setRate("ZAR", mockUSDT, ethers.parseUnits("0.055", 18));
    });

    describe("convertToToken", function () {
      it("should convert USD to USDT (1:1)", async function () {
        const baseAmount = ethers.parseUnits("100", 8); // 100 USD (8 decimals)
        const tokenDecimals = 6; // USDT has 6 decimals

        const tokenAmount = await oracle.convertToToken("USD", mockUSDT, baseAmount, tokenDecimals);

        // Expected: 100 USDT (6 decimals) = 100_000_000
        expect(tokenAmount).to.equal(ethers.parseUnits("100", 6));
      });

      it("should convert USD to USDC with rate difference", async function () {
        const baseAmount = ethers.parseUnits("100", 8); // 100 USD
        const tokenDecimals = 6; // USDC has 6 decimals

        const tokenAmount = await oracle.convertToToken("USD", mockUSDC, baseAmount, tokenDecimals);

        // Expected: 100 * 1.001 = 100.1 USDC
        // With 6 decimals: 100_100_000
        expect(tokenAmount).to.equal(100_100_000n);
      });

      it("should convert ZAR to USDT (weaker currency)", async function () {
        const baseAmount = ethers.parseUnits("1000", 8); // 1000 ZAR
        const tokenDecimals = 6; // USDT has 6 decimals

        const tokenAmount = await oracle.convertToToken("ZAR", mockUSDT, baseAmount, tokenDecimals);

        // Expected: 1000 * 0.055 = 55 USDT
        expect(tokenAmount).to.equal(ethers.parseUnits("55", 6));
      });

      it("should convert USD to DAI (18 decimals)", async function () {
        await oracle.setRate("USD", mockDAI, ethers.parseUnits("1", 18));

        const baseAmount = ethers.parseUnits("100", 8); // 100 USD
        const tokenDecimals = 18; // DAI has 18 decimals

        const tokenAmount = await oracle.convertToToken("USD", mockDAI, baseAmount, tokenDecimals);

        // Expected: 100 DAI (18 decimals)
        expect(tokenAmount).to.equal(ethers.parseUnits("100", 18));
      });

      it("should handle small amounts", async function () {
        const baseAmount = ethers.parseUnits("0.01", 8); // 0.01 USD (1 cent)
        const tokenDecimals = 6;

        const tokenAmount = await oracle.convertToToken("USD", mockUSDT, baseAmount, tokenDecimals);

        // Expected: 0.01 USDT = 10_000
        expect(tokenAmount).to.equal(10_000n);
      });

      it("should handle large amounts", async function () {
        const baseAmount = ethers.parseUnits("1000000", 8); // 1 million USD
        const tokenDecimals = 6;

        const tokenAmount = await oracle.convertToToken("USD", mockUSDT, baseAmount, tokenDecimals);

        // Expected: 1 million USDT (6 decimals)
        expect(tokenAmount).to.equal(ethers.parseUnits("1000000", 6));
      });

      it("should fail if rate not set", async function () {
        await expect(oracle.convertToToken("EUR", mockUSDT, ethers.parseUnits("100", 8), 6)).to.be.revertedWith(
          "Oracle: Rate not set"
        );
      });
    });

    describe("convertToBase", function () {
      it("should convert USDT back to USD (1:1)", async function () {
        const tokenAmount = ethers.parseUnits("100", 6); // 100 USDT (6 decimals)
        const tokenDecimals = 6;

        const baseAmount = await oracle.convertToBase("USD", mockUSDT, tokenAmount, tokenDecimals);

        // Expected: 100 USD (8 decimals)
        expect(baseAmount).to.equal(ethers.parseUnits("100", 8));
      });

      it("should convert USDC back to USD with rate difference", async function () {
        const tokenAmount = ethers.parseUnits("100.1", 6); // 100.1 USDC
        const tokenDecimals = 6;

        const baseAmount = await oracle.convertToBase("USD", mockUSDC, tokenAmount, tokenDecimals);

        // Expected: 100.1 / 1.001 ≈ 100 USD
        // With 8 decimals: 10_000_000_000 (approximately)
        expect(baseAmount).to.be.closeTo(ethers.parseUnits("100", 8), ethers.parseUnits("0.001", 8));
      });

      it("should convert USDT back to ZAR (weaker currency)", async function () {
        const tokenAmount = ethers.parseUnits("55", 6); // 55 USDT
        const tokenDecimals = 6;

        const baseAmount = await oracle.convertToBase("ZAR", mockUSDT, tokenAmount, tokenDecimals);

        // Expected: 55 / 0.055 = 1000 ZAR
        expect(baseAmount).to.equal(ethers.parseUnits("1000", 8));
      });

      it("should convert DAI back to USD (18 decimals)", async function () {
        await oracle.setRate("USD", mockDAI, ethers.parseUnits("1", 18));

        const tokenAmount = ethers.parseUnits("100", 18); // 100 DAI (18 decimals)
        const tokenDecimals = 18;

        const baseAmount = await oracle.convertToBase("USD", mockDAI, tokenAmount, tokenDecimals);

        // Expected: 100 USD (8 decimals)
        expect(baseAmount).to.equal(ethers.parseUnits("100", 8));
      });

      it("should fail if rate not set", async function () {
        await expect(oracle.convertToBase("EUR", mockUSDT, ethers.parseUnits("100", 6), 6)).to.be.revertedWith(
          "Oracle: Rate not set"
        );
      });
    });

    describe("Round-trip Conversion", function () {
      it("should maintain value in round-trip conversion (USD -> USDT -> USD)", async function () {
        const originalBaseAmount = ethers.parseUnits("100", 8); // 100 USD
        const tokenDecimals = 6;

        // Convert USD to USDT
        const tokenAmount = await oracle.convertToToken("USD", mockUSDT, originalBaseAmount, tokenDecimals);

        // Convert USDT back to USD
        const finalBaseAmount = await oracle.convertToBase("USD", mockUSDT, tokenAmount, tokenDecimals);

        // Should be equal (allowing for minimal rounding)
        expect(finalBaseAmount).to.equal(originalBaseAmount);
      });

      it("should maintain value in round-trip conversion (ZAR -> USDT -> ZAR)", async function () {
        const originalBaseAmount = ethers.parseUnits("1000", 8); // 1000 ZAR
        const tokenDecimals = 6;

        // Convert ZAR to USDT
        const tokenAmount = await oracle.convertToToken("ZAR", mockUSDT, originalBaseAmount, tokenDecimals);

        // Convert USDT back to ZAR
        const finalBaseAmount = await oracle.convertToBase("ZAR", mockUSDT, tokenAmount, tokenDecimals);

        // Should be equal
        expect(finalBaseAmount).to.equal(originalBaseAmount);
      });
    });
  });

  describe("Batch Operations", function () {
    it("should support setting multiple rates efficiently", async function () {
      const rates = [
        { currency: "USD", token: mockUSDT, rate: ethers.parseUnits("1", 18) },
        { currency: "USD", token: mockUSDC, rate: ethers.parseUnits("1.001", 18) },
        { currency: "USD", token: mockDAI, rate: ethers.parseUnits("0.999", 18) },
        { currency: "ZAR", token: mockUSDT, rate: ethers.parseUnits("0.055", 18) },
        { currency: "EUR", token: mockUSDT, rate: ethers.parseUnits("1.09", 18) },
      ];

      for (const { currency, token, rate } of rates) {
        await oracle.setRate(currency, token, rate);
      }

      // Verify all rates
      for (const { currency, token, rate } of rates) {
        expect(await oracle.getRate(currency, token)).to.equal(rate);
      }
    });
  });

  describe("Edge Cases", function () {
    it("should handle very small rates", async function () {
      const smallRate = ethers.parseUnits("0.000001", 18); // 1 millionth
      await oracle.setRate("SMALL", mockUSDT, smallRate);

      expect(await oracle.getRate("SMALL", mockUSDT)).to.equal(smallRate);
    });

    it("should handle very large rates", async function () {
      const largeRate = ethers.parseUnits("1000000", 18); // 1 million
      await oracle.setRate("LARGE", mockUSDT, largeRate);

      expect(await oracle.getRate("LARGE", mockUSDT)).to.equal(largeRate);
    });

    it("should handle different token decimal configurations", async function () {
      await oracle.setRate("USD", mockUSDT, ethers.parseUnits("1", 18));

      const baseAmount = ethers.parseUnits("100", 8); // 100 USD

      // Test with 6 decimals (USDT, USDC)
      const tokens6 = await oracle.convertToToken("USD", mockUSDT, baseAmount, 6);
      expect(tokens6).to.equal(ethers.parseUnits("100", 6));

      // Test with 8 decimals (some tokens)
      const tokens8 = await oracle.convertToToken("USD", mockUSDT, baseAmount, 8);
      expect(tokens8).to.equal(ethers.parseUnits("100", 8));

      // Test with 18 decimals (DAI, most ERC20)
      const tokens18 = await oracle.convertToToken("USD", mockUSDT, baseAmount, 18);
      expect(tokens18).to.equal(ethers.parseUnits("100", 18));
    });
  });

  describe("Real-world Scenarios", function () {
    beforeEach(async function () {
      // Set realistic rates
      await oracle.setRate("USD", mockUSDT, ethers.parseUnits("1", 18)); // 1:1
      await oracle.setRate("USD", mockUSDC, ethers.parseUnits("1", 18)); // 1:1
      await oracle.setRate("USD", mockDAI, ethers.parseUnits("1", 18)); // 1:1
      await oracle.setRate("ZAR", mockUSDT, ethers.parseUnits("0.054", 18)); // 1 ZAR ≈ 0.054 USD
      await oracle.setRate("EUR", mockUSDT, ethers.parseUnits("1.09", 18)); // 1 EUR ≈ 1.09 USD
    });

    it("should convert monthly subscription (USD to USDT)", async function () {
      const monthlyFee = ethers.parseUnits("29.99", 8); // $29.99
      const usdtAmount = await oracle.convertToToken("USD", mockUSDT, monthlyFee, 6);

      expect(usdtAmount).to.equal(29_990_000n); // 29.99 USDT (6 decimals)
    });

    it("should convert ZAR payment to USDT", async function () {
      const zarAmount = ethers.parseUnits("500", 8); // 500 ZAR
      const usdtAmount = await oracle.convertToToken("ZAR", mockUSDT, zarAmount, 6);

      // 500 * 0.054 = 27 USDT
      expect(usdtAmount).to.equal(27_000_000n);
    });

    it("should convert EUR payment to USDT", async function () {
      const eurAmount = ethers.parseUnits("100", 8); // 100 EUR
      const usdtAmount = await oracle.convertToToken("EUR", mockUSDT, eurAmount, 6);

      // 100 * 1.09 = 109 USDT
      expect(usdtAmount).to.equal(109_000_000n);
    });
  });
});
