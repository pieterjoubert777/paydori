import { BrowserProvider, Contract, formatUnits, parseUnits } from 'ethers';

// Base Sepolia Testnet Configuration
export const NETWORK_CONFIG = {
  chainId: 84532,
  chainName: "Base Sepolia",
  rpcUrl: "https://sepolia.base.org",
  explorerUrl: "https://sepolia.basescan.org",
  nativeCurrency: {
    name: "Ethereum",
    symbol: "ETH",
    decimals: 18
  }
};

// Uniswap V2 on Base
export const UNISWAP_V2 = {
  Factory: "0x8909Dc15e40173Ff4699343b6eB8132c65e18eC6",
  Router: "0x4752ba5dbc23f44d87826276bf6fd6b1c372ad24",
};

// Test tokens on Base Sepolia (Mock tokens for testing)
export const STABLECOINS = {
  USDC: "0x6F74A75dffc02BaafbDcEDeF4508F2931d0608BE", // Mock USDC (6 decimals)
  USDbC: "0xfDd62342b004AfA5456e8f08CB704238ecaa8d69", // Mock USDbC (6 decimals)
  DAI: "0x4BBe9439A8Bb3D2E4762e4163885e2506113A407",  // Mock DAI (18 decimals)
};

// Our deployed contracts on Base Sepolia
export const DIRECT_DEBIT_CONTRACTS = {
  PayeeRegistry: "0x7ff9813dD346c18674ff2CEa421C5Eb14798824e",
  PayerRegistry: "0x4CE92397a4B17A48cd6626012195f5fB10f51836",
  PriceOracle: "0xCF8A642629311B4a262F803bf13089B4Faa341f9",
  DirectDebitRegistry: "0x460296684EF7b5Bd9b6767eeCc5E39e5BcC410Cc",
  AutoSwapPaymentQueue: "0xe8017456FE3e4E9be33B5b6cC4FaA4148Eaf60Ba",
};

export const FEE_COLLECTOR = "0xE5d037730E2f3d58391E724652B8833077aBe0f2";

// Fee configuration
export const FRONTEND_FEE_BPS = 5; // 0.05% (5 basis points)

// ABIs
export const ERC20_ABI = [
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function balanceOf(address) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
];

export const UNISWAP_V2_ROUTER_ABI = [
  "function factory() view returns (address)",
  "function WETH() view returns (address)",
  "function swapExactTokensForTokens(uint amountIn, uint amountOutMin, address[] calldata path, address to, uint deadline) returns (uint[] memory amounts)",
  "function swapTokensForExactTokens(uint amountOut, uint amountInMax, address[] calldata path, address to, uint deadline) returns (uint[] memory amounts)",
  "function getAmountsOut(uint amountIn, address[] calldata path) view returns (uint[] memory amounts)",
  "function getAmountsIn(uint amountOut, address[] calldata path) view returns (uint[] memory amounts)",
];

export const UNISWAP_V2_FACTORY_ABI = [
  "function getPair(address tokenA, address tokenB) view returns (address pair)",
  "function allPairs(uint) view returns (address pair)",
  "function allPairsLength() view returns (uint)",
];

export const UNISWAP_V2_PAIR_ABI = [
  "function getReserves() view returns (uint112 reserve0, uint112 reserve1, uint32 blockTimestampLast)",
  "function token0() view returns (address)",
  "function token1() view returns (address)",
];

// Connect wallet to Base network
export async function connectWallet() {
  if (typeof window === 'undefined' || !window.ethereum) {
    throw new Error('MetaMask not found. Please install MetaMask extension.');
  }

  const provider = new BrowserProvider(window.ethereum);
  await provider.send("eth_requestAccounts", []);

  const network = await provider.getNetwork();
  const currentChainId = Number(network.chainId);

  if (currentChainId !== NETWORK_CONFIG.chainId) {
    throw new Error(
      `Wrong Network! Please switch to ${NETWORK_CONFIG.chainName} (Chain ID: ${NETWORK_CONFIG.chainId}).\n` +
      `Currently on Chain ID: ${currentChainId}`
    );
  }

  const signer = await provider.getSigner();
  const address = await signer.getAddress();

  return { provider, signer, address };
}

// Switch to Base network
export async function switchToBaseNetwork() {
  if (typeof window === 'undefined' || !window.ethereum) {
    throw new Error('MetaMask not found');
  }

  try {
    await window.ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: `0x${NETWORK_CONFIG.chainId.toString(16)}` }],
    });
  } catch (switchError: any) {
    // Network doesn't exist, add it
    if (switchError.code === 4902) {
      try {
        await window.ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [
            {
              chainId: `0x${NETWORK_CONFIG.chainId.toString(16)}`,
              chainName: NETWORK_CONFIG.chainName,
              nativeCurrency: NETWORK_CONFIG.nativeCurrency,
              rpcUrls: [NETWORK_CONFIG.rpcUrl],
              blockExplorerUrls: [NETWORK_CONFIG.explorerUrl],
            },
          ],
        });
      } catch (addError) {
        throw new Error('Failed to add Base network to MetaMask.');
      }
    } else {
      throw switchError;
    }
  }
}

// Get token balance
export async function getTokenBalance(
  provider: BrowserProvider,
  tokenAddress: string,
  userAddress: string
): Promise<string> {
  try {
    const token = new Contract(tokenAddress, ERC20_ABI, provider);
    const balance = await token.balanceOf(userAddress);
    const decimals = await token.decimals();
    return formatUnits(balance, decimals);
  } catch (error: any) {
    console.error(`Error getting balance for ${tokenAddress}:`, error);
    throw new Error(`Failed to get token balance: ${error.message}`);
  }
}

// Get token info
export async function getTokenInfo(provider: BrowserProvider, tokenAddress: string) {
  const token = new Contract(tokenAddress, ERC20_ABI, provider);
  const [name, symbol, decimals] = await Promise.all([
    token.name(),
    token.symbol(),
    token.decimals(),
  ]);
  return { address: tokenAddress, name, symbol, decimals: Number(decimals) };
}

// Get swap quote from Uniswap V2
export async function getQuote(
  provider: BrowserProvider,
  tokenIn: string,
  tokenOut: string,
  amountIn: string,
  tokenInDecimals: number = 6
) {
  try {
    const router = new Contract(UNISWAP_V2_ROUTER_ABI[0], UNISWAP_V2_ROUTER_ABI, provider);
    const amountInWei = parseUnits(amountIn, tokenInDecimals);

    const path = [tokenIn, tokenOut];
    const amounts = await router.getAmountsOut(amountInWei, path);

    // Calculate our frontend fee (0.05%)
    const frontendFee = (amountInWei * BigInt(FRONTEND_FEE_BPS)) / BigInt(10000);
    const amountInAfterFee = amountInWei - frontendFee;

    // Get quote for amount after our fee
    const amountsAfterFee = await router.getAmountsOut(amountInAfterFee, path);
    const amountOut = amountsAfterFee[amountsAfterFee.length - 1];

    return {
      amountOut: formatUnits(amountOut, tokenInDecimals),
      frontendFee: formatUnits(frontendFee, tokenInDecimals),
      path,
    };
  } catch (error: any) {
    console.error('Error getting quote:', error);
    throw new Error('Failed to get swap quote. Pool may not exist.');
  }
}

// Approve token
export async function approveToken(
  signer: any,
  tokenAddress: string,
  amount: string,
  decimals: number = 6
) {
  try {
    const token = new Contract(tokenAddress, ERC20_ABI, signer);
    const amountWei = parseUnits(amount, decimals);

    const currentAllowance = await token.allowance(
      await signer.getAddress(),
      UNISWAP_V2.Router
    );

    if (currentAllowance < amountWei) {
      const tx = await token.approve(UNISWAP_V2.Router, amountWei);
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

// Execute swap with frontend fee
export async function executeSwap(
  signer: any,
  tokenIn: string,
  tokenOut: string,
  amountIn: string,
  minAmountOut: string,
  toAddress: string,
  tokenInDecimals: number = 6,
  tokenOutDecimals: number = 6
) {
  try {
    const router = new Contract(UNISWAP_V2.Router, UNISWAP_V2_ROUTER_ABI, signer);
    const amountInWei = parseUnits(amountIn, tokenInDecimals);

    // Calculate frontend fee (0.05%)
    const frontendFee = (amountInWei * BigInt(FRONTEND_FEE_BPS)) / BigInt(10000);
    const amountInAfterFee = amountInWei - frontendFee;

    // Transfer fee to collector (if collector is set)
    if (FEE_COLLECTOR !== "0x0000000000000000000000000000000000000000") {
      const tokenInContract = new Contract(tokenIn, ERC20_ABI, signer);
      const feeTx = await tokenInContract.transfer(FEE_COLLECTOR, frontendFee);
      await feeTx.wait();
    }

    const minOutWei = parseUnits(minAmountOut, tokenOutDecimals);
    const path = [tokenIn, tokenOut];
    const deadline = Math.floor(Date.now() / 1000) + 60 * 20; // 20 minutes

    const tx = await router.swapExactTokensForTokens(
      amountInAfterFee,
      minOutWei,
      path,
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
    if (error.message?.includes('INSUFFICIENT_OUTPUT_AMOUNT')) {
      throw new Error('Price moved too much. Try increasing slippage tolerance.');
    }

    throw new Error(`Swap failed: ${error.shortMessage || error.message || 'Unknown error'}`);
  }
}

// Check if pair exists
export async function checkPairExists(
  provider: BrowserProvider,
  tokenA: string,
  tokenB: string
): Promise<boolean> {
  try {
    const factory = new Contract(UNISWAP_V2.Factory, UNISWAP_V2_FACTORY_ABI, provider);
    const pairAddress = await factory.getPair(tokenA, tokenB);
    return pairAddress !== "0x0000000000000000000000000000000000000000";
  } catch (error) {
    return false;
  }
}
