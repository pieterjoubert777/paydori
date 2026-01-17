'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useWallet, NETWORK_NAME } from '@/contexts/WalletContext';
import {
  getPayerDetails,
  isVerifiedPayer,
  PayerStatus,
  DIRECT_DEBIT_CONTRACTS,
  PAYER_REGISTRY_ABI,
  updatePayerEmail,
  updatePayerPhone,
} from '@/lib/web3-directdebit';
import { getPayerByAddress, softDeletePayer } from '@/lib/database';
import WalletSelectorModal from '@/components/WalletSelectorModal';
import CurrencyManager from '@/components/CurrencyManager';

export default function PayerSettings() {
  const router = useRouter();
  const { address, provider, connect, connectSpecific, disconnect, switchNetwork, showWalletSelector, setShowWalletSelector, isInitializing, error: walletError } = useWallet();
  const [mounted, setMounted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [signer, setSigner] = useState<any>(null);
  const [payerDetails, setPayerDetails] = useState<any>(null);
  const [isVerified, setIsVerified] = useState(false);
  const [payerId, setPayerId] = useState<string | null>(null);
  const [isDeactivating, setIsDeactivating] = useState(false);
  const [showDeactivateConfirm, setShowDeactivateConfirm] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [redirectMessage, setRedirectMessage] = useState('');

  // Profile editing states
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSaveStatus, setProfileSaveStatus] = useState('');

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (address && provider) {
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

  const loadPayerData = async () => {
    if (!address || !provider) return;

    setIsLoading(true);
    try {
      // Load blockchain data
      const details = await getPayerDetails(provider, address);
      setPayerDetails(details);

      const verified = await isVerifiedPayer(provider, address);
      setIsVerified(verified);

      // Load database data
      const payerIdData = await getPayerByAddress(address);
      if (payerIdData) {
        setPayerId(payerIdData.payer_id);
      }
    } catch (err) {
      console.error('Error loading payer data:', err);
      setStatus('Error loading payer data');
    } finally {
      setIsLoading(false);
    }
  };

  const handleConnect = () => {
    connect();
  };

  const handleDisconnect = () => {
    disconnect();
    router.push('/');
  };

  const handleSwitchNetwork = async () => {
    try {
      await switchNetwork();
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
      await softDeletePayer(address, 'User requested account deactivation');

      // Clear any other local storage related to this address
      localStorage.removeItem(`payer_currency_order_${address.toLowerCase()}`);

      setShowDeactivateConfirm(false);
      setRedirectMessage('✅ Profile deleted! Disconnecting wallet...');

      await new Promise(resolve => setTimeout(resolve, 1000));

      setRedirectMessage('Redirecting to home page...');
      disconnect();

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

  const getStatusBadge = (stat: PayerStatus) => {
    const badges: Record<PayerStatus, { text: string; color: string }> = {
      [PayerStatus.UNVERIFIED]: { text: 'Unverified', color: '#6b7280' },
      [PayerStatus.PENDING]: { text: 'Pending', color: '#ffaa00' },
      [PayerStatus.VERIFIED]: { text: 'Verified', color: '#00ff88' },
      [PayerStatus.REJECTED]: { text: 'Rejected', color: '#ff4444' },
      [PayerStatus.SUSPENDED]: { text: 'Suspended', color: '#ff8800' },
    };
    const badge = badges[stat] || { text: 'Unknown', color: '#6b7280' };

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

  if (!mounted || isInitializing || isLoading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a0e1a' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="animate-pulse-slow" style={{ fontSize: '48px', marginBottom: '16px' }}>⏳</div>
          <p style={{ color: '#9ca3af' }}>{!mounted || isInitializing ? 'Connecting wallet...' : 'Loading settings...'}</p>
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
            Please connect your wallet to view your settings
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
        </div>

        <WalletSelectorModal
          isOpen={showWalletSelector}
          onClose={() => setShowWalletSelector(false)}
          onSelectWallet={connectSpecific}
        />
      </div>
    );
  }

  if (!payerDetails || payerDetails.status === PayerStatus.UNVERIFIED) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a0e1a', padding: '24px' }}>
        <div className="glass-card" style={{ padding: '48px', borderRadius: '24px', textAlign: 'center', maxWidth: '500px' }}>
          <div style={{ fontSize: '64px', marginBottom: '24px' }}>⚠️</div>
          <h2 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '12px' }}>Not Registered</h2>
          <p style={{ color: '#9ca3af', marginBottom: '24px', fontSize: '14px' }}>
            You haven't registered as a payer yet.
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
                Account Settings
              </h1>
            </Link>

            <Link
              href="/payer/dashboard"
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
              ← Back to Dashboard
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
              border: (walletError || status.includes('Error') || status.includes('Failed') || status.includes('❌'))
                ? '1px solid rgba(255, 68, 68, 0.3)'
                : '1px solid rgba(6, 182, 212, 0.3)',
              background: (walletError || status.includes('Error') || status.includes('Failed') || status.includes('❌'))
                ? 'rgba(255, 68, 68, 0.05)'
                : 'rgba(6, 182, 212, 0.05)'
            }}>
              <p style={{
                fontSize: '14px',
                color: (walletError || status.includes('Error') || status.includes('Failed') || status.includes('❌')) ? '#ff4444' : '#00d4ff'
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

          {/* Profile Section */}
          <div className="glass-card" style={{
            padding: '24px',
            borderRadius: '16px',
            marginBottom: '24px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: '600' }}>
                ⚙️ Profile Settings
              </h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                {getStatusBadge(payerDetails.status)}
                {!isEditingProfile && (
                  <button
                    onClick={() => {
                      setEditEmail(payerDetails.email || '');
                      setEditPhone(payerDetails.phone || '');
                      setIsEditingProfile(true);
                      setProfileSaveStatus('');
                    }}
                    style={{
                      padding: '8px 16px',
                      borderRadius: '8px',
                      fontSize: '13px',
                      fontWeight: '500',
                      background: 'rgba(6, 182, 212, 0.1)',
                      border: '1px solid rgba(6, 182, 212, 0.3)',
                      color: '#00d4ff',
                      cursor: 'pointer'
                    }}
                  >
                    ✏️ Edit
                  </button>
                )}
              </div>
            </div>

            {/* Payer ID Display */}
            {payerId && (
              <div style={{
                padding: '16px',
                borderRadius: '12px',
                background: 'rgba(6, 182, 212, 0.1)',
                border: '1px solid rgba(6, 182, 212, 0.3)',
                marginBottom: '20px'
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

            {!isEditingProfile ? (
              // Display mode
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div>
                  <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Name</div>
                  <div style={{ fontSize: '15px', color: 'white' }}>{payerDetails.name}</div>
                  <div style={{ fontSize: '11px', color: '#4b5563', marginTop: '2px' }}>Name cannot be changed</div>
                </div>
                <div>
                  <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Email Address</div>
                  <div style={{ fontSize: '15px', color: 'white' }}>{payerDetails.email || 'Not set'}</div>
                </div>
                <div>
                  <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Phone Number</div>
                  <div style={{ fontSize: '15px', color: 'white' }}>{payerDetails.phone || 'Not set'}</div>
                </div>
              </div>
            ) : (
              // Edit mode
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div>
                  <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Name</div>
                  <div style={{ fontSize: '15px', color: '#9ca3af' }}>{payerDetails.name}</div>
                  <div style={{ fontSize: '11px', color: '#4b5563', marginTop: '2px' }}>Name cannot be changed</div>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="input-field"
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: '8px',
                      fontSize: '14px',
                      background: 'rgba(10, 14, 26, 0.8)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      color: 'white'
                    }}
                    placeholder="your@email.com"
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="input-field"
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: '8px',
                      fontSize: '14px',
                      background: 'rgba(10, 14, 26, 0.8)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      color: 'white'
                    }}
                    placeholder="+1 (555) 000-0000"
                  />
                </div>

                {profileSaveStatus && (
                  <div style={{
                    padding: '10px 14px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    background: profileSaveStatus.includes('✅') ? 'rgba(0, 255, 136, 0.1)' : profileSaveStatus.includes('❌') ? 'rgba(255, 68, 68, 0.1)' : 'rgba(6, 182, 212, 0.1)',
                    border: profileSaveStatus.includes('✅') ? '1px solid rgba(0, 255, 136, 0.3)' : profileSaveStatus.includes('❌') ? '1px solid rgba(255, 68, 68, 0.3)' : '1px solid rgba(6, 182, 212, 0.3)',
                    color: profileSaveStatus.includes('✅') ? '#00ff88' : profileSaveStatus.includes('❌') ? '#ff4444' : '#00d4ff'
                  }}>
                    {profileSaveStatus}
                  </div>
                )}

                <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
                  <button
                    onClick={async () => {
                      if (!signer) return;
                      setIsSavingProfile(true);
                      setProfileSaveStatus('⏳ Saving changes to blockchain...');

                      try {
                        // Check what changed
                        const emailChanged = editEmail !== payerDetails.email;
                        const phoneChanged = editPhone !== payerDetails.phone;

                        if (emailChanged) {
                          setProfileSaveStatus('⏳ Updating email...');
                          await updatePayerEmail(signer, editEmail);
                        }

                        if (phoneChanged) {
                          setProfileSaveStatus('⏳ Updating phone number...');
                          await updatePayerPhone(signer, editPhone);
                        }

                        if (!emailChanged && !phoneChanged) {
                          setProfileSaveStatus('No changes to save');
                          setTimeout(() => setProfileSaveStatus(''), 2000);
                          setIsSavingProfile(false);
                          return;
                        }

                        setProfileSaveStatus('✅ Profile updated successfully!');
                        // Reload data
                        await loadPayerData();
                        setTimeout(() => {
                          setIsEditingProfile(false);
                          setProfileSaveStatus('');
                        }, 2000);
                      } catch (error: any) {
                        console.error('Error updating profile:', error);
                        if (error.message?.includes('user rejected') || error.code === 'ACTION_REJECTED') {
                          setProfileSaveStatus('❌ Transaction cancelled');
                        } else {
                          setProfileSaveStatus(`❌ Failed: ${error.shortMessage || error.message}`);
                        }
                      } finally {
                        setIsSavingProfile(false);
                      }
                    }}
                    disabled={isSavingProfile}
                    className="btn-primary"
                    style={{
                      flex: 1,
                      padding: '12px',
                      borderRadius: '8px',
                      fontSize: '14px',
                      fontWeight: '600',
                      border: 'none',
                      cursor: isSavingProfile ? 'not-allowed' : 'pointer',
                      opacity: isSavingProfile ? 0.7 : 1,
                      color: 'white'
                    }}
                  >
                    {isSavingProfile ? '⏳ Saving...' : '💾 Save Changes'}
                  </button>
                  <button
                    onClick={() => {
                      setIsEditingProfile(false);
                      setProfileSaveStatus('');
                    }}
                    disabled={isSavingProfile}
                    style={{
                      padding: '12px 24px',
                      borderRadius: '8px',
                      fontSize: '14px',
                      fontWeight: '500',
                      background: 'rgba(255, 255, 255, 0.05)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      color: '#9ca3af',
                      cursor: isSavingProfile ? 'not-allowed' : 'pointer'
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <div style={{
              marginTop: '20px',
              padding: '12px 16px',
              borderRadius: '8px',
              background: 'rgba(6, 182, 212, 0.1)',
              border: '1px solid rgba(6, 182, 212, 0.3)',
              fontSize: '12px',
              color: '#00d4ff'
            }}>
              <strong>Editable:</strong> Email and phone can be updated on the blockchain.<br />
              <span style={{ color: '#9ca3af' }}>
                <strong>Fixed:</strong> Name is stored on the blockchain and cannot be modified after registration.
              </span>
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
              This will remove your information and prevent future payments.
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
                    <li>Remove your personal details from our system</li>
                    <li>Delete your Payer ID ({payerId || 'PAY-XXXXXX'})</li>
                    <li>Prevent new mandate authorizations</li>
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

          {/* Bottom Navigation */}
          <div style={{ marginTop: '48px', textAlign: 'center' }}>
            <Link href="/payer/dashboard" style={{
              color: '#06b6d4',
              textDecoration: 'none',
              fontSize: '14px',
              fontWeight: '500'
            }}>
              ← Back to Dashboard
            </Link>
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
