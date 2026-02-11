'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useWallet, NETWORK_NAME } from '@/contexts/WalletContext';
import WalletSelectorModal from '@/components/WalletSelectorModal';
import { getPayerByAddress, getPayeeByAddress } from '@/lib/database';
import Logo from '@/components/Logo';

export default function Home() {
  const { address, error, connect, connectSpecific, disconnect, connectedWalletType, showWalletSelector, setShowWalletSelector, switchNetwork, provider, isInitializing } = useWallet();
  const [mounted, setMounted] = useState(false);
  const [showDisconnectMenu, setShowDisconnectMenu] = useState(false);
  const [showRevokeModal, setShowRevokeModal] = useState(false);
  const [revokeSuccess, setRevokeSuccess] = useState(false);
  const [revokeWalletType, setRevokeWalletType] = useState<string | null>(null); // Store wallet type for revoke modal
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Registration status
  const [isRegisteredPayer, setIsRegisteredPayer] = useState(false);
  const [isRegisteredPayee, setIsRegisteredPayee] = useState(false);
  const [payerId, setPayerId] = useState<string | null>(null);
  const [payeeId, setPayeeId] = useState<string | null>(null);

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true);
  }, []);

  // Debug: Monitor showWalletSelector changes
  useEffect(() => {
    console.log('[Landing Page] showWalletSelector changed to:', showWalletSelector);
  }, [showWalletSelector]);

  // Check registration status when wallet connects
  useEffect(() => {
    const checkRegistration = async () => {
      if (address) {
        const payerData = await getPayerByAddress(address);
        const payeeData = await getPayeeByAddress(address);

        if (payerData) {
          setIsRegisteredPayer(true);
          setPayerId(payerData.payer_id);
        } else {
          setIsRegisteredPayer(false);
          setPayerId(null);
        }

        if (payeeData) {
          setIsRegisteredPayee(true);
          setPayeeId(payeeData.payee_id);
        } else {
          setIsRegisteredPayee(false);
          setPayeeId(null);
        }
      } else {
        setIsRegisteredPayer(false);
        setIsRegisteredPayee(false);
        setPayerId(null);
        setPayeeId(null);
      }
    };

    checkRegistration();
  }, [address]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDisconnectMenu(false);
      }
    };

    if (showDisconnectMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showDisconnectMenu]);

  const handleConnect = () => {
    // This now shows the wallet selector modal
    console.log('[Landing Page] Connect button clicked');
    console.log('[Landing Page] showWalletSelector before connect():', showWalletSelector);
    connect();
    console.log('[Landing Page] connect() called');
  };

  const handleSwitchNetwork = async () => {
    try {
      await switchNetwork();
    } catch (err) {
      // Error is handled in context
    }
  };

  const handleRevokeAccess = async () => {
    if (!connectedWalletType) {
      console.error('No wallet type available for revoke');
      setRevokeWalletType(null);
      setShowRevokeModal(true);
      setShowDisconnectMenu(false);
      return;
    }

    // Store wallet type before disconnecting (so modal can show correct instructions)
    const walletType = connectedWalletType;
    setRevokeWalletType(walletType);

    // Trust Wallet doesn't properly support wallet_revokePermissions
    // It accepts the call but doesn't actually revoke - always show manual instructions
    if (walletType === 'trust') {
      console.log('Trust Wallet requires manual revoke - showing instructions');
      disconnect(); // Disconnect from app immediately
      setShowRevokeModal(true);
      setShowDisconnectMenu(false);
      return;
    }

    try {
      // Get the raw wallet provider using the same method we used to connect
      let ethereum: any = null;

      if (typeof window !== 'undefined' && window.ethereum) {
        const ethereumProvider = window.ethereum as any;

        // Use walletType to get the specific wallet provider
        if (walletType === 'metamask') {
          if (ethereumProvider.providers) {
            ethereum = ethereumProvider.providers.find((p: any) => p.isMetaMask && !p.isTrust);
          } else if (ethereumProvider.isMetaMask && !ethereumProvider.isTrust) {
            ethereum = ethereumProvider;
          }
        } else if (walletType === 'coinbase') {
          if (ethereumProvider.providers) {
            ethereum = ethereumProvider.providers.find((p: any) => p.isCoinbaseWallet);
          } else if (ethereumProvider.isCoinbaseWallet) {
            ethereum = ethereumProvider;
          }
        } else {
          // Fallback for other wallets
          ethereum = ethereumProvider;
        }
      }

      console.log('Revoke attempt:', {
        walletType: walletType,
        hasEthereum: !!ethereum,
        hasRequest: ethereum?.request !== undefined
      });

      if (!ethereum || typeof ethereum.request !== 'function') {
        throw new Error('Invalid ethereum provider - no request method');
      }

      console.log('Attempting wallet_revokePermissions...');

      // Try to revoke permissions
      const result = await ethereum.request({
        method: 'wallet_revokePermissions',
        params: [{
          eth_accounts: {}
        }]
      });

      // Success! Programmatic revoke worked
      console.log('✅ Wallet permissions revoked programmatically', result);

      // Disconnect from app
      disconnect();
      setShowDisconnectMenu(false);

      // Show success message
      setRevokeSuccess(true);
      setTimeout(() => setRevokeSuccess(false), 5000);

    } catch (err: any) {
      console.error('Programmatic revoke failed:', {
        error: err,
        message: err?.message || 'Unknown error',
        code: err?.code || 'No code',
        name: err?.name || 'No name',
        stack: err?.stack
      });

      // Fallback: Show manual instructions modal
      // This happens for wallets that don't support wallet_revokePermissions
      // Disconnect from app immediately so user doesn't need to click button
      disconnect();
      setShowRevokeModal(true);
      setShowDisconnectMenu(false);
    }
  };

  // Show loading screen while wallet is initializing
  if (!mounted || isInitializing) {
    return (
      <div style={{
        minHeight: '100vh',
        background: '#1a2634',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '24px'
      }}>
        <Logo size="lg" showTagline={true} />
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          color: 'rgba(232, 228, 217, 0.7)',
          fontSize: '14px'
        }}>
          <div style={{
            width: '20px',
            height: '20px',
            border: '2px solid rgba(232, 228, 217, 0.2)',
            borderTopColor: '#e8e4d9',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite'
          }} />
          <span>Connecting...</span>
        </div>
        <style>{`
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', position: 'relative', overflow: 'hidden' }}>
      {/* Dark navy background with subtle gradient blobs */}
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
          background: 'rgba(232, 228, 217, 0.03)',
          borderRadius: '50%',
          filter: 'blur(80px)'
        }}></div>
        <div style={{
          position: 'absolute',
          bottom: 0,
          right: '25%',
          width: '384px',
          height: '384px',
          background: 'rgba(232, 228, 217, 0.03)',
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
          <Link href="/" style={{ textDecoration: 'none' }}>
            <Logo size="md" />
          </Link>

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
                <span style={{ color: 'rgba(232, 228, 217, 0.7)' }}>{NETWORK_NAME}</span>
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
                    {/* Disconnect Option */}
                    <button
                      onClick={() => {
                        disconnect();
                        setShowDisconnectMenu(false);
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
                      <div style={{ fontSize: '12px', color: 'rgba(232, 228, 217, 0.7)' }}>
                        Disconnect from app only
                      </div>
                    </button>

                    {/* Revoke Access Option */}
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
                      <div style={{ fontSize: '12px', color: '#fca5a5' }}>
                        Remove authorization from wallet
                      </div>
                    </button>
                  </div>
                )}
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
                color: '#1a2634',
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
              <span style={{ color: 'rgba(232, 228, 217, 0.7)', fontSize: '14px', fontWeight: '500' }}>
                System Operational
              </span>
            </div>

            <h2 style={{
              fontSize: '48px',
              fontWeight: 'bold',
              marginBottom: '16px',
              lineHeight: '1.2',
              color: '#e8e4d9'
            }}>
              Enterprise Payment Automation
              <br />
              <span style={{
                color: '#e8e4d9',
                opacity: 0.85
              }}>
                for the Decentralized Web
              </span>
            </h2>

            <p style={{
              fontSize: '20px',
              color: 'rgba(232, 228, 217, 0.7)',
              maxWidth: '600px',
              margin: '0 auto 32px',
              lineHeight: '1.6'
            }}>
              Automate recurring crypto payments with secure, on-chain mandates.
              Enterprise-grade payment infrastructure on the blockchain.
            </p>

            {/* Show dashboard links if wallet is registered, otherwise show registration buttons */}
            {address && (isRegisteredPayer || isRegisteredPayee) ? (
              <div style={{ marginBottom: '32px' }}>
                <div className="glass-card" style={{
                  padding: '24px',
                  borderRadius: '16px',
                  maxWidth: '600px',
                  margin: '0 auto 24px',
                  border: '1px solid rgba(0, 255, 136, 0.3)',
                  background: 'rgba(0, 255, 136, 0.05)'
                }}>
                  <div style={{ textAlign: 'center', marginBottom: '16px' }}>
                    <span style={{ fontSize: '32px', display: 'block', marginBottom: '8px' }}>✅</span>
                    <h3 style={{ fontSize: '18px', fontWeight: 'bold', color: '#00ff88', marginBottom: '8px' }}>
                      Wallet Registered
                    </h3>
                    <p style={{ color: 'rgba(232, 228, 217, 0.7)', fontSize: '14px', marginBottom: '16px' }}>
                      Your wallet is registered. Access your dashboard{(isRegisteredPayer && isRegisteredPayee) ? 's' : ''} below.
                    </p>
                  </div>

                  <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
                    {isRegisteredPayer && (
                      <Link
                        href="/payer/dashboard"
                        className="glass-card"
                        style={{
                          padding: '12px 24px',
                          borderRadius: '12px',
                          fontWeight: '600',
                          fontSize: '14px',
                          cursor: 'pointer',
                          textDecoration: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '8px',
                          color: 'white',
                          border: '1px solid rgba(232, 228, 217, 0.3)',
                          background: 'rgba(232, 228, 217, 0.1)'
                        }}
                      >
                        <span>👤 Payer Dashboard</span>
                        {payerId && (
                          <span style={{
                            fontFamily: 'monospace',
                            fontSize: '12px',
                            color: '#e8e4d9',
                            background: 'rgba(0, 0, 0, 0.2)',
                            padding: '2px 8px',
                            borderRadius: '4px'
                          }}>
                            {payerId}
                          </span>
                        )}
                      </Link>
                    )}

                    {isRegisteredPayee && (
                      <Link
                        href="/payee/dashboard"
                        className="btn-primary"
                        style={{
                          padding: '12px 24px',
                          borderRadius: '12px',
                          fontWeight: '600',
                          fontSize: '14px',
                          cursor: 'pointer',
                          textDecoration: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '8px',
                          border: 'none',
                          color: '#1a2634'
                        }}
                      >
                        <span>🏢 Business Dashboard</span>
                        {payeeId && (
                          <span style={{
                            fontFamily: 'monospace',
                            fontSize: '12px',
                            color: 'rgba(26, 38, 52, 0.8)',
                            background: 'rgba(0, 0, 0, 0.1)',
                            padding: '2px 8px',
                            borderRadius: '4px'
                          }}>
                            {payeeId}
                          </span>
                        )}
                      </Link>
                    )}
                  </div>
                </div>

                {/* Still show registration options for the other role if only registered as one */}
                {(isRegisteredPayer && !isRegisteredPayee) || (isRegisteredPayee && !isRegisteredPayer) ? (
                  <div style={{ textAlign: 'center' }}>
                    <p style={{ color: 'rgba(232, 228, 217, 0.7)', fontSize: '14px', marginBottom: '16px' }}>
                      Want to register for the other role?
                    </p>
                    <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
                      {!isRegisteredPayer && (
                        <Link
                          href="/payer/register"
                          className="glass-card"
                          style={{
                            padding: '10px 24px',
                            borderRadius: '12px',
                            fontWeight: '600',
                            fontSize: '14px',
                            cursor: 'pointer',
                            textDecoration: 'none',
                            display: 'inline-block',
                            color: 'white',
                            border: '1px solid rgba(232, 228, 217, 0.3)'
                          }}
                        >
                          Register as Payer
                        </Link>
                      )}
                      {!isRegisteredPayee && (
                        <Link
                          href="/payee/register"
                          className="glass-card"
                          style={{
                            padding: '10px 24px',
                            borderRadius: '12px',
                            fontWeight: '600',
                            fontSize: '14px',
                            cursor: 'pointer',
                            textDecoration: 'none',
                            display: 'inline-block',
                            color: 'white',
                            border: '1px solid rgba(232, 228, 217, 0.3)'
                          }}
                        >
                          Register as Business
                        </Link>
                      )}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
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
                    color: '#1a2634'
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
                    border: '1px solid rgba(232, 228, 217, 0.3)'
                  }}
                >
                  Register as Business
                </Link>
              </div>
            )}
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
                <p style={{ color: 'rgba(232, 228, 217, 0.7)', fontSize: '14px', lineHeight: '1.6' }}>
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
              Get Started in <span style={{ color: '#e8e4d9' }}>4 Simple Steps</span>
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
                    background: '#e8e4d9', color: '#1a2634',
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
                  <p style={{ color: 'rgba(232, 228, 217, 0.7)', fontSize: '14px' }}>{item.desc}</p>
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
              color: 'rgba(232, 228, 217, 0.7)',
              marginBottom: '16px',
              flexWrap: 'wrap'
            }}>
              <Link
                href="/payer/dashboard"
                style={{ color: '#e8e4d9', textDecoration: 'none', fontWeight: '500' }}
              >
                Payer Dashboard
              </Link>
              <span>|</span>
              <Link
                href="/payee/dashboard"
                style={{ color: '#e8e4d9', textDecoration: 'none', fontWeight: '500' }}
              >
                Payee Dashboard
              </Link>
              <span>|</span>
              <Link
                href="/mandates"
                style={{ color: '#e8e4d9', textDecoration: 'none', fontWeight: '500' }}
              >
                Mandates
              </Link>
              <span>|</span>
              <Link
                href="/swap"
                style={{ color: '#e8e4d9', textDecoration: 'none', fontWeight: '500' }}
              >
                Swap
              </Link>
            </div>
            <div style={{
              fontSize: '12px',
              color: '#6b7280'
            }}>
              <p>&copy; 2026 PayDori. Onchain payments made easy.</p>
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

        {/* Success Notification for Revoke */}
        {revokeSuccess && (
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
              background: 'rgba(34, 197, 94, 0.1)',
              border: '1px solid rgba(34, 197, 94, 0.3)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ fontSize: '24px' }}>✅</div>
                <div>
                  <p style={{ fontSize: '14px', fontWeight: '600', color: '#22c55e', margin: 0, marginBottom: '4px' }}>
                    Access Revoked Successfully!
                  </p>
                  <p style={{ fontSize: '13px', color: '#86efac', margin: 0 }}>
                    You'll be prompted to approve on your next connection.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Wallet Selector Modal */}
      <WalletSelectorModal
        isOpen={showWalletSelector}
        onClose={() => setShowWalletSelector(false)}
        onSelectWallet={connectSpecific}
      />

      {/* Revoke Access Modal */}
      {showRevokeModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
          onClick={() => {
            setShowRevokeModal(false);
            setRevokeWalletType(null);
          }}
        >
          {/* Backdrop */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(0, 0, 0, 0.7)',
              backdropFilter: 'blur(8px)'
            }}
          />

          {/* Modal */}
          <div
            className="glass-card"
            style={{
              position: 'relative',
              width: '100%',
              maxWidth: '500px',
              padding: '32px',
              borderRadius: '16px',
              background: 'rgba(10, 14, 26, 0.95)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div style={{ marginBottom: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <h2 style={{
                  fontSize: '24px',
                  fontWeight: 'bold',
                  color: '#ff4444'
                }}>
                  Revoke Wallet Access
                </h2>
                <button
                  onClick={() => {
                    setShowRevokeModal(false);
                    setRevokeWalletType(null);
                  }}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'rgba(232, 228, 217, 0.7)',
                    fontSize: '24px',
                    cursor: 'pointer',
                    padding: '0',
                    width: '32px',
                    height: '32px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '8px',
                    transition: 'all 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)';
                    e.currentTarget.style.color = '#ffffff';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = '#9ca3af';
                  }}
                >
                  ×
                </button>
              </div>
              <p style={{
                fontSize: '14px',
                color: 'rgba(232, 228, 217, 0.7)'
              }}>
                App disconnected. Follow these steps to fully revoke wallet permissions:
              </p>
            </div>

            {/* Instructions - Show only for connected wallet */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* MetaMask Instructions - Only show if connected via MetaMask */}
              {revokeWalletType === 'metamask' && (
                <div
                  style={{
                    padding: '16px',
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '12px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                    <div style={{ fontSize: '24px' }}>🦊</div>
                    <div style={{ fontSize: '16px', fontWeight: '600', color: '#ffffff' }}>MetaMask</div>
                  </div>
                  <ol style={{ margin: 0, paddingLeft: '20px', color: 'rgba(232, 228, 217, 0.7)', fontSize: '14px', lineHeight: '1.8' }}>
                    <li>Click the MetaMask extension icon</li>
                    <li>Click the three dots (⋮) menu</li>
                    <li>Select "Connected sites"</li>
                    <li>Find "localhost:3002"</li>
                    <li>Click "Disconnect"</li>
                  </ol>
                </div>
              )}

              {/* Trust Wallet Instructions - Only show if connected via Trust Wallet */}
              {revokeWalletType === 'trust' && (
                <div
                  style={{
                    padding: '16px',
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '12px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                    <div style={{ fontSize: '24px' }}>🛡️</div>
                    <div style={{ fontSize: '16px', fontWeight: '600', color: '#ffffff' }}>Trust Wallet</div>
                  </div>
                  <ol style={{ margin: 0, paddingLeft: '20px', color: 'rgba(232, 228, 217, 0.7)', fontSize: '14px', lineHeight: '1.8' }}>
                    <li>Click the Trust Wallet extension icon</li>
                    <li>Click Settings (gear icon in top right)</li>
                    <li>Click "Connected dApps"</li>
                    <li>Find and select "localhost:3002"</li>
                    <li>Click "Revoke access" button</li>
                  </ol>
                </div>
              )}

              {/* Coinbase Wallet Instructions - Only show if connected via Coinbase */}
              {revokeWalletType === 'coinbase' && (
                <div
                  style={{
                    padding: '16px',
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '12px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                    <div style={{ fontSize: '24px' }}>🔵</div>
                    <div style={{ fontSize: '16px', fontWeight: '600', color: '#ffffff' }}>Coinbase Wallet</div>
                  </div>
                  <ol style={{ margin: 0, paddingLeft: '20px', color: 'rgba(232, 228, 217, 0.7)', fontSize: '14px', lineHeight: '1.8' }}>
                    <li>Click the Coinbase Wallet extension icon</li>
                    <li>Click Settings (gear icon)</li>
                    <li>Select "Connected sites"</li>
                    <li>Find "localhost:3002"</li>
                    <li>Click "Disconnect"</li>
                  </ol>
                </div>
              )}
            </div>

            {/* Info Note */}
            <div
              style={{
                marginTop: '24px',
                padding: '16px',
                background: 'rgba(255, 152, 0, 0.1)',
                border: '1px solid rgba(255, 152, 0, 0.2)',
                borderRadius: '8px'
              }}
            >
              <p style={{
                fontSize: '13px',
                color: '#ffb74d',
                margin: 0,
                lineHeight: '1.6'
              }}>
                ⚠️ <strong>Important:</strong> The app has been disconnected. To ensure the wallet prompts for approval on your next connection, you must manually follow the steps above in your wallet extension to fully revoke permissions.
              </p>
            </div>

            {/* Actions */}
            <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                onClick={() => {
                  setShowRevokeModal(false);
                  setRevokeWalletType(null); // Clear stored wallet type
                }}
                className="btn-primary"
                style={{
                  padding: '12px 24px',
                  borderRadius: '8px',
                  fontSize: '14px',
                  fontWeight: '500',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#1a2634'
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
