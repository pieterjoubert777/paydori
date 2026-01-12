'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useWallet, NETWORK_NAME } from '@/contexts/WalletContext';
import { migrateMyWallet, migrateAllPayees, getMigrationStatus, MigrationResult } from '@/lib/id-migration';
import WalletSelectorModal from '@/components/WalletSelectorModal';

export default function MigrateIDs() {
  const { address, provider, connect, connectSpecific, disconnect, showWalletSelector, setShowWalletSelector } = useWallet();
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [migrationResult, setMigrationResult] = useState<any>(null);
  const [isMounted, setIsMounted] = useState(false);

  const handleMigrateMyWallet = async () => {
    if (!provider || !address) {
      setStatus('Please connect your wallet first');
      return;
    }

    setIsLoading(true);
    setStatus('Checking your registrations on blockchain...');

    try {
      const result = await migrateMyWallet(provider, address);

      if (result.payeeId || result.payerId) {
        setMigrationResult(result);
        setStatus('✅ Migration successful!');
      } else {
        setStatus('❌ No registrations found for this wallet address');
      }
    } catch (error: any) {
      setStatus(`❌ Migration failed: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleMigrateAll = async () => {
    if (!provider) {
      setStatus('Please connect your wallet first');
      return;
    }

    setIsLoading(true);
    setStatus('Scanning blockchain for all registrations... This may take a minute.');

    try {
      const result = await migrateAllPayees(
        provider,
        (current, total) => {
          setStatus(`Migrating ${current} of ${total} payees...`);
        }
      );

      setMigrationResult(result);
      setStatus(`✅ Migration complete! Migrated ${result.payeesMigrated} payees.`);
    } catch (error: any) {
      setStatus(`❌ Migration failed: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  // Only get migration status on client side to avoid hydration mismatch
  useEffect(() => {
    setIsMounted(true);
  }, []);

  const migrationStatus = isMounted ? getMigrationStatus() : { payeeCount: 0, payerCount: 0, mandateCount: 0 };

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
            <div style={{
              fontSize: '20px',
              fontWeight: 'bold',
              background: 'linear-gradient(90deg, #06b6d4 0%, #3b82f6 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text'
            }}>
              Migrate IDs
            </div>
          </Link>

          {address ? (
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
                onClick={disconnect}
                className="glass-card"
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  fontSize: '13px',
                  fontWeight: '500',
                  background: 'rgba(255, 68, 68, 0.1)',
                  border: '1px solid rgba(255, 68, 68, 0.3)',
                  color: '#ff4444',
                  cursor: 'pointer'
                }}
              >
                Disconnect
              </button>
            </div>
          ) : (
            <button
              onClick={connect}
              className="btn-primary"
              style={{
                padding: '10px 24px',
                borderRadius: '8px',
                fontWeight: '600',
                color: 'white',
                border: 'none',
                cursor: 'pointer'
              }}
            >
              Connect Wallet
            </button>
          )}
        </nav>

        {/* Main Content */}
        <main style={{ maxWidth: '800px', margin: '0 auto', padding: '24px 16px 48px' }}>
          {/* Header */}
          <div style={{ textAlign: 'center', marginBottom: '32px' }}>
            <div className="glass-card" style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 16px',
              borderRadius: '12px',
              marginBottom: '16px'
            }}>
              <span style={{ fontSize: '20px' }}>🔄</span>
              <span style={{ color: '#9ca3af', fontSize: '14px', fontWeight: '500' }}>
                ID Migration Tool
              </span>
            </div>

            <h1 style={{ fontSize: '36px', fontWeight: 'bold', marginBottom: '12px' }}>
              Assign IDs to Existing Registrations
            </h1>
            <p style={{ color: '#9ca3af', fontSize: '16px' }}>
              Sync blockchain registrations with human-readable IDs
            </p>
          </div>

          {/* Current Status */}
          <div className="glass-card" style={{
            padding: '24px',
            borderRadius: '16px',
            marginBottom: '24px'
          }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>
              Current ID System Status
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#00d4ff' }}>
                  {migrationStatus.payeeCount}
                </div>
                <div style={{ fontSize: '13px', color: '#9ca3af' }}>Payees with IDs</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#00d4ff' }}>
                  {migrationStatus.payerCount}
                </div>
                <div style={{ fontSize: '13px', color: '#9ca3af' }}>Payers with IDs</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#00d4ff' }}>
                  {migrationStatus.mandateCount}
                </div>
                <div style={{ fontSize: '13px', color: '#9ca3af' }}>Tracked Mandates</div>
              </div>
            </div>
          </div>

          {/* Migration Options */}
          <div style={{ display: 'grid', gap: '16px' }}>
            {/* Option 1: Migrate My Wallet */}
            <div className="glass-card" style={{ padding: '24px', borderRadius: '16px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '24px' }}>👤</span>
                Migrate My Wallet
              </h3>
              <p style={{ color: '#9ca3af', fontSize: '14px', marginBottom: '16px' }}>
                If you previously registered as a payer or payee, click here to assign your human-readable ID (PAY-XXXXXX or BUS-XXXXXX).
              </p>
              <button
                onClick={handleMigrateMyWallet}
                disabled={!address || isLoading}
                className="btn-primary"
                style={{
                  width: '100%',
                  padding: '12px',
                  borderRadius: '8px',
                  fontWeight: '600',
                  border: 'none',
                  cursor: address && !isLoading ? 'pointer' : 'not-allowed',
                  opacity: address && !isLoading ? 1 : 0.5,
                  color: 'white'
                }}
              >
                {isLoading ? '⏳ Migrating...' : '🔄 Migrate My Registrations'}
              </button>
            </div>

            {/* Option 2: Migrate All (Admin) */}
            <div className="glass-card" style={{ padding: '24px', borderRadius: '16px', border: '1px solid rgba(255, 152, 0, 0.3)' }}>
              <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '24px' }}>⚙️</span>
                Migrate All Registrations (Admin)
              </h3>
              <p style={{ color: '#9ca3af', fontSize: '14px', marginBottom: '16px' }}>
                ⚠️ <strong>Admin only:</strong> Scan the entire blockchain and assign IDs to ALL registered payees. This may take several minutes.
              </p>
              <button
                onClick={handleMigrateAll}
                disabled={!address || isLoading}
                className="glass-card"
                style={{
                  width: '100%',
                  padding: '12px',
                  borderRadius: '8px',
                  fontWeight: '600',
                  border: '1px solid rgba(255, 152, 0, 0.5)',
                  color: '#ffb74d',
                  cursor: address && !isLoading ? 'pointer' : 'not-allowed',
                  opacity: address && !isLoading ? 1 : 0.5,
                  background: 'rgba(255, 152, 0, 0.1)'
                }}
              >
                {isLoading ? '⏳ Scanning...' : '🔄 Migrate All Payees'}
              </button>
            </div>
          </div>

          {/* Status Message */}
          {status && (
            <div className="glass-card slide-in" style={{
              marginTop: '24px',
              padding: '16px',
              borderRadius: '12px',
              border: status.includes('✅')
                ? '1px solid rgba(0, 255, 136, 0.3)'
                : status.includes('❌')
                ? '1px solid rgba(255, 68, 68, 0.3)'
                : '1px solid rgba(6, 182, 212, 0.3)',
              background: status.includes('✅')
                ? 'rgba(0, 255, 136, 0.05)'
                : status.includes('❌')
                ? 'rgba(255, 68, 68, 0.05)'
                : 'rgba(6, 182, 212, 0.05)'
            }}>
              <p style={{ fontSize: '14px', margin: 0, color: status.includes('✅') ? '#00ff88' : status.includes('❌') ? '#ff4444' : '#00d4ff' }}>
                {status}
              </p>
            </div>
          )}

          {/* Migration Result */}
          {migrationResult && (
            <div className="glass-card slide-in" style={{
              marginTop: '24px',
              padding: '24px',
              borderRadius: '16px',
              border: '1px solid rgba(0, 255, 136, 0.3)',
              background: 'rgba(0, 255, 136, 0.05)'
            }}>
              <h3 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '16px', color: '#00ff88' }}>
                ✅ Migration Results
              </h3>

              {/* My Wallet Migration */}
              {(migrationResult.payeeId || migrationResult.payerId) && (
                <div style={{ marginBottom: '16px' }}>
                  {migrationResult.payeeId && (
                    <div style={{ marginBottom: '12px' }}>
                      <div style={{ fontSize: '13px', color: '#9ca3af', marginBottom: '4px' }}>
                        Your Business ID:
                      </div>
                      <div style={{
                        fontFamily: 'monospace',
                        fontSize: '20px',
                        fontWeight: 'bold',
                        color: '#00d4ff',
                        letterSpacing: '1px'
                      }}>
                        {migrationResult.payeeId}
                      </div>
                    </div>
                  )}
                  {migrationResult.payerId && (
                    <div>
                      <div style={{ fontSize: '13px', color: '#9ca3af', marginBottom: '4px' }}>
                        Your Payer ID:
                      </div>
                      <div style={{
                        fontFamily: 'monospace',
                        fontSize: '20px',
                        fontWeight: 'bold',
                        color: '#00d4ff',
                        letterSpacing: '1px'
                      }}>
                        {migrationResult.payerId}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Bulk Migration Stats */}
              {migrationResult.payeesMigrated !== undefined && (
                <div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px', marginBottom: '16px' }}>
                    <div>
                      <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#00ff88' }}>
                        {migrationResult.payeesMigrated}
                      </div>
                      <div style={{ fontSize: '13px', color: '#9ca3af' }}>Payees Migrated</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '24px', fontWeight: 'bold', color: migrationResult.errors.length > 0 ? '#ff4444' : '#00ff88' }}>
                        {migrationResult.errors.length}
                      </div>
                      <div style={{ fontSize: '13px', color: '#9ca3af' }}>Errors</div>
                    </div>
                  </div>

                  {migrationResult.newPayeeIds && migrationResult.newPayeeIds.length > 0 && (
                    <div>
                      <div style={{ fontSize: '14px', fontWeight: '600', marginBottom: '8px', color: '#ffffff' }}>
                        Newly Assigned IDs:
                      </div>
                      <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
                        {migrationResult.newPayeeIds.map((payee: any, idx: number) => (
                          <div key={idx} style={{
                            padding: '8px 12px',
                            background: 'rgba(255, 255, 255, 0.05)',
                            borderRadius: '6px',
                            marginBottom: '4px',
                            fontSize: '13px'
                          }}>
                            <span style={{ fontFamily: 'monospace', color: '#00d4ff', fontWeight: 'bold' }}>
                              {payee.id}
                            </span>
                            {' - '}
                            <span style={{ color: '#9ca3af' }}>{payee.legalName}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div style={{ marginTop: '16px', display: 'flex', gap: '12px' }}>
                <Link
                  href="/payee/dashboard"
                  className="btn-primary"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '12px 24px',
                    borderRadius: '8px',
                    fontWeight: '600',
                    textDecoration: 'none',
                    border: 'none',
                    color: 'white'
                  }}
                >
                  Go to Dashboard →
                </Link>
              </div>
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
