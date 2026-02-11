'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useWallet, NETWORK_NAME } from '@/contexts/WalletContext';
import {
  getMandateDetails,
  authorizeMandate,
  suspendMandate,
  cancelMandate,
  formatMandateStatus,
  formatTransactionType,
  formatPeriodType,
  MandateStatus,
  MandateType,
  PeriodType,
} from '@/lib/web3-directdebit';
import { formatUnits } from 'ethers';
import { getPayerByAddress, getPayeeByAddress } from '@/lib/database';
import WalletSelectorModal from '@/components/WalletSelectorModal';
import WalletDropdown from '@/components/WalletDropdown';
import Logo from '@/components/Logo';

export default function MandateDetail() {
  const params = useParams();
  const mandateId = params.mandateId as string;

  const { address, provider, connect, connectSpecific, switchNetwork, showWalletSelector, setShowWalletSelector, isInitializing, error: walletError } = useWallet();

  const [mounted, setMounted] = useState(false);
  const [signer, setSigner] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState('');

  const [mandate, setMandate] = useState<any>(null);
  const [isPayer, setIsPayer] = useState(false);
  const [isPayee, setIsPayee] = useState(false);
  const [isRegisteredPayer, setIsRegisteredPayer] = useState(false);
  const [isRegisteredPayee, setIsRegisteredPayee] = useState(false);
  const [payerInfo, setPayerInfo] = useState<{ id: string | null; email: string | null } | null>(null);
  const [payeeInfo, setPayeeInfo] = useState<{ id: string | null; email: string | null } | null>(null);

  // Editing states
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    collectionAmount: '',
    maxAmount: '',
    endDate: '',
    paymentDay: '',
  });
  const [isSaving, setIsSaving] = useState(false);

  // Prevent hydration flash
  useEffect(() => {
    setMounted(true);
  }, []);

  // Get signer when provider/address changes
  useEffect(() => {
    if (provider && address) {
      provider.getSigner().then(setSigner);
    }
  }, [provider, address]);

  // Load mandate when address/provider available
  useEffect(() => {
    if (address && provider && mandateId) {
      loadMandate();
    }
  }, [address, provider, mandateId]);

  const loadMandate = async () => {
    if (!provider || !address) {
      console.log('[loadMandate] Skipping - no provider or address');
      return;
    }

    console.log('[loadMandate] Starting to load mandate:', mandateId);
    setIsLoading(true);
    setStatus('');

    try {
      const details = await getMandateDetails(provider, mandateId);
      console.log('[loadMandate] Got mandate details:', {
        status: details.status,
        statusNumber: Number(details.status),
        reference: details.mandateReference
      });

      setMandate(details);
      console.log('[loadMandate] setMandate called with status:', Number(details.status));

      setIsPayer(details.payer.toLowerCase() === address.toLowerCase());
      setIsPayee(details.payee.toLowerCase() === address.toLowerCase());

      // Check registration status
      const payerData = await getPayerByAddress(address);
      const payeeData = await getPayeeByAddress(address);
      setIsRegisteredPayer(!!payerData?.payer_id);
      setIsRegisteredPayee(!!payeeData?.payee_id);

      // Get payer/payee info for display
      const mandatePayerData = await getPayerByAddress(details.payer);
      const mandatePayeeData = await getPayeeByAddress(details.payee);
      setPayerInfo(mandatePayerData ? { id: mandatePayerData.payer_id, email: mandatePayerData.email || null } : null);
      setPayeeInfo(mandatePayeeData ? { id: mandatePayeeData.payee_id, email: mandatePayeeData.contact_email || null } : null);

      // Initialize edit form
      setEditForm({
        collectionAmount: formatUnits(details.collectionAmount, 8),
        maxAmount: formatUnits(details.maxAmount, 8),
        endDate: details.endDate > 0n ? new Date(Number(details.endDate) * 1000).toISOString().split('T')[0] : '',
        paymentDay: String(details.paymentDay || ''),
      });

    } catch (err: any) {
      console.error('[loadMandate] Error loading mandate:', err);
      setStatus('Error loading mandate details');
    } finally {
      setIsLoading(false);
      console.log('[loadMandate] Finished loading');
    }
  };

  const handleAuthorize = async () => {
    if (!signer) return;

    setIsLoading(true);
    setStatus('Authorizing mandate... Please confirm in your wallet.');

    try {
      await authorizeMandate(signer, mandateId);
      setStatus('✅ Mandate authorized successfully! Refreshing page...');

      // Wait for blockchain propagation then reload
      await new Promise(resolve => setTimeout(resolve, 1500));
      window.location.reload();
    } catch (err: any) {
      console.error('Authorization error:', err);
      if (err.message?.includes('user rejected') || err.code === 'ACTION_REJECTED') {
        setStatus('❌ Transaction cancelled');
      } else {
        setStatus(`❌ ${err.message}`);
      }
      setIsLoading(false);
    }
  };

  const handleSuspend = async () => {
    if (!signer) return;

    if (!confirm('Are you sure you want to suspend this mandate?')) return;

    setIsLoading(true);
    setStatus('Suspending mandate... Please confirm in your wallet.');

    try {
      await suspendMandate(signer, mandateId);
      setStatus('✅ Mandate suspended successfully! Refreshing page...');

      // Wait for blockchain propagation then reload
      await new Promise(resolve => setTimeout(resolve, 1500));
      window.location.reload();
    } catch (err: any) {
      console.error('Suspension error:', err);
      if (err.message?.includes('user rejected') || err.code === 'ACTION_REJECTED') {
        setStatus('❌ Transaction cancelled');
      } else {
        setStatus(`❌ ${err.message}`);
      }
      setIsLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!signer) {
      setStatus('❌ No signer available. Please reconnect your wallet.');
      return;
    }

    if (!mandate) {
      setStatus('❌ Mandate not loaded.');
      return;
    }

    // Log diagnostic info
    const signerAddress = await signer.getAddress();
    console.log('[handleCancel] Diagnostic info:', {
      mandateAddress: mandateId,
      mandateStatus: mandate.status,
      mandatePayer: mandate.payer,
      mandatePayee: mandate.payee,
      connectedWallet: signerAddress,
      isPayer: mandate.payer.toLowerCase() === signerAddress.toLowerCase(),
      isPayee: mandate.payee.toLowerCase() === signerAddress.toLowerCase()
    });

    if (!confirm(`Are you sure you want to cancel this mandate?\n\nYour wallet: ${signerAddress}\nMandate payer: ${mandate.payer}\nMandate payee: ${mandate.payee}\n\nThis action cannot be undone.`)) return;

    setIsLoading(true);
    setStatus('Cancelling mandate... Please confirm in your wallet.');

    try {
      console.log('[handleCancel] Starting cancel for mandate:', mandateId);
      const receipt = await cancelMandate(signer, mandateId);
      console.log('[handleCancel] Cancel completed, receipt:', receipt);

      setStatus(`✅ Mandate cancelled successfully! (Block: ${receipt.blockNumber}) - Refreshing page...`);

      // Wait a moment for blockchain state to propagate, then reload the page
      console.log('[handleCancel] Waiting for blockchain propagation before page reload...');
      await new Promise(resolve => setTimeout(resolve, 1500));

      // Force page reload to ensure fresh data
      window.location.reload();
      return; // Won't reach here due to reload
    } catch (err: any) {
      console.error('[handleCancel] Cancellation error:', err);
      if (err.message?.includes('user rejected') || err.code === 'ACTION_REJECTED') {
        setStatus('❌ Transaction cancelled by user');
      } else {
        setStatus(`❌ ${err.message}`);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveChanges = async () => {
    // TODO: Implement mandate amendment via smart contract
    // For now, show a message that this feature is coming soon
    setStatus('⚠️ Mandate amendments will be available in a future update. Smart contract support required.');
    setIsEditing(false);
  };

  const getStatusBadge = (s: MandateStatus) => {
    const badges: Record<MandateStatus, { text: string; color: string }> = {
      [MandateStatus.PENDING]: { text: 'Pending Approval', color: '#facc15' },
      [MandateStatus.ACTIVE]: { text: 'Active', color: '#00ff88' },
      [MandateStatus.SUSPENDED]: { text: 'Suspended', color: '#ff8800' },
      [MandateStatus.CANCELLED]: { text: 'Cancelled', color: '#ff4444' },
    };
    const badge = badges[s] || { text: 'Unknown', color: '#6b7280' };

    return (
      <span style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '6px 14px',
        background: `${badge.color}20`,
        border: `1px solid ${badge.color}40`,
        borderRadius: '12px',
        fontSize: '14px',
        fontWeight: '600',
        color: badge.color
      }}>
        <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: badge.color }}></span>
        {badge.text}
      </span>
    );
  };

  const formatDate = (timestamp: bigint): string => {
    if (timestamp === 0n) return 'N/A';
    return new Date(Number(timestamp) * 1000).toLocaleDateString();
  };

  const formatDateTime = (timestamp: bigint): string => {
    if (timestamp === 0n) return 'N/A';
    return new Date(Number(timestamp) * 1000).toLocaleString();
  };

  const formatAmount = (amount: bigint): string => {
    return parseFloat(formatUnits(amount, 8)).toFixed(2);
  };

  // Show loading while initializing
  if (!mounted || isInitializing) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1a2634' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="animate-pulse-slow" style={{ fontSize: '48px', marginBottom: '16px' }}>⏳</div>
          <p style={{ color: 'rgba(232, 228, 217, 0.7)' }}>Connecting wallet...</p>
        </div>
      </div>
    );
  }

  // Not connected
  if (!address) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1a2634' }}>
        <div className="glass-card" style={{ padding: '48px', borderRadius: '24px', textAlign: 'center', maxWidth: '400px' }}>
          <div style={{ fontSize: '64px', marginBottom: '24px' }}>🔐</div>
          <h2 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '12px' }}>Connect Your Wallet</h2>
          <p style={{ color: 'rgba(232, 228, 217, 0.7)', marginBottom: '24px', fontSize: '14px' }}>
            Please connect your wallet to view mandate details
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

  return (
    <div style={{ minHeight: '100vh', position: 'relative', overflow: 'hidden' }}>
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
              Mandate Details
            </h1>

            <Link
              href="/mandates"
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
              }}
            >
              ← Back to Mandates
            </Link>
          </div>

          <WalletDropdown />
        </nav>

        {/* Main Content */}
        <main style={{ maxWidth: '1280px', margin: '0 auto', padding: '0 16px 48px' }}>
          {/* Network Error */}
          {walletError?.includes('Wrong Network') && (
            <div style={{
              marginBottom: '24px',
              padding: '16px',
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.5)',
              borderRadius: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <div>
                <h3 style={{ fontWeight: '600', color: '#f87171', marginBottom: '4px' }}>Wrong Network</h3>
                <p style={{ fontSize: '14px', color: '#d1d5db' }}>{walletError}</p>
              </div>
              <button
                onClick={switchNetwork}
                style={{
                  padding: '8px 16px',
                  background: '#ef4444',
                  borderRadius: '8px',
                  fontSize: '14px',
                  fontWeight: '600',
                  color: 'white',
                  border: 'none',
                  cursor: 'pointer'
                }}
              >
                Switch to {NETWORK_NAME}
              </button>
            </div>
          )}

          {/* Status Message */}
          {status && (
            <div className="slide-in" style={{
              marginBottom: '24px',
              padding: '16px',
              background: status.includes('✅') ? 'rgba(0, 255, 136, 0.1)' : status.includes('❌') ? 'rgba(255, 68, 68, 0.1)' : 'rgba(232, 228, 217, 0.1)',
              border: status.includes('✅') ? '1px solid rgba(0, 255, 136, 0.3)' : status.includes('❌') ? '1px solid rgba(255, 68, 68, 0.3)' : '1px solid rgba(232, 228, 217, 0.3)',
              borderRadius: '12px',
              color: status.includes('✅') ? '#00ff88' : status.includes('❌') ? '#ff4444' : '#e8e4d9',
              fontSize: '14px'
            }}>
              {status}
            </div>
          )}

          {isLoading && !mandate ? (
            <div className="glass-card" style={{ padding: '48px', borderRadius: '16px', textAlign: 'center' }}>
              <div className="animate-pulse-slow" style={{ fontSize: '48px', marginBottom: '16px' }}>⏳</div>
              <p style={{ color: 'rgba(232, 228, 217, 0.7)' }}>Loading mandate details...</p>
            </div>
          ) : mandate ? (
            <>
              {/* Mandate Header */}
              <div className="glass-card" style={{
                padding: '24px',
                borderRadius: '16px',
                marginBottom: '24px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '16px', flexWrap: 'wrap', gap: '16px' }}>
                  <div>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>MANDATE REFERENCE</div>
                    <div style={{ fontSize: '24px', fontWeight: 'bold', color: 'white', marginBottom: '8px' }}>{mandate.mandateReference}</div>
                    <div style={{ fontSize: '12px', fontFamily: 'monospace', color: '#6b7280' }}>{mandateId}</div>
                  </div>
                  {getStatusBadge(mandate.status)}
                </div>

                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  {isPayer && (
                    <div style={{
                      padding: '6px 12px',
                      background: 'rgba(59, 130, 246, 0.2)',
                      border: '1px solid rgba(59, 130, 246, 0.4)',
                      borderRadius: '8px',
                      fontSize: '13px',
                      color: '#60a5fa'
                    }}>
                      👤 You are the Payer
                    </div>
                  )}
                  {isPayee && (
                    <div style={{
                      padding: '6px 12px',
                      background: 'rgba(0, 255, 136, 0.2)',
                      border: '1px solid rgba(0, 255, 136, 0.4)',
                      borderRadius: '8px',
                      fontSize: '13px',
                      color: '#00ff88'
                    }}>
                      🏢 You are the Payee (Business)
                    </div>
                  )}
                </div>
              </div>

              {/* Details Grid */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                gap: '24px',
                marginBottom: '24px'
              }}>
                {/* Parties */}
                <div className="glass-card" style={{ padding: '24px', borderRadius: '16px' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px', color: '#e8e4d9' }}>👥 Parties</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div>
                      <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Payer (Customer)</div>
                      <div style={{ fontFamily: 'monospace', fontSize: '13px', color: '#d1d5db', wordBreak: 'break-all' }}>
                        {mandate.payer}
                      </div>
                      {payerInfo?.id && (
                        <div style={{ fontSize: '12px', color: '#e8e4d9', marginTop: '4px' }}>ID: {payerInfo.id}</div>
                      )}
                    </div>
                    <div>
                      <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Payee (Business)</div>
                      <div style={{ fontFamily: 'monospace', fontSize: '13px', color: '#d1d5db', wordBreak: 'break-all' }}>
                        {mandate.payee}
                      </div>
                      {payeeInfo?.id && (
                        <div style={{ fontSize: '12px', color: '#e8e4d9', marginTop: '4px' }}>ID: {payeeInfo.id}</div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Payment Terms */}
                <div className="glass-card" style={{ padding: '24px', borderRadius: '16px' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px', color: '#e8e4d9' }}>💰 Payment Terms</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div>
                      <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Collection Amount</div>
                      <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#00ff88' }}>
                        ${formatAmount(mandate.collectionAmount)} {mandate.baseCurrency}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Maximum Amount</div>
                      <div style={{ fontSize: '16px', fontWeight: '600', color: 'white' }}>
                        ${formatAmount(mandate.maxAmount)} {mandate.baseCurrency}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Transaction Type</div>
                      <div style={{ fontSize: '14px', color: '#d1d5db' }}>{formatTransactionType(mandate.txType)}</div>
                    </div>
                  </div>
                </div>

                {/* Schedule */}
                <div className="glass-card" style={{ padding: '24px', borderRadius: '16px' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px', color: '#e8e4d9' }}>📅 Schedule</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div>
                      <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Frequency</div>
                      <div style={{ fontSize: '14px', color: 'white' }}>
                        {mandate.mandateType === MandateType.ONCE_OFF ? 'One-time' : `Every ${Number(mandate.periodUnit)} ${formatPeriodType(mandate.periodType).toLowerCase()}${Number(mandate.periodUnit) !== 1 ? 's' : ''}`}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Payment Day</div>
                      <div style={{ fontSize: '14px', color: 'white' }}>{mandate.paymentDay > 0 ? `Day ${mandate.paymentDay}` : 'N/A'}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Start Date</div>
                      <div style={{ fontSize: '14px', color: 'white' }}>{formatDate(mandate.startDate)}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>End Date</div>
                      <div style={{ fontSize: '14px', color: 'white' }}>{mandate.endDate > 0n ? formatDate(mandate.endDate) : 'Indefinite'}</div>
                    </div>
                  </div>
                </div>

                {/* Metadata */}
                <div className="glass-card" style={{ padding: '24px', borderRadius: '16px' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px', color: '#e8e4d9' }}>📋 Metadata</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div>
                      <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Created</div>
                      <div style={{ fontSize: '14px', color: 'white' }}>{formatDateTime(mandate.createdAt)}</div>
                    </div>
                    {mandate.authorizedAt > 0n && (
                      <div>
                        <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Authorized</div>
                        <div style={{ fontSize: '14px', color: 'white' }}>{formatDateTime(mandate.authorizedAt)}</div>
                      </div>
                    )}
                    <div>
                      <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Version</div>
                      <div style={{ fontSize: '14px', color: 'white' }}>{Number(mandate.version)}</div>
                    </div>
                    {mandate.creditorSchemeId && (
                      <div>
                        <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Creditor Scheme ID</div>
                        <div style={{ fontSize: '13px', fontFamily: 'monospace', color: '#d1d5db' }}>{mandate.creditorSchemeId}</div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Payer Actions */}
              {isPayer && mandate.status !== MandateStatus.CANCELLED && (
                <div className="glass-card" style={{
                  padding: '24px',
                  borderRadius: '16px',
                  marginBottom: '24px',
                  border: '1px solid rgba(59, 130, 246, 0.3)'
                }}>
                  <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px' }}>🔐 Payer Actions</h3>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                    {mandate.status === MandateStatus.PENDING && (
                      <button
                        onClick={handleAuthorize}
                        disabled={isLoading}
                        className="btn-primary"
                        style={{
                          padding: '12px 24px',
                          borderRadius: '10px',
                          fontSize: '14px',
                          fontWeight: '600',
                          border: 'none',
                          cursor: isLoading ? 'wait' : 'pointer',
                          opacity: isLoading ? 0.7 : 1,
                          color: 'white'
                        }}
                      >
                        ✅ Authorize Mandate
                      </button>
                    )}

                    {mandate.status === MandateStatus.ACTIVE && (
                      <button
                        onClick={handleSuspend}
                        disabled={isLoading}
                        style={{
                          padding: '12px 24px',
                          borderRadius: '10px',
                          fontSize: '14px',
                          fontWeight: '600',
                          background: 'rgba(255, 136, 0, 0.2)',
                          border: '1px solid rgba(255, 136, 0, 0.5)',
                          color: '#ff8800',
                          cursor: isLoading ? 'wait' : 'pointer',
                          opacity: isLoading ? 0.7 : 1
                        }}
                      >
                        ⏸️ Suspend
                      </button>
                    )}

                    <button
                      onClick={handleCancel}
                      disabled={isLoading}
                      style={{
                        padding: '12px 24px',
                        borderRadius: '10px',
                        fontSize: '14px',
                        fontWeight: '600',
                        background: 'rgba(255, 68, 68, 0.1)',
                        border: '1px solid rgba(255, 68, 68, 0.5)',
                        color: '#ff4444',
                        cursor: isLoading ? 'wait' : 'pointer',
                        opacity: isLoading ? 0.7 : 1
                      }}
                    >
                      ❌ Cancel Mandate
                    </button>
                  </div>
                </div>
              )}

              {/* Payee Actions - Edit Mandate */}
              {isPayee && mandate.status === MandateStatus.PENDING && (
                <div className="glass-card" style={{
                  padding: '24px',
                  borderRadius: '16px',
                  marginBottom: '24px',
                  border: '1px solid rgba(0, 255, 136, 0.3)'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <h3 style={{ fontSize: '16px', fontWeight: '600' }}>✏️ Edit Mandate (Pending)</h3>
                    {!isEditing && (
                      <button
                        onClick={() => setIsEditing(true)}
                        style={{
                          padding: '8px 16px',
                          borderRadius: '8px',
                          fontSize: '13px',
                          fontWeight: '500',
                          background: 'rgba(232, 228, 217, 0.1)',
                          border: '1px solid rgba(232, 228, 217, 0.3)',
                          color: '#e8e4d9',
                          cursor: 'pointer'
                        }}
                      >
                        Edit
                      </button>
                    )}
                  </div>
                  <p style={{ fontSize: '13px', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '16px' }}>
                    Since this mandate is still pending approval, you can modify it before the payer authorizes it.
                  </p>

                  {isEditing && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
                        <div>
                          <label style={{ display: 'block', fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>
                            Collection Amount ({mandate.baseCurrency})
                          </label>
                          <input
                            type="number"
                            value={editForm.collectionAmount}
                            onChange={(e) => setEditForm({ ...editForm, collectionAmount: e.target.value })}
                            style={{
                              width: '100%',
                              padding: '10px 14px',
                              borderRadius: '8px',
                              fontSize: '14px',
                              background: 'rgba(10, 14, 26, 0.8)',
                              border: '1px solid rgba(255, 255, 255, 0.1)',
                              color: 'white'
                            }}
                          />
                        </div>
                        <div>
                          <label style={{ display: 'block', fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>
                            Maximum Amount ({mandate.baseCurrency})
                          </label>
                          <input
                            type="number"
                            value={editForm.maxAmount}
                            onChange={(e) => setEditForm({ ...editForm, maxAmount: e.target.value })}
                            style={{
                              width: '100%',
                              padding: '10px 14px',
                              borderRadius: '8px',
                              fontSize: '14px',
                              background: 'rgba(10, 14, 26, 0.8)',
                              border: '1px solid rgba(255, 255, 255, 0.1)',
                              color: 'white'
                            }}
                          />
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '12px' }}>
                        <button
                          onClick={handleSaveChanges}
                          disabled={isSaving}
                          className="btn-primary"
                          style={{
                            padding: '12px 24px',
                            borderRadius: '8px',
                            fontSize: '14px',
                            fontWeight: '600',
                            border: 'none',
                            cursor: isSaving ? 'wait' : 'pointer',
                            opacity: isSaving ? 0.7 : 1,
                            color: 'white'
                          }}
                        >
                          {isSaving ? 'Saving...' : 'Save Changes'}
                        </button>
                        <button
                          onClick={() => setIsEditing(false)}
                          style={{
                            padding: '12px 24px',
                            borderRadius: '8px',
                            fontSize: '14px',
                            fontWeight: '500',
                            background: 'rgba(255, 255, 255, 0.05)',
                            border: '1px solid rgba(255, 255, 255, 0.1)',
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
              )}

              {/* Notice for Active mandates - amendment requires re-authorization */}
              {isPayee && mandate.status === MandateStatus.ACTIVE && (
                <div className="glass-card" style={{
                  padding: '24px',
                  borderRadius: '16px',
                  marginBottom: '24px',
                  border: '1px solid rgba(255, 170, 0, 0.3)',
                  background: 'rgba(255, 170, 0, 0.05)'
                }}>
                  <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '8px', color: '#ffaa00' }}>
                    ⚠️ Amendment Notice
                  </h3>
                  <p style={{ fontSize: '13px', color: 'rgba(232, 228, 217, 0.7)', lineHeight: '1.6' }}>
                    This mandate is already active. Any amendments will require the payer to re-authorize the mandate.
                    The payer will be notified via email when you submit changes.
                  </p>
                  <button
                    onClick={() => setStatus('⚠️ Amendment feature for active mandates coming soon.')}
                    style={{
                      marginTop: '16px',
                      padding: '12px 24px',
                      borderRadius: '8px',
                      fontSize: '14px',
                      fontWeight: '500',
                      background: 'rgba(255, 170, 0, 0.1)',
                      border: '1px solid rgba(255, 170, 0, 0.4)',
                      color: '#ffaa00',
                      cursor: 'pointer'
                    }}
                  >
                    Request Amendment
                  </button>
                </div>
              )}

              {/* Payee Actions - Cancel Mandate */}
              {isPayee && mandate.status !== MandateStatus.CANCELLED && (
                <div className="glass-card" style={{
                  padding: '24px',
                  borderRadius: '16px',
                  marginBottom: '24px',
                  border: '1px solid rgba(0, 255, 136, 0.3)'
                }}>
                  <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px' }}>🏢 Payee Actions</h3>
                  <p style={{ fontSize: '13px', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '16px' }}>
                    As the payee (business), you can cancel this mandate if you no longer wish to collect payments from this payer.
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                    <button
                      onClick={handleCancel}
                      disabled={isLoading}
                      style={{
                        padding: '12px 24px',
                        borderRadius: '10px',
                        fontSize: '14px',
                        fontWeight: '600',
                        background: 'rgba(255, 68, 68, 0.1)',
                        border: '1px solid rgba(255, 68, 68, 0.5)',
                        color: '#ff4444',
                        cursor: isLoading ? 'wait' : 'pointer',
                        opacity: isLoading ? 0.7 : 1
                      }}
                    >
                      ❌ Cancel Mandate
                    </button>
                  </div>
                </div>
              )}

              {/* Navigation */}
              <div style={{ marginTop: '32px', textAlign: 'center' }}>
                <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', flexWrap: 'wrap' }}>
                  <Link href="/mandates" style={{
                    color: '#e8e4d9',
                    textDecoration: 'none',
                    fontSize: '14px',
                    fontWeight: '500'
                  }}>
                    ← Back to Mandates
                  </Link>
                  {isRegisteredPayee && (
                    <Link href="/payee/dashboard" style={{
                      color: '#e8e4d9',
                      textDecoration: 'none',
                      fontSize: '14px',
                      fontWeight: '500'
                    }}>
                      Business Dashboard
                    </Link>
                  )}
                  {isRegisteredPayer && (
                    <Link href="/payer/dashboard" style={{
                      color: '#e8e4d9',
                      textDecoration: 'none',
                      fontSize: '14px',
                      fontWeight: '500'
                    }}>
                      Payer Dashboard
                    </Link>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="glass-card" style={{ padding: '48px', borderRadius: '16px', textAlign: 'center' }}>
              <div style={{ fontSize: '48px', marginBottom: '16px' }}>❓</div>
              <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '8px' }}>Mandate Not Found</h3>
              <p style={{ color: 'rgba(232, 228, 217, 0.7)', marginBottom: '24px' }}>
                The mandate you're looking for doesn't exist or couldn't be loaded.
              </p>
              <Link href="/mandates" className="btn-primary" style={{
                display: 'inline-block',
                padding: '12px 24px',
                borderRadius: '10px',
                fontSize: '14px',
                fontWeight: '600',
                textDecoration: 'none',
                color: 'white'
              }}>
                Back to Mandates
              </Link>
            </div>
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
