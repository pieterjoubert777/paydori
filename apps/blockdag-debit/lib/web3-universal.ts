
import { BrowserProvider, Contract, formatUnits, parseUnits, JsonRpcProvider } from 'ethers';

// ✅ Only these addresses are hardcoded (deployed once, never change)
export const CONTRACTS = {
  Factory: "0x8909Dc15e40173Ff4699343b6eB8132c65e18eC6", // Uniswap V2 Factory on Base
  UniversalRouter: "0x4752ba5dbc23f44d87826276bf6fd6b1c372ad24", // Uniswap V2 Router on Base
  // Test tokens (Mock ERC20s)
  TokenA: "0x6F74A75dffc02BaafbDcEDeF4508F2931d0608BE", // Mock USDC
  TokenB: "0x4BBe9439A8Bb3D2E4762e4163885e2506113A407", // Mock DAI
};

export const REQUIRED_CHAIN_ID = 84532;
export const NETWORK_NAME = "Base Sepolia";
export const RPC_URL = "https://sepolia.base.org";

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

export type WalletType = 'metamask' | 'trust' | 'coinbase' | 'walletconnect';

// Detect specific wallet providers
export function getWalletProvider(walletType: WalletType): any {
  if (typeof window === 'undefined') return null;

  const ethereum = window.ethereum as any;

  console.log(`[getWalletProvider] Looking for ${walletType}`);
  console.log('[getWalletProvider] window.ethereum exists:', !!ethereum);
  console.log('[getWalletProvider] ethereum.providers exists:', !!ethereum?.providers);

  if (ethereum?.providers) {
    console.log(`[getWalletProvider] Found ${ethereum.providers.length} providers:`,
      ethereum.providers.map((p: any) => ({
        isTrust: p.isTrust,
        isMetaMask: p.isMetaMask,
        isCoinbaseWallet: p.isCoinbaseWallet
      }))
    );
  }

  switch (walletType) {
    case 'metamask':
      // IMPORTANT: Check providers array FIRST (most reliable with multiple wallets)
      if (ethereum?.providers) {
        // Find MetaMask but EXCLUDE Trust Wallet (Trust sets isMetaMask=true for compatibility)
        const metamask = ethereum.providers.find((p: any) => p.isMetaMask && !p.isTrust);
        if (metamask) {
          console.log('[getWalletProvider] Found MetaMask in providers array');
          return metamask;
        }
      }
      // Fallback: Use window.ethereum if it's MetaMask AND NOT Trust Wallet
      if (ethereum?.isMetaMask && !ethereum?.isTrust) {
        console.log('[getWalletProvider] Using window.ethereum as MetaMask');
        return ethereum;
      }
      console.log('[getWalletProvider] MetaMask not found');
      return null;

    case 'trust':
      // Check for dedicated window.trustwallet object (newer Trust Wallet versions)
      // This is the MOST reliable way to get Trust Wallet
      const trustwallet = (window as any).trustwallet;
      if (trustwallet?.ethereum) {
        console.log('[getWalletProvider] Found Trust Wallet via window.trustwallet.ethereum');
        return trustwallet.ethereum;
      }

      // Also check if window.trustwallet itself is the provider
      if (trustwallet && typeof trustwallet.request === 'function') {
        console.log('[getWalletProvider] Found Trust Wallet via window.trustwallet (direct)');
        return trustwallet;
      }

      // Check for window.trustWallet (capital W) which some versions use
      const trustWallet = (window as any).trustWallet;
      if (trustWallet?.ethereum) {
        console.log('[getWalletProvider] Found Trust Wallet via window.trustWallet.ethereum');
        return trustWallet.ethereum;
      }
      if (trustWallet && typeof trustWallet.request === 'function') {
        console.log('[getWalletProvider] Found Trust Wallet via window.trustWallet (direct)');
        return trustWallet;
      }

      // IMPORTANT: Check providers array (reliable with multiple wallets)
      if (ethereum?.providers) {
        // Find Trust Wallet (it sets both isMetaMask=true AND isTrust=true or isTrustWallet)
        const trust = ethereum.providers.find((p: any) => p.isTrust || p.isTrustWallet);
        if (trust) {
          console.log('[getWalletProvider] Found Trust Wallet in providers array');
          return trust;
        }
      }

      // Fallback: Use window.ethereum if it has isTrust or isTrustWallet flag
      if (ethereum?.isTrust || ethereum?.isTrustWallet) {
        console.log('[getWalletProvider] Using window.ethereum as Trust Wallet');
        return ethereum;
      }

      // LAST RESORT: If Trust Wallet requested but not specifically detected,
      // try using window.ethereum anyway - Trust Wallet may inject without flags
      if (ethereum) {
        console.log('[getWalletProvider] Trust Wallet not specifically detected, trying window.ethereum as fallback');
        return ethereum;
      }

      console.log('[getWalletProvider] Trust Wallet not found and no ethereum provider available');
      return null;

    case 'coinbase':
      // Coinbase Wallet injects as window.ethereum with isCoinbaseWallet flag
      if (ethereum?.isCoinbaseWallet) {
        console.log('[getWalletProvider] Using window.ethereum as Coinbase Wallet');
        return ethereum;
      }
      // If multiple wallets, Coinbase might be in providers array
      if (ethereum?.providers) {
        const coinbase = ethereum.providers.find((p: any) => p.isCoinbaseWallet);
        if (coinbase) {
          console.log('[getWalletProvider] Found Coinbase Wallet in providers array');
          return coinbase;
        }
      }
      console.log('[getWalletProvider] Coinbase Wallet not found');
      return null;

    case 'walletconnect':
      // WalletConnect requires separate implementation
      // For now, fall back to default provider
      console.log('[getWalletProvider] WalletConnect requested (not fully implemented)');
      return ethereum;

    default:
      console.log('[getWalletProvider] Unknown wallet type, returning default ethereum');
      return ethereum;
  }
}

// Connect to specific wallet
export async function connectWalletSpecific(walletType: WalletType) {
  if (typeof window === 'undefined') {
    throw new Error('Wallet connection only available in browser.');
  }

  console.log(`[web3-universal] Attempting to connect to ${walletType}...`);

  const walletProvider = getWalletProvider(walletType);

  if (!walletProvider) {
    const walletNames = {
      metamask: 'MetaMask',
      trust: 'Trust Wallet',
      coinbase: 'Coinbase Wallet',
      walletconnect: 'WalletConnect'
    };
    console.error(`[web3-universal] ${walletNames[walletType]} provider not found`);
    throw new Error(
      `${walletNames[walletType]} not detected. Please install ${walletNames[walletType]} extension or try a different wallet.`
    );
  }

  console.log('[web3-universal] Wallet provider found:', walletProvider);
  console.log('[web3-universal] Provider flags:', {
    isTrust: walletProvider.isTrust,
    isMetaMask: walletProvider.isMetaMask,
    isCoinbaseWallet: walletProvider.isCoinbaseWallet
  });
  console.log('[web3-universal] Provider chainId:', walletProvider.chainId);
  console.log('[web3-universal] Provider selectedAddress:', walletProvider.selectedAddress);

  // For Trust Wallet, use a robust multi-attempt connection approach
  if (walletType === 'trust') {
    console.log('[web3-universal] ========== TRUST WALLET CONNECTION ==========');

    // Helper function to switch/add network
    const ensureCorrectNetwork = async (provider: any) => {
      try {
        const chainIdHex = await provider.request({ method: 'eth_chainId' });
        const currentChainId = parseInt(chainIdHex, 16);

        if (currentChainId !== REQUIRED_CHAIN_ID) {
          console.log('[web3-universal] Switching to Base Sepolia...');
          try {
            await provider.request({
              method: 'wallet_switchEthereumChain',
              params: [{ chainId: `0x${REQUIRED_CHAIN_ID.toString(16)}` }],
            });
          } catch (switchErr: any) {
            if (switchErr.code === 4902) {
              await provider.request({
                method: 'wallet_addEthereumChain',
                params: [{
                  chainId: `0x${REQUIRED_CHAIN_ID.toString(16)}`,
                  chainName: NETWORK_NAME,
                  nativeCurrency: { name: 'Ethereum', symbol: 'ETH', decimals: 18 },
                  rpcUrls: [RPC_URL],
                  blockExplorerUrls: ['https://sepolia.basescan.org/'],
                }],
              });
            } else if (switchErr.code !== 4001) {
              throw switchErr;
            }
          }
          await new Promise(resolve => setTimeout(resolve, 300));
        }
      } catch (e) {
        console.log('[web3-universal] Network check/switch error:', e);
      }
    };

    // Method 1: Check if already connected (no popup needed)
    try {
      console.log('[web3-universal] Checking if already connected...');
      const accounts = await walletProvider.request({ method: 'eth_accounts' });

      if (accounts && accounts.length > 0) {
        console.log('[web3-universal] ✅ Already connected:', accounts[0]);
        await ensureCorrectNetwork(walletProvider);
        const provider = new BrowserProvider(walletProvider);
        return { provider, signer: await provider.getSigner(), address: accounts[0] };
      }
    } catch (e) {
      console.log('[web3-universal] eth_accounts check failed:', e);
    }

    // Method 2: Request connection with multi-method detection
    // Trust Wallet often doesn't resolve the promise but does connect
    console.log('[web3-universal] Requesting connection (check Trust Wallet popup)...');

    let connectionResolved = false;
    let resolvedAccounts: string[] = [];
    let userRejected = false;
    let rejectionError: any = null;
    let eventDetectedAccount: string | null = null;

    // Set up accountsChanged listener as backup detection method
    const handleAccountsChanged = (accounts: string[]) => {
      console.log('[web3-universal] accountsChanged event fired:', accounts);
      if (accounts && accounts.length > 0) {
        eventDetectedAccount = accounts[0];
      }
    };

    // Add event listener if available
    if (walletProvider.on) {
      console.log('[web3-universal] Adding accountsChanged listener');
      walletProvider.on('accountsChanged', handleAccountsChanged);
    }

    // Start the request but don't await it directly
    walletProvider.request({ method: 'eth_requestAccounts' })
      .then((accounts: string[]) => {
        console.log('[web3-universal] eth_requestAccounts resolved:', accounts);
        connectionResolved = true;
        resolvedAccounts = accounts || [];
      })
      .catch((err: any) => {
        console.log('[web3-universal] eth_requestAccounts error:', err.code, err.message || err);
        // Track user rejection to exit loop early
        if (err.code === 4001 || err.message?.includes('rejected') || err.message?.includes('denied')) {
          userRejected = true;
          rejectionError = err;
        }
      });

    // Also try the deprecated enable() method as fallback for older wallets
    if (typeof walletProvider.enable === 'function') {
      console.log('[web3-universal] Also trying enable() method as fallback');
      walletProvider.enable()
        .then((accounts: string[]) => {
          console.log('[web3-universal] enable() resolved:', accounts);
          if (!connectionResolved && accounts && accounts.length > 0) {
            connectionResolved = true;
            resolvedAccounts = accounts;
          }
        })
        .catch((err: any) => {
          console.log('[web3-universal] enable() error (ignored):', err.message || err);
        });
    }

    // Poll for connection instead of waiting for promise
    // Trust Wallet sometimes connects but doesn't resolve the promise
    const maxWaitTime = 60000; // 60 seconds max
    const pollInterval = 500; // Check every 500ms for faster response
    const startTime = Date.now();

    try {
      while (Date.now() - startTime < maxWaitTime) {
        // Check if user rejected the connection
        if (userRejected) {
          console.log('[web3-universal] User rejected connection');
          throw rejectionError || new Error('User rejected the connection request');
        }

        // Check if promise resolved with accounts
        if (connectionResolved && resolvedAccounts.length > 0) {
          console.log('[web3-universal] ✅ Connection resolved via promise');
          await ensureCorrectNetwork(walletProvider);
          const provider = new BrowserProvider(walletProvider);
          return { provider, signer: await provider.getSigner(), address: resolvedAccounts[0] };
        }

        // Check if accountsChanged event detected an account
        if (eventDetectedAccount) {
          console.log('[web3-universal] ✅ Connection detected via accountsChanged event:', eventDetectedAccount);
          await ensureCorrectNetwork(walletProvider);
          const provider = new BrowserProvider(walletProvider);
          return { provider, signer: await provider.getSigner(), address: eventDetectedAccount };
        }

        // Also poll eth_accounts in case wallet connected without resolving promise
        try {
          const accounts = await walletProvider.request({ method: 'eth_accounts' });
          if (accounts && accounts.length > 0) {
            console.log('[web3-universal] ✅ Connection detected via polling:', accounts[0]);
            await ensureCorrectNetwork(walletProvider);
            const provider = new BrowserProvider(walletProvider);
            return { provider, signer: await provider.getSigner(), address: accounts[0] };
          }
        } catch (e) {
          // Ignore polling errors
        }

        // Wait before next poll
        await new Promise(resolve => setTimeout(resolve, pollInterval));

        // Log progress every 10 seconds
        const elapsed = Math.floor((Date.now() - startTime) / 1000);
        if (elapsed % 10 === 0 && elapsed > 0) {
          console.log(`[web3-universal] Still waiting for Trust Wallet... (${elapsed}s)`);
        }
      }

      // If we get here, connection timed out
      console.log('[web3-universal] Trust Wallet connection timed out after 60 seconds');
      throw new Error(
        'Trust Wallet connection timed out.\n\n' +
        'Please try:\n' +
        '1. Click the Trust Wallet icon in your browser\n' +
        '2. Make sure the wallet is unlocked\n' +
        '3. Approve the connection request if shown\n' +
        '4. Try connecting again'
      );
    } finally {
      // Clean up event listener
      if (walletProvider.removeListener) {
        walletProvider.removeListener('accountsChanged', handleAccountsChanged);
      }
    }
  }

  try {
    console.log('[web3-universal] Creating BrowserProvider...');
    console.log('[web3-universal] Wallet provider has request method:', typeof walletProvider.request === 'function');
    console.log('[web3-universal] Wallet provider has send method:', typeof walletProvider.send === 'function');

    const provider = new BrowserProvider(walletProvider);
    console.log('[web3-universal] BrowserProvider created successfully');

    // Check if wallet is locked by trying to get existing accounts
    try {
      const existingAccounts = await walletProvider.request({ method: 'eth_accounts' });
      console.log('[web3-universal] Existing accounts check:', existingAccounts);
      if (existingAccounts && existingAccounts.length > 0) {
        console.log('[web3-universal] ⚠️ Wallet already has connected accounts:', existingAccounts);
      }
    } catch (err) {
      console.log('[web3-universal] Could not check existing accounts (wallet might be locked):', err);
    }

    console.log('[web3-universal] Requesting accounts (this opens wallet popup)...');

    // Add timeout for Trust Wallet which sometimes hangs
    const accountsPromise = provider.send("eth_requestAccounts", []).then(
      (result) => {
        console.log('[web3-universal] eth_requestAccounts resolved:', result);
        return result;
      },
      (error) => {
        console.error('[web3-universal] eth_requestAccounts rejected:', error);
        throw error;
      }
    );

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => {
        console.warn('[web3-universal] Connection timeout - 45 seconds elapsed (this may be normal if wallet connected via another method)');
        const walletName = walletType === 'metamask' ? 'MetaMask' : walletType === 'coinbase' ? 'Coinbase Wallet' : 'Wallet';
        reject(new Error(`${walletName} connection timed out. If you are already connected, please ignore this message.`));
      }, 45000) // 45 seconds timeout
    );

    console.log('[web3-universal] Waiting for user to approve in wallet...');
    const accounts = await Promise.race([accountsPromise, timeoutPromise]);
    console.log('[web3-universal] Accounts received:', accounts);

    console.log('[web3-universal] Getting network info...');
    const network = await provider.getNetwork();
    const currentChainId = Number(network.chainId);

    console.log('[web3-universal] Connected to network:', {
      chainId: currentChainId,
      name: network.name,
      wallet: walletType
    });

    if (currentChainId !== REQUIRED_CHAIN_ID) {
      console.error('[web3-universal] Wrong network detected');
      throw new Error(
        `Wrong Network! Please switch to ${NETWORK_NAME} (Chain ID: ${REQUIRED_CHAIN_ID}).\n` +
        `Currently on Chain ID: ${currentChainId}`
      );
    }

    console.log('[web3-universal] Getting signer...');
    const signer = await provider.getSigner();
    const address = await signer.getAddress();

    console.log('[web3-universal] Wallet connected successfully:', address, `(${walletType})`);

    return { provider, signer, address };
  } catch (error: any) {
    // Handle user rejection silently (they closed the popup)
    if (error.code === 4001 || error.code === 'ACTION_REJECTED' || error.message?.includes('user rejected')) {
      console.log(`[web3-universal] User cancelled ${walletType} connection`);
      throw error; // Re-throw but don't log as error
    }

    // Log other errors
    console.error(`[web3-universal] Failed to connect to ${walletType}:`, error);
    console.error('[web3-universal] Error details:', {
      code: error.code,
      message: error.message,
      stack: error.stack
    });
    throw error;
  }
}

/**
 * Fast reconnect for already-connected wallets (no user prompt, no timeout)
 * Use this when eth_accounts already returned accounts
 */
export async function reconnectWallet(walletType: WalletType): Promise<{ provider: BrowserProvider; address: string }> {
  console.log('[web3-universal] Fast reconnecting to', walletType);

  const walletProvider = getWalletProvider(walletType);
  if (!walletProvider) {
    throw new Error(`${walletType} wallet not available`);
  }

  // Create provider - no eth_requestAccounts needed since already connected
  const provider = new BrowserProvider(walletProvider);

  // Get the already-connected accounts (no prompt)
  const accounts = await walletProvider.request({ method: 'eth_accounts' });
  if (!accounts || accounts.length === 0) {
    throw new Error('No accounts available');
  }

  const address = accounts[0];
  console.log('[web3-universal] Fast reconnect successful:', address);

  return { provider, address };
}

// Legacy function - connects to default provider (backward compatibility)
export async function connectWallet() {
  if (typeof window === 'undefined' || !window.ethereum) {
    throw new Error('No wallet detected. Please install MetaMask, Trust Wallet, or Coinbase Wallet.');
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

export async function switchToTargetNetwork() {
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
                name: 'Ethereum',
                symbol: 'ETH',
                decimals: 18,
              },
              rpcUrls: [RPC_URL],
              blockExplorerUrls: ['https://sepolia.basescan.org/'],
            },
          ],
        });
      } catch (addError) {
        throw new Error(`Failed to add ${NETWORK_NAME} to MetaMask.`);
      }
    } else {
      throw switchError;
    }
  }
}

// Legacy alias for backwards compatibility
export const switchToAwakeningNetwork = switchToTargetNetwork;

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