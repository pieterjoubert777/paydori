
import { expect } from "chai";
import { ethers } from "hardhat";

describe("PaydoriSimplePool", function () {
  async function deployFixture() {
    const [deployer, feeCollector] = await ethers.getSigners();

    // Deploy tokens
    const Token = await ethers.getContractFactory("TestToken");
    const initialSupply = ethers.parseUnits("1000000", 18);

    const tokenA = await Token.deploy("TokenA", "TKA", initialSupply);
    await tokenA.waitForDeployment();

    const tokenB = await Token.deploy("TokenB", "TKB", initialSupply);
    await tokenB.waitForDeployment();

    // Deploy pool
    const Pool = await ethers.getContractFactory("PaydoriSimplePool");
    const pool = await Pool.deploy(
      await tokenA.getAddress(),
      await tokenB.getAddress(),
      30,
      await feeCollector.getAddress()
    );
    await pool.waitForDeployment();

    return { deployer, feeCollector, tokenA, tokenB, pool };
  }

  it("smoke: deploys TokenA, TokenB, and pool", async function () {
    const { pool, tokenA, tokenB } = await deployFixture();
    expect(await pool.token0()).to.equal(await tokenA.getAddress());
    expect(await pool.token1()).to.equal(await tokenB.getAddress());
    expect(await pool.feeBps()).to.equal(30n);
  });

  it("addLiquidity updates reserves and moves tokens to the pool", async function () {
    const { deployer, tokenA, tokenB, pool } = await deployFixture();

    const amtA = ethers.parseUnits("100000", 18);
    const amtB = ethers.parseUnits("200000", 18);

    await tokenA.connect(deployer).approve(await pool.getAddress(), amtA);
    await tokenB.connect(deployer).approve(await pool.getAddress(), amtB);

    await pool.connect(deployer).addLiquidity(amtA, amtB);

    expect(await pool.reserve0()).to.equal(amtA);
    expect(await pool.reserve1()).to.equal(amtB);

    expect(await tokenA.balanceOf(await pool.getAddress())).to.equal(amtA);
    expect(await tokenB.balanceOf(await pool.getAddress())).to.equal(amtB);
  });

  it("addLiquidity twice accumulates reserves", async function () {
    const { deployer, tokenA, tokenB, pool } = await deployFixture();

    const a1 = ethers.parseUnits("1000", 18);
    const b1 = ethers.parseUnits("1000", 18);
    const a2 = ethers.parseUnits("500", 18);
    const b2 = ethers.parseUnits("250", 18);

    await tokenA.connect(deployer).approve(await pool.getAddress(), a1 + a2);
    await tokenB.connect(deployer).approve(await pool.getAddress(), b1 + b2);

    await pool.connect(deployer).addLiquidity(a1, b1);
    await pool.connect(deployer).addLiquidity(a2, b2);

    expect(await pool.reserve0()).to.equal(a1 + a2);
    expect(await pool.reserve1()).to.equal(b1 + b2);
  });

  it("swapToken0ForToken1 updates reserves and user balances", async function () {
    const { deployer, tokenA, tokenB, pool } = await deployFixture();

    // Add initial liquidity 100k / 100k
    const liqA = ethers.parseUnits("100000", 18);
    const liqB = ethers.parseUnits("100000", 18);

    await tokenA.connect(deployer).approve(await pool.getAddress(), liqA);
    await tokenB.connect(deployer).approve(await pool.getAddress(), liqB);
    await pool.connect(deployer).addLiquidity(liqA, liqB);

    // Snapshot balances before
    const userABefore = await tokenA.balanceOf(deployer.address);
    const userBBefore = await tokenB.balanceOf(deployer.address);

    // Swap 1000 TokenA for TokenB
    const amountIn = ethers.parseUnits("1000", 18);

    // Approve pool to take TokenA
    await tokenA.connect(deployer).approve(await pool.getAddress(), amountIn);

    // Quote expected output from contract helper
    const quote = await pool.getAmountOut(amountIn, true);
    const expectedOut = quote[0];

    await pool.connect(deployer).swapToken0ForToken1(amountIn, 0);

    // Check balances changed in the correct direction
    const userAAfter = await tokenA.balanceOf(deployer.address);
    const userBAfter = await tokenB.balanceOf(deployer.address);

    expect(userAAfter).to.equal(userABefore - amountIn);
    // Use comparison for BigInt instead of .gt()
    expect(userBAfter > userBBefore).to.be.true;

    // Reserves should have moved: pool has MORE tokenA and LESS tokenB
    const reserve0 = await pool.reserve0();
    const reserve1 = await pool.reserve1();
    expect(reserve0 > liqA).to.be.true;
    expect(reserve1 < liqB).to.be.true;

    // User should have received exactly what the contract quoted (expectedOut)
    expect(userBAfter - userBBefore).to.equal(expectedOut);
  });

  it("swap charges fee and sends it to feeCollector", async function () {
    const { deployer, tokenA, tokenB, pool, feeCollector } = await deployFixture();

    // Add liquidity
    const liqA = ethers.parseUnits("100000", 18);
    const liqB = ethers.parseUnits("100000", 18);

    await tokenA.connect(deployer).approve(await pool.getAddress(), liqA);
    await tokenB.connect(deployer).approve(await pool.getAddress(), liqB);
    await pool.connect(deployer).addLiquidity(liqA, liqB);

    const amountIn = ethers.parseUnits("1000", 18);

    // feeCollector balance before (in tokenA)
    const feeBefore = await tokenA.balanceOf(await feeCollector.getAddress());

    await tokenA.connect(deployer).approve(await pool.getAddress(), amountIn);

    // getAmountOut returns [amountOut, fee]
    const [amountOut, fee] = await pool.getAmountOut(amountIn, true);

    await pool.connect(deployer).swapToken0ForToken1(amountIn, 0);

    const feeAfter = await tokenA.balanceOf(await feeCollector.getAddress());

    // Fee collector should have received EXACT fee
    expect(feeAfter - feeBefore).to.equal(fee);

    // Sanity: output should be > 0
    expect(amountOut > 0n).to.be.true;
  });

  it("reverts swap when there is no liquidity", async function () {
    const { deployer, tokenA, pool } = await deployFixture();

    const amountIn = ethers.parseUnits("10", 18);
    await tokenA.connect(deployer).approve(await pool.getAddress(), amountIn);

    await expect(
      pool.connect(deployer).swapToken0ForToken1(amountIn, 0)
    ).to.be.revertedWith("No liquidity");
  });

  it("reverts addLiquidity without approvals", async function () {
    const { deployer, pool } = await deployFixture();

    const amtA = ethers.parseUnits("1000", 18);
    const amtB = ethers.parseUnits("1000", 18);

    await expect(
      pool.connect(deployer).addLiquidity(amtA, amtB)
    ).to.be.reverted;
  });

  it("reverts swap if minOut is set higher than possible", async function () {
    const { deployer, tokenA, tokenB, pool } = await deployFixture();

    // Add liquidity first
    const liqA = ethers.parseUnits("100000", 18);
    const liqB = ethers.parseUnits("100000", 18);

    await tokenA.connect(deployer).approve(await pool.getAddress(), liqA);
    await tokenB.connect(deployer).approve(await pool.getAddress(), liqB);
    await pool.connect(deployer).addLiquidity(liqA, liqB);

    // Swap
    const amountIn = ethers.parseUnits("1000", 18);
    await tokenA.connect(deployer).approve(await pool.getAddress(), amountIn);

    const [amountOut] = await pool.getAmountOut(amountIn, true);

    // Set minOut just 1 wei higher than actual -> should revert
    const impossibleMinOut = amountOut + 1n;

    await expect(
      pool.connect(deployer).swapToken0ForToken1(amountIn, impossibleMinOut)
    ).to.be.revertedWith("Slippage too high");
  });

   it("invariant: k decreases slightly due to fees being removed", async function () {
    const { deployer, tokenA, tokenB, pool } = await deployFixture();

    // Add liquidity
    const liqA = ethers.parseUnits("100000", 18);
    const liqB = ethers.parseUnits("100000", 18);

    await tokenA.connect(deployer).approve(await pool.getAddress(), liqA);
    await tokenB.connect(deployer).approve(await pool.getAddress(), liqB);
    await pool.connect(deployer).addLiquidity(liqA, liqB);

    const r0Before = await pool.reserve0();
    const r1Before = await pool.reserve1();
    const kBefore = r0Before * r1Before;

    // Swap
    const amountIn = ethers.parseUnits("1000", 18);
    await tokenA.connect(deployer).approve(await pool.getAddress(), amountIn);
    await pool.connect(deployer).swapToken0ForToken1(amountIn, 0);

    const r0After = await pool.reserve0();
    const r1After = await pool.reserve1();
    const kAfter = r0After * r1After;

    // k should decrease because fees are removed from the pool
    expect(kAfter < kBefore).to.be.true;

    // But the decrease should be small (less than 1% in this case)
    const kDecrease = kBefore - kAfter;
    const decreasePercent = (kDecrease * 10000n) / kBefore;
    expect(decreasePercent < 100n).to.be.true; // less than 1%
  });
});
