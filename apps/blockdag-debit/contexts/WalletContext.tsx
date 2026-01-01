'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { BrowserProvider } from 'ethers';
import { connectWallet, switchToAwakeningNetwork, NETWORK_NAME } from '@/lib/web3-universal';

interface WalletContextType {
  address: string | null;
  provider: BrowserProvider | null;
  isConnecting: boolean;
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => void;
  switchNetwork: () => Promise<void>;
}

const WalletContext = createContext<WalletContextType | undefined>(undefined);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [provider, setProvider] = useState<BrowserProvider | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Check if wallet is already connected on mount (silently, no popup)
  useEffect(() => {
    const checkConnection = async () => {
      if (typeof window !== 'undefined' && window.ethereum) {
        try {
          // This is a silent check - won't trigger MetaMask popup
          const accounts = await window.ethereum.request({ method: 'eth_accounts' });
          if (accounts.length > 0) {
            // Wallet is already connected, restore connection silently
            const prov = new BrowserProvider(window.ethereum);
            setAddress(accounts[0]);
            setProvider(prov);
          }
        } catch (err) {
          console.error('Failed to check existing connection:', err);
        }
      }
    };

    checkConnection();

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

      const handleChainChanged = () => {
        // Reload the page when chain changes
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

  const connect = async () => {
    setIsConnecting(true);
    setError(null);
    try {
      const { address: addr, provider: prov } = await connectWallet();
      setAddress(addr);
      setProvider(prov);
    } catch (err: any) {
      console.error('Connection error:', err);
      if (err.message.includes('Wrong Network') || err.message.includes('Chain ID')) {
        setError(err.message);
      } else if (err.message.includes('MetaMask not found')) {
        setError('MetaMask not detected. Please install MetaMask extension.');
      } else {
        setError(err.message);
      }
      throw err;
    } finally {
      setIsConnecting(false);
    }
  };

  const disconnect = () => {
    setAddress(null);
    setProvider(null);
    setError(null);
  };

  const switchNetwork = async () => {
    try {
      setError('Switching network...');
      await switchToAwakeningNetwork();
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
        isConnecting,
        error,
        connect,
        disconnect,
        switchNetwork,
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
