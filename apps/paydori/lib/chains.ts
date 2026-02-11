/**
 * PayDori — Centralized Chain Configuration
 *
 * All supported EVM chains and their contract addresses in one place.
 * The active chain is selected via NEXT_PUBLIC_CHAIN env var (defaults to 'baseSepolia').
 */

export interface ChainConfig {
  chainId: number;
  chainName: string;
  rpcUrl: string;
  explorerUrl: string;
  nativeCurrency: {
    name: string;
    symbol: string;
    decimals: number;
  };
  contracts: {
    // Swap infrastructure
    factory?: string;
    router?: string;
    // Direct debit infrastructure
    payerRegistry?: string;
    payeeRegistry?: string;
    priceOracle?: string;
    directDebitRegistry?: string;
    autoSwapPaymentQueue?: string;
  };
  tokens: Record<string, { address: string; decimals: number; name: string }>;
  swapType: 'paydori-amm' | 'uniswap-v2' | 'none';
  feeBps?: number;
  feeCollector?: string;
}

export const CHAINS: Record<string, ChainConfig> = {
  baseSepolia: {
    chainId: 84532,
    chainName: 'Base Sepolia',
    rpcUrl: 'https://sepolia.base.org',
    explorerUrl: 'https://sepolia.basescan.org',
    nativeCurrency: { name: 'Ethereum', symbol: 'ETH', decimals: 18 },
    contracts: {
      // Uniswap V2 on Base Sepolia
      factory: '0x8909Dc15e40173Ff4699343b6eB8132c65e18eC6',
      router: '0x4752ba5dbc23f44d87826276bf6fd6b1c372ad24',
      // Direct debit contracts
      payerRegistry: '0x4CE92397a4B17A48cd6626012195f5fB10f51836',
      payeeRegistry: '0x7ff9813dD346c18674ff2CEa421C5Eb14798824e',
      priceOracle: '0xCF8A642629311B4a262F803bf13089B4Faa341f9',
      directDebitRegistry: '0x16e0Cd751B4F5366fC892F4f7E7C6Dd4BbA5bbBa',
      autoSwapPaymentQueue: '0xe8017456FE3e4E9be33B5b6cC4FaA4148Eaf60Ba',
    },
    tokens: {
      WETH: { address: '0x4200000000000000000000000000000000000006', decimals: 18, name: 'Wrapped ETH' },
      USDC: { address: '0x6F74A75dffc02BaafbDcEDeF4508F2931d0608BE', decimals: 6, name: 'USD Coin' },
      USDbC: { address: '0xfDd62342b004AfA5456e8f08CB704238ecaa8d69', decimals: 6, name: 'USD Base Coin' },
      DAI: { address: '0x4BBe9439A8Bb3D2E4762e4163885e2506113A407', decimals: 18, name: 'Dai Stablecoin' },
      USDT: { address: '0xF19f4490A7fCCfEf2DaB8199ACDB2Dc1B9027C18', decimals: 6, name: 'Tether USD' },
    },
    swapType: 'uniswap-v2',
    feeBps: 5, // 0.05% frontend fee
    feeCollector: '0xE5d037730E2f3d58391E724652B8833077aBe0f2',
  },

  base: {
    chainId: 8453,
    chainName: 'Base',
    rpcUrl: 'https://mainnet.base.org',
    explorerUrl: 'https://basescan.org',
    nativeCurrency: { name: 'Ethereum', symbol: 'ETH', decimals: 18 },
    contracts: {
      // TODO: Deploy contracts on Base mainnet
    },
    tokens: {},
    swapType: 'uniswap-v2',
  },

  awakening: {
    chainId: 1043,
    chainName: 'BlockDAG Awakening',
    rpcUrl: 'https://rpc.awakening.bdagscan.com',
    explorerUrl: 'https://awakening.bdagscan.com',
    nativeCurrency: { name: 'BDAG', symbol: 'BDAG', decimals: 18 },
    contracts: {
      factory: '0x3b1Da3d83C8a2a428dc2bC6768D984c25f0777c8',
      router: '0x8fA6f812316aA87683f22e884bc5ABE2D9b23E59',
    },
    tokens: {
      TokenA: { address: '0x7ff9813dD346c18674ff2CEa421C5Eb14798824e', decimals: 18, name: 'Test Token A' },
      TokenB: { address: '0x4CE92397a4B17A48cd6626012195f5fB10f51836', decimals: 18, name: 'Test Token B' },
    },
    swapType: 'paydori-amm',
  },
};

// Active chain (selected via env var, defaults to baseSepolia)
const chainKey = process.env.NEXT_PUBLIC_CHAIN || 'baseSepolia';

export const ACTIVE_CHAIN: ChainConfig = CHAINS[chainKey] || CHAINS.baseSepolia;

// Helper functions
export function getChainByKey(key: string): ChainConfig {
  const chain = CHAINS[key];
  if (!chain) throw new Error(`Unknown chain: ${key}`);
  return chain;
}

export function getChainById(chainId: number): ChainConfig | undefined {
  return Object.values(CHAINS).find(c => c.chainId === chainId);
}

export function getAllChainKeys(): string[] {
  return Object.keys(CHAINS);
}
