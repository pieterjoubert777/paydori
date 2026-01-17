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
  getPayerMandates,
  getMandateDetails,
  authorizeMandate,
  cancelMandate,
  suspendMandate,
  MandateStatus,
  MandateDetails,
  PeriodType,
  formatPeriodType,
  updatePayerEmail,
  updatePayerPhone,
} from '@/lib/web3-directdebit';
import { getPayerByAddress, getPayeeByAddress, softDeletePayer } from '@/lib/database';
import { Contract } from 'ethers';
import WalletSelectorModal from '@/components/WalletSelectorModal';
import CurrencyManager from '@/components/CurrencyManager';
import MandateApprovalModal from '@/components/MandateApprovalModal';

export default function PayerDashboard() {
  const router = useRouter();
  const { address, provider, connect, connectSpecific, showWalletSelector, setShowWalletSelector, disconnect, connectedWalletType, isInitializing } = useWallet();
  const [mounted, setMounted] = useState(false);
  const [signer, setSigner] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true);
  }, []);
  const [status, setStatus] = useState('');
  const [payerDetails, setPayerDetails] = useState<any>(null);
  const [isVerified, setIsVerified] = useState(false);
  const [payerId, setPayerId] = useState<string | null>(null);
  const [showDisconnectMenu, setShowDisconnectMenu] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Mandate states
  const [allMandates, setAllMandates] = useState<(MandateDetails & { address: string })[]>([]);
  const [loadingMandates, setLoadingMandates] = useState(false);
  const [processingMandate, setProcessingMandate] = useState<string | null>(null);
  const [mandateError, setMandateError] = useState<string>('');
  const [selectedMandate, setSelectedMandate] = useState<(MandateDetails & { address: string }) | null>(null);
  const [showApprovalModal, setShowApprovalModal] = useState(false);

  // Deactivation states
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

      // Load database data
      const payerIdData = await getPayerByAddress(address);
      if (payerIdData) {
        setPayerId(payerIdData.payer_id);
      }

      setIsLoading(false);
    } catch (err) {
      console.error('Error loading payer data:', err);
      setIsLoading(false);
    }
  };

  // Load mandates for the payer
  const loadMandates = async () => {
    if (!provider || !address) return;

    setLoadingMandates(true);
    setMandateError('');

    try {
      const mandateAddresses = await getPayerMandates(provider, address);
      console.log('[PayerDashboard] Found mandate addresses:', mandateAddresses);

      if (mandateAddresses.length === 0) {
        setAllMandates([]);
        setLoadingMandates(false);
        return;
      }

      const mandatesWithDetails = await Promise.all(
        mandateAddresses.map(async (addr) => {
          try {
            const details = await getMandateDetails(provider, addr);
            return { ...details, address: addr };
          } catch (err) {
            console.error(`Error loading mandate ${addr}:`, err);
            return null;
          }
        })
      );

      // Filter out null results and set mandates
      const validMandates = mandatesWithDetails.filter((m): m is (MandateDetails & { address: string }) => m !== null);
      setAllMandates(validMandates);
      console.log('[PayerDashboard] Loaded mandates:', validMandates);
    } catch (err) {
      console.error('Error loading mandates:', err);
      setMandateError('Failed to load mandates');
    } finally {
      setLoadingMandates(false);
    }
  };

  // Load mandates when address/provider changes
  useEffect(() => {
    if (address && provider && payerDetails) {
      loadMandates();
    }
  }, [address, provider, payerDetails]);

  // Approve mandate handler
  const handleApproveMandate = async (mandateAddress: string) => {
    if (!signer) {
      setMandateError('Wallet not connected');
      return;
    }

    setProcessingMandate(mandateAddress);
    setMandateError('');

    try {
      await authorizeMandate(signer, mandateAddress);
      setStatus('Mandate approved successfully!');
      setTimeout(() => setStatus(''), 3000);
      // Reload mandates to reflect the change
      await loadMandates();
    } catch (err: any) {
      console.error('Error approving mandate:', err);
      setMandateError(err.message || 'Failed to approve mandate');
    } finally {
      setProcessingMandate(null);
    }
  };

  // Reject (cancel) mandate handler
  const handleRejectMandate = async (mandateAddress: string) => {
    if (!signer) {
      setMandateError('Wallet not connected');
      return;
    }

    setProcessingMandate(mandateAddress);
    setMandateError('');

    try {
      await cancelMandate(signer, mandateAddress);
      setStatus('Mandate rejected successfully!');
      setShowApprovalModal(false);
      setSelectedMandate(null);
      setTimeout(() => setStatus(''), 3000);
      // Reload mandates to reflect the change
      await loadMandates();
    } catch (err: any) {
      console.error('Error rejecting mandate:', err);
      setMandateError(err.message || 'Failed to reject mandate');
    } finally {
      setProcessingMandate(null);
    }
  };

  // Suspend mandate handler
  const handleSuspendMandate = async (mandateAddress: string) => {
    if (!signer) {
      setMandateError('Wallet not connected');
      return;
    }

    if (!confirm('Are you sure you want to suspend this mandate? You can reactivate it later by contacting the payee.')) {
      return;
    }

    setProcessingMandate(mandateAddress);
    setMandateError('');

    try {
      await suspendMandate(signer, mandateAddress);
      setStatus('Mandate suspended successfully!');
      setTimeout(() => setStatus(''), 3000);
      await loadMandates();
    } catch (err: any) {
      console.error('Error suspending mandate:', err);
      setMandateError(err.message || 'Failed to suspend mandate');
    } finally {
      setProcessingMandate(null);
    }
  };

  // Open approval modal
  const openApprovalModal = (mandate: MandateDetails & { address: string }) => {
    setSelectedMandate(mandate);
    setShowApprovalModal(true);
  };

  // Handle approval from modal
  const handleModalApprove = async (mandateAddress: string) => {
    await handleApproveMandate(mandateAddress);
    setShowApprovalModal(false);
    setSelectedMandate(null);
  };

  // Helper to format amount from bigint (8 decimals for fiat)
  const formatFiatAmount = (amount: bigint): string => {
    return parseFloat(ethers.formatUnits(amount, 8)).toFixed(2);
  };

  // Helper to format date from bigint timestamp
  const formatDate = (timestamp: bigint): string => {
    if (timestamp === 0n) return 'N/A';
    return new Date(Number(timestamp) * 1000).toLocaleDateString();
  };

  // State to cache payee info
  const [payeeInfoCache, setPayeeInfoCache] = useState<Record<string, { id: string | null; shortAddress: string }>>({});

  // Helper to get payee display info from cache
  const getPayeeInfo = (payeeAddress: string): { id: string | null; shortAddress: string } => {
    if (payeeInfoCache[payeeAddress.toLowerCase()]) {
      return payeeInfoCache[payeeAddress.toLowerCase()];
    }
    return {
      id: null,
      shortAddress: `${payeeAddress.slice(0, 6)}...${payeeAddress.slice(-4)}`
    };
  };

  // Load payee info for all mandates
  useEffect(() => {
    const loadPayeeInfos = async () => {
      const uniquePayeeAddresses = [...new Set(allMandates.map(m => m.payee.toLowerCase()))];
      const cache: Record<string, { id: string | null; shortAddress: string }> = {};

      for (const addr of uniquePayeeAddresses) {
        const payee = await getPayeeByAddress(addr);
        cache[addr] = {
          id: payee?.payee_id || null,
          shortAddress: `${addr.slice(0, 6)}...${addr.slice(-4)}`
        };
      }
      setPayeeInfoCache(cache);
    };

    if (allMandates.length > 0) {
      loadPayeeInfos();
    }
  }, [allMandates]);

  // Filter mandates by status
  const pendingMandates = allMandates.filter(m => m.status === MandateStatus.PENDING);
  const activeMandates = allMandates.filter(m => m.status === MandateStatus.ACTIVE);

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

  const handleDeactivateProfile = async () => {
    if (!address) return;

    setIsDeactivating(true);
    setIsRedirecting(true);
    setRedirectMessage('Deleting profile data...');

    try {
      // Soft delete from database (GDPR compliant - marks as deleted, retains for compliance period)
      // Note: On-chain data cannot be deleted due to blockchain immutability,
      // but personal information is marked for deletion after retention period
      await softDeletePayer(address, 'User requested account deactivation');

      // Clear any other local storage related to this address
      localStorage.removeItem(`payer_currency_order_${address.toLowerCase()}`);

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

  if (!mounted || isInitializing || isLoading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a0e1a' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="animate-pulse-slow" style={{ fontSize: '48px', marginBottom: '16px' }}>⏳</div>
          <p style={{ color: '#9ca3af' }}>{!mounted || isInitializing ? 'Connecting wallet...' : 'Loading dashboard...'}</p>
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
                      router.push('/');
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
              { label: 'Active Mandates', value: String(activeMandates.length), icon: '📄', color: '#06b6d4' },
              { label: 'Pending Approvals', value: String(pendingMandates.length), icon: '⏳', color: '#facc15', highlight: pendingMandates.length > 0 },
              { label: 'This Month', value: '$0.00', icon: '💰', color: '#3b82f6' },
              { label: 'Success Rate', value: '--', icon: '📊', color: '#8b5cf6' }
            ].map((stat, idx) => (
              <div key={idx} className="glass-card" style={{
                padding: '20px',
                borderRadius: '12px',
                border: stat.highlight ? '1px solid rgba(250, 204, 21, 0.4)' : undefined,
                background: stat.highlight ? 'rgba(250, 204, 21, 0.05)' : undefined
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

          {/* Mandate Error Display */}
          {mandateError && (
            <div className="slide-in" style={{
              marginBottom: '16px',
              padding: '12px 16px',
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: '12px',
              color: '#fca5a5',
              fontSize: '14px'
            }}>
              {mandateError}
            </div>
          )}

          {/* Status Success Message */}
          {status && (
            <div className="slide-in" style={{
              marginBottom: '16px',
              padding: '12px 16px',
              background: 'rgba(0, 255, 136, 0.1)',
              border: '1px solid rgba(0, 255, 136, 0.3)',
              borderRadius: '12px',
              color: '#00ff88',
              fontSize: '14px'
            }}>
              {status}
            </div>
          )}

          {/* Pending Mandates Section */}
          <div className="glass-card" style={{
            padding: '24px',
            borderRadius: '16px',
            marginBottom: '24px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: '600' }}>
                Pending Approvals
                {pendingMandates.length > 0 && (
                  <span style={{
                    marginLeft: '8px',
                    padding: '2px 8px',
                    background: 'rgba(250, 204, 21, 0.2)',
                    border: '1px solid rgba(250, 204, 21, 0.4)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#facc15'
                  }}>
                    {pendingMandates.length}
                  </span>
                )}
              </h3>
              <button
                onClick={loadMandates}
                disabled={loadingMandates}
                style={{
                  padding: '6px 12px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  color: '#9ca3af',
                  cursor: loadingMandates ? 'wait' : 'pointer'
                }}
              >
                {loadingMandates ? 'Loading...' : 'Refresh'}
              </button>
            </div>

            {loadingMandates ? (
              <div style={{ textAlign: 'center', padding: '32px 16px' }}>
                <div className="animate-pulse-slow" style={{ fontSize: '32px', marginBottom: '12px' }}>⏳</div>
                <p style={{ color: '#9ca3af', fontSize: '14px' }}>Loading mandates...</p>
              </div>
            ) : pendingMandates.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '32px 16px' }}>
                <div style={{ fontSize: '48px', marginBottom: '12px' }}>📋</div>
                <p style={{ color: '#9ca3af', fontSize: '14px', marginBottom: '8px' }}>
                  No pending mandates
                </p>
                <p style={{ color: '#6b7280', fontSize: '12px', fontStyle: 'italic' }}>
                  Businesses create mandates which you can approve here
                </p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {pendingMandates.map((mandate) => {
                  const payeeInfo = getPayeeInfo(mandate.payee);
                  const isProcessing = processingMandate === mandate.address;

                  return (
                    <div
                      key={mandate.address}
                      style={{
                        padding: '20px',
                        borderRadius: '12px',
                        background: 'rgba(255, 255, 255, 0.02)',
                        border: '1px solid rgba(250, 204, 21, 0.2)'
                      }}
                    >
                      {/* Header: Payee info + Status */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <div style={{
                            width: '40px',
                            height: '40px',
                            borderRadius: '10px',
                            background: 'linear-gradient(135deg, #8b5cf6 0%, #06b6d4 100%)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 'bold',
                            fontSize: '16px'
                          }}>
                            {payeeInfo.id ? payeeInfo.id.charAt(4) : 'B'}
                          </div>
                          <div>
                            <div style={{ fontSize: '14px', fontWeight: '500', marginBottom: '2px' }}>
                              From: {payeeInfo.shortAddress}
                            </div>
                            {payeeInfo.id && (
                              <div style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                padding: '2px 8px',
                                background: 'rgba(0, 212, 255, 0.1)',
                                border: '1px solid rgba(0, 212, 255, 0.3)',
                                borderRadius: '6px',
                                fontSize: '11px',
                                color: '#00d4ff',
                                fontFamily: 'monospace'
                              }}>
                                {payeeInfo.id}
                              </div>
                            )}
                          </div>
                        </div>
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '4px 12px',
                          background: 'rgba(250, 204, 21, 0.2)',
                          border: '1px solid rgba(250, 204, 21, 0.4)',
                          borderRadius: '12px',
                          fontSize: '12px',
                          fontWeight: '500',
                          color: '#facc15'
                        }}>
                          <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#facc15' }}></span>
                          PENDING
                        </span>
                      </div>

                      {/* Mandate Details */}
                      <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                        gap: '12px',
                        marginBottom: '16px',
                        padding: '12px',
                        background: 'rgba(0, 0, 0, 0.2)',
                        borderRadius: '8px'
                      }}>
                        <div>
                          <div style={{ fontSize: '11px', color: '#6b7280', marginBottom: '2px' }}>Reference</div>
                          <div style={{ fontSize: '13px', fontFamily: 'monospace', color: '#9ca3af' }}>
                            {mandate.mandateReference.length > 20
                              ? mandate.mandateReference.slice(0, 20) + '...'
                              : mandate.mandateReference}
                          </div>
                        </div>
                        <div>
                          <div style={{ fontSize: '11px', color: '#6b7280', marginBottom: '2px' }}>Amount</div>
                          <div style={{ fontSize: '13px', fontWeight: '600', color: '#00ff88' }}>
                            ${formatFiatAmount(mandate.collectionAmount)} {mandate.baseCurrency}
                          </div>
                        </div>
                        <div>
                          <div style={{ fontSize: '11px', color: '#6b7280', marginBottom: '2px' }}>Frequency</div>
                          <div style={{ fontSize: '13px', color: '#9ca3af' }}>
                            {formatPeriodType(mandate.periodType)}
                          </div>
                        </div>
                        <div>
                          <div style={{ fontSize: '11px', color: '#6b7280', marginBottom: '2px' }}>Duration</div>
                          <div style={{ fontSize: '13px', color: '#9ca3af' }}>
                            {formatDate(mandate.startDate)} - {formatDate(mandate.endDate)}
                          </div>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div style={{ display: 'flex', gap: '12px' }}>
                        <button
                          onClick={() => openApprovalModal(mandate)}
                          disabled={isProcessing}
                          style={{
                            flex: 1,
                            padding: '12px 20px',
                            borderRadius: '10px',
                            fontSize: '14px',
                            fontWeight: '600',
                            background: isProcessing ? 'rgba(0, 255, 136, 0.2)' : 'linear-gradient(135deg, #00ff88 0%, #00cc6a 100%)',
                            border: 'none',
                            color: isProcessing ? '#00ff88' : '#000',
                            cursor: isProcessing ? 'wait' : 'pointer',
                            transition: 'all 0.2s ease'
                          }}
                        >
                          {isProcessing ? 'Processing...' : 'Review & Approve'}
                        </button>
                        <button
                          onClick={() => {
                            if (confirm('Are you sure you want to reject this mandate? This action cannot be undone.')) {
                              handleRejectMandate(mandate.address);
                            }
                          }}
                          disabled={isProcessing}
                          style={{
                            padding: '12px 20px',
                            borderRadius: '10px',
                            fontSize: '14px',
                            fontWeight: '600',
                            background: 'transparent',
                            border: '1px solid rgba(239, 68, 68, 0.5)',
                            color: '#ef4444',
                            cursor: isProcessing ? 'not-allowed' : 'pointer',
                            opacity: isProcessing ? 0.5 : 1,
                            transition: 'all 0.2s ease'
                          }}
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Active Mandates Section */}
          {activeMandates.length > 0 && (
            <div className="glass-card" style={{
              padding: '24px',
              borderRadius: '16px',
              marginBottom: '24px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '18px', fontWeight: '600' }}>
                  Active Mandates
                  <span style={{
                    marginLeft: '8px',
                    padding: '2px 8px',
                    background: 'rgba(0, 255, 136, 0.2)',
                    border: '1px solid rgba(0, 255, 136, 0.4)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#00ff88'
                  }}>
                    {activeMandates.length}
                  </span>
                </h3>
                <Link
                  href="/payer/approvals"
                  style={{
                    fontSize: '13px',
                    color: '#06b6d4',
                    textDecoration: 'none'
                  }}
                >
                  Manage All →
                </Link>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {activeMandates.slice(0, 5).map((mandate) => {
                  const payeeInfo = getPayeeInfo(mandate.payee);
                  const isProcessing = processingMandate === mandate.address;

                  return (
                    <div
                      key={mandate.address}
                      style={{
                        padding: '16px',
                        borderRadius: '10px',
                        background: 'rgba(255, 255, 255, 0.02)',
                        border: '1px solid rgba(0, 255, 136, 0.2)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', marginBottom: '12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
                          <div style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '8px',
                            background: 'linear-gradient(135deg, #00ff88 0%, #06b6d4 100%)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 'bold',
                            fontSize: '14px',
                            flexShrink: 0
                          }}>
                            {payeeInfo.id ? payeeInfo.id.charAt(4) : 'B'}
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: '13px', fontWeight: '500', marginBottom: '2px' }}>
                              {payeeInfo.shortAddress}
                              {payeeInfo.id && (
                                <span style={{ marginLeft: '8px', color: '#00d4ff', fontSize: '11px' }}>
                                  {payeeInfo.id}
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '12px', color: '#9ca3af' }}>
                              ${formatFiatAmount(mandate.collectionAmount)} {mandate.baseCurrency} / {formatPeriodType(mandate.periodType)}
                            </div>
                          </div>
                        </div>
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '4px 10px',
                          background: 'rgba(0, 255, 136, 0.2)',
                          border: '1px solid rgba(0, 255, 136, 0.4)',
                          borderRadius: '10px',
                          fontSize: '11px',
                          fontWeight: '500',
                          color: '#00ff88',
                          flexShrink: 0
                        }}>
                          <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#00ff88' }}></span>
                          ACTIVE
                        </span>
                      </div>
                      {/* Action buttons for active mandate */}
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          onClick={() => handleSuspendMandate(mandate.address)}
                          disabled={isProcessing}
                          style={{
                            padding: '8px 14px',
                            borderRadius: '8px',
                            fontSize: '12px',
                            fontWeight: '500',
                            background: 'rgba(255, 136, 0, 0.1)',
                            border: '1px solid rgba(255, 136, 0, 0.3)',
                            color: '#ff8800',
                            cursor: isProcessing ? 'wait' : 'pointer',
                            opacity: isProcessing ? 0.7 : 1
                          }}
                        >
                          {isProcessing ? 'Processing...' : 'Suspend'}
                        </button>
                        <button
                          onClick={() => {
                            if (confirm('Are you sure you want to cancel this mandate? This action cannot be undone.')) {
                              cancelMandate(signer, mandate.address).then(() => {
                                setStatus('Mandate cancelled successfully!');
                                setTimeout(() => setStatus(''), 3000);
                                loadMandates();
                              }).catch((err: any) => {
                                setMandateError(err.message || 'Failed to cancel mandate');
                              });
                            }
                          }}
                          disabled={isProcessing}
                          style={{
                            padding: '8px 14px',
                            borderRadius: '8px',
                            fontSize: '12px',
                            fontWeight: '500',
                            background: 'transparent',
                            border: '1px solid rgba(239, 68, 68, 0.3)',
                            color: '#ef4444',
                            cursor: isProcessing ? 'not-allowed' : 'pointer',
                            opacity: isProcessing ? 0.5 : 1
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              {activeMandates.length > 5 && (
                <Link
                  href="/payer/approvals?tab=active"
                  style={{
                    display: 'inline-block',
                    marginTop: '16px',
                    fontSize: '13px',
                    color: '#06b6d4',
                    textDecoration: 'none'
                  }}
                >
                  View all {activeMandates.length} active mandates →
                </Link>
              )}
            </div>
          )}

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
              <Link
                href="/payer/approvals"
                className="glass-card"
                style={{
                  padding: '16px',
                  borderRadius: '12px',
                  display: 'block',
                  textAlign: 'center',
                  color: pendingMandates.length > 0 ? '#facc15' : '#6b7280',
                  fontWeight: '500',
                  fontSize: '14px',
                  cursor: 'pointer',
                  border: pendingMandates.length > 0 ? '1px solid rgba(250, 204, 21, 0.3)' : '1px solid rgba(255, 255, 255, 0.1)',
                  background: pendingMandates.length > 0 ? 'rgba(250, 204, 21, 0.05)' : 'transparent',
                  textDecoration: 'none'
                }}
              >
                Manage Mandates {pendingMandates.length > 0 ? `(${pendingMandates.length} pending)` : ''}
              </Link>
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

          {/* Profile Settings */}
          {payerDetails && (
            <div className="glass-card" style={{
              padding: '24px',
              borderRadius: '16px',
              marginTop: '24px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h3 style={{ fontSize: '18px', fontWeight: '600' }}>
                  ⚙️ Profile Settings
                </h3>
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

        </main>
      </div>

      {/* Wallet Selector Modal */}
      <WalletSelectorModal
        isOpen={showWalletSelector}
        onClose={() => setShowWalletSelector(false)}
        onSelectWallet={connectSpecific}
      />

      {/* Mandate Approval Modal */}
      <MandateApprovalModal
        isOpen={showApprovalModal}
        onClose={() => {
          setShowApprovalModal(false);
          setSelectedMandate(null);
        }}
        mandate={selectedMandate}
        onApprove={handleModalApprove}
        onReject={handleRejectMandate}
        isProcessing={processingMandate !== null}
      />
    </div>
  );
}
