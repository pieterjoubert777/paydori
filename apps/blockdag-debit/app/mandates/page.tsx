'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useWallet, NETWORK_NAME } from '@/contexts/WalletContext';
import {
  getPayerMandates,
  getPayeeMandates,
  getMandateDetails,
  formatMandateStatus,
  formatTransactionType,
  MandateStatus,
} from '@/lib/web3-directdebit';
import { formatUnits } from 'ethers';
import { getPayerByAddress, getPayeeByAddress } from '@/lib/database';

interface MandateInfo {
  address: string;
  details: any;
}

export default function Mandates() {
  const { address, provider, error, connect, switchNetwork, isInitializing } = useWallet();
  const searchParams = useSearchParams();
  const [mounted, setMounted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true);
  }, []);
  const [status, setStatus] = useState('');

  const [mandates, setMandates] = useState<MandateInfo[]>([]);
  const [filterStatus, setFilterStatus] = useState<'all' | MandateStatus>('all');

  // Get user IDs
  const [payerId, setPayerId] = useState<string | null>(null);
  const [payeeId, setPayeeId] = useState<string | null>(null);

  // Cache for counterparty info (payee info when viewing as payer, payer info when viewing as payee)
  const [counterpartyCache, setCounterpartyCache] = useState<Record<string, string | null>>({});

  // Auto-select view based on registration or URL param
  const [view, setView] = useState<'payer' | 'payee'>('payer');
  const [viewInitialized, setViewInitialized] = useState(false);

  // Read URL parameters on mount
  useEffect(() => {
    const viewParam = searchParams.get('view');
    const statusParam = searchParams.get('status');

    if (viewParam === 'payer' || viewParam === 'payee') {
      setView(viewParam);
      setViewInitialized(true);
    }

    if (statusParam) {
      if (statusParam === 'all') {
        setFilterStatus('all');
      } else {
        const statusNum = parseInt(statusParam, 10);
        if (!isNaN(statusNum) && statusNum >= 0 && statusNum <= 3) {
          setFilterStatus(statusNum as MandateStatus);
        }
      }
    }
  }, [searchParams]);

  useEffect(() => {
    const loadUserIds = async () => {
      if (address) {
        const payerData = await getPayerByAddress(address);
        const payeeData = await getPayeeByAddress(address);
        setPayerId(payerData?.payer_id || null);
        setPayeeId(payeeData?.payee_id || null);

        // Auto-select view on first load (only if not already set by URL param)
        if (!viewInitialized) {
          if (payeeData?.payee_id) {
            setView('payee');
          } else if (payerData?.payer_id) {
            setView('payer');
          }
          setViewInitialized(true);
        }
      }
    };

    loadUserIds();
  }, [address, viewInitialized]);

  const loadMandates = async () => {
    if (!provider || !address) return;

    setIsLoading(true);
    setStatus('Loading mandates...');

    try {
      const mandateAddresses = view === 'payer'
        ? await getPayerMandates(provider, address)
        : await getPayeeMandates(provider, address);

      const mandateInfos: MandateInfo[] = [];

      for (const mandateAddr of mandateAddresses) {
        try {
          const details = await getMandateDetails(provider, mandateAddr);
          console.log(`Mandate ${mandateAddr}:`, {
            status: details.status,
            statusType: typeof details.status,
            statusValue: Number(details.status),
            reference: details.mandateReference
          });
          mandateInfos.push({
            address: mandateAddr,
            details,
          });
        } catch (err) {
          console.error(`Error loading mandate ${mandateAddr}:`, err);
        }
      }

      setMandates(mandateInfos);
      setStatus(mandateInfos.length === 0 ? 'No mandates found' : '');
    } catch (err: any) {
      console.error('Error loading mandates:', err);
      setStatus('Error loading mandates');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (provider && address) {
      loadMandates();
    }
  }, [view, provider, address]);

  // Load counterparty info when mandates change
  useEffect(() => {
    const loadCounterpartyInfo = async () => {
      const cache: Record<string, string | null> = {};
      const addresses = mandates.map(m =>
        view === 'payer' ? m.details.payee : m.details.payer
      );
      const uniqueAddresses = [...new Set(addresses)];

      for (const addr of uniqueAddresses) {
        if (view === 'payer') {
          const payee = await getPayeeByAddress(addr);
          cache[addr.toLowerCase()] = payee?.payee_id || null;
        } else {
          const payer = await getPayerByAddress(addr);
          cache[addr.toLowerCase()] = payer?.payer_id || null;
        }
      }
      setCounterpartyCache(cache);
    };

    if (mandates.length > 0) {
      loadCounterpartyInfo();
    }
  }, [mandates, view]);

  // Helper to get counterparty ID from cache
  const getCounterpartyId = (addr: string): string => {
    return counterpartyCache[addr.toLowerCase()] || 'Not Registered';
  };

  const filteredMandates = mandates.filter((mandate) => {
    if (filterStatus === 'all') return true;
    const mandateStatus = Number(mandate.details.status);
    const filterValue = Number(filterStatus);
    console.log('Filter comparison:', { mandateStatus, filterValue, matches: mandateStatus === filterValue });
    return mandateStatus === filterValue;
  });

  const getStatusColor = (status: MandateStatus) => {
    switch (status) {
      case MandateStatus.ACTIVE:
        return 'text-green-400 bg-green-900/30 border-green-500';
      case MandateStatus.PENDING:
        return 'text-yellow-400 bg-yellow-900/30 border-yellow-500';
      case MandateStatus.SUSPENDED:
        return 'text-orange-400 bg-orange-900/30 border-orange-500';
      case MandateStatus.CANCELLED:
        return 'text-red-400 bg-red-900/30 border-red-500';
      default:
        return 'text-gray-400 bg-gray-900/30 border-gray-500';
    }
  };

  const getStatusCounts = () => {
    const counts = {
      all: mandates.length,
      pending: mandates.filter(m => Number(m.details.status) === MandateStatus.PENDING).length,
      active: mandates.filter(m => Number(m.details.status) === MandateStatus.ACTIVE).length,
      suspended: mandates.filter(m => Number(m.details.status) === MandateStatus.SUSPENDED).length,
      cancelled: mandates.filter(m => Number(m.details.status) === MandateStatus.CANCELLED).length,
    };
    console.log('Status counts:', counts);
    return counts;
  };

  const counts = getStatusCounts();

  return (
    <div style={{ minHeight: '100vh', position: 'relative', overflow: 'hidden' }}>
      {/* Dark background with gradient blobs */}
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
            <Link href="/" style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              textDecoration: 'none'
            }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '8px',
                background: 'linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '20px'
              }}>
                💳
              </div>
              <span style={{
                fontSize: '24px',
                fontWeight: '700',
                color: 'white'
              }}>
                Direct Debit
              </span>
            </Link>

            {address && (
              <Link
                href={view === 'payee' ? '/payee/dashboard' : '/payer/dashboard'}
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
            )}
          </div>

          {address && (
            <div style={{
              background: 'rgba(10, 14, 26, 0.6)',
              backdropFilter: 'blur(10px)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '12px',
              padding: '8px 16px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              {(payerId || payeeId) && (
                <div style={{
                  background: 'rgba(6, 182, 212, 0.2)',
                  padding: '4px 12px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: '600',
                  color: '#06b6d4'
                }}>
                  {view === 'payer' ? payerId : payeeId}
                </div>
              )}
              <span style={{
                fontSize: '14px',
                fontFamily: 'monospace',
                color: '#9ca3af'
              }}>
                {address.slice(0, 6)}...{address.slice(-4)}
              </span>
            </div>
          )}
        </nav>

        {/* Main Content */}
        <main style={{ maxWidth: '1280px', margin: '0 auto', padding: '0 16px 48px' }}>
          {/* Network Error Alert */}
          {error && error.includes('Wrong Network') && (
            <div style={{
              marginBottom: '24px',
              padding: '16px',
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.5)',
              borderRadius: '12px',
              display: 'flex',
              alignItems: 'start',
              justifyContent: 'space-between'
            }}>
              <div>
                <h3 style={{ fontWeight: '600', color: '#f87171', marginBottom: '4px' }}>Wrong Network</h3>
                <p style={{ fontSize: '14px', color: '#d1d5db' }}>{error}</p>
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

          {(!mounted || isInitializing) ? (
            <div style={{
              background: 'rgba(10, 14, 26, 0.6)',
              backdropFilter: 'blur(10px)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '16px',
              padding: '64px',
              textAlign: 'center'
            }}>
              <div style={{ fontSize: '48px', marginBottom: '16px' }} className="animate-pulse">⏳</div>
              <p style={{ color: '#9ca3af' }}>Connecting wallet...</p>
            </div>
          ) : !address ? (
            <div style={{
              background: 'rgba(10, 14, 26, 0.6)',
              backdropFilter: 'blur(10px)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '16px',
              padding: '64px',
              textAlign: 'center'
            }}>
              <div style={{ fontSize: '64px', marginBottom: '16px' }}>🔌</div>
              <h3 style={{ fontSize: '24px', fontWeight: '600', marginBottom: '8px', color: 'white' }}>
                Connect Your Wallet
              </h3>
              <p style={{ color: '#9ca3af', marginBottom: '24px' }}>
                Connect your wallet to view your mandates
              </p>
              <button
                onClick={connect}
                style={{
                  padding: '12px 32px',
                  background: 'linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)',
                  borderRadius: '12px',
                  fontWeight: '600',
                  color: 'white',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '16px'
                }}
              >
                Connect Wallet
              </button>
            </div>
          ) : (
            <>
              {/* Header */}
              <div style={{ marginBottom: '32px' }}>
                <h1 style={{
                  fontSize: '36px',
                  fontWeight: '700',
                  marginBottom: '8px',
                  background: 'linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  backgroundClip: 'text'
                }}>
                  My Mandates
                </h1>
                <p style={{ color: '#9ca3af', fontSize: '16px' }}>
                  View and manage your direct debit mandates
                </p>
              </div>

              {/* Stats Cards - Clickable to filter */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                gap: '16px',
                marginBottom: '32px'
              }}>
                <div
                  onClick={() => setFilterStatus('all')}
                  style={{
                    background: filterStatus === 'all' ? 'rgba(6, 182, 212, 0.2)' : 'rgba(10, 14, 26, 0.6)',
                    backdropFilter: 'blur(10px)',
                    border: filterStatus === 'all' ? '1px solid rgba(6, 182, 212, 0.5)' : '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '12px',
                    padding: '20px',
                    textAlign: 'center',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <div style={{ fontSize: '28px', fontWeight: '700', color: 'white', marginBottom: '4px' }}>
                    {counts.all}
                  </div>
                  <div style={{ fontSize: '12px', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Total
                  </div>
                </div>
                <div
                  onClick={() => setFilterStatus(MandateStatus.PENDING)}
                  style={{
                    background: filterStatus === MandateStatus.PENDING ? 'rgba(234, 179, 8, 0.2)' : 'rgba(10, 14, 26, 0.6)',
                    backdropFilter: 'blur(10px)',
                    border: filterStatus === MandateStatus.PENDING ? '1px solid rgba(234, 179, 8, 0.5)' : '1px solid rgba(234, 179, 8, 0.3)',
                    borderRadius: '12px',
                    padding: '20px',
                    textAlign: 'center',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <div style={{ fontSize: '28px', fontWeight: '700', color: '#facc15', marginBottom: '4px' }}>
                    {counts.pending}
                  </div>
                  <div style={{ fontSize: '12px', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Pending
                  </div>
                </div>
                <div
                  onClick={() => setFilterStatus(MandateStatus.ACTIVE)}
                  style={{
                    background: filterStatus === MandateStatus.ACTIVE ? 'rgba(34, 197, 94, 0.2)' : 'rgba(10, 14, 26, 0.6)',
                    backdropFilter: 'blur(10px)',
                    border: filterStatus === MandateStatus.ACTIVE ? '1px solid rgba(34, 197, 94, 0.5)' : '1px solid rgba(34, 197, 94, 0.3)',
                    borderRadius: '12px',
                    padding: '20px',
                    textAlign: 'center',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <div style={{ fontSize: '28px', fontWeight: '700', color: '#22c55e', marginBottom: '4px' }}>
                    {counts.active}
                  </div>
                  <div style={{ fontSize: '12px', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Active
                  </div>
                </div>
                <div
                  onClick={() => setFilterStatus(MandateStatus.SUSPENDED)}
                  style={{
                    background: filterStatus === MandateStatus.SUSPENDED ? 'rgba(249, 115, 22, 0.2)' : 'rgba(10, 14, 26, 0.6)',
                    backdropFilter: 'blur(10px)',
                    border: filterStatus === MandateStatus.SUSPENDED ? '1px solid rgba(249, 115, 22, 0.5)' : '1px solid rgba(249, 115, 22, 0.3)',
                    borderRadius: '12px',
                    padding: '20px',
                    textAlign: 'center',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <div style={{ fontSize: '28px', fontWeight: '700', color: '#f97316', marginBottom: '4px' }}>
                    {counts.suspended}
                  </div>
                  <div style={{ fontSize: '12px', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Suspended
                  </div>
                </div>
                <div
                  onClick={() => setFilterStatus(MandateStatus.CANCELLED)}
                  style={{
                    background: filterStatus === MandateStatus.CANCELLED ? 'rgba(239, 68, 68, 0.2)' : 'rgba(10, 14, 26, 0.6)',
                    backdropFilter: 'blur(10px)',
                    border: filterStatus === MandateStatus.CANCELLED ? '1px solid rgba(239, 68, 68, 0.5)' : '1px solid rgba(239, 68, 68, 0.3)',
                    borderRadius: '12px',
                    padding: '20px',
                    textAlign: 'center',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <div style={{ fontSize: '28px', fontWeight: '700', color: '#ef4444', marginBottom: '4px' }}>
                    {counts.cancelled}
                  </div>
                  <div style={{ fontSize: '12px', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Cancelled
                  </div>
                </div>
              </div>

              {/* Controls */}
              <div style={{
                marginBottom: '24px',
                display: 'flex',
                flexWrap: 'wrap',
                gap: '16px',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {payerId && (
                    <button
                      onClick={() => setView('payer')}
                      style={{
                        padding: '10px 20px',
                        borderRadius: '8px',
                        fontWeight: '600',
                        border: 'none',
                        cursor: 'pointer',
                        background: view === 'payer'
                          ? 'linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)'
                          : 'rgba(10, 14, 26, 0.6)',
                        color: 'white',
                        backdropFilter: view === 'payer' ? 'none' : 'blur(10px)',
                        transition: 'all 0.2s'
                      }}
                    >
                      As Payer ({payerId})
                    </button>
                  )}
                  {payeeId && (
                    <button
                      onClick={() => setView('payee')}
                      style={{
                        padding: '10px 20px',
                        borderRadius: '8px',
                        fontWeight: '600',
                        border: 'none',
                        cursor: 'pointer',
                        background: view === 'payee'
                          ? 'linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)'
                          : 'rgba(10, 14, 26, 0.6)',
                        color: 'white',
                        backdropFilter: view === 'payee' ? 'none' : 'blur(10px)',
                        transition: 'all 0.2s'
                      }}
                    >
                      As Payee ({payeeId})
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value as any)}
                    style={{
                      padding: '10px 16px',
                      background: 'rgba(10, 14, 26, 0.6)',
                      backdropFilter: 'blur(10px)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      borderRadius: '8px',
                      color: 'white',
                      fontSize: '14px',
                      cursor: 'pointer'
                    }}
                  >
                    <option value="all">All Statuses</option>
                    <option value={MandateStatus.PENDING}>Pending</option>
                    <option value={MandateStatus.ACTIVE}>Active</option>
                    <option value={MandateStatus.SUSPENDED}>Suspended</option>
                    <option value={MandateStatus.CANCELLED}>Cancelled</option>
                  </select>

                  {view === 'payee' && (
                    <Link
                      href="/mandates/create"
                      style={{
                        padding: '10px 20px',
                        background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)',
                        borderRadius: '8px',
                        fontWeight: '600',
                        color: 'white',
                        border: 'none',
                        cursor: 'pointer',
                        textDecoration: 'none',
                        display: 'inline-block'
                      }}
                    >
                      + New Mandate
                    </Link>
                  )}
                </div>
              </div>

              {/* Mandates List */}
              {isLoading ? (
                <div style={{
                  background: 'rgba(10, 14, 26, 0.6)',
                  backdropFilter: 'blur(10px)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '16px',
                  padding: '64px',
                  textAlign: 'center'
                }}>
                  <div style={{ fontSize: '48px', marginBottom: '16px' }}>⏳</div>
                  <p style={{ color: '#9ca3af' }}>Loading mandates...</p>
                </div>
              ) : filteredMandates.length === 0 ? (
                <div style={{
                  background: 'rgba(10, 14, 26, 0.6)',
                  backdropFilter: 'blur(10px)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '16px',
                  padding: '64px',
                  textAlign: 'center'
                }}>
                  <div style={{ fontSize: '64px', marginBottom: '16px' }}>📋</div>
                  <h3 style={{ fontSize: '24px', fontWeight: '600', marginBottom: '8px', color: 'white' }}>
                    No Mandates Found
                  </h3>
                  <p style={{ color: '#9ca3af', marginBottom: '24px' }}>
                    {view === 'payer'
                      ? filterStatus === 'all'
                        ? "You don't have any mandates yet"
                        : `No ${formatMandateStatus(filterStatus).toLowerCase()} mandates`
                      : filterStatus === 'all'
                        ? "No one has created mandates with you as payee"
                        : `No ${formatMandateStatus(filterStatus).toLowerCase()} mandates`
                    }
                  </p>
                  {view === 'payee' && filterStatus === 'all' && (
                    <Link
                      href="/mandates/create"
                      style={{
                        padding: '12px 32px',
                        background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)',
                        borderRadius: '12px',
                        fontWeight: '600',
                        color: 'white',
                        textDecoration: 'none',
                        display: 'inline-block'
                      }}
                    >
                      Create Your First Mandate
                    </Link>
                  )}
                </div>
              ) : (
                <div style={{ display: 'grid', gap: '16px' }}>
                  {filteredMandates.map((mandate) => (
                    <Link
                      key={mandate.address}
                      href={`/mandates/${mandate.address}`}
                      style={{
                        display: 'block',
                        background: 'rgba(10, 14, 26, 0.6)',
                        backdropFilter: 'blur(10px)',
                        border: '1px solid rgba(255, 255, 255, 0.1)',
                        borderRadius: '12px',
                        padding: '24px',
                        textDecoration: 'none',
                        transition: 'all 0.2s'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = '#06b6d4';
                        e.currentTarget.style.transform = 'translateY(-2px)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)';
                        e.currentTarget.style.transform = 'translateY(0)';
                      }}
                    >
                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'start',
                        marginBottom: '16px'
                      }}>
                        <div>
                          <div style={{
                            fontFamily: 'monospace',
                            fontSize: '12px',
                            color: '#9ca3af',
                            marginBottom: '4px'
                          }}>
                            {mandate.address.slice(0, 10)}...{mandate.address.slice(-8)}
                          </div>
                          <div style={{ fontWeight: '600', fontSize: '18px', color: 'white' }}>
                            {mandate.details.mandateReference}
                          </div>
                        </div>
                        <div style={{
                          padding: '6px 12px',
                          borderRadius: '8px',
                          border: '1px solid',
                          fontSize: '12px',
                          fontWeight: '600'
                        }}
                        className={getStatusColor(mandate.details.status)}
                        >
                          {formatMandateStatus(mandate.details.status)}
                        </div>
                      </div>

                      <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                        gap: '16px',
                        fontSize: '14px'
                      }}>
                        <div>
                          <div style={{ color: '#9ca3af', marginBottom: '4px', fontSize: '12px' }}>
                            {view === 'payer' ? 'Payee' : 'Payer'}
                          </div>
                          <div style={{ fontWeight: '600', color: '#06b6d4', fontSize: '14px', marginBottom: '6px' }}>
                            {view === 'payer'
                              ? getCounterpartyId(mandate.details.payee)
                              : getCounterpartyId(mandate.details.payer)
                            }
                          </div>
                          <div style={{
                            fontFamily: 'monospace',
                            fontSize: '13px',
                            color: '#d1d5db',
                            letterSpacing: '0.5px'
                          }}>
                            {view === 'payer'
                              ? `${mandate.details.payee.slice(0, 8)}...${mandate.details.payee.slice(-6)}`
                              : `${mandate.details.payer.slice(0, 8)}...${mandate.details.payer.slice(-6)}`
                            }
                          </div>
                        </div>
                        <div>
                          <div style={{ color: '#9ca3af', marginBottom: '4px' }}>Collection Amount</div>
                          <div style={{ fontWeight: '600', color: 'white' }}>
                            {Number(formatUnits(mandate.details.collectionAmount, 8)).toFixed(2)} {mandate.details.baseCurrency}
                          </div>
                        </div>
                        <div>
                          <div style={{ color: '#9ca3af', marginBottom: '4px' }}>Max Amount</div>
                          <div style={{ fontWeight: '600', color: 'white' }}>
                            {Number(formatUnits(mandate.details.maxAmount, 8)).toFixed(2)} {mandate.details.baseCurrency}
                          </div>
                        </div>
                        <div>
                          <div style={{ color: '#9ca3af', marginBottom: '4px' }}>Valid From</div>
                          <div style={{ fontSize: '12px', color: 'white' }}>
                            {new Date(Number(mandate.details.startDate) * 1000).toLocaleDateString()}
                          </div>
                        </div>
                        <div>
                          <div style={{ color: '#9ca3af', marginBottom: '4px' }}>Valid To</div>
                          <div style={{ fontSize: '12px', color: 'white' }}>
                            {new Date(Number(mandate.details.endDate) * 1000).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </>
          )}

          {/* Navigation */}
          <div style={{ marginTop: '48px', textAlign: 'center' }}>
            <Link href={view === 'payee' ? '/payee/dashboard' : '/payer/dashboard'} style={{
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
    </div>
  );
}
