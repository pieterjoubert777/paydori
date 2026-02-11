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
import { getPayeeByAddress, softDeletePayee, updatePayeeContactEmail, updatePayeeLegalName } from '@/lib/database';
import WalletSelectorModal from '@/components/WalletSelectorModal';
import WalletDropdown from '@/components/WalletDropdown';
import CurrencyManager from '@/components/CurrencyManager';
import Logo from '@/components/Logo';

export default function PayeeSettings() {
  const router = useRouter();
  const { address, provider, connect, connectSpecific, disconnect, switchNetwork, showWalletSelector, setShowWalletSelector, isInitializing, error: walletError } = useWallet();
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [payeeDetails, setPayeeDetails] = useState<any>(null);
  const [isVerified, setIsVerified] = useState(false);
  const [businessId, setBusinessId] = useState<string | null>(null);
  const [isDeactivating, setIsDeactivating] = useState(false);
  const [showDeactivateConfirm, setShowDeactivateConfirm] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [redirectMessage, setRedirectMessage] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [isSavingEmail, setIsSavingEmail] = useState(false);
  const [dbLegalName, setDbLegalName] = useState<string | null>(null);
  const [isEditingName, setIsEditingName] = useState(false);
  const [editLegalName, setEditLegalName] = useState('');
  const [isSavingName, setIsSavingName] = useState(false);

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

      // Load database data
      const payeeIdData = await getPayeeByAddress(address);
      if (payeeIdData) {
        setBusinessId(payeeIdData.payee_id);
        setDbLegalName(payeeIdData.legal_name);
        // Use database email if available, otherwise use blockchain email
        setContactEmail(payeeIdData.contact_email || details.contactEmail || '');
      } else {
        // Fallback to blockchain email if no database record
        setContactEmail(details.contactEmail || '');
      }
    } catch (err) {
      console.error('Error loading payee data:', err);
      setStatus('Error loading payee data');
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

  const handleSaveName = async () => {
    if (!address || !editLegalName.trim()) return;

    setIsSavingName(true);
    try {
      await updatePayeeLegalName(address, editLegalName.trim());
      setDbLegalName(editLegalName.trim());
      setIsEditingName(false);
      setStatus('Legal name updated successfully!');
      setTimeout(() => setStatus(''), 3000);
    } catch (error: any) {
      console.error('Error saving legal name:', error);
      setStatus(`Failed to save legal name: ${error.message}`);
      setTimeout(() => setStatus(''), 5000);
    } finally {
      setIsSavingName(false);
    }
  };

  const handleSaveEmail = async () => {
    if (!address || !contactEmail.trim()) return;

    setIsSavingEmail(true);
    try {
      await updatePayeeContactEmail(address, contactEmail.trim());
      setIsEditingEmail(false);
      setStatus('Email updated successfully!');
      setTimeout(() => setStatus(''), 3000);
    } catch (error: any) {
      console.error('Error saving email:', error);
      setStatus(`Failed to save email: ${error.message}`);
      setTimeout(() => setStatus(''), 5000);
    } finally {
      setIsSavingEmail(false);
    }
  };

  const handleDeactivateProfile = async () => {
    if (!address) return;

    setIsDeactivating(true);
    setIsRedirecting(true);
    setRedirectMessage('Deleting profile data...');

    try {
      await softDeletePayee(address, 'User requested account deactivation');

      setShowDeactivateConfirm(false);
      setRedirectMessage('Profile deleted! Disconnecting wallet...');

      await new Promise(resolve => setTimeout(resolve, 1000));

      setRedirectMessage('Redirecting to home page...');
      disconnect();

      await new Promise(resolve => setTimeout(resolve, 500));

      router.push('/');
    } catch (error: any) {
      console.error('Error deleting profile:', error);
      setStatus(`Failed: ${error.message}`);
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

  if (isLoading || isInitializing) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1a2634' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="animate-pulse-slow" style={{ fontSize: '48px', marginBottom: '16px' }}>⏳</div>
          <p style={{ color: 'rgba(232, 228, 217, 0.7)' }}>{isInitializing ? 'Connecting wallet...' : 'Loading settings...'}</p>
        </div>
      </div>
    );
  }

  if (!address) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1a2634' }}>
        <div className="glass-card" style={{ padding: '48px', borderRadius: '24px', textAlign: 'center', maxWidth: '400px' }}>
          <div style={{ fontSize: '64px', marginBottom: '24px' }}>🔐</div>
          <h2 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '12px' }}>Connect Your Wallet</h2>
          <p style={{ color: 'rgba(232, 228, 217, 0.7)', marginBottom: '24px', fontSize: '14px' }}>
            Please connect your wallet to view your business settings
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
      </div>
    );
  }

  if (!payeeDetails || !payeeDetails.legalName) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1a2634', padding: '24px' }}>
        <div className="glass-card" style={{ padding: '48px', borderRadius: '24px', textAlign: 'center', maxWidth: '500px' }}>
          <div style={{ fontSize: '64px', marginBottom: '24px' }}>⚠️</div>
          <h2 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '12px' }}>Not Registered</h2>
          <p style={{ color: 'rgba(232, 228, 217, 0.7)', marginBottom: '24px', fontSize: '14px' }}>
            You haven't registered as a business yet.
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
        </div>
      )}

      {/* Background */}
      <div style={{
        position: 'fixed',
        inset: 0,
        background: '#1a2634',
        zIndex: 0
      }}>
        <div style={{
          position: 'absolute',
          top: 0,
          left: '25%',
          width: '384px',
          height: '384px',
          background: 'rgba(232, 228, 217, 0.1)',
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
            <Link href="/" style={{ textDecoration: 'none' }}>
              <Logo size="sm" />
            </Link>
            <h1 style={{
              fontSize: '24px',
              fontWeight: 'bold',
              color: '#e8e4d9',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text'
            }}>
              Business Settings
            </h1>

            <Link
              href="/payee/dashboard"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 16px',
                borderRadius: '8px',
                fontSize: '14px',
                fontWeight: '500',
                color: 'rgba(232, 228, 217, 0.7)',
                textDecoration: 'none',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = '#e8e4d9';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = '#9ca3af';
              }}
            >
              ← Back to Dashboard
            </Link>
          </div>

          <WalletDropdown />
        </nav>

        {/* Main Content */}
        <main style={{ maxWidth: '1280px', margin: '0 auto', padding: '24px 16px' }}>
          {/* Error/Status Messages */}
          {(walletError || status) && (
            <div className="glass-card slide-in" style={{
              marginBottom: '24px',
              padding: '16px',
              borderRadius: '12px',
              border: (walletError || status.includes('Error') || status.includes('Failed'))
                ? '1px solid rgba(255, 68, 68, 0.3)'
                : '1px solid rgba(232, 228, 217, 0.3)',
              background: (walletError || status.includes('Error') || status.includes('Failed'))
                ? 'rgba(255, 68, 68, 0.05)'
                : 'rgba(6, 182, 212, 0.05)'
            }}>
              <p style={{
                fontSize: '14px',
                color: (walletError || status.includes('Error') || status.includes('Failed')) ? '#ff4444' : '#e8e4d9'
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

          {/* Business Profile Section */}
          <div className="glass-card" style={{
            padding: '24px',
            borderRadius: '16px',
            marginBottom: '24px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: '600' }}>
                Business Profile
              </h3>
              {getStatusBadge(payeeDetails.isVerified, payeeDetails.isActive)}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Business ID */}
              {businessId && (
                <div style={{
                  padding: '16px',
                  borderRadius: '12px',
                  background: 'rgba(232, 228, 217, 0.1)',
                  border: '1px solid rgba(232, 228, 217, 0.3)'
                }}>
                  <div style={{ fontSize: '12px', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '6px', fontWeight: '500' }}>
                    BUSINESS ID
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                    <div style={{
                      fontFamily: 'monospace',
                      fontSize: '20px',
                      fontWeight: 'bold',
                      color: '#e8e4d9',
                      letterSpacing: '2px'
                    }}>
                      {businessId}
                    </div>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(businessId);
                        setStatus('Business ID copied to clipboard!');
                        setTimeout(() => setStatus(''), 3000);
                      }}
                      className="glass-card"
                      style={{
                        padding: '8px 16px',
                        borderRadius: '8px',
                        fontSize: '13px',
                        fontWeight: '500',
                        border: '1px solid rgba(232, 228, 217, 0.3)',
                        color: '#e8e4d9',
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
                      Copy ID
                    </button>
                  </div>
                </div>
              )}

              {/* Profile Details */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
                <div>
                  <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Legal Name</div>
                  {isEditingName ? (
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <input
                        type="text"
                        value={editLegalName}
                        onChange={(e) => setEditLegalName(e.target.value)}
                        placeholder="Legal business name"
                        style={{
                          flex: 1,
                          padding: '8px 12px',
                          borderRadius: '8px',
                          border: '1px solid rgba(232, 228, 217, 0.3)',
                          background: 'rgba(0, 0, 0, 0.3)',
                          color: 'white',
                          fontSize: '14px',
                          outline: 'none'
                        }}
                      />
                      <button
                        onClick={handleSaveName}
                        disabled={isSavingName || !editLegalName.trim()}
                        style={{
                          padding: '8px 16px',
                          borderRadius: '8px',
                          border: 'none',
                          background: '#e8e4d9',
                          color: '#1a2634',
                          fontSize: '13px',
                          fontWeight: '600',
                          cursor: isSavingName ? 'wait' : 'pointer',
                          opacity: isSavingName || !editLegalName.trim() ? 0.7 : 1
                        }}
                      >
                        {isSavingName ? 'Saving...' : 'Save'}
                      </button>
                      <button
                        onClick={() => setIsEditingName(false)}
                        disabled={isSavingName}
                        style={{
                          padding: '8px 12px',
                          borderRadius: '8px',
                          border: '1px solid rgba(255, 255, 255, 0.2)',
                          background: 'transparent',
                          color: 'rgba(232, 228, 217, 0.7)',
                          fontSize: '13px',
                          cursor: 'pointer'
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ fontSize: '15px', color: 'white' }}>{dbLegalName || payeeDetails.legalName}</div>
                      <button
                        onClick={() => {
                          setEditLegalName(dbLegalName || payeeDetails.legalName || '');
                          setIsEditingName(true);
                        }}
                        style={{
                          padding: '4px 10px',
                          borderRadius: '6px',
                          border: '1px solid rgba(232, 228, 217, 0.3)',
                          background: 'transparent',
                          color: '#e8e4d9',
                          fontSize: '12px',
                          cursor: 'pointer'
                        }}
                      >
                        Edit
                      </button>
                    </div>
                  )}
                </div>
                <div>
                  <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Business Number</div>
                  <div style={{ fontSize: '15px', color: 'white' }}>{payeeDetails.businessNumber || 'Not set'}</div>
                </div>
              </div>
              <div>
                <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Contact Email</div>
                {isEditingEmail ? (
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <input
                      type="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="Enter email address"
                      style={{
                        flex: 1,
                        padding: '8px 12px',
                        borderRadius: '8px',
                        border: '1px solid rgba(232, 228, 217, 0.3)',
                        background: 'rgba(0, 0, 0, 0.3)',
                        color: 'white',
                        fontSize: '14px',
                        outline: 'none'
                      }}
                    />
                    <button
                      onClick={handleSaveEmail}
                      disabled={isSavingEmail || !contactEmail.trim()}
                      style={{
                        padding: '8px 16px',
                        borderRadius: '8px',
                        border: 'none',
                        background: '#e8e4d9',
                        color: '#1a2634',
                        fontSize: '13px',
                        fontWeight: '600',
                        cursor: isSavingEmail ? 'wait' : 'pointer',
                        opacity: isSavingEmail || !contactEmail.trim() ? 0.7 : 1
                      }}
                    >
                      {isSavingEmail ? 'Saving...' : 'Save'}
                    </button>
                    <button
                      onClick={() => setIsEditingEmail(false)}
                      disabled={isSavingEmail}
                      style={{
                        padding: '8px 12px',
                        borderRadius: '8px',
                        border: '1px solid rgba(255, 255, 255, 0.2)',
                        background: 'transparent',
                        color: 'rgba(232, 228, 217, 0.7)',
                        fontSize: '13px',
                        cursor: 'pointer'
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ fontSize: '15px', color: 'white' }}>{contactEmail || 'Not set'}</div>
                    <button
                      onClick={() => setIsEditingEmail(true)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '6px',
                        border: '1px solid rgba(232, 228, 217, 0.3)',
                        background: 'transparent',
                        color: '#e8e4d9',
                        fontSize: '12px',
                        cursor: 'pointer'
                      }}
                    >
                      Edit
                    </button>
                  </div>
                )}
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

          {/* Verification Warning */}
          {!isVerified && (
            <div className="glass-card" style={{
              padding: '24px',
              borderRadius: '16px',
              marginTop: '24px',
              border: '1px solid rgba(255, 68, 68, 0.3)',
              background: 'rgba(255, 68, 68, 0.02)'
            }}>
              <div style={{ display: 'flex', alignItems: 'start', gap: '12px' }}>
                <span style={{ fontSize: '24px' }}>⚠️</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '16px', fontWeight: '600', color: '#ff4444', marginBottom: '8px' }}>
                    Account Not Verified
                  </div>
                  <div style={{ fontSize: '13px', color: '#fca5a5', marginBottom: '16px', lineHeight: '1.6' }}>
                    Your account must be verified before you can create mandates. Please contact the platform administrator or use the verification tool if you have admin access.
                  </div>
                  <Link
                    href="/admin/verify-payee"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '10px 20px',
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
                    Admin Verification Tool
                  </Link>
                </div>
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
              Delete Profile
            </h3>
            <p style={{ fontSize: '13px', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '16px', lineHeight: '1.5' }}>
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
                  <p style={{ fontStyle: 'italic', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px' }}>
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
                      color: 'rgba(232, 228, 217, 0.7)',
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
            <Link href="/payee/dashboard" style={{
              color: '#e8e4d9',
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
