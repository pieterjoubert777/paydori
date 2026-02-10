'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useWallet, NETWORK_NAME } from '@/contexts/WalletContext';

interface WalletDropdownProps {
  showNetwork?: boolean;
}

export default function WalletDropdown({ showNetwork = true }: WalletDropdownProps) {
  const router = useRouter();
  const { address, disconnect, connectedWalletType } = useWallet();
  const [showDisconnectMenu, setShowDisconnectMenu] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDisconnectMenu(false);
      }
    };

    if (showDisconnectMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showDisconnectMenu]);

  const handleSoftDisconnect = () => {
    disconnect();
    setShowDisconnectMenu(false);
    router.push('/');
  };

  const handleRevokeAccess = () => {
    const walletName = connectedWalletType === 'metamask' ? 'MetaMask'
      : connectedWalletType === 'trust' ? 'Trust Wallet'
      : connectedWalletType === 'coinbase' ? 'Coinbase Wallet'
      : 'your wallet';

    const confirmMessage = `This will:\n\n1. Disconnect from this app\n2. Revoke this app's permissions in ${walletName}\n\nYou'll need to reconnect and re-approve to use this app again.\n\nContinue?`;

    if (!confirm(confirmMessage)) {
      setShowDisconnectMenu(false);
      return;
    }

    try {
      disconnect();
      setShowDisconnectMenu(false);

      alert(`To complete the disconnection:\n\n1. Open ${walletName}\n2. Go to Connected Sites/Apps\n3. Find and remove this app\n\nYou have been disconnected from the app.`);

      router.push('/');
    } catch (err) {
      console.error('Error during hard disconnect:', err);
    }
  };

  if (!address) {
    return null;
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
      {showNetwork && (
        <div className="glass-card" style={{
          padding: '8px 16px',
          borderRadius: '8px',
          fontSize: '14px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <span className="status-dot status-connected"></span>
          <span style={{ color: 'rgba(232, 228, 217, 0.7)' }}>{NETWORK_NAME}</span>
        </div>
      )}

      {/* Dropdown Disconnect Menu */}
      <div ref={dropdownRef} style={{ position: 'relative' }}>
        <button
          onClick={() => setShowDisconnectMenu(!showDisconnectMenu)}
          className="glass-card"
          style={{
            padding: '8px 16px',
            borderRadius: '8px',
            fontFamily: 'monospace',
            fontSize: '14px',
            cursor: 'pointer',
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            color: 'white',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          {address.slice(0, 6)}...{address.slice(-4)}
          <span style={{ fontSize: '10px', opacity: 0.7 }}>▼</span>
        </button>

        {/* Dropdown Menu */}
        {showDisconnectMenu && (
          <div
            style={{
              position: 'absolute',
              top: 'calc(100% + 8px)',
              right: 0,
              minWidth: '200px',
              background: 'rgba(10, 14, 26, 0.98)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '12px',
              padding: '8px',
              zIndex: 1000,
              boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)'
            }}
          >
            {/* Disconnect Option */}
            <button
              onClick={handleSoftDisconnect}
              style={{
                width: '100%',
                padding: '12px 16px',
                background: 'transparent',
                border: 'none',
                borderRadius: '8px',
                color: 'white',
                fontSize: '14px',
                textAlign: 'left',
                cursor: 'pointer',
                transition: 'all 0.2s',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
              }}
            >
              <div style={{ fontWeight: '500' }}>Disconnect</div>
              <div style={{ fontSize: '12px', color: 'rgba(232, 228, 217, 0.7)' }}>
                Disconnect from app only
              </div>
            </button>

            {/* Hard Disconnect / Revoke Access */}
            <button
              onClick={handleRevokeAccess}
              style={{
                width: '100%',
                padding: '12px 16px',
                background: 'transparent',
                border: 'none',
                borderRadius: '8px',
                color: '#ff4444',
                fontSize: '14px',
                textAlign: 'left',
                cursor: 'pointer',
                transition: 'all 0.2s',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
                marginTop: '4px'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(255, 68, 68, 0.1)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
              }}
            >
              <div style={{ fontWeight: '500' }}>Revoke Access</div>
              <div style={{ fontSize: '12px', color: 'rgba(232, 228, 217, 0.7)' }}>
                Fully disconnect from wallet
              </div>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
