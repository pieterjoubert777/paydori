/**
 * PayDori — Unified Swap Library
 *
 * Chain-aware swap functions that support both Uniswap V2 (Base) and
 * PayDori AMM (Awakening) swap types. Each exported function takes a
 * ChainConfig as its first parameter so the caller never has to worry
 * about which ABI or contract address to use.
 *
 * Usage:
 *   import { ACTIVE_CHAIN } from './chains';
 *   import { getQuote, approveToken, executeSwap, checkPoolExists } from './swap';
 *
 *   const quote = await getQuote(ACTIVE_CHAIN, provider, tokenIn, tokenOut, '100');
 */

import {
  BrowserProvider,
  Contract,
  formatUnits,
  parseUnits,
  type Signer,
  type TransactionReceipt,
} from 'ethers';
import type { ChainConfig } from './chains';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface SwapQuote {
  /** Human-readable amount the user will receive */
  amountOut: string;
  /** Human-readable frontend fee deducted (only for uniswap-v2 chains) */
  frontendFee: string;
  /** Human-readable protocol fee returned by the router (only for paydori-amm chains) */
  protocolFee: string;
  /** The token path used for the swap */
  path: string[];
}

export interface TokenInfo {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
}

// ---------------------------------------------------------------------------
// ABIs  (inline so the file is fully self-contained)
// ---------------------------------------------------------------------------

export const ERC20_ABI = [
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function balanceOf(address) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function transfer(address to, uint256 amount) returns (bool)',
];

/** Uniswap V2 Router — path-based routing with deadline */
export const UNISWAP_V2_ROUTER_ABI = [
  'function factory() view returns (address)',
  'function WETH() view returns (address)',
  'function swapExactTokensForTokens(uint amountIn, uint amountOutMin, address[] calldata path, address to, uint deadline) returns (uint[] memory amounts)',
  'function swapTokensForExactTokens(uint amountOut, uint amountInMax, address[] calldata path, address to, uint deadline) returns (uint[] memory amounts)',
  'function getAmountsOut(uint amountIn, address[] calldata path) view returns (uint[] memory amounts)',
  'function getAmountsIn(uint amountOut, address[] calldata path) view returns (uint[] memory amounts)',
];

/** Uniswap V2 Factory — pair lookup */
export const UNISWAP_V2_FACTORY_ABI = [
  'function getPair(address tokenA, address tokenB) view returns (address pair)',
  'function allPairs(uint) view returns (address pair)',
  'function allPairsLength() view returns (uint)',
];

/** PayDori Universal Router — direct token-pair routing with built-in pool lookup */
export const PAYDORI_UNIVERSAL_ROUTER_ABI = [
  'function swapExactTokensForTokens(address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOutMin, address to, uint256 deadline) returns (uint256)',
  'function getAmountOut(address tokenIn, address tokenOut, uint256 amountIn) view returns (uint256 amountOut, uint256 fee)',
  'function poolExists(address tokenA, address tokenB) view returns (bool)',
  'function getPool(address tokenA, address tokenB) view returns (address)',
];

/** PayDori Factory — pool enumeration */
export const PAYDORI_FACTORY_ABI = [
  'function getPool(address tokenA, address tokenB) view returns (address)',
  'function allPoolsLength() view returns (uint256)',
  'function allPools(uint256 index) view returns (address)',
];

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';
const DEFAULT_DEADLINE_SECONDS = 60 * 20; // 20 minutes

function getRouterAddress(chain: ChainConfig): string {
  const addr = chain.contracts.router;
  if (!addr) {
    throw new Error(`Chain "${chain.chainName}" has no router contract configured.`);
  }
  return addr;
}

function getFactoryAddress(chain: ChainConfig): string {
  const addr = chain.contracts.factory;
  if (!addr) {
    throw new Error(`Chain "${chain.chainName}" has no factory contract configured.`);
  }
  return addr;
}

function deadline(): number {
  return Math.floor(Date.now() / 1000) + DEFAULT_DEADLINE_SECONDS;
}

// ---------------------------------------------------------------------------
// getQuote
// ---------------------------------------------------------------------------

/**
 * Fetch a swap quote for the given token pair and input amount.
 *
 * - For **uniswap-v2** chains the quote accounts for the frontend fee
 *   (deducted before the swap) so `amountOut` reflects what the user
 *   actually receives.
 * - For **paydori-amm** chains the quote comes directly from the
 *   Universal Router's `getAmountOut`, which also returns the protocol fee.
 */
export async function getQuote(
  chain: ChainConfig,
  provider: BrowserProvider,
  tokenIn: string,
  tokenOut: string,
  amountIn: string,
  tokenInDecimals: number = 18,
): Promise<SwapQuote> {
  if (chain.swapType === 'none') {
    throw new Error(`Swaps are not supported on ${chain.chainName}.`);
  }

  const routerAddress = getRouterAddress(chain);

  // --- Uniswap V2 -----------------------------------------------------------
  if (chain.swapType === 'uniswap-v2') {
    try {
      const router = new Contract(routerAddress, UNISWAP_V2_ROUTER_ABI, provider);
      const amountInWei = parseUnits(amountIn, tokenInDecimals);
      const path = [tokenIn, tokenOut];

      // Determine frontend fee
      const feeBps = chain.feeBps ?? 0;
      const frontendFee = feeBps > 0
        ? (amountInWei * BigInt(feeBps)) / BigInt(10_000)
        : 0n;
      const amountInAfterFee = amountInWei - frontendFee;

      // Quote with post-fee amount
      const amounts = await router.getAmountsOut(amountInAfterFee, path);
      const amountOut = amounts[amounts.length - 1];

      // We need to know tokenOut decimals for formatting. If unknown, query.
      let tokenOutDecimals = tokenInDecimals;
      try {
        const outToken = new Contract(tokenOut, ERC20_ABI, provider);
        tokenOutDecimals = Number(await outToken.decimals());
      } catch {
        // fall back to tokenInDecimals (common for stablecoin-to-stablecoin)
      }

      return {
        amountOut: formatUnits(amountOut, tokenOutDecimals),
        frontendFee: formatUnits(frontendFee, tokenInDecimals),
        protocolFee: '0',
        path,
      };
    } catch (error: any) {
      console.error('getQuote (uniswap-v2):', error);
      throw new Error('Failed to get swap quote. Pool may not exist.');
    }
  }

  // --- PayDori AMM -----------------------------------------------------------
  if (chain.swapType === 'paydori-amm') {
    try {
      const router = new Contract(routerAddress, PAYDORI_UNIVERSAL_ROUTER_ABI, provider);
      const amountInWei = parseUnits(amountIn, tokenInDecimals);

      const [amountOut, fee] = await router.getAmountOut(tokenIn, tokenOut, amountInWei);

      let tokenOutDecimals = tokenInDecimals;
      try {
        const outToken = new Contract(tokenOut, ERC20_ABI, provider);
        tokenOutDecimals = Number(await outToken.decimals());
      } catch {
        // fallback
      }

      return {
        amountOut: formatUnits(amountOut, tokenOutDecimals),
        frontendFee: '0',
        protocolFee: formatUnits(fee, tokenInDecimals),
        path: [tokenIn, tokenOut],
      };
    } catch (error: any) {
      console.error('getQuote (paydori-amm):', error);
      if (error.message?.includes('Pool does not exist')) {
        throw new Error('No liquidity pool exists for this token pair.');
      }
      throw new Error('Failed to get swap quote. Check network connection.');
    }
  }

  throw new Error(`Unsupported swapType: ${chain.swapType}`);
}

// ---------------------------------------------------------------------------
// approveToken
// ---------------------------------------------------------------------------

/**
 * Approve the chain's router to spend `amount` of `tokenAddress`.
 *
 * For **uniswap-v2** chains the spender is the Uniswap V2 Router.
 * For **paydori-amm** chains the spender is the PayDori Universal Router.
 *
 * The function is a no-op if the current allowance already covers the amount.
 */
export async function approveToken(
  chain: ChainConfig,
  signer: Signer,
  tokenAddress: string,
  amount: string,
  decimals: number = 18,
): Promise<void> {
  const routerAddress = getRouterAddress(chain);

  try {
    const token = new Contract(tokenAddress, ERC20_ABI, signer);
    const amountWei = parseUnits(amount, decimals);
    const owner = await signer.getAddress();

    const currentAllowance: bigint = await token.allowance(owner, routerAddress);

    if (currentAllowance < amountWei) {
      const tx = await token.approve(routerAddress, amountWei);
      await tx.wait();
    }
  } catch (error: any) {
    console.error('approveToken:', error);
    if (error.message?.includes('user rejected')) {
      throw new Error('Approval cancelled by user.');
    }
    throw new Error('Token approval failed.');
  }
}

// ---------------------------------------------------------------------------
// executeSwap
// ---------------------------------------------------------------------------

/**
 * Execute a token-for-token swap on the active chain.
 *
 * - **uniswap-v2**: Deducts the frontend fee (transferred to `feeCollector`)
 *   then calls `swapExactTokensForTokens` with a path array.
 * - **paydori-amm**: Calls `swapExactTokensForTokens` directly on the
 *   Universal Router (no separate fee step — the protocol fee is built in).
 *
 * Returns the settled `TransactionReceipt`.
 */
export async function executeSwap(
  chain: ChainConfig,
  signer: Signer,
  tokenIn: string,
  tokenOut: string,
  amountIn: string,
  minAmountOut: string,
  toAddress: string,
  tokenInDecimals: number = 18,
  tokenOutDecimals: number = 18,
): Promise<TransactionReceipt | null> {
  if (chain.swapType === 'none') {
    throw new Error(`Swaps are not supported on ${chain.chainName}.`);
  }

  const routerAddress = getRouterAddress(chain);

  // --- Uniswap V2 -----------------------------------------------------------
  if (chain.swapType === 'uniswap-v2') {
    try {
      const router = new Contract(routerAddress, UNISWAP_V2_ROUTER_ABI, signer);
      const amountInWei = parseUnits(amountIn, tokenInDecimals);

      // Frontend fee
      const feeBps = chain.feeBps ?? 0;
      const frontendFee = feeBps > 0
        ? (amountInWei * BigInt(feeBps)) / BigInt(10_000)
        : 0n;
      const amountInAfterFee = amountInWei - frontendFee;

      // Transfer fee to collector (if configured)
      if (frontendFee > 0n && chain.feeCollector && chain.feeCollector !== ZERO_ADDRESS) {
        const tokenInContract = new Contract(tokenIn, ERC20_ABI, signer);
        const feeTx = await tokenInContract.transfer(chain.feeCollector, frontendFee);
        await feeTx.wait();
      }

      const minOutWei = parseUnits(minAmountOut, tokenOutDecimals);
      const path = [tokenIn, tokenOut];

      const tx = await router.swapExactTokensForTokens(
        amountInAfterFee,
        minOutWei,
        path,
        toAddress,
        deadline(),
      );

      return await tx.wait();
    } catch (error: any) {
      console.error('executeSwap (uniswap-v2):', error);
      throwSwapError(error);
    }
  }

  // --- PayDori AMM -----------------------------------------------------------
  if (chain.swapType === 'paydori-amm') {
    try {
      const router = new Contract(routerAddress, PAYDORI_UNIVERSAL_ROUTER_ABI, signer);
      const amountInWei = parseUnits(amountIn, tokenInDecimals);
      const minOutWei = parseUnits(minAmountOut, tokenOutDecimals);

      const tx = await router.swapExactTokensForTokens(
        tokenIn,
        tokenOut,
        amountInWei,
        minOutWei,
        toAddress,
        deadline(),
      );

      return await tx.wait();
    } catch (error: any) {
      console.error('executeSwap (paydori-amm):', error);
      throwSwapError(error);
    }
  }

  throw new Error(`Unsupported swapType: ${chain.swapType}`);
}

// ---------------------------------------------------------------------------
// checkPoolExists
// ---------------------------------------------------------------------------

/**
 * Check whether a liquidity pool exists for the given token pair.
 *
 * - **uniswap-v2**: Queries the Factory's `getPair` and checks for a non-zero
 *   address.
 * - **paydori-amm**: Calls `poolExists` directly on the Universal Router.
 */
export async function checkPoolExists(
  chain: ChainConfig,
  provider: BrowserProvider,
  tokenA: string,
  tokenB: string,
): Promise<boolean> {
  if (chain.swapType === 'none') return false;

  // --- Uniswap V2 -----------------------------------------------------------
  if (chain.swapType === 'uniswap-v2') {
    try {
      const factoryAddress = getFactoryAddress(chain);
      const factory = new Contract(factoryAddress, UNISWAP_V2_FACTORY_ABI, provider);
      const pairAddress: string = await factory.getPair(tokenA, tokenB);
      return pairAddress !== ZERO_ADDRESS;
    } catch {
      return false;
    }
  }

  // --- PayDori AMM -----------------------------------------------------------
  if (chain.swapType === 'paydori-amm') {
    try {
      const routerAddress = getRouterAddress(chain);
      const router = new Contract(routerAddress, PAYDORI_UNIVERSAL_ROUTER_ABI, provider);
      return await router.poolExists(tokenA, tokenB);
    } catch {
      return false;
    }
  }

  return false;
}

// ---------------------------------------------------------------------------
// Convenience: getTokenInfo / getTokenBalance
// ---------------------------------------------------------------------------

/** Fetch on-chain token metadata (name, symbol, decimals). */
export async function getTokenInfo(
  provider: BrowserProvider,
  tokenAddress: string,
): Promise<TokenInfo> {
  const token = new Contract(tokenAddress, ERC20_ABI, provider);
  const [name, symbol, decimals] = await Promise.all([
    token.name(),
    token.symbol(),
    token.decimals(),
  ]);
  return { address: tokenAddress, name, symbol, decimals: Number(decimals) };
}

/** Fetch the human-readable balance of `tokenAddress` for `userAddress`. */
export async function getTokenBalance(
  provider: BrowserProvider,
  tokenAddress: string,
  userAddress: string,
): Promise<string> {
  const token = new Contract(tokenAddress, ERC20_ABI, provider);
  const [balance, decimals] = await Promise.all([
    token.balanceOf(userAddress),
    token.decimals(),
  ]);
  return formatUnits(balance, Number(decimals));
}

// ---------------------------------------------------------------------------
// Private error handler
// ---------------------------------------------------------------------------

function throwSwapError(error: any): never {
  if (error.message?.includes('user rejected') || error.code === 'ACTION_REJECTED') {
    throw new Error('Transaction cancelled by user.');
  }
  if (error.message?.includes('insufficient')) {
    throw new Error('Insufficient token balance or allowance.');
  }
  if (
    error.message?.includes('INSUFFICIENT_OUTPUT_AMOUNT') ||
    error.message?.includes('Slippage')
  ) {
    throw new Error('Price moved too much. Try increasing slippage tolerance.');
  }
  throw new Error(
    `Swap failed: ${error.shortMessage || error.message || 'Unknown error'}`,
  );
}
