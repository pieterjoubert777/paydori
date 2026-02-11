'use client';

import { useState } from 'react';

export type WalletType = 'metamask' | 'trust' | 'coinbase' | 'walletconnect';

interface WalletOption {
  id: WalletType;
  name: string;
  description: string;
  icon: string;
  detectFunction: () => boolean;
}

interface WalletSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectWallet: (walletType: WalletType) => void;
}

const WALLET_OPTIONS: WalletOption[] = [
  {
    id: 'metamask',
    name: 'MetaMask',
    description: 'Connect with MetaMask browser extension',
    icon: '🦊',
    detectFunction: () => {
      if (typeof window === 'undefined') return false;

      const ethereum = window.ethereum as any;

      // Check providers array first (more reliable with multiple wallets)
      if (ethereum?.providers) {
        // MetaMask is detected if there's a provider with isMetaMask=true but NOT isTrust=true
        return ethereum.providers.some((p: any) => p.isMetaMask && !p.isTrust);
      }

      // Fallback: Check window.ethereum directly
      return !!(ethereum?.isMetaMask && !ethereum?.isTrust);
    }
  },
  {
    id: 'trust',
    name: 'Trust Wallet',
    description: 'Connect with Trust Wallet browser extension',
    icon: '🛡️',
    detectFunction: () => {
      if (typeof window === 'undefined') return false;

      const ethereum = window.ethereum as any;
      const trustwallet = (window as any).trustwallet;

      // Check for dedicated trustwallet object (newer Trust Wallet versions)
      if (trustwallet?.ethereum) {
        console.log('[WalletSelectorModal] Trust Wallet detected via window.trustwallet.ethereum');
        return true;
      }

      // Also check window.trustwallet directly
      if (trustwallet) {
        console.log('[WalletSelectorModal] Trust Wallet detected via window.trustwallet');
        return true;
      }

      // Check providers array first (Trust is usually here with multiple wallets)
      if (ethereum?.providers) {
        const found = ethereum.providers.some((p: any) => p.isTrust || p.isTrustWallet);
        if (found) {
          console.log('[WalletSelectorModal] Trust Wallet detected in providers array');
          return true;
        }
      }

      // Fallback: Check window.ethereum directly
      if (ethereum?.isTrust || ethereum?.isTrustWallet) {
        console.log('[WalletSelectorModal] Trust Wallet detected via window.ethereum flags');
        return true;
      }

      // Additional check: Trust Wallet may inject as isMetaMask:true but have Trust-specific methods
      // This is a heuristic - if there's an ethereum provider but MetaMask is NOT in providers array
      // and window.trustwallet exists in any form, consider it detected
      if (ethereum && !ethereum.isMetaMask && (window as any).trustWallet) {
        console.log('[WalletSelectorModal] Trust Wallet detected via heuristic (non-MetaMask provider with trustWallet)');
        return true;
      }

      return false;
    }
  },
  {
    id: 'coinbase',
    name: 'Coinbase Wallet',
    description: 'Connect with Coinbase Wallet',
    icon: '🔵',
    detectFunction: () => {
      if (typeof window === 'undefined') return false;

      const ethereum = window.ethereum as any;

      // Check providers array first
      if (ethereum?.providers) {
        return ethereum.providers.some((p: any) => p.isCoinbaseWallet);
      }

      // Fallback: Check window.ethereum directly
      return !!(ethereum?.isCoinbaseWallet);
    }
  },
  // WalletConnect commented out - requires separate implementation with QR code
  // Will be added in future update
  // {
  //   id: 'walletconnect',
  //   name: 'WalletConnect',
  //   description: 'Connect with WalletConnect protocol',
  //   icon: '🔗',
  //   detectFunction: () => false
  // }
];

export default function WalletSelectorModal({ isOpen, onClose, onSelectWallet }: WalletSelectorModalProps) {
  const [selectedWallet, setSelectedWallet] = useState<WalletType | null>(null);

  console.log('[WalletSelectorModal] Render called - isOpen:', isOpen);

  if (!isOpen) {
    console.log('[WalletSelectorModal] Returning null because isOpen is false');
    return null;
  }

  console.log('[WalletSelectorModal] Rendering modal...');

  const handleWalletClick = (walletType: WalletType) => {
    console.log('[WalletSelectorModal] Wallet clicked:', walletType);
    setSelectedWallet(walletType);
    console.log('[WalletSelectorModal] Calling onSelectWallet...');
    onSelectWallet(walletType);
    console.log('[WalletSelectorModal] onSelectWallet called');
  };

  const getAvailableWallets = () => {
    // Debug: Log what's available in window
    if (typeof window !== 'undefined') {
      const ethereum = window.ethereum as any;
      const trustwallet = (window as any).trustwallet;
      console.log('[WalletSelectorModal] Debug - window.ethereum:', {
        exists: !!ethereum,
        isMetaMask: ethereum?.isMetaMask,
        isTrust: ethereum?.isTrust,
        isTrustWallet: ethereum?.isTrustWallet,
        isCoinbaseWallet: ethereum?.isCoinbaseWallet,
        hasProviders: !!ethereum?.providers,
        providersCount: ethereum?.providers?.length
      });
      console.log('[WalletSelectorModal] Debug - window.trustwallet:', {
        exists: !!trustwallet,
        hasEthereum: !!trustwallet?.ethereum
      });
      if (ethereum?.providers) {
        console.log('[WalletSelectorModal] Debug - providers:', ethereum.providers.map((p: any, i: number) => ({
          index: i,
          isMetaMask: p.isMetaMask,
          isTrust: p.isTrust,
          isTrustWallet: p.isTrustWallet,
          isCoinbaseWallet: p.isCoinbaseWallet
        })));
      }
    }

    const wallets = WALLET_OPTIONS.map(wallet => ({
      ...wallet,
      isInstalled: wallet.detectFunction()
    }));
    console.log('[WalletSelectorModal] Available wallets:', wallets.map(w => ({
      id: w.id,
      isInstalled: w.isInstalled
    })));
    return wallets;
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
      onClick={onClose}
    >
      {/* Backdrop */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.7)',
          backdropFilter: 'blur(8px)'
        }}
      />

      {/* Modal */}
      <div
        className="glass-card"
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: '480px',
          padding: '32px',
          borderRadius: '16px',
          background: 'rgba(10, 14, 26, 0.95)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <h2 style={{
              fontSize: '24px',
              fontWeight: 'bold',
              color: '#ffffff'
            }}>
              Connect Wallet
            </h2>
            <button
              onClick={onClose}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#9ca3af',
                fontSize: '24px',
                cursor: 'pointer',
                padding: '0',
                width: '32px',
                height: '32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '8px',
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)';
                e.currentTarget.style.color = '#ffffff';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
                e.currentTarget.style.color = '#9ca3af';
              }}
            >
              ×
            </button>
          </div>
          <p style={{
            fontSize: '14px',
            color: '#9ca3af'
          }}>
            Choose your preferred wallet to connect
          </p>
        </div>

        {/* Wallet Options */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {getAvailableWallets().map((wallet) => (
            <button
              key={wallet.id}
              onClick={() => handleWalletClick(wallet.id)}
              disabled={false}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '16px',
                padding: '16px',
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '12px',
                cursor: 'pointer',
                transition: 'all 0.2s',
                textAlign: 'left',
                opacity: wallet.isInstalled ? 1 : 0.7
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)';
                e.currentTarget.style.borderColor = 'rgba(0, 212, 255, 0.5)';
                e.currentTarget.style.transform = 'translateY(-2px)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
                e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)';
                e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              {/* Icon */}
              <div style={{
                fontSize: '32px',
                width: '48px',
                height: '48px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'rgba(255, 255, 255, 0.05)',
                borderRadius: '12px'
              }}>
                {wallet.icon}
              </div>

              {/* Info */}
              <div style={{ flex: 1 }}>
                <div style={{
                  fontSize: '16px',
                  fontWeight: '600',
                  color: '#ffffff',
                  marginBottom: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  {wallet.name}
                  {wallet.isInstalled && (
                    <span style={{
                      fontSize: '11px',
                      padding: '2px 8px',
                      background: 'rgba(34, 197, 94, 0.2)',
                      color: '#22c55e',
                      borderRadius: '4px',
                      fontWeight: '500'
                    }}>
                      Detected
                    </span>
                  )}
                  {!wallet.isInstalled && wallet.id !== 'walletconnect' && (
                    <span style={{
                      fontSize: '11px',
                      padding: '2px 8px',
                      background: 'rgba(239, 68, 68, 0.2)',
                      color: '#ef4444',
                      borderRadius: '4px',
                      fontWeight: '500'
                    }}>
                      Not Installed
                    </span>
                  )}
                </div>
                <div style={{
                  fontSize: '13px',
                  color: '#9ca3af'
                }}>
                  {wallet.description}
                </div>
              </div>

              {/* Arrow */}
              <div style={{
                fontSize: '20px',
                color: '#00d4ff'
              }}>
                →
              </div>
            </button>
          ))}
        </div>

        {/* Footer */}
        <div style={{
          marginTop: '24px',
          padding: '16px',
          background: 'rgba(59, 130, 246, 0.1)',
          border: '1px solid rgba(59, 130, 246, 0.2)',
          borderRadius: '8px'
        }}>
          <p style={{
            fontSize: '12px',
            color: '#93c5fd',
            margin: 0,
            textAlign: 'center'
          }}>
            💡 Don't have a wallet? Install{' '}
            <a
              href="https://metamask.io/download/"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: '#60a5fa',
                textDecoration: 'underline'
              }}
            >
              MetaMask
            </a>
            {' '}or{' '}
            <a
              href="https://trustwallet.com/download"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: '#60a5fa',
                textDecoration: 'underline'
              }}
            >
              Trust Wallet
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
