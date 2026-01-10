'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useWallet } from '@/contexts/WalletContext';
import { Contract } from 'ethers';
import { DIRECT_DEBIT_CONTRACTS, PAYEE_REGISTRY_ABI } from '@/lib/web3-directdebit';
import WalletSelectorModal from '@/components/WalletSelectorModal';

export default function VerifyPayeePage() {
  const { address, provider, connect, connectSpecific, disconnect, showWalletSelector, setShowWalletSelector } = useWallet();
  const [payeeAddress, setPayeeAddress] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  const handleVerifyPayee = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!provider || !address) {
      setStatus('❌ Please connect your wallet first');
      return;
    }

    if (!payeeAddress) {
      setStatus('❌ Please enter a payee address to verify');
      return;
    }

    setIsLoading(true);
    setStatus('⏳ Verifying payee...');
    setIsSuccess(false);

    try {
      const signer = await provider.getSigner();
      const registry = new Contract(
        DIRECT_DEBIT_CONTRACTS.PayeeRegistry,
        PAYEE_REGISTRY_ABI,
        signer
      );

      // Call verifyPayee
      console.log('Calling verifyPayee for:', payeeAddress);
      const tx = await registry.verifyPayee(payeeAddress);

      setStatus('⏳ Waiting for blockchain confirmation...');
      const receipt = await tx.wait();

      console.log('✅ Payee verified! Transaction:', receipt.hash);
      setStatus(`✅ Payee verified successfully!\n\nTransaction: ${receipt.hash}`);
      setIsSuccess(true);

      // Clear form
      setTimeout(() => {
        setPayeeAddress('');
      }, 2000);

    } catch (error: any) {
      console.error('Verification error:', error);

      if (error.message?.includes('user rejected') || error.code === 'ACTION_REJECTED') {
        setStatus('❌ Transaction cancelled by user');
      } else if (error.message?.includes('Already verified')) {
        setStatus('ℹ️ This payee is already verified');
        setIsSuccess(true);
      } else if (error.message?.includes('Not registered')) {
        setStatus('❌ This address is not registered as a payee. They must register first.');
      } else if (error.message?.includes('Ownable: caller is not the owner')) {
        setStatus('❌ Only the contract owner can verify payees. This is an admin-only function.');
      } else {
        setStatus(`❌ Verification failed: ${error.message || 'Unknown error'}`);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyMyself = () => {
    if (address) {
      setPayeeAddress(address);
    }
  };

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
              Verify Payee (Admin)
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
              <span style={{ fontSize: '20px' }}>🔐</span>
              <span style={{ color: '#9ca3af', fontSize: '14px', fontWeight: '500' }}>
                Admin Tool
              </span>
            </div>

            <h1 style={{ fontSize: '36px', fontWeight: 'bold', marginBottom: '12px' }}>
              Verify Payee
            </h1>
            <p style={{ color: '#9ca3af', fontSize: '16px' }}>
              Verify a business/payee account to allow mandate creation
            </p>
          </div>

          {/* Warning Card */}
          <div className="glass-card" style={{
            padding: '20px',
            borderRadius: '16px',
            border: '1px solid rgba(255, 152, 0, 0.3)',
            background: 'rgba(255, 152, 0, 0.05)',
            marginBottom: '24px'
          }}>
            <div style={{ display: 'flex', gap: '12px' }}>
              <span style={{ fontSize: '24px' }}>⚠️</span>
              <div>
                <div style={{ fontSize: '14px', fontWeight: '600', color: '#ffb74d', marginBottom: '8px' }}>
                  Admin Access Required
                </div>
                <div style={{ fontSize: '13px', color: '#9ca3af', lineHeight: '1.6' }}>
                  <p style={{ margin: '0 0 8px 0' }}>
                    Only the <strong>contract owner</strong> can verify payees. This is a security feature to prevent unauthorized businesses from creating mandates.
                  </p>
                  <p style={{ margin: 0 }}>
                    For <strong>testing purposes</strong>, if you deployed the contracts, you can use this page to verify your test accounts.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Verification Form */}
          <form onSubmit={handleVerifyPayee}>
            <div className="glass-card" style={{
              padding: '32px',
              borderRadius: '16px',
              marginBottom: '24px'
            }}>
              <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px' }}>
                Payee Verification
              </h3>

              <div style={{ marginBottom: '20px' }}>
                <label style={{
                  display: 'block',
                  fontSize: '13px',
                  fontWeight: '500',
                  color: '#9ca3af',
                  marginBottom: '8px'
                }}>
                  Payee Wallet Address *
                </label>
                <input
                  type="text"
                  value={payeeAddress}
                  onChange={(e) => setPayeeAddress(e.target.value)}
                  className="input-field"
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: '8px',
                    fontSize: '14px',
                    background: 'rgba(10, 14, 26, 0.8)',
                    color: 'white',
                    fontFamily: 'monospace'
                  }}
                  placeholder="0x..."
                  required
                />
                <div style={{ fontSize: '11px', color: '#6b7280', marginTop: '8px' }}>
                  The wallet address of the business to verify
                </div>
              </div>

              {address && (
                <button
                  type="button"
                  onClick={handleVerifyMyself}
                  className="glass-card"
                  style={{
                    width: '100%',
                    padding: '12px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: '500',
                    border: '1px solid rgba(6, 182, 212, 0.3)',
                    color: '#00d4ff',
                    cursor: 'pointer',
                    marginBottom: '20px',
                    background: 'rgba(6, 182, 212, 0.05)'
                  }}
                >
                  👤 Use My Wallet Address
                </button>
              )}

              <button
                type="submit"
                disabled={isLoading || !address || !payeeAddress}
                className="btn-primary"
                style={{
                  width: '100%',
                  padding: '14px',
                  borderRadius: '12px',
                  fontWeight: '600',
                  fontSize: '15px',
                  border: 'none',
                  cursor: !address || !payeeAddress || isLoading ? 'not-allowed' : 'pointer',
                  opacity: !address || !payeeAddress || isLoading ? 0.5 : 1,
                  color: 'white'
                }}
              >
                {isLoading ? '⏳ Verifying...' : '✅ Verify Payee'}
              </button>
            </div>
          </form>

          {/* Status Message */}
          {status && (
            <div className="glass-card slide-in" style={{
              padding: '16px',
              borderRadius: '12px',
              border: isSuccess
                ? '1px solid rgba(0, 255, 136, 0.3)'
                : status.includes('ℹ️')
                ? '1px solid rgba(59, 130, 246, 0.3)'
                : '1px solid rgba(255, 68, 68, 0.3)',
              background: isSuccess
                ? 'rgba(0, 255, 136, 0.05)'
                : status.includes('ℹ️')
                ? 'rgba(59, 130, 246, 0.05)'
                : 'rgba(255, 68, 68, 0.05)',
              whiteSpace: 'pre-wrap'
            }}>
              <p style={{
                fontSize: '14px',
                margin: 0,
                color: isSuccess ? '#00ff88' : status.includes('ℹ️') ? '#60a5fa' : '#ff4444'
              }}>
                {status}
              </p>
            </div>
          )}

          {/* Info Card */}
          <div className="glass-card" style={{
            padding: '20px',
            borderRadius: '16px',
            marginTop: '24px'
          }}>
            <div style={{ fontSize: '13px', color: '#9ca3af', lineHeight: '1.8' }}>
              <p style={{ marginTop: 0, marginBottom: '12px', fontWeight: '600', color: '#ffffff' }}>
                📋 How Verification Works:
              </p>
              <ol style={{ margin: 0, paddingLeft: '20px' }}>
                <li style={{ marginBottom: '8px' }}>Business registers as a payee using the <Link href="/payee/register" style={{ color: '#00d4ff' }}>registration form</Link></li>
                <li style={{ marginBottom: '8px' }}>Admin verifies the payee using this page (blockchain transaction)</li>
                <li style={{ marginBottom: '8px' }}>Once verified, the business can create mandates</li>
                <li>Payers can then approve mandates and payments can be collected</li>
              </ol>
            </div>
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
