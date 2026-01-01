'use client';

import Link from 'next/link';
import { useWallet, NETWORK_NAME } from '@/contexts/WalletContext';

export default function Home() {
  const { address, error, connect, switchNetwork } = useWallet();

  const handleConnect = async () => {
    try {
      await connect();
    } catch (err) {
      // Error is handled in context
    }
  };

  const handleSwitchNetwork = async () => {
    try {
      await switchNetwork();
    } catch (err) {
      // Error is handled in context
    }
  };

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
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '8px',
              background: 'linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 'bold',
              fontSize: '18px'
            }}>
              DD
            </div>
            <h1 style={{
              fontSize: '28px',
              fontWeight: 'bold',
              background: 'linear-gradient(90deg, #06b6d4 0%, #3b82f6 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text'
            }}>
              BlockDAG Direct Debit
            </h1>
          </div>

          {address ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div className="glass-card" style={{
                padding: '8px 16px',
                borderRadius: '8px',
                fontSize: '14px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                <span className="status-dot status-connected"></span>
                <span style={{ color: '#9ca3af' }}>{NETWORK_NAME}</span>
              </div>
              <div className="glass-card" style={{
                padding: '8px 16px',
                borderRadius: '8px',
                fontFamily: 'monospace',
                fontSize: '14px'
              }}>
                {address.slice(0, 6)}...{address.slice(-4)}
              </div>
            </div>
          ) : (
            <button
              onClick={handleConnect}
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

        {/* Hero Section */}
        <main style={{ maxWidth: '1280px', margin: '0 auto', padding: '48px 16px' }}>
          <div style={{ textAlign: 'center', marginBottom: '64px' }}>
            <div className="glass-card" style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 16px',
              borderRadius: '12px',
              marginBottom: '24px'
            }}>
              <span className="status-dot status-connected"></span>
              <span style={{ color: '#9ca3af', fontSize: '14px', fontWeight: '500' }}>
                System Operational
              </span>
            </div>

            <h2 style={{
              fontSize: '48px',
              fontWeight: 'bold',
              marginBottom: '16px',
              lineHeight: '1.2'
            }}>
              Enterprise Payment Automation
              <br />
              <span style={{
                background: 'linear-gradient(90deg, #06b6d4 0%, #3b82f6 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text'
              }}>
                for Recurring Payments
              </span>
            </h2>

            <p style={{
              fontSize: '20px',
              color: '#9ca3af',
              maxWidth: '600px',
              margin: '0 auto 32px',
              lineHeight: '1.6'
            }}>
              Automate recurring crypto payments with secure, on-chain mandates.
              Built on BlockDAG for enterprise-grade payment infrastructure.
            </p>

            <div style={{ display: 'flex', gap: '16px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link
                href="/payer/register"
                className="btn-primary"
                style={{
                  padding: '14px 32px',
                  borderRadius: '12px',
                  fontWeight: '600',
                  fontSize: '16px',
                  border: 'none',
                  cursor: 'pointer',
                  textDecoration: 'none',
                  display: 'inline-block',
                  color: 'white'
                }}
              >
                Register as Payer
              </Link>
              <Link
                href="/payee/register"
                className="glass-card"
                style={{
                  padding: '14px 32px',
                  borderRadius: '12px',
                  fontWeight: '600',
                  fontSize: '16px',
                  cursor: 'pointer',
                  textDecoration: 'none',
                  display: 'inline-block',
                  color: 'white',
                  border: '1px solid rgba(6, 182, 212, 0.3)'
                }}
              >
                Register as Business
              </Link>
            </div>
          </div>

          {/* Features Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '24px',
            marginBottom: '64px'
          }}>
            {[
              {
                icon: '🔒',
                title: 'Secure Payment Mandates',
                description: 'Cryptographically signed authorizations with granular spending controls and real-time monitoring.'
              },
              {
                icon: '💰',
                title: 'Multi-Currency Support',
                description: 'Accept USDT, USDC, or DAI with automatic conversion and standardized processing.'
              },
              {
                icon: '🛡️',
                title: 'Complete Control',
                description: 'You always control your funds. Pause or cancel payment mandates at any time.'
              },
              {
                icon: '⚡',
                title: 'Instant Settlement',
                description: 'On-chain execution means instant settlement with no intermediaries or delayed clearing.'
              },
              {
                icon: '📄',
                title: 'ISO 20022 Compliant',
                description: 'Import and export payment data in standardized format for compliance and integration.'
              },
              {
                icon: '📊',
                title: 'Analytics & Reporting',
                description: 'Track spending, revenue, and payment history with comprehensive analytics tools.'
              }
            ].map((feature, idx) => (
              <div key={idx} className="glass-card slide-in" style={{
                padding: '24px',
                borderRadius: '16px',
                transition: 'all 0.3s ease'
              }}>
                <div style={{ fontSize: '40px', marginBottom: '16px' }}>{feature.icon}</div>
                <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '8px' }}>
                  {feature.title}
                </h3>
                <p style={{ color: '#9ca3af', fontSize: '14px', lineHeight: '1.6' }}>
                  {feature.description}
                </p>
              </div>
            ))}
          </div>

          {/* How It Works */}
          <div className="glass-card" style={{
            padding: '48px 24px',
            borderRadius: '24px',
            marginBottom: '64px'
          }}>
            <h2 style={{
              fontSize: '32px',
              fontWeight: 'bold',
              textAlign: 'center',
              marginBottom: '48px'
            }}>
              Get Started in <span style={{ color: '#06b6d4' }}>4 Simple Steps</span>
            </h2>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '32px'
            }}>
              {[
                { step: '1', title: 'Connect Wallet', desc: 'Securely connect to access the platform' },
                { step: '2', title: 'Register', desc: 'Complete registration as payer or business' },
                { step: '3', title: 'Set Up', desc: 'Create mandates with spending limits' },
                { step: '4', title: 'Automate', desc: 'Payments process automatically' }
              ].map((item, idx) => (
                <div key={idx} style={{ textAlign: 'center' }}>
                  <div style={{
                    width: '48px',
                    height: '48px',
                    margin: '0 auto 16px',
                    borderRadius: '12px',
                    background: 'linear-gradient(135deg, #00d4ff 0%, #0066ff 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '20px',
                    fontWeight: 'bold'
                  }}>
                    {item.step}
                  </div>
                  <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '8px' }}>
                    {item.title}
                  </h3>
                  <p style={{ color: '#9ca3af', fontSize: '14px' }}>{item.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Footer Links */}
          <div style={{ textAlign: 'center' }}>
            <div style={{
              display: 'flex',
              justifyContent: 'center',
              gap: '24px',
              fontSize: '14px',
              color: '#9ca3af',
              marginBottom: '16px',
              flexWrap: 'wrap'
            }}>
              <a
                href="https://blockdag.network/"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: '#06b6d4', textDecoration: 'none', fontWeight: '500' }}
              >
                BlockDAG.network
              </a>
              <span>|</span>
              <a
                href="https://awakening.bdagscan.com/"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: '#06b6d4', textDecoration: 'none', fontWeight: '500' }}
              >
                Explorer
              </a>
              <span>|</span>
              <Link
                href="/payer/dashboard"
                style={{ color: '#06b6d4', textDecoration: 'none', fontWeight: '500' }}
              >
                Payer Dashboard
              </Link>
              <span>|</span>
              <Link
                href="/payee/dashboard"
                style={{ color: '#06b6d4', textDecoration: 'none', fontWeight: '500' }}
              >
                Payee Dashboard
              </Link>
            </div>
            <div style={{
              fontSize: '12px',
              color: '#6b7280'
            }}>
              <p>&copy; 2026 BlockDAG Direct Debit. Enterprise payment automation for the blockchain era.</p>
            </div>
          </div>
        </main>

        {/* Error notification */}
        {error && (
          <div className="slide-in" style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            maxWidth: '400px',
            zIndex: 50
          }}>
            <div className="glass-card" style={{
              padding: '16px',
              borderRadius: '12px',
              borderColor: 'rgba(239, 68, 68, 0.5)'
            }}>
              <p style={{ fontSize: '14px', marginBottom: '8px', color: '#fca5a5' }}>{error}</p>
              {error.includes('Wrong Network') && (
                <button
                  onClick={handleSwitchNetwork}
                  style={{
                    width: '100%',
                    padding: '8px 16px',
                    background: 'rgba(239, 68, 68, 0.2)',
                    border: '1px solid rgba(239, 68, 68, 0.5)',
                    color: '#fca5a5',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontWeight: '500'
                  }}
                >
                  Switch to {NETWORK_NAME}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
