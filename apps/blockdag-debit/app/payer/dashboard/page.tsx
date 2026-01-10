'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ethers } from 'ethers';
import { useWallet, NETWORK_NAME } from '@/contexts/WalletContext';
import {
  getPayerDetails,
  isVerifiedPayer,
  PayerStatus,
  PayerType,
  DIRECT_DEBIT_CONTRACTS,
  PAYER_REGISTRY_ABI,
} from '@/lib/web3-directdebit';
import { getPayerByAddress } from '@/lib/id-system';
import WalletSelectorModal from '@/components/WalletSelectorModal';
import CurrencyManager from '@/components/CurrencyManager';

export default function PayerDashboard() {
  const router = useRouter();
  const { address, provider, connect, connectSpecific, showWalletSelector, setShowWalletSelector, disconnect, connectedWalletType } = useWallet();
  const [signer, setSigner] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [payerDetails, setPayerDetails] = useState<any>(null);
  const [isVerified, setIsVerified] = useState(false);
  const [payerId, setPayerId] = useState<string | null>(null);
  const [showDisconnectMenu, setShowDisconnectMenu] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (address && provider) {
      setIsLoading(true); // Start loading when wallet connects
      loadPayerData();
    } else if (!address) {
      setIsLoading(false);
    }
  }, [address, provider]);

  useEffect(() => {
    if (provider && address) {
      provider.getSigner().then(setSigner);
    }
  }, [provider, address]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDisconnectMenu(false);
      }
    };

    if (showDisconnectMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }
  }, [showDisconnectMenu]);

  const loadPayerData = async () => {
    if (!provider || !address) return;

    try {
      // Load blockchain data
      const details = await getPayerDetails(provider, address);
      console.log('[PayerDashboard] Loaded payer details:', details);
      console.log('[PayerDashboard] Status value:', details.status, 'Type:', typeof details.status);
      setPayerDetails(details);

      const verified = await isVerifiedPayer(provider, address);
      setIsVerified(verified);

      // Load ID system data
      const payerIdData = getPayerByAddress(address);
      if (payerIdData) {
        setPayerId(payerIdData.payerId);
      }

      setIsLoading(false);
    } catch (err) {
      console.error('Error loading payer data:', err);
      setIsLoading(false);
    }
  };

  const handleDisconnect = () => {
    setPayerDetails(null);
    setPayerId(null);
    setSigner(null);
    router.push('/');
  };

  const handleRevokeAccess = async () => {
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
      // Disconnect from app immediately so user doesn't need to click button
      disconnect();

      setShowDisconnectMenu(false);

      // Show instructions
      alert(`✅ Disconnected from app!\n\n📱 Next step: Open ${walletName} and manually revoke this app's permissions:\n\n1. Open ${walletName}\n2. Go to Settings → Connected Sites/Apps\n3. Find "localhost:3002" or this app\n4. Click "Disconnect" or "Revoke"`);
    } catch (error) {
      console.error('Error during revoke:', error);
      setShowDisconnectMenu(false);
    }
  };

  const getStatusBadge = (stat: PayerStatus) => {
    const badges: Record<PayerStatus, { text: string; color: string }> = {
      [PayerStatus.UNVERIFIED]: { text: 'Unverified', color: '#6b7280' },
      [PayerStatus.PENDING]: { text: 'Pending', color: '#ffaa00' },
      [PayerStatus.VERIFIED]: { text: 'Verified', color: '#00ff88' },
      [PayerStatus.REJECTED]: { text: 'Rejected', color: '#ff4444' },
      [PayerStatus.SUSPENDED]: { text: 'Suspended', color: '#ff8800' },
    };
    const badge = badges[stat] || { text: 'Unknown', color: '#6b7280' }; // Default for unexpected status

    return (
      <span style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '4px 12px',
        background: `${badge.color}20`,
        border: `1px solid ${badge.color}40`,
        borderRadius: '12px',
        fontSize: '13px',
        fontWeight: '500',
        color: badge.color
      }}>
        <span className="status-dot" style={{ background: badge.color, boxShadow: `0 0 10px ${badge.color}` }}></span>
        {badge.text}
      </span>
    );
  };

  const formatCurrency = (amount: bigint, decimals: number) => {
    return parseFloat(ethers.formatUnits(amount, decimals)).toFixed(2);
  };

  if (isLoading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a0e1a' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="animate-pulse-slow" style={{ fontSize: '48px', marginBottom: '16px' }}>⏳</div>
          <p style={{ color: '#9ca3af' }}>Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (!address) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a0e1a' }}>
        <div className="glass-card" style={{ padding: '48px', borderRadius: '24px', textAlign: 'center', maxWidth: '400px' }}>
          <div style={{ fontSize: '64px', marginBottom: '24px' }}>🔐</div>
          <h2 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '12px' }}>Connect Your Wallet</h2>
          <p style={{ color: '#9ca3af', marginBottom: '24px', fontSize: '14px' }}>
            Please connect your wallet to view your payer dashboard
          </p>
          <button
            onClick={() => {
              console.log('[PayerDashboard] Connect button clicked');
              console.log('[PayerDashboard] showWalletSelector before:', showWalletSelector);
              connect();
              console.log('[PayerDashboard] connect() called');
            }}
            className="btn-primary"
            style={{
              width: '100%',
              padding: '12px',
              borderRadius: '12px',
              fontWeight: '600',
              border: 'none',
              cursor: 'pointer',
              color: 'white'
            }}
          >
            Connect Wallet
          </button>
          {status && (
            <div className="slide-in" style={{
              marginTop: '16px',
              padding: '12px',
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: '8px',
              color: '#fca5a5',
              fontSize: '14px'
            }}>
              {status}
            </div>
          )}
        </div>

        {/* Wallet Selector Modal */}
        <WalletSelectorModal
          isOpen={showWalletSelector}
          onClose={() => setShowWalletSelector(false)}
          onSelectWallet={connectSpecific}
        />
      </div>
    );
  }

  // Only show "not registered" if we're done loading and truly not registered
  if (!isLoading && (!payerDetails || payerDetails.status === PayerStatus.UNVERIFIED)) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a0e1a', padding: '24px' }}>
        <div className="glass-card" style={{ padding: '48px', borderRadius: '24px', textAlign: 'center', maxWidth: '500px' }}>
          <div style={{ fontSize: '64px', marginBottom: '24px' }}>⚠️</div>
          <h2 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '12px' }}>Not Registered</h2>
          <p style={{ color: '#9ca3af', marginBottom: '24px', fontSize: '14px' }}>
            You haven't registered as a payer yet. Register to start creating mandates and making automated payments.
          </p>
          <Link
            href="/payer/register"
            className="btn-primary"
            style={{
              display: 'inline-block',
              padding: '12px 32px',
              borderRadius: '12px',
              fontWeight: '600',
              textDecoration: 'none',
              border: 'none',
              color: 'white'
            }}
          >
            Register as Payer
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', position: 'relative', overflow: 'hidden' }}>
      {/* Background */}
      <div style={{
        position: 'fixed',
        inset: 0,
        background: '#0a0e1a',
        zIndex: 0
      }}>
        <div style={{
          position: 'absolute',
          top: 0,
          left: '25%',
          width: '384px',
          height: '384px',
          background: 'rgba(6, 182, 212, 0.1)',
          borderRadius: '50%',
          filter: 'blur(80px)'
        }}></div>
        <div style={{
          position: 'absolute',
          bottom: 0,
          right: '25%',
          width: '384px',
          height: '384px',
          background: 'rgba(59, 130, 246, 0.1)',
          borderRadius: '50%',
          filter: 'blur(80px)'
        }}></div>
      </div>

      <div style={{ position: 'relative', zIndex: 10 }}>
        {/* Navigation */}
        <nav style={{
          maxWidth: '1280px',
          margin: '0 auto',
          padding: '24px 16px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
            <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: '12px', textDecoration: 'none' }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '8px',
                background: 'linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 'bold',
                fontSize: '18px',
                color: 'white'
              }}>
                DD
              </div>
              <h1 style={{
                fontSize: '24px',
                fontWeight: 'bold',
                background: 'linear-gradient(90deg, #06b6d4 0%, #3b82f6 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text'
              }}>
                Payer Dashboard
              </h1>
            </Link>

            <Link
              href="/"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 16px',
                borderRadius: '8px',
                fontSize: '14px',
                fontWeight: '500',
                color: '#9ca3af',
                textDecoration: 'none',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = '#00d4ff';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = '#9ca3af';
              }}
            >
              ← Back to Home
            </Link>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="status-dot status-connected"></span>
              <span style={{ color: '#9ca3af', fontSize: '14px' }}>{NETWORK_NAME}</span>
            </div>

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
                  {/* Soft Disconnect */}
                  <button
                    onClick={() => {
                      disconnect();
                      setShowDisconnectMenu(false);
                    }}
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
                    <div style={{ fontSize: '12px', color: '#9ca3af' }}>
                      Disconnect from app only
                    </div>
                  </button>

                  {/* Hard Disconnect */}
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
                    <div style={{ fontSize: '12px', color: '#9ca3af' }}>
                      Fully disconnect from wallet
                    </div>
                  </button>
                </div>
              )}
            </div>
          </div>
        </nav>

        {/* Main Content */}
        <main style={{ maxWidth: '1280px', margin: '0 auto', padding: '24px 16px' }}>
          {/* Profile Card */}
          <div className="glass-card" style={{
            padding: '24px',
            borderRadius: '16px',
            marginBottom: '24px'
          }}>
            <div style={{ display: 'flex', alignItems: 'start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px', marginBottom: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <div className="token-icon" style={{
                  width: '48px',
                  height: '48px',
                  fontSize: '20px',
                  fontWeight: 'bold'
                }}>
                  {payerDetails.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h2 style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '4px' }}>{payerDetails.name}</h2>
                  <p style={{ color: '#9ca3af', fontSize: '14px', marginBottom: '8px' }}>{payerDetails.email}</p>
                  {getStatusBadge(payerDetails.status)}
                </div>
              </div>
              <Link
                href="/payer/register"
                style={{ color: '#06b6d4', textDecoration: 'none', fontSize: '14px', fontWeight: '500' }}
              >
                Edit Profile
              </Link>
            </div>

            {/* Payer ID Display */}
            {payerId && (
              <div style={{
                padding: '16px',
                borderRadius: '12px',
                background: 'rgba(6, 182, 212, 0.1)',
                border: '1px solid rgba(6, 182, 212, 0.3)'
              }}>
                <div style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '6px', fontWeight: '500' }}>
                  YOUR PAYER ID
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                  <div style={{
                    fontFamily: 'monospace',
                    fontSize: '20px',
                    fontWeight: 'bold',
                    color: '#00d4ff',
                    letterSpacing: '2px'
                  }}>
                    {payerId}
                  </div>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(payerId);
                      setStatus('✅ Payer ID copied to clipboard!');
                      setTimeout(() => setStatus(''), 3000);
                    }}
                    className="glass-card"
                    style={{
                      padding: '8px 16px',
                      borderRadius: '8px',
                      fontSize: '13px',
                      fontWeight: '500',
                      border: '1px solid rgba(6, 182, 212, 0.3)',
                      color: '#00d4ff',
                      cursor: 'pointer',
                      background: 'rgba(6, 182, 212, 0.05)',
                      transition: 'all 0.2s ease',
                      whiteSpace: 'nowrap'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(6, 182, 212, 0.15)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'rgba(6, 182, 212, 0.05)';
                    }}
                  >
                    📋 Copy ID
                  </button>
                </div>
              </div>
            )}

            {/* Suggest migration if no ID */}
            {!payerId && (
              <div style={{
                padding: '16px',
                borderRadius: '12px',
                background: 'rgba(255, 152, 0, 0.1)',
                border: '1px solid rgba(255, 152, 0, 0.3)'
              }}>
                <div style={{ display: 'flex', alignItems: 'start', gap: '12px' }}>
                  <span style={{ fontSize: '20px' }}>💡</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '13px', fontWeight: '600', color: '#ffb74d', marginBottom: '4px' }}>
                      Generate Your Payer ID
                    </div>
                    <div style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '12px' }}>
                      Get a human-readable ID (PAY-XXXXXX) for easier tracking and support
                    </div>
                    <Link
                      href="/migrate-ids"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '8px 16px',
                        borderRadius: '8px',
                        fontSize: '13px',
                        fontWeight: '500',
                        background: 'rgba(255, 152, 0, 0.2)',
                        border: '1px solid rgba(255, 152, 0, 0.4)',
                        color: '#ffb74d',
                        textDecoration: 'none',
                        cursor: 'pointer'
                      }}
                    >
                      🔄 Generate ID Now
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Stats Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '16px',
            marginBottom: '24px'
          }}>
            {[
              { label: 'Active Mandates', value: '0', icon: '📄', color: '#06b6d4' },
              { label: 'Upcoming Payments', value: '0', icon: '📅', color: '#00ff88' },
              { label: 'This Month', value: '$0.00', icon: '💰', color: '#3b82f6' },
              { label: 'Success Rate', value: '--', icon: '📊', color: '#8b5cf6' }
            ].map((stat, idx) => (
              <div key={idx} className="glass-card" style={{
                padding: '20px',
                borderRadius: '12px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ color: '#9ca3af', fontSize: '13px' }}>{stat.label}</span>
                  <span style={{ fontSize: '24px' }}>{stat.icon}</span>
                </div>
                <div style={{
                  fontSize: '28px',
                  fontWeight: 'bold',
                  background: `linear-gradient(135deg, ${stat.color} 0%, ${stat.color}99 100%)`,
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  backgroundClip: 'text'
                }}>
                  {stat.value}
                </div>
              </div>
            ))}
          </div>

          {/* Main Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '24px'
          }}>
            {/* Mandates */}
            <div className="glass-card" style={{
              padding: '24px',
              borderRadius: '16px'
            }}>
              <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>Active Mandates</h3>
              <div style={{ textAlign: 'center', padding: '32px 16px' }}>
                <div style={{ fontSize: '48px', marginBottom: '12px' }}>📋</div>
                <p style={{ color: '#9ca3af', fontSize: '14px', marginBottom: '16px' }}>
                  No mandates to approve yet
                </p>
                <p style={{ color: '#6b7280', fontSize: '12px', fontStyle: 'italic' }}>
                  Businesses create mandates which you can approve here
                </p>
              </div>
            </div>

          </div>

          {/* Quick Actions */}
          <div className="glass-card" style={{
            padding: '24px',
            borderRadius: '16px',
            marginTop: '24px'
          }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>Quick Actions</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
              <Link
                href="/mandates"
                className="glass-card"
                style={{
                  padding: '16px',
                  borderRadius: '12px',
                  textDecoration: 'none',
                  display: 'block',
                  textAlign: 'center',
                  border: '1px solid rgba(6, 182, 212, 0.3)',
                  color: '#06b6d4',
                  fontWeight: '500',
                  fontSize: '14px'
                }}
              >
                📋 View Approved Mandates
              </Link>
              <div
                className="glass-card"
                style={{
                  padding: '16px',
                  borderRadius: '12px',
                  display: 'block',
                  textAlign: 'center',
                  color: '#6b7280',
                  fontWeight: '500',
                  fontSize: '14px',
                  cursor: 'not-allowed',
                  opacity: 0.6
                }}
                title="Coming soon - Approve pending mandates"
              >
                ✅ Pending Approvals (Coming Soon)
              </div>
              <Link
                href="/payments"
                className="glass-card"
                style={{
                  padding: '16px',
                  borderRadius: '12px',
                  textDecoration: 'none',
                  display: 'block',
                  textAlign: 'center',
                  color: 'white',
                  fontWeight: '500',
                  fontSize: '14px'
                }}
              >
                💰 Payment History
              </Link>
            </div>
          </div>

          {/* Currency Management */}
          {payerDetails && (
            <CurrencyManager
              userType="payer"
              currentCurrencies={payerDetails.preferredCurrencies || []}
              registryAddress={DIRECT_DEBIT_CONTRACTS.PayerRegistry}
              registryABI={PAYER_REGISTRY_ABI}
              provider={provider}
              onUpdate={loadPayerData}
            />
          )}
        </main>
      </div>

      {/* Wallet Selector Modal */}
      <WalletSelectorModal
        isOpen={showWalletSelector}
        onClose={() => setShowWalletSelector(false)}
        onSelectWallet={connectSpecific}
      />
    </div>
  );
}
