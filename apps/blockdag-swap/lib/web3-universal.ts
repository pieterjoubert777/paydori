
import { BrowserProvider, Contract, formatUnits, parseUnits, JsonRpcProvider } from 'ethers';

// ✅ Only these addresses are hardcoded (deployed once, never change)
export const CONTRACTS = {
  Factory: "0x3b1Da3d83C8a2a428dc2bC6768D984c25f0777c8",
  UniversalRouter: "0x8fA6f812316aA87683f22e884bc5ABE2D9b23E59",
  // For backward compatibility (these are the test tokens)
  TokenA: "0x7ff9813dD346c18674ff2CEa421C5Eb14798824e",
  TokenB: "0x4CE92397a4B17A48cd6626012195f5fB10f51836",
};

export const REQUIRED_CHAIN_ID = 1043;
export const NETWORK_NAME = "Awakening Network";
export const RPC_URL = "https://rpc.awakening.bdagscan.com";

export const ERC20_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function symbol() view returns (string)",
  "function name() view returns (string)",
  "function decimals() view returns (uint8)",
];

export const FACTORY_ABI = [
  "function getPool(address tokenA, address tokenB) view returns (address)",
  "function allPoolsLength() view returns (uint256)",
  "function allPools(uint256 index) view returns (address)",
];

export const UNIVERSAL_ROUTER_ABI = [
  "function swapExactTokensForTokens(address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOutMin, address to, uint256 deadline) returns (uint256)",
  "function getAmountOut(address tokenIn, address tokenOut, uint256 amountIn) view returns (uint256 amountOut, uint256 fee)",
  "function poolExists(address tokenA, address tokenB) view returns (bool)",
  "function getPool(address tokenA, address tokenB) view returns (address)",
];

export const POOL_ABI = [
  "function token0() view returns (address)",
  "function token1() view returns (address)",
  "function reserve0() view returns (uint112)",
  "function reserve1() view returns (uint112)",
];

export interface TokenInfo {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
}

export async function connectWallet() {
  if (typeof window === 'undefined' || !window.ethereum) {
    throw new Error('MetaMask not found. Please install MetaMask extension.');
  }

  const provider = new BrowserProvider(window.ethereum);
  await provider.send("eth_requestAccounts", []);

  const network = await provider.getNetwork();
  const currentChainId = Number(network.chainId);

  console.log('Connected to network:', {
    chainId: currentChainId,
    name: network.name
  });

  if (currentChainId !== REQUIRED_CHAIN_ID) {
    throw new Error(
      `Wrong Network! Please switch to ${NETWORK_NAME} (Chain ID: ${REQUIRED_CHAIN_ID}).\n` +
      `Currently on Chain ID: ${currentChainId}`
    );
  }

  const signer = await provider.getSigner();
  const address = await signer.getAddress();

  console.log('Wallet connected:', address);

  return { provider, signer, address };
}

export async function getTokenInfo(
  provider: BrowserProvider | JsonRpcProvider,
  tokenAddress: string
): Promise<TokenInfo> {
  const token = new Contract(tokenAddress, ERC20_ABI, provider);

  const [name, symbol, decimals] = await Promise.all([
    token.name(),
    token.symbol(),
    token.decimals(),
  ]);

  return {
    address: tokenAddress,
    name,
    symbol,
    decimals: Number(decimals),
  };
}

export async function getTokenBalance(
  provider: BrowserProvider,
  tokenAddress: string,
  userAddress: string
): Promise<string> {
  try {
    const token = new Contract(tokenAddress, ERC20_ABI, provider);
    const balance = await token.balanceOf(userAddress);
    return formatUnits(balance, 18);
  } catch (error: any) {
    console.error(`Error getting balance for ${tokenAddress}:`, error);
    if (error.code === 'CALL_EXCEPTION') {
      throw new Error(
        `Token contract not found at ${tokenAddress}.\n` +
        `Make sure you're connected to ${NETWORK_NAME}.`
      );
    }
    throw error;
  }
}

export async function checkPoolExists(
  provider: BrowserProvider,
  tokenA: string,
  tokenB: string
): Promise<boolean> {
  const router = new Contract(CONTRACTS.UniversalRouter, UNIVERSAL_ROUTER_ABI, provider);
  return await router.poolExists(tokenA, tokenB);
}

export async function getPoolAddress(
  provider: BrowserProvider,
  tokenA: string,
  tokenB: string
): Promise<string> {
  const factory = new Contract(CONTRACTS.Factory, FACTORY_ABI, provider);
  return await factory.getPool(tokenA, tokenB);
}

export async function getQuote(
  provider: BrowserProvider,
  tokenIn: string,
  tokenOut: string,
  amountIn: string
) {
  try {
    const router = new Contract(CONTRACTS.UniversalRouter, UNIVERSAL_ROUTER_ABI, provider);
    const amountInWei = parseUnits(amountIn, 18);

    const [amountOut, fee] = await router.getAmountOut(tokenIn, tokenOut, amountInWei);

    return {
      amountOut: formatUnits(amountOut, 18),
      fee: formatUnits(fee, 18),
    };
  } catch (error: any) {
    console.error('Error getting quote:', error);
    if (error.message?.includes('Pool does not exist')) {
      throw new Error('No liquidity pool exists for this token pair.');
    }
    throw new Error('Failed to get swap quote. Check network connection.');
  }
}

export async function approveToken(
  signer: any,
  tokenAddress: string,
  amount: string
) {
  try {
    const token = new Contract(tokenAddress, ERC20_ABI, signer);
    const amountWei = parseUnits(amount, 18);

    const currentAllowance = await token.allowance(
      await signer.getAddress(),
      CONTRACTS.UniversalRouter
    );

    if (currentAllowance < amountWei) {
      const tx = await token.approve(CONTRACTS.UniversalRouter, amountWei);
      await tx.wait();
    }
  } catch (error: any) {
    console.error('Error approving token:', error);
    if (error.message?.includes('user rejected')) {
      throw new Error('Approval cancelled by user.');
    }
    throw new Error('Token approval failed.');
  }
}

export async function executeSwap(
  signer: any,
  tokenIn: string,
  tokenOut: string,
  amountIn: string,
  minOut: string,
  toAddress: string
) {
  try {
    const router = new Contract(CONTRACTS.UniversalRouter, UNIVERSAL_ROUTER_ABI, signer);
    const amountInWei = parseUnits(amountIn, 18);
    const minOutWei = parseUnits(minOut, 18);
    const deadline = Math.floor(Date.now() / 1000) + 60 * 20;

    const tx = await router.swapExactTokensForTokens(
      tokenIn,
      tokenOut,
      amountInWei,
      minOutWei,
      toAddress,
      deadline
    );

    return await tx.wait();
  } catch (error: any) {
    console.error('Error executing swap:', error);

    if (error.message?.includes('user rejected') || error.code === 'ACTION_REJECTED') {
      throw new Error('Transaction cancelled by user.');
    }
    if (error.message?.includes('insufficient')) {
      throw new Error('Insufficient token balance or allowance.');
    }
    if (error.message?.includes('Slippage')) {
      throw new Error('Price moved too much. Try increasing slippage tolerance.');
    }

    throw new Error(`Swap failed: ${error.shortMessage || error.message || 'Unknown error'}`);
  }
}

export async function switchToAwakeningNetwork() {
  if (typeof window === 'undefined' || !window.ethereum) {
    throw new Error('MetaMask not found');
  }

  try {
    await window.ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: `0x${REQUIRED_CHAIN_ID.toString(16)}` }],
    });
  } catch (switchError: any) {
    if (switchError.code === 4902) {
      try {
        await window.ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [
            {
              chainId: `0x${REQUIRED_CHAIN_ID.toString(16)}`,
              chainName: NETWORK_NAME,
              nativeCurrency: {
                name: 'BDAG',
                symbol: 'BDAG',
                decimals: 18,
              },
              rpcUrls: [RPC_URL],
              blockExplorerUrls: ['https://awakening.bdagscan.com/'],
            },
          ],
        });
      } catch (addError) {
        throw new Error('Failed to add Awakening Network to MetaMask.');
      }
    } else {
      throw switchError;
    }
  }
}

// Backend-only: Discover all pools and tokens
export async function discoverAllTokens() {
  const provider = new JsonRpcProvider(RPC_URL);
  const factory = new Contract(CONTRACTS.Factory, FACTORY_ABI, provider);

  const poolCount = await factory.allPoolsLength();
  const tokensMap = new Map<string, TokenInfo>();
  const pairs = [];

  for (let i = 0; i < Number(poolCount); i++) {
    const poolAddress = await factory.allPools(i);
    const pool = new Contract(poolAddress, POOL_ABI, provider);

    const token0 = await pool.token0();
    const token1 = await pool.token1();

    if (!tokensMap.has(token0)) {
      tokensMap.set(token0, await getTokenInfo(provider, token0));
    }
    if (!tokensMap.has(token1)) {
      tokensMap.set(token1, await getTokenInfo(provider, token1));
    }

    pairs.push({ token0, token1, pool: poolAddress });
  }

  return {
    tokens: Array.from(tokensMap.values()),
    pairs,
  };
}