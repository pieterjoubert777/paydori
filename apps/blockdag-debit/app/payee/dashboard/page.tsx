'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useWallet, NETWORK_NAME } from '@/contexts/WalletContext';
import {
  getPayeeDetails,
  isVerifiedPayee,
  DIRECT_DEBIT_CONTRACTS,
  PAYEE_REGISTRY_ABI,
} from '@/lib/web3-directdebit';
import { getPayeeByAddress, removePayee } from '@/lib/id-system';
import WalletSelectorModal from '@/components/WalletSelectorModal';
import CurrencyManager from '@/components/CurrencyManager';

export default function PayeeDashboard() {
  const router = useRouter();
  const { address, provider, connect, connectSpecific, disconnect, switchNetwork, showWalletSelector, setShowWalletSelector, error: walletError } = useWallet();
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [payeeDetails, setPayeeDetails] = useState<any>(null);
  const [isVerified, setIsVerified] = useState(false);
  const [businessId, setBusinessId] = useState<string | null>(null);
  const [isDeactivating, setIsDeactivating] = useState(false);
  const [showDeactivateConfirm, setShowDeactivateConfirm] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [redirectMessage, setRedirectMessage] = useState('');

  useEffect(() => {
    if (address && provider) {
      loadPayeeData();
    }
  }, [address, provider]);

  const loadPayeeData = async () => {
    if (!address || !provider) return;

    setIsLoading(true);
    try {
      // Load blockchain data
      const details = await getPayeeDetails(provider, address);
      setPayeeDetails(details);

      const verified = await isVerifiedPayee(provider, address);
      setIsVerified(verified);

      // Load ID system data
      const payeeIdData = getPayeeByAddress(address);
      if (payeeIdData) {
        setBusinessId(payeeIdData.payeeId);
      }
    } catch (err) {
      console.error('Error loading payee data:', err);
      setStatus('Error loading payee data');
    } finally {
      setIsLoading(false);
    }
  };

  const handleConnect = () => {
    // Shows wallet selector modal
    connect();
  };

  const handleDisconnect = () => {
    disconnect();
    router.push('/');
  };

  const handleSwitchNetwork = async () => {
    try {
      await switchNetwork();
      // Data will reload automatically via useEffect
    } catch (err) {
      // Error handled by context
    }
  };

  const handleDeactivateProfile = async () => {
    if (!address) return;

    setIsDeactivating(true);
    setIsRedirecting(true);
    setRedirectMessage('Deleting profile data...');

    try {
      // Remove from local ID system (GDPR - delete personal data)
      // Note: On-chain data cannot be deleted due to blockchain immutability,
      // but we remove all locally stored personal information
      removePayee(address);

      setShowDeactivateConfirm(false);
      setRedirectMessage('✅ Profile deleted! Disconnecting wallet...');

      // Small delay to show the message
      await new Promise(resolve => setTimeout(resolve, 1000));

      setRedirectMessage('Redirecting to home page...');
      disconnect();

      // Another small delay before redirect
      await new Promise(resolve => setTimeout(resolve, 500));

      router.push('/');
    } catch (error: any) {
      console.error('Error deleting profile:', error);
      setStatus(`❌ Failed: ${error.message}`);
      setIsRedirecting(false);
      setTimeout(() => setStatus(''), 5000);
    } finally {
      setIsDeactivating(false);
    }
  };

  const getStatusBadge = (isVerified: boolean, isActive: boolean) => {
    let badge = { text: 'Unverified', color: '#6b7280' };

    if (!isActive) {
      badge = { text: 'Inactive', color: '#ff8800' };
    } else if (isVerified) {
      badge = { text: 'Verified', color: '#00ff88' };
    }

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
            Please connect your wallet to view your business dashboard
          </p>
          <button
            onClick={handleConnect}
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
      </div>
    );
  }

  if (!payeeDetails || !payeeDetails.legalName) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a0e1a', padding: '24px' }}>
        <div className="glass-card" style={{ padding: '48px', borderRadius: '24px', textAlign: 'center', maxWidth: '500px' }}>
          <div style={{ fontSize: '64px', marginBottom: '24px' }}>⚠️</div>
          <h2 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '12px' }}>Not Registered</h2>
          <p style={{ color: '#9ca3af', marginBottom: '24px', fontSize: '14px' }}>
            You haven't registered as a business yet. Register to start receiving recurring payments.
          </p>
          <Link
            href="/payee/register"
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
            Register as Business
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', position: 'relative', overflow: 'hidden' }}>
      {/* Redirect Overlay */}
      {isRedirecting && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(10, 14, 26, 0.95)',
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          gap: '24px'
        }}>
          <div className="animate-pulse-slow" style={{ fontSize: '64px' }}>
            🗑️
          </div>
          <div style={{
            fontSize: '20px',
            fontWeight: '600',
            color: 'white',
            textAlign: 'center'
          }}>
            {redirectMessage}
          </div>
          <div style={{
            width: '200px',
            height: '4px',
            background: 'rgba(255, 255, 255, 0.1)',
            borderRadius: '2px',
            overflow: 'hidden'
          }}>
            <div
              className="animate-pulse-slow"
              style={{
                width: '50%',
                height: '100%',
                background: 'linear-gradient(90deg, #ff4444, #ff6666)',
                borderRadius: '2px',
                animation: 'loading-bar 1.5s ease-in-out infinite'
              }}
            />
          </div>
          <style jsx>{`
            @keyframes loading-bar {
              0% { transform: translateX(-100%); }
              50% { transform: translateX(100%); }
              100% { transform: translateX(-100%); }
            }
          `}</style>
        </div>
      )}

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
                Business Dashboard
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
            <div className="glass-card" style={{
              padding: '8px 16px',
              borderRadius: '8px',
              fontFamily: 'monospace',
              fontSize: '14px'
            }}>
              {address.slice(0, 6)}...{address.slice(-4)}
            </div>
            <button
              onClick={handleDisconnect}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: '500',
                background: 'rgba(255, 68, 68, 0.1)',
                border: '1px solid rgba(255, 68, 68, 0.3)',
                color: '#ff4444',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(255, 68, 68, 0.2)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(255, 68, 68, 0.1)';
              }}
            >
              Disconnect
            </button>
          </div>
        </nav>

        {/* Main Content */}
        <main style={{ maxWidth: '1280px', margin: '0 auto', padding: '24px 16px' }}>
          {/* Error/Status Messages */}
          {(walletError || status) && (
            <div className="glass-card slide-in" style={{
              marginBottom: '24px',
              padding: '16px',
              borderRadius: '12px',
              border: (walletError || status.includes('Error'))
                ? '1px solid rgba(255, 68, 68, 0.3)'
                : '1px solid rgba(6, 182, 212, 0.3)',
              background: (walletError || status.includes('Error'))
                ? 'rgba(255, 68, 68, 0.05)'
                : 'rgba(6, 182, 212, 0.05)'
            }}>
              <p style={{
                fontSize: '14px',
                color: (walletError || status.includes('Error')) ? '#ff4444' : '#00d4ff'
              }}>
                {walletError || status}
              </p>
              {walletError?.includes('Wrong Network') && (
                <button
                  onClick={handleSwitchNetwork}
                  className="btn-primary"
                  style={{
                    marginTop: '12px',
                    padding: '8px 16px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: '500',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'white'
                  }}
                >
                  Switch to {NETWORK_NAME}
                </button>
              )}
            </div>
          )}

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
                  {payeeDetails.legalName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h2 style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '4px' }}>{payeeDetails.legalName}</h2>
                  <p style={{ color: '#9ca3af', fontSize: '14px', marginBottom: '8px' }}>{payeeDetails.contactEmail}</p>
                  {getStatusBadge(payeeDetails.isVerified, payeeDetails.isActive)}
                </div>
              </div>
              <Link
                href="/payee/register"
                style={{ color: '#06b6d4', textDecoration: 'none', fontSize: '14px', fontWeight: '500' }}
              >
                Edit Profile
              </Link>
            </div>

            {/* Business ID Display */}
            {businessId && (
              <div style={{
                padding: '16px',
                borderRadius: '12px',
                background: 'rgba(6, 182, 212, 0.1)',
                border: '1px solid rgba(6, 182, 212, 0.3)'
              }}>
                <div style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '6px', fontWeight: '500' }}>
                  YOUR BUSINESS ID
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                  <div style={{
                    fontFamily: 'monospace',
                    fontSize: '20px',
                    fontWeight: 'bold',
                    color: '#00d4ff',
                    letterSpacing: '2px'
                  }}>
                    {businessId}
                  </div>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(businessId);
                      setStatus('✅ Business ID copied to clipboard!');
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

            {/* Verification Warning */}
            {!isVerified && (
              <div style={{
                padding: '16px',
                borderRadius: '12px',
                background: 'rgba(255, 68, 68, 0.1)',
                border: '1px solid rgba(255, 68, 68, 0.3)',
                marginTop: '16px'
              }}>
                <div style={{ display: 'flex', alignItems: 'start', gap: '12px' }}>
                  <span style={{ fontSize: '20px' }}>⚠️</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '14px', fontWeight: '600', color: '#ff4444', marginBottom: '6px' }}>
                      Account Not Verified
                    </div>
                    <div style={{ fontSize: '12px', color: '#fca5a5', marginBottom: '12px', lineHeight: '1.6' }}>
                      Your account must be verified before you can create mandates. Please contact the platform administrator or use the verification tool if you have admin access.
                    </div>
                    <Link
                      href="/admin/verify-payee"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '8px 16px',
                        borderRadius: '8px',
                        fontSize: '13px',
                        fontWeight: '500',
                        background: 'rgba(255, 68, 68, 0.2)',
                        border: '1px solid rgba(255, 68, 68, 0.4)',
                        color: '#ff4444',
                        textDecoration: 'none',
                        cursor: 'pointer'
                      }}
                    >
                      🔐 Admin Verification Tool
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {/* Suggest migration if no ID */}
            {!businessId && (
              <div style={{
                padding: '16px',
                borderRadius: '12px',
                background: 'rgba(255, 152, 0, 0.1)',
                border: '1px solid rgba(255, 152, 0, 0.3)',
                marginTop: '16px'
              }}>
                <div style={{ display: 'flex', alignItems: 'start', gap: '12px' }}>
                  <span style={{ fontSize: '20px' }}>💡</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '13px', fontWeight: '600', color: '#ffb74d', marginBottom: '4px' }}>
                      Generate Your Business ID
                    </div>
                    <div style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '12px' }}>
                      Get a human-readable ID (BUS-XXXXXX) for easier tracking and customer service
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
              { label: 'Active Customers', value: '0', icon: '👥', color: '#06b6d4' },
              { label: 'Monthly Revenue', value: '$0.00', icon: '💵', color: '#00ff88' },
              { label: 'Total Mandates', value: '0', icon: '📝', color: '#3b82f6' },
              { label: 'Success Rate', value: '--', icon: '✅', color: '#8b5cf6' }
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

          {/* Main Content */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '24px',
            marginBottom: '24px'
          }}>
            {/* Active Mandates */}
            <div className="glass-card" style={{
              padding: '24px',
              borderRadius: '16px'
            }}>
              <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>Active Mandates</h3>
              <div style={{ textAlign: 'center', padding: '32px 16px' }}>
                <div style={{ fontSize: '48px', marginBottom: '12px' }}>📋</div>
                <p style={{ color: '#9ca3af', fontSize: '14px' }}>
                  No active mandates yet
                </p>
              </div>
            </div>

            {/* Recent Payments */}
            <div className="glass-card" style={{
              padding: '24px',
              borderRadius: '16px'
            }}>
              <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>Recent Payments</h3>
              <div style={{ textAlign: 'center', padding: '32px 16px' }}>
                <div style={{ fontSize: '48px', marginBottom: '12px' }}>💳</div>
                <p style={{ color: '#9ca3af', fontSize: '14px' }}>
                  No payments received yet
                </p>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="glass-card" style={{
            padding: '24px',
            borderRadius: '16px'
          }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>Quick Actions</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
              <Link
                href="/mandates/create"
                className="btn-primary"
                style={{
                  padding: '16px',
                  borderRadius: '12px',
                  textDecoration: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  textAlign: 'center',
                  border: 'none',
                  color: 'white',
                  fontWeight: '600',
                  fontSize: '14px',
                  transition: 'all 0.2s ease'
                }}
              >
                <span style={{ fontSize: '18px' }}>➕</span>
                Create New Mandate
              </Link>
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
                📋 View All Mandates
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
                title="Coming soon - Create a mandate first"
              >
                💳 Payment History (Coming Soon)
              </div>
              <Link
                href="/payee/register"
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
                ⚙️ Business Settings
              </Link>
            </div>
          </div>

          {/* Currency Management */}
          {payeeDetails && (
            <CurrencyManager
              userType="payee"
              currentCurrencies={payeeDetails.acceptedCurrencies || []}
              registryAddress={DIRECT_DEBIT_CONTRACTS.PayeeRegistry}
              registryABI={PAYEE_REGISTRY_ABI}
              provider={provider}
              onUpdate={loadPayeeData}
            />
          )}

          {/* Profile Settings */}
          {payeeDetails && (
            <div className="glass-card" style={{
              padding: '24px',
              borderRadius: '16px',
              marginTop: '24px'
            }}>
              <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px' }}>
                ⚙️ Business Profile
              </h3>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
                  <div>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Legal Name</div>
                    <div style={{ fontSize: '15px', color: 'white' }}>{payeeDetails.legalName}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Business Number</div>
                    <div style={{ fontSize: '15px', color: 'white' }}>{payeeDetails.businessNumber || 'Not set'}</div>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
                  <div>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Contact Email</div>
                    <div style={{ fontSize: '15px', color: 'white' }}>{payeeDetails.contactEmail || 'Not set'}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Creditor Scheme ID</div>
                    <div style={{ fontSize: '15px', color: 'white' }}>{payeeDetails.creditorSchemeId || 'Auto-generated'}</div>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
                  <div>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Registered</div>
                    <div style={{ fontSize: '15px', color: 'white' }}>
                      {payeeDetails.registeredAt ? new Date(Number(payeeDetails.registeredAt) * 1000).toLocaleDateString() : 'Unknown'}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Last Updated</div>
                    <div style={{ fontSize: '15px', color: 'white' }}>
                      {payeeDetails.updatedAt && payeeDetails.updatedAt > 0 ? new Date(Number(payeeDetails.updatedAt) * 1000).toLocaleDateString() : 'Never'}
                    </div>
                  </div>
                </div>
              </div>

              <div style={{
                marginTop: '20px',
                padding: '12px 16px',
                borderRadius: '8px',
                background: 'rgba(255, 152, 0, 0.1)',
                border: '1px solid rgba(255, 152, 0, 0.3)',
                fontSize: '12px',
                color: '#ffb74d'
              }}>
                💡 Business details (name, email, business number) are stored on the blockchain and cannot be modified after registration.
                To update these details, you would need to delete your profile and re-register.
                Currency settings can be managed above.
              </div>
            </div>
          )}

          {/* Danger Zone - GDPR Right to Erasure */}
          <div className="glass-card" style={{
            padding: '24px',
            borderRadius: '16px',
            marginTop: '24px',
            border: '1px solid rgba(255, 68, 68, 0.3)',
            background: 'rgba(255, 68, 68, 0.02)'
          }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '8px', color: '#ff4444' }}>
              🗑️ Delete Profile
            </h3>
            <p style={{ fontSize: '13px', color: '#9ca3af', marginBottom: '16px', lineHeight: '1.5' }}>
              You have the right to delete your profile and personal data (GDPR Article 17).
              This will remove your business information and prevent future payments.
            </p>

            {!showDeactivateConfirm ? (
              <button
                onClick={() => setShowDeactivateConfirm(true)}
                disabled={isDeactivating}
                style={{
                  padding: '12px 24px',
                  borderRadius: '10px',
                  fontSize: '14px',
                  fontWeight: '600',
                  background: 'rgba(255, 68, 68, 0.1)',
                  border: '1px solid rgba(255, 68, 68, 0.4)',
                  color: '#ff4444',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(255, 68, 68, 0.2)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'rgba(255, 68, 68, 0.1)';
                }}
              >
                Delete Profile
              </button>
            ) : (
              <div style={{
                padding: '16px',
                borderRadius: '12px',
                background: 'rgba(255, 68, 68, 0.1)',
                border: '1px solid rgba(255, 68, 68, 0.3)'
              }}>
                <p style={{ fontSize: '14px', fontWeight: '600', color: '#ff4444', marginBottom: '12px' }}>
                  Are you sure you want to delete your profile?
                </p>
                <div style={{ fontSize: '12px', color: '#fca5a5', marginBottom: '16px', lineHeight: '1.6' }}>
                  <p style={{ marginBottom: '8px' }}>This will:</p>
                  <ul style={{ marginLeft: '16px', marginBottom: '8px' }}>
                    <li>Remove your business details from our system</li>
                    <li>Delete your Business ID ({businessId || 'BUS-XXXXXX'})</li>
                    <li>Prevent new mandates from being created</li>
                  </ul>
                  <p style={{ fontStyle: 'italic', color: '#9ca3af', marginBottom: '8px' }}>
                    Note: Due to blockchain immutability, on-chain records cannot be deleted but will be marked as inactive.
                    Historical transaction records are retained for legal/audit purposes as required by financial regulations.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '12px' }}>
                  <button
                    onClick={handleDeactivateProfile}
                    disabled={isDeactivating}
                    style={{
                      padding: '10px 20px',
                      borderRadius: '8px',
                      fontSize: '13px',
                      fontWeight: '600',
                      background: '#ff4444',
                      border: 'none',
                      color: 'white',
                      cursor: isDeactivating ? 'wait' : 'pointer',
                      opacity: isDeactivating ? 0.7 : 1
                    }}
                  >
                    {isDeactivating ? 'Deleting...' : 'Yes, Delete My Profile'}
                  </button>
                  <button
                    onClick={() => setShowDeactivateConfirm(false)}
                    disabled={isDeactivating}
                    style={{
                      padding: '10px 20px',
                      borderRadius: '8px',
                      fontSize: '13px',
                      fontWeight: '500',
                      background: 'transparent',
                      border: '1px solid rgba(255, 255, 255, 0.2)',
                      color: '#9ca3af',
                      cursor: 'pointer'
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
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
