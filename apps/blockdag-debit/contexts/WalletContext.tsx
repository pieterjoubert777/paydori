'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { BrowserProvider } from 'ethers';
import { connectWallet, connectWalletSpecific, switchToTargetNetwork, NETWORK_NAME, WalletType } from '@/lib/web3-universal';

interface WalletContextType {
  address: string | null;
  provider: BrowserProvider | null;
  connectedWalletType: WalletType | null;
  isConnecting: boolean;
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
  const [error, setError] = useState<string | null>(null);
  const [showWalletSelector, setShowWalletSelector] = useState(false);

  // Debug: Log when showWalletSelector changes
  useEffect(() => {
    console.log('[WalletContext] showWalletSelector changed to:', showWalletSelector);
  }, [showWalletSelector]);

  // Listen for account changes and network changes only
  useEffect(() => {
    // DO NOT auto-connect on page load - user must explicitly click connect button

    // Listen for account changes
    if (typeof window !== 'undefined' && window.ethereum) {
      const handleAccountsChanged = (accounts: string[]) => {
        if (accounts.length === 0) {
          // User disconnected
          setAddress(null);
          setProvider(null);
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
      setConnectedWalletType(walletType); // Store which wallet was used
    } catch (err: any) {
      console.log('[WalletContext] Connection error caught:', err);

      // Handle user rejection gracefully (they closed the popup)
      if (err.code === 4001 || err.code === 'ACTION_REJECTED' || err.message?.includes('user rejected') || err.message?.includes('User rejected')) {
        console.log('[WalletContext] User cancelled wallet connection');
        // Don't show error, don't throw - just exit gracefully
        return;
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
