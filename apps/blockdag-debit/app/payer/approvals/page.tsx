'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ethers } from 'ethers';
import { useWallet, NETWORK_NAME } from '@/contexts/WalletContext';
import {
  getPayerMandates,
  getMandateDetails,
  authorizeMandate,
  cancelMandate,
  suspendMandate,
  MandateStatus,
  MandateDetails,
  MandateType,
  formatPeriodType,
  isVerifiedPayer,
} from '@/lib/web3-directdebit';
import { getPayeeByAddress, getPayerByAddress } from '@/lib/database';
import MandateApprovalModal from '@/components/MandateApprovalModal';
import WalletSelectorModal from '@/components/WalletSelectorModal';

type MandateWithAddress = MandateDetails & { address: string };

export default function PayerApprovalsPage() {
  const router = useRouter();
  const { address, provider, connect, connectSpecific, showWalletSelector, setShowWalletSelector, disconnect, isInitializing } = useWallet();
  const [mounted, setMounted] = useState(false);
  const [signer, setSigner] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isVerified, setIsVerified] = useState(false);

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true);
  }, []);

  // Mandate states
  const [allMandates, setAllMandates] = useState<MandateWithAddress[]>([]);
  const [loadingMandates, setLoadingMandates] = useState(false);
  const [processingMandate, setProcessingMandate] = useState<string | null>(null);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');

  // Modal state
  const [selectedMandate, setSelectedMandate] = useState<MandateWithAddress | null>(null);
  const [showApprovalModal, setShowApprovalModal] = useState(false);

  // Filter state
  const [activeTab, setActiveTab] = useState<'pending' | 'active' | 'suspended' | 'all'>('pending');

  // Payer ID
  const [payerId, setPayerId] = useState<string | null>(null);

  // Cache for payee info
  const [payeeInfoCache, setPayeeInfoCache] = useState<Record<string, string | null>>({});

  useEffect(() => {
    const initPage = async () => {
      if (address && provider) {
        checkPayerStatus();
        provider.getSigner().then(setSigner);
        const payer = await getPayerByAddress(address);
        setPayerId(payer?.payer_id || null);
      } else {
        setIsLoading(false);
      }
    };
    initPage();
  }, [address, provider]);

  const checkPayerStatus = async () => {
    if (!provider || !address) return;
    try {
      const verified = await isVerifiedPayer(provider, address);
      setIsVerified(verified);
      setIsLoading(false);
      if (verified) {
        loadMandates();
      }
    } catch (err) {
      console.error('Error checking payer status:', err);
      setIsLoading(false);
    }
  };

  const loadMandates = async () => {
    if (!provider || !address) return;

    setLoadingMandates(true);
    setError('');

    try {
      const mandateAddresses = await getPayerMandates(provider, address);
      console.log('[Approvals] Found mandate addresses:', mandateAddresses);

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

      const validMandates = mandatesWithDetails.filter((m): m is MandateWithAddress => m !== null);
      setAllMandates(validMandates);
    } catch (err) {
      console.error('Error loading mandates:', err);
      setError('Failed to load mandates');
    } finally {
      setLoadingMandates(false);
    }
  };

  // Handlers
  const handleApproveMandate = async (mandateAddress: string) => {
    if (!signer) {
      setError('Wallet not connected');
      return;
    }

    setProcessingMandate(mandateAddress);
    setError('');

    try {
      await authorizeMandate(signer, mandateAddress);
      setSuccess('Mandate approved successfully!');
      setShowApprovalModal(false);
      setSelectedMandate(null);
      setTimeout(() => setSuccess(''), 4000);
      await loadMandates();
    } catch (err: any) {
      console.error('Error approving mandate:', err);
      setError(err.message || 'Failed to approve mandate');
    } finally {
      setProcessingMandate(null);
    }
  };

  const handleRejectMandate = async (mandateAddress: string) => {
    if (!signer) {
      setError('Wallet not connected');
      return;
    }

    setProcessingMandate(mandateAddress);
    setError('');

    try {
      await cancelMandate(signer, mandateAddress);
      setSuccess('Mandate rejected successfully!');
      setShowApprovalModal(false);
      setSelectedMandate(null);
      setTimeout(() => setSuccess(''), 4000);
      await loadMandates();
    } catch (err: any) {
      console.error('Error rejecting mandate:', err);
      setError(err.message || 'Failed to reject mandate');
    } finally {
      setProcessingMandate(null);
    }
  };

  const handleSuspendMandate = async (mandateAddress: string) => {
    if (!signer) {
      setError('Wallet not connected');
      return;
    }

    if (!confirm('Are you sure you want to suspend this mandate? You can reactivate it later by contacting the payee.')) {
      return;
    }

    setProcessingMandate(mandateAddress);
    setError('');

    try {
      await suspendMandate(signer, mandateAddress);
      setSuccess('Mandate suspended successfully!');
      setTimeout(() => setSuccess(''), 4000);
      await loadMandates();
    } catch (err: any) {
      console.error('Error suspending mandate:', err);
      setError(err.message || 'Failed to suspend mandate');
    } finally {
      setProcessingMandate(null);
    }
  };

  const handleCancelMandate = async (mandateAddress: string) => {
    if (!signer) {
      setError('Wallet not connected');
      return;
    }

    if (!confirm('Are you sure you want to cancel this mandate? This action cannot be undone.')) {
      return;
    }

    setProcessingMandate(mandateAddress);
    setError('');

    try {
      await cancelMandate(signer, mandateAddress);
      setSuccess('Mandate cancelled successfully!');
      setTimeout(() => setSuccess(''), 4000);
      await loadMandates();
    } catch (err: any) {
      console.error('Error cancelling mandate:', err);
      setError(err.message || 'Failed to cancel mandate');
    } finally {
      setProcessingMandate(null);
    }
  };

  const openApprovalModal = (mandate: MandateWithAddress) => {
    setSelectedMandate(mandate);
    setShowApprovalModal(true);
  };

  // Filter mandates by tab
  const filteredMandates = allMandates.filter((m) => {
    switch (activeTab) {
      case 'pending':
        return m.status === MandateStatus.PENDING;
      case 'active':
        return m.status === MandateStatus.ACTIVE;
      case 'suspended':
        return m.status === MandateStatus.SUSPENDED;
      default:
        return m.status !== MandateStatus.CANCELLED;
    }
  });

  // Helpers
  const formatFiatAmount = (amount: bigint): string => {
    return parseFloat(ethers.formatUnits(amount, 8)).toFixed(2);
  };

  const formatDate = (timestamp: bigint): string => {
    if (timestamp === 0n) return 'No end date';
    return new Date(Number(timestamp) * 1000).toLocaleDateString();
  };

  // Load payee info for all mandates
  useEffect(() => {
    const loadPayeeInfos = async () => {
      const uniquePayeeAddresses = [...new Set(allMandates.map(m => m.payee.toLowerCase()))];
      const cache: Record<string, string | null> = {};

      for (const addr of uniquePayeeAddresses) {
        const payee = await getPayeeByAddress(addr);
        cache[addr] = payee?.payee_id || null;
      }
      setPayeeInfoCache(cache);
    };

    if (allMandates.length > 0) {
      loadPayeeInfos();
    }
  }, [allMandates]);

  const getPayeeInfo = (payeeAddress: string) => {
    return {
      id: payeeInfoCache[payeeAddress.toLowerCase()] || null,
      shortAddress: `${payeeAddress.slice(0, 6)}...${payeeAddress.slice(-4)}`,
    };
  };

  const getStatusBadge = (status: MandateStatus) => {
    const configs: Record<MandateStatus, { text: string; color: string; bg: string }> = {
      [MandateStatus.PENDING]: { text: 'PENDING', color: '#facc15', bg: 'rgba(250, 204, 21, 0.2)' },
      [MandateStatus.ACTIVE]: { text: 'ACTIVE', color: '#00ff88', bg: 'rgba(0, 255, 136, 0.2)' },
      [MandateStatus.SUSPENDED]: { text: 'SUSPENDED', color: '#ff8800', bg: 'rgba(255, 136, 0, 0.2)' },
      [MandateStatus.CANCELLED]: { text: 'CANCELLED', color: '#ff4444', bg: 'rgba(255, 68, 68, 0.2)' },
    };
    const config = configs[status];
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '4px 10px',
          background: config.bg,
          border: `1px solid ${config.color}40`,
          borderRadius: '10px',
          fontSize: '11px',
          fontWeight: '600',
          color: config.color,
        }}
      >
        <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: config.color }}></span>
        {config.text}
      </span>
    );
  };

  // Count for tabs
  const counts = {
    pending: allMandates.filter((m) => m.status === MandateStatus.PENDING).length,
    active: allMandates.filter((m) => m.status === MandateStatus.ACTIVE).length,
    suspended: allMandates.filter((m) => m.status === MandateStatus.SUSPENDED).length,
    all: allMandates.filter((m) => m.status !== MandateStatus.CANCELLED).length,
  };

  if (!mounted || isInitializing || isLoading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a0e1a' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="animate-pulse-slow" style={{ fontSize: '48px', marginBottom: '16px' }}>⏳</div>
          <p style={{ color: '#9ca3af' }}>{!mounted || isInitializing ? 'Connecting wallet...' : 'Loading...'}</p>
        </div>
      </div>
    );
  }

  if (!address) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a0e1a' }}>
        <div className="glass-card" style={{ padding: '48px', borderRadius: '24px', textAlign: 'center', maxWidth: '400px' }}>
          <div style={{ fontSize: '64px', marginBottom: '24px' }}>-</div>
          <h2 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '12px' }}>Connect Your Wallet</h2>
          <p style={{ color: '#9ca3af', marginBottom: '24px', fontSize: '14px' }}>
            Connect your wallet to manage mandate approvals
          </p>
          <button
            onClick={connect}
            className="btn-primary"
            style={{
              width: '100%',
              padding: '12px',
              borderRadius: '12px',
              fontWeight: '600',
              border: 'none',
              cursor: 'pointer',
              color: 'white',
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

  if (!isVerified) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a0e1a', padding: '24px' }}>
        <div className="glass-card" style={{ padding: '48px', borderRadius: '24px', textAlign: 'center', maxWidth: '500px' }}>
          <div style={{ fontSize: '64px', marginBottom: '24px' }}>!</div>
          <h2 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '12px' }}>Not Registered</h2>
          <p style={{ color: '#9ca3af', marginBottom: '24px', fontSize: '14px' }}>
            You need to register as a payer to manage mandates.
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
              color: 'white',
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
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: '#0a0e1a',
          zIndex: 0,
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: '25%',
            width: '384px',
            height: '384px',
            background: 'rgba(6, 182, 212, 0.1)',
            borderRadius: '50%',
            filter: 'blur(80px)',
          }}
        ></div>
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            right: '25%',
            width: '384px',
            height: '384px',
            background: 'rgba(250, 204, 21, 0.05)',
            borderRadius: '50%',
            filter: 'blur(80px)',
          }}
        ></div>
      </div>

      <div style={{ position: 'relative', zIndex: 10 }}>
        {/* Navigation */}
        <nav
          style={{
            maxWidth: '1280px',
            margin: '0 auto',
            padding: '24px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
            <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: '12px', textDecoration: 'none' }}>
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '8px',
                  background: 'linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 'bold',
                  fontSize: '18px',
                  color: 'white',
                }}
              >
                DD
              </div>
              <h1
                style={{
                  fontSize: '24px',
                  fontWeight: 'bold',
                  background: 'linear-gradient(90deg, #facc15 0%, #ff8800 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  backgroundClip: 'text',
                }}
              >
                Mandate Approvals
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
              }}
            >
              ← Back to Dashboard
            </Link>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            {payerId && (
              <div
                style={{
                  padding: '6px 12px',
                  borderRadius: '8px',
                  background: 'rgba(6, 182, 212, 0.1)',
                  border: '1px solid rgba(6, 182, 212, 0.3)',
                  fontSize: '13px',
                  fontWeight: '600',
                  color: '#00d4ff',
                  fontFamily: 'monospace',
                }}
              >
                {payerId}
              </div>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="status-dot status-connected"></span>
              <span style={{ color: '#9ca3af', fontSize: '14px' }}>{NETWORK_NAME}</span>
            </div>
            <div
              className="glass-card"
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                fontFamily: 'monospace',
                fontSize: '14px',
                color: 'white',
              }}
            >
              {address.slice(0, 6)}...{address.slice(-4)}
            </div>
          </div>
        </nav>

        {/* Main Content */}
        <main style={{ maxWidth: '1280px', margin: '0 auto', padding: '24px 16px' }}>
          {/* Top Navigation */}
          <div style={{ marginBottom: '24px', display: 'flex', flexWrap: 'wrap', gap: '16px', fontSize: '14px' }}>
            <Link href="/payer/dashboard" style={{
              color: '#06b6d4',
              textDecoration: 'none',
              fontWeight: '500'
            }}>
              ← Back to Dashboard
            </Link>
          </div>

          {/* Error/Success Messages */}
          {error && (
            <div
              className="slide-in"
              style={{
                marginBottom: '16px',
                padding: '12px 16px',
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                borderRadius: '12px',
                color: '#fca5a5',
                fontSize: '14px',
              }}
            >
              {error}
            </div>
          )}
          {success && (
            <div
              className="slide-in"
              style={{
                marginBottom: '16px',
                padding: '12px 16px',
                background: 'rgba(0, 255, 136, 0.1)',
                border: '1px solid rgba(0, 255, 136, 0.3)',
                borderRadius: '12px',
                color: '#00ff88',
                fontSize: '14px',
              }}
            >
              {success}
            </div>
          )}

          {/* Stats Cards */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '16px',
              marginBottom: '24px',
            }}
          >
            {[
              { label: 'Pending Approval', value: counts.pending, color: '#facc15', icon: '!' },
              { label: 'Active Mandates', value: counts.active, color: '#00ff88', icon: 'Y' },
              { label: 'Suspended', value: counts.suspended, color: '#ff8800', icon: '||' },
              { label: 'Total Mandates', value: counts.all, color: '#06b6d4', icon: '#' },
            ].map((stat, idx) => (
              <div
                key={idx}
                className="glass-card"
                style={{
                  padding: '20px',
                  borderRadius: '12px',
                  border: stat.value > 0 && stat.label === 'Pending Approval' ? '1px solid rgba(250, 204, 21, 0.4)' : undefined,
                  background:
                    stat.value > 0 && stat.label === 'Pending Approval' ? 'rgba(250, 204, 21, 0.05)' : undefined,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ color: '#9ca3af', fontSize: '13px' }}>{stat.label}</span>
                  <span style={{ fontSize: '20px', opacity: 0.7 }}>{stat.icon}</span>
                </div>
                <div
                  style={{
                    fontSize: '32px',
                    fontWeight: 'bold',
                    color: stat.color,
                  }}
                >
                  {stat.value}
                </div>
              </div>
            ))}
          </div>

          {/* Tabs */}
          <div
            style={{
              display: 'flex',
              gap: '8px',
              marginBottom: '24px',
              flexWrap: 'wrap',
            }}
          >
            {(['pending', 'active', 'suspended', 'all'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                style={{
                  padding: '10px 20px',
                  borderRadius: '10px',
                  fontSize: '14px',
                  fontWeight: '500',
                  background: activeTab === tab ? 'rgba(6, 182, 212, 0.2)' : 'rgba(255, 255, 255, 0.02)',
                  border: activeTab === tab ? '1px solid rgba(6, 182, 212, 0.5)' : '1px solid rgba(255, 255, 255, 0.1)',
                  color: activeTab === tab ? '#00d4ff' : '#9ca3af',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                }}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
                {counts[tab] > 0 && (
                  <span
                    style={{
                      marginLeft: '8px',
                      padding: '2px 8px',
                      borderRadius: '10px',
                      fontSize: '12px',
                      background:
                        tab === 'pending'
                          ? 'rgba(250, 204, 21, 0.3)'
                          : tab === 'active'
                          ? 'rgba(0, 255, 136, 0.3)'
                          : 'rgba(255, 255, 255, 0.1)',
                      color: tab === 'pending' ? '#facc15' : tab === 'active' ? '#00ff88' : '#9ca3af',
                    }}
                  >
                    {counts[tab]}
                  </span>
                )}
              </button>
            ))}
            <button
              onClick={loadMandates}
              disabled={loadingMandates}
              style={{
                marginLeft: 'auto',
                padding: '10px 20px',
                borderRadius: '10px',
                fontSize: '14px',
                fontWeight: '500',
                background: 'rgba(255, 255, 255, 0.02)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                color: '#9ca3af',
                cursor: loadingMandates ? 'wait' : 'pointer',
              }}
            >
              {loadingMandates ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>

          {/* Mandate List */}
          <div className="glass-card" style={{ padding: '24px', borderRadius: '16px' }}>
            {loadingMandates ? (
              <div style={{ textAlign: 'center', padding: '48px 16px' }}>
                <div className="animate-pulse-slow" style={{ fontSize: '40px', marginBottom: '16px' }}>
                  ...
                </div>
                <p style={{ color: '#9ca3af', fontSize: '14px' }}>Loading mandates...</p>
              </div>
            ) : filteredMandates.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '48px 16px' }}>
                <div style={{ fontSize: '56px', marginBottom: '16px', opacity: 0.5 }}>
                  {activeTab === 'pending' ? '!' : activeTab === 'active' ? 'Y' : '#'}
                </div>
                <p style={{ color: '#9ca3af', fontSize: '16px', marginBottom: '8px' }}>
                  No {activeTab === 'all' ? '' : activeTab} mandates
                </p>
                <p style={{ color: '#6b7280', fontSize: '13px' }}>
                  {activeTab === 'pending'
                    ? 'Businesses will create mandates which appear here for your approval'
                    : activeTab === 'active'
                    ? 'Approved mandates will appear here'
                    : 'Check the pending tab to approve new mandates'}
                </p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {filteredMandates.map((mandate) => {
                  const payeeInfo = getPayeeInfo(mandate.payee);
                  const isProcessing = processingMandate === mandate.address;

                  return (
                    <div
                      key={mandate.address}
                      style={{
                        padding: '20px',
                        borderRadius: '14px',
                        background: 'rgba(255, 255, 255, 0.02)',
                        border:
                          mandate.status === MandateStatus.PENDING
                            ? '1px solid rgba(250, 204, 21, 0.25)'
                            : mandate.status === MandateStatus.ACTIVE
                            ? '1px solid rgba(0, 255, 136, 0.2)'
                            : '1px solid rgba(255, 255, 255, 0.1)',
                      }}
                    >
                      {/* Header */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginBottom: '16px',
                          flexWrap: 'wrap',
                          gap: '12px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <div
                            style={{
                              width: '44px',
                              height: '44px',
                              borderRadius: '12px',
                              background:
                                mandate.status === MandateStatus.ACTIVE
                                  ? 'linear-gradient(135deg, #00ff88 0%, #06b6d4 100%)'
                                  : 'linear-gradient(135deg, #8b5cf6 0%, #06b6d4 100%)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 'bold',
                              fontSize: '18px',
                            }}
                          >
                            {payeeInfo.id ? payeeInfo.id.charAt(4) : 'B'}
                          </div>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                              <span style={{ fontSize: '15px', fontWeight: '500' }}>{payeeInfo.shortAddress}</span>
                              {payeeInfo.id && (
                                <span
                                  style={{
                                    padding: '2px 8px',
                                    background: 'rgba(0, 212, 255, 0.1)',
                                    border: '1px solid rgba(0, 212, 255, 0.3)',
                                    borderRadius: '6px',
                                    fontSize: '11px',
                                    color: '#00d4ff',
                                    fontFamily: 'monospace',
                                  }}
                                >
                                  {payeeInfo.id}
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '12px', color: '#6b7280' }}>
                              Ref: {mandate.mandateReference.length > 24 ? mandate.mandateReference.slice(0, 24) + '...' : mandate.mandateReference}
                            </div>
                          </div>
                        </div>
                        {getStatusBadge(mandate.status)}
                      </div>

                      {/* Details */}
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                          gap: '12px',
                          marginBottom: '16px',
                          padding: '14px',
                          background: 'rgba(0, 0, 0, 0.2)',
                          borderRadius: '10px',
                        }}
                      >
                        <div>
                          <div style={{ fontSize: '11px', color: '#6b7280', marginBottom: '4px' }}>Amount</div>
                          <div style={{ fontSize: '15px', fontWeight: '600', color: '#00ff88' }}>
                            ${formatFiatAmount(mandate.collectionAmount)} {mandate.baseCurrency}
                          </div>
                        </div>
                        <div>
                          <div style={{ fontSize: '11px', color: '#6b7280', marginBottom: '4px' }}>Frequency</div>
                          <div style={{ fontSize: '14px', color: '#d4d4d4' }}>{formatPeriodType(mandate.periodType)}</div>
                        </div>
                        <div>
                          <div style={{ fontSize: '11px', color: '#6b7280', marginBottom: '4px' }}>Type</div>
                          <div style={{ fontSize: '14px', color: '#d4d4d4' }}>
                            {mandate.mandateType === MandateType.RECURRING ? 'Recurring' : 'One-time'}
                          </div>
                        </div>
                        <div>
                          <div style={{ fontSize: '11px', color: '#6b7280', marginBottom: '4px' }}>Duration</div>
                          <div style={{ fontSize: '13px', color: '#9ca3af' }}>
                            {formatDate(mandate.startDate)} - {formatDate(mandate.endDate)}
                          </div>
                        </div>
                      </div>

                      {/* Actions */}
                      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                        {mandate.status === MandateStatus.PENDING && (
                          <>
                            <button
                              onClick={() => openApprovalModal(mandate)}
                              disabled={isProcessing}
                              style={{
                                flex: 1,
                                minWidth: '120px',
                                padding: '12px 20px',
                                borderRadius: '10px',
                                fontSize: '14px',
                                fontWeight: '600',
                                background: 'linear-gradient(135deg, #00ff88 0%, #00cc6a 100%)',
                                border: 'none',
                                color: '#000',
                                cursor: isProcessing ? 'wait' : 'pointer',
                                opacity: isProcessing ? 0.7 : 1,
                              }}
                            >
                              Review & Approve
                            </button>
                            <button
                              onClick={() => handleRejectMandate(mandate.address)}
                              disabled={isProcessing}
                              style={{
                                padding: '12px 20px',
                                borderRadius: '10px',
                                fontSize: '14px',
                                fontWeight: '500',
                                background: 'transparent',
                                border: '1px solid rgba(239, 68, 68, 0.5)',
                                color: '#ef4444',
                                cursor: isProcessing ? 'not-allowed' : 'pointer',
                                opacity: isProcessing ? 0.5 : 1,
                              }}
                            >
                              Reject
                            </button>
                          </>
                        )}

                        {mandate.status === MandateStatus.ACTIVE && (
                          <>
                            <button
                              onClick={() => handleSuspendMandate(mandate.address)}
                              disabled={isProcessing}
                              style={{
                                padding: '12px 20px',
                                borderRadius: '10px',
                                fontSize: '14px',
                                fontWeight: '500',
                                background: 'rgba(255, 136, 0, 0.1)',
                                border: '1px solid rgba(255, 136, 0, 0.4)',
                                color: '#ff8800',
                                cursor: isProcessing ? 'wait' : 'pointer',
                                opacity: isProcessing ? 0.7 : 1,
                              }}
                            >
                              {isProcessing ? 'Suspending...' : 'Suspend'}
                            </button>
                            <button
                              onClick={() => handleCancelMandate(mandate.address)}
                              disabled={isProcessing}
                              style={{
                                padding: '12px 20px',
                                borderRadius: '10px',
                                fontSize: '14px',
                                fontWeight: '500',
                                background: 'transparent',
                                border: '1px solid rgba(239, 68, 68, 0.5)',
                                color: '#ef4444',
                                cursor: isProcessing ? 'not-allowed' : 'pointer',
                                opacity: isProcessing ? 0.5 : 1,
                              }}
                            >
                              Cancel
                            </button>
                          </>
                        )}

                        {mandate.status === MandateStatus.SUSPENDED && (
                          <button
                            onClick={() => handleCancelMandate(mandate.address)}
                            disabled={isProcessing}
                            style={{
                              padding: '12px 20px',
                              borderRadius: '10px',
                              fontSize: '14px',
                              fontWeight: '500',
                              background: 'transparent',
                              border: '1px solid rgba(239, 68, 68, 0.5)',
                              color: '#ef4444',
                              cursor: isProcessing ? 'wait' : 'pointer',
                              opacity: isProcessing ? 0.7 : 1,
                            }}
                          >
                            {isProcessing ? 'Cancelling...' : 'Cancel Mandate'}
                          </button>
                        )}

                        <Link
                          href={`/mandates?address=${mandate.address}`}
                          style={{
                            padding: '12px 20px',
                            borderRadius: '10px',
                            fontSize: '14px',
                            fontWeight: '500',
                            background: 'rgba(255, 255, 255, 0.05)',
                            border: '1px solid rgba(255, 255, 255, 0.15)',
                            color: '#9ca3af',
                            textDecoration: 'none',
                            display: 'inline-flex',
                            alignItems: 'center',
                          }}
                        >
                          View Details
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Approval Modal */}
      <MandateApprovalModal
        isOpen={showApprovalModal}
        onClose={() => {
          setShowApprovalModal(false);
          setSelectedMandate(null);
        }}
        mandate={selectedMandate}
        onApprove={handleApproveMandate}
        onReject={handleRejectMandate}
        isProcessing={processingMandate !== null}
      />

      {/* Wallet Selector Modal */}
      <WalletSelectorModal
        isOpen={showWalletSelector}
        onClose={() => setShowWalletSelector(false)}
        onSelectWallet={connectSpecific}
      />
    </div>
  );
}
