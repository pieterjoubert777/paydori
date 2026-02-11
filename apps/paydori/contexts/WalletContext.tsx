'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { BrowserProvider } from 'ethers';
import { connectWallet, connectWalletSpecific, reconnectWallet, switchToTargetNetwork, NETWORK_NAME, WalletType, getWalletProvider } from '@/lib/web3-universal';

interface WalletContextType {
  address: string | null;
  provider: BrowserProvider | null;
  connectedWalletType: WalletType | null;
  isConnecting: boolean;
  isInitializing: boolean;
  error: string | null;
  showWalletSelector: boolean;
  connect: () => void;
  connectSpecific: (walletType: WalletType) => Promise<void>;
  disconnect: () => void;
  switchNetwork: () => Promise<void>;
  setShowWalletSelector: (show: boolean) => void;
}

const WalletContext = createContext<WalletContextType | undefined>(undefined);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [provider, setProvider] = useState<BrowserProvider | null>(null);
  const [connectedWalletType, setConnectedWalletType] = useState<WalletType | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showWalletSelector, setShowWalletSelector] = useState(false);

  // Debug: Log when showWalletSelector changes
  useEffect(() => {
    console.log('[WalletContext] showWalletSelector changed to:', showWalletSelector);
  }, [showWalletSelector]);

  // Auto-reconnect on page load if user was previously connected
  useEffect(() => {
    const autoReconnect = async () => {
      if (typeof window === 'undefined') {
        setIsInitializing(false);
        return;
      }

      // Check if user was previously connected
      const savedWalletType = localStorage.getItem('connectedWalletType') as WalletType | null;
      if (!savedWalletType) {
        console.log('[WalletContext] No saved wallet type, skipping auto-reconnect');
        setIsInitializing(false);
        return;
      }

      // Only auto-reconnect for supported wallet types
      const supportedTypes: WalletType[] = ['metamask', 'trust', 'coinbase'];
      if (!supportedTypes.includes(savedWalletType)) {
        console.log('[WalletContext] Unsupported wallet type, clearing:', savedWalletType);
        localStorage.removeItem('connectedWalletType');
        setIsInitializing(false);
        return;
      }

      console.log('[WalletContext] Found saved wallet type:', savedWalletType);

      // Get the specific wallet provider (not window.ethereum which Phantom might hijack)
      const walletProvider = getWalletProvider(savedWalletType);
      if (!walletProvider) {
        console.log('[WalletContext] Saved wallet provider not available:', savedWalletType);
        localStorage.removeItem('connectedWalletType');
        setIsInitializing(false);
        return;
      }

      try {
        // Check if wallet is already connected (has permissions) using the specific provider
        const accounts = await walletProvider.request({ method: 'eth_accounts' });

        if (accounts && accounts.length > 0) {
          console.log('[WalletContext] Wallet already connected, fast reconnecting...');
          // Use fast reconnect (no timeout, no user prompt)
          const { address: addr, provider: prov } = await reconnectWallet(savedWalletType);
          setAddress(addr);
          setProvider(prov);
          setConnectedWalletType(savedWalletType);
          console.log('[WalletContext] Fast reconnect successful:', addr);
        } else {
          console.log('[WalletContext] No accounts available, clearing saved wallet type');
          localStorage.removeItem('connectedWalletType');
        }
      } catch (err) {
        console.log('[WalletContext] Auto-reconnect failed:', err);
        localStorage.removeItem('connectedWalletType');
      } finally {
        setIsInitializing(false);
      }
    };

    autoReconnect();
  }, []);

  // Listen for account changes and network changes
  useEffect(() => {
    // Listen for account changes
    if (typeof window !== 'undefined' && window.ethereum) {
      const handleAccountsChanged = (accounts: string[]) => {
        if (accounts.length === 0) {
          // User disconnected from wallet
          setAddress(null);
          setProvider(null);
          setConnectedWalletType(null);
          localStorage.removeItem('connectedWalletType');
        } else {
          // User switched accounts
          setAddress(accounts[0]);
        }
      };

      const handleChainChanged = (chainId: string) => {
        // Reload the page when chain changes
        console.log('[WalletContext] ⚠️ CHAIN CHANGED EVENT - About to reload page!', { chainId });
        console.log('[WalletContext] This will clear all console logs!');
        window.location.reload();
      };

      window.ethereum.on?.('accountsChanged', handleAccountsChanged);
      window.ethereum.on?.('chainChanged', handleChainChanged);

      return () => {
        if (window.ethereum) {
          window.ethereum.removeListener?.('accountsChanged', handleAccountsChanged);
          window.ethereum.removeListener?.('chainChanged', handleChainChanged);
        }
      };
    }
  }, []);

  const connect = () => {
    // Show wallet selector modal instead of directly connecting
    console.log('[WalletContext] connect() called');
    console.log('[WalletContext] showWalletSelector before:', showWalletSelector);
    setShowWalletSelector(true);
    console.log('[WalletContext] setShowWalletSelector(true) called');
  };

  const connectSpecific = async (walletType: WalletType) => {
    console.log('[WalletContext] Attempting to connect to:', walletType);
    setIsConnecting(true);
    setError(null);
    setShowWalletSelector(false); // Close modal

    try {
      console.log('[WalletContext] Calling connectWalletSpecific...');
      const { address: addr, provider: prov } = await connectWalletSpecific(walletType);
      console.log('[WalletContext] Connection successful:', addr);
      setAddress(addr);
      setProvider(prov);
      setConnectedWalletType(walletType);
      // Save wallet type to localStorage for auto-reconnect on page refresh
      localStorage.setItem('connectedWalletType', walletType);
    } catch (err: any) {
      console.log('[WalletContext] Connection error caught:', err);

      // Handle timeout gracefully - wallet may have connected via another method
      if (err.message?.includes('timed out') || err.message?.includes('timeout')) {
        console.log('[WalletContext] Connection timed out, checking if wallet connected anyway...');
        // Try fast reconnect as fallback
        try {
          const { address: addr, provider: prov } = await reconnectWallet(walletType);
          setAddress(addr);
          setProvider(prov);
          setConnectedWalletType(walletType);
          localStorage.setItem('connectedWalletType', walletType);
          console.log('[WalletContext] Fallback reconnect successful:', addr);
          return; // Success! Don't show any error
        } catch (reconnectErr) {
          console.log('[WalletContext] Fallback reconnect also failed:', reconnectErr);
          // Don't show timeout as error - it's confusing to users
          // Just silently fail and let them try again
          return;
        }
      }

      // Handle user rejection gracefully (they closed the popup)
      if (err.code === 4001 || err.code === 'ACTION_REJECTED' || err.message?.includes('user rejected') || err.message?.includes('User rejected')) {
        console.log('[WalletContext] User cancelled wallet connection');
        // Don't show error, don't throw - just exit gracefully
        return;
      }

      // Handle wallet locked error gracefully
      if (err.message?.includes('unlock') || err.message?.includes('WALLET_LOCKED')) {
        console.log('[WalletContext] Wallet appears to be locked');
        setError(err.message);
        return; // Don't throw, just show error
      }

      // Handle other errors
      console.error('[WalletContext] Connection error:', err);
      if (err.message.includes('Wrong Network') || err.message.includes('Chain ID')) {
        setError(err.message);
      } else if (err.message.includes('not detected')) {
        setError(err.message);
      } else {
        setError(err.message);
      }
      // Only throw non-user-rejection errors
      throw err;
    } finally {
      console.log('[WalletContext] Connection attempt finished, isConnecting = false');
      setIsConnecting(false);
    }
  };

  const disconnect = () => {
    setAddress(null);
    setProvider(null);
    setConnectedWalletType(null);
    setError(null);
    // Clear saved wallet type so we don't auto-reconnect
    localStorage.removeItem('connectedWalletType');
  };

  const switchNetwork = async () => {
    try {
      setError('Switching network...');
      await switchToTargetNetwork();
      setError('Network switched! Reconnecting...');
      setTimeout(() => connect(), 1000);
    } catch (err: any) {
      console.error('Network switch error:', err);
      setError(err.message);
      throw err;
    }
  };

  return (
    <WalletContext.Provider
      value={{
        address,
        provider,
        connectedWalletType,
        isConnecting,
        isInitializing,
        error,
        showWalletSelector,
        connect,
        connectSpecific,
        disconnect,
        switchNetwork,
        setShowWalletSelector,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (context === undefined) {
    throw new Error('useWallet must be used within a WalletProvider');
  }
  return context;
}

export { NETWORK_NAME };
