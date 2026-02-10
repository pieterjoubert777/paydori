'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useWallet, NETWORK_NAME } from '@/contexts/WalletContext';
import {
  registerPayee as registerPayeeOnChain,
  getPayeeDetails,
  isVerifiedPayee,
} from '@/lib/web3-directdebit';
import { registerPayee as registerPayeeInDb, getPayeeByAddress, getPayeeByBusinessNumber, logConsent } from '@/lib/database';
import WalletSelectorModal from '@/components/WalletSelectorModal';
import Logo from '@/components/Logo';

// Supported currencies: widely-used, widely-understood, low-fee tokens on Base
// Note: wETH is displayed as "ETH" for user simplicity (it's wrapped ETH under the hood)
const SUPPORTED_CURRENCIES = [
  {
    name: 'Ethereum',
    symbol: 'WETH',
    displayName: 'ETH',  // Display as ETH for simplicity
    address: '0x4200000000000000000000000000000000000006', // Canonical wETH on Base
    decimals: 18,
    icon: '⟠',
    description: 'Native ETH (auto-wrapped for payments)',
  },
  {
    name: 'USD Coin',
    symbol: 'USDC',
    displayName: 'USDC',
    address: '0x6F74A75dffc02BaafbDcEDeF4508F2931d0608BE',
    decimals: 6,
    icon: '💵',
    description: 'Recommended for stable recurring payments',
  },
  {
    name: 'Dai Stablecoin',
    symbol: 'DAI',
    displayName: 'DAI',
    address: '0x4BBe9439A8Bb3D2E4762e4163885e2506113A407',
    decimals: 18,
    icon: '💰',
    description: 'Decentralized stablecoin',
  },
  {
    name: 'Tether',
    symbol: 'USDT',
    displayName: 'USDT',
    address: '0xF19f4490A7fCCfEf2DaB8199ACDB2Dc1B9027C18',
    decimals: 6,
    icon: '💲',
    description: 'Widely used stablecoin',
  },
];

export default function RegisterPayee() {
  const router = useRouter();
  const { address, provider, connect, connectSpecific, disconnect, switchNetwork, error: walletError, showWalletSelector, setShowWalletSelector } = useWallet();
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [showNetworkError, setShowNetworkError] = useState(false);
  const [registrationSuccess, setRegistrationSuccess] = useState(false);

  const [legalName, setLegalName] = useState('');
  const [businessNumber, setBusinessNumber] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [acceptedCurrencies, setAcceptedCurrencies] = useState<string[]>([]);

  const [isRegistered, setIsRegistered] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [payeeDetails, setPayeeDetails] = useState<any>(null);

  // ID System
  const [generatedBusinessId, setGeneratedBusinessId] = useState<string | null>(null);

  // Existing user state (for syncing instead of registering)
  const [isExistingUser, setIsExistingUser] = useState(false);
  const [isCheckingRegistration, setIsCheckingRegistration] = useState(false);

  // Dropdown menu state
  const [showDisconnectMenu, setShowDisconnectMenu] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDisconnectMenu(false);
      }
    };

    if (showDisconnectMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showDisconnectMenu]);

  // Check for existing registration (blockchain + ID system)
  useEffect(() => {
    const checkRegistration = async () => {
      if (!address || !provider) {
        setIsCheckingRegistration(false);
        return;
      }

      // Reset and show loading
      setIsCheckingRegistration(true);
      setIsExistingUser(false);

      try {
        // Check blockchain first
        const details = await getPayeeDetails(provider, address);
        if (details && details.registeredAt > BigInt(0)) {
          // Pre-fill the form with existing data
          setLegalName(details.legalName || '');
          setContactEmail(details.contactEmail || '');
          setBusinessNumber(details.businessNumber || '');

          if (details.acceptedCurrencies && details.acceptedCurrencies.length > 0) {
            setAcceptedCurrencies(details.acceptedCurrencies);
          }

          setIsExistingUser(true);
          setPayeeDetails(details);

          const verified = await isVerifiedPayee(provider, address);
          setIsVerified(verified);

          // Check if we have a Business ID in database
          const existingPayee = await getPayeeByAddress(address);
          if (existingPayee) {
            setGeneratedBusinessId(existingPayee.payee_id);
          }

          setStatus('ℹ️ You are already registered. Click "Sync Profile" to get your Business ID.');
        } else {
          setStatus('');
        }
      } catch (err) {
        console.error('Error checking registration:', err);
        setStatus('');
      } finally {
        setIsCheckingRegistration(false);
      }
    };

    checkRegistration();
  }, [address, provider]);

  useEffect(() => {
    if (walletError) {
      if (walletError.includes('Wrong Network') || walletError.includes('Chain ID')) {
        setShowNetworkError(true);
        setStatus(walletError);
      } else {
        setStatus(walletError);
      }
    }
  }, [walletError]);

  const handleConnect = async () => {
    setStatus('');
    setShowNetworkError(false);
    try {
      await connect();
    } catch (err) {
      // Error is handled in context
    }
  };

  const handleSwitchNetwork = async () => {
    try {
      setShowNetworkError(false);
      await switchNetwork();
    } catch (err) {
      // Error is handled in context
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!provider || !address) {
      setStatus('Please connect your wallet first');
      return;
    }

    if (!legalName || !businessNumber || !contactEmail) {
      setStatus('Please fill in all required fields');
      return;
    }

    if (acceptedCurrencies.length === 0) {
      setStatus('Please select at least one accepted currency');
      return;
    }

    // For existing users, skip business number uniqueness check for their own number
    const existingBusiness = await getPayeeByBusinessNumber(businessNumber.trim());
    if (existingBusiness && existingBusiness.address.toLowerCase() !== address.toLowerCase()) {
      setStatus(`❌ Business number ${businessNumber} is already registered to ${existingBusiness.legal_name}`);
      return;
    }

    setIsLoading(true);

    try {
      // For existing users, just sync locally without blockchain call
      if (isExistingUser) {
        setStatus('Syncing profile from blockchain...');

        // Generate creditor scheme ID (format: XX12ZZZ12345678901)
        const creditorSchemeId = `ZZ00${businessNumber.trim().padStart(14, '0')}`;

        // Check if already in database
        let existingPayee = await getPayeeByAddress(address);
        if (!existingPayee) {
          // Register in database
          const payeeRecord = await registerPayeeInDb({
            address: address,
            legalName: legalName.trim(),
            businessNumber: businessNumber.trim(),
            creditorSchemeId: creditorSchemeId,
          });

          // Log consent
          await logConsent({
            userAddress: address,
            userType: 'payee',
            consentType: 'terms_of_service',
            consentVersion: '1.0',
            consentGiven: true,
          });

          setGeneratedBusinessId(payeeRecord.payee_id);
        } else {
          setGeneratedBusinessId(existingPayee.payee_id);
        }

        setStatus('✅ Profile synced! Your business ID has been retrieved.');
        setRegistrationSuccess(true);
        setIsRegistered(true);
      } else {
        // New registration - call blockchain
        setStatus('Submitting registration to blockchain...');

        const signer = await provider.getSigner();
        await registerPayeeOnChain(
          signer,
          legalName.trim(),
          businessNumber.trim(),
          contactEmail.trim(),
          acceptedCurrencies
        );

        setStatus('✅ Blockchain registration successful! Generating business ID...');

        // Generate creditor scheme ID (format: XX12ZZZ12345678901)
        const creditorSchemeId = `ZZ00${businessNumber.trim().padStart(14, '0')}`;

        // Register in database
        const payeeRecord = await registerPayeeInDb({
          address: address,
          legalName: legalName.trim(),
          businessNumber: businessNumber.trim(),
          creditorSchemeId: creditorSchemeId,
        });

        // Log consent
        await logConsent({
          userAddress: address,
          userType: 'payee',
          consentType: 'terms_of_service',
          consentVersion: '1.0',
          consentGiven: true,
        });

        setGeneratedBusinessId(payeeRecord.payee_id);
        setStatus('✅ Registration complete! Your business ID has been generated.');
        setRegistrationSuccess(true);
        setIsRegistered(true);
      }

      if (provider && address) {
        const details = await getPayeeDetails(provider, address);
        setPayeeDetails(details);
      }
    } catch (err: any) {
      console.error('Registration error:', err);
      if (err.message?.includes('user rejected') || err.code === 'ACTION_REJECTED') {
        setStatus('❌ Transaction cancelled by user');
      } else if (err.message?.includes('already registered')) {
        setStatus('⚠️ This wallet is already registered as a payee');
      } else {
        setStatus(`❌ Registration failed: ${err.message || 'Unknown error'}`);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const toggleCurrency = (currencyAddress: string) => {
    setAcceptedCurrencies(prev =>
      prev.includes(currencyAddress)
        ? prev.filter(addr => addr !== currencyAddress)
        : [...prev, currencyAddress]
    );
  };

  // Show loading screen while checking registration status
  if (address && isCheckingRegistration) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1a2634' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="animate-pulse-slow" style={{ fontSize: '48px', marginBottom: '16px' }}>🔍</div>
          <p style={{ color: 'rgba(232, 228, 217, 0.7)', fontSize: '16px' }}>Checking registration status...</p>
        </div>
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <Link href="/" style={{ textDecoration: 'none' }}>
              <Logo size="sm" />
            </Link>
            <h1 style={{
              fontSize: '20px',
              fontWeight: 'bold',
              color: '#e8e4d9',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text'
            }}>
              Business Registration
            </h1>
          </div>

          {address ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              {/* Network Status Badge */}
              <div className="glass-card" style={{
                padding: '8px 16px',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '13px',
                fontWeight: '500'
              }}>
                <span className="status-dot status-connected"></span>
                <span>{NETWORK_NAME}</span>
              </div>

              {/* Dropdown Menu */}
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
                    border: '1px solid rgba(0, 212, 255, 0.3)',
                    background: 'rgba(19, 24, 35, 0.6)',
                    color: 'white',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                >
                  {address.slice(0, 6)}...{address.slice(-4)}
                  <span style={{ fontSize: '10px', opacity: 0.7 }}>▼</span>
                </button>

                {showDisconnectMenu && (
                  <div className="glass-card" style={{
                    position: 'absolute',
                    top: 'calc(100% + 8px)',
                    right: 0,
                    minWidth: '200px',
                    padding: '8px',
                    borderRadius: '12px',
                    border: '1px solid rgba(232, 228, 217, 0.15)',
                    background: 'rgba(26, 38, 52, 0.95)',
                    backdropFilter: 'blur(12px)',
                    zIndex: 1000
                  }}>
                    <button
                      onClick={() => {
                        disconnect();
                        setShowDisconnectMenu(false);
                        router.push('/');
                      }}
                      style={{
                        width: '100%',
                        padding: '12px 16px',
                        borderRadius: '8px',
                        fontSize: '14px',
                        fontWeight: '500',
                        background: 'rgba(255, 68, 68, 0.1)',
                        border: '1px solid rgba(255, 68, 68, 0.3)',
                        color: '#ff4444',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                        textAlign: 'left'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(255, 68, 68, 0.2)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'rgba(255, 68, 68, 0.1)';
                      }}
                    >
                      🔌 Disconnect Wallet
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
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
                  color: 'rgba(232, 228, 217, 0.7)',
                  textDecoration: 'none',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = '#e8e4d9';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = 'rgba(232, 228, 217, 0.7)';
                }}
              >
                ← Back to Home
              </Link>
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
            </div>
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
              <span style={{ fontSize: '20px' }}>🏢</span>
              <span style={{ color: 'rgba(232, 228, 217, 0.7)', fontSize: '14px', fontWeight: '500' }}>
                Business Account
              </span>
            </div>

            <h1 style={{ fontSize: '36px', fontWeight: 'bold', marginBottom: '12px' }}>
              {isExistingUser ? 'Welcome Back' : 'Register as a Business'}
            </h1>
            <p style={{ color: 'rgba(232, 228, 217, 0.7)', fontSize: '16px' }}>
              {isExistingUser
                ? 'Your business is already registered. Sync to get your Business ID.'
                : 'Register your business to collect recurring crypto payments'}
            </p>
          </div>

          {/* Success Message */}
          {registrationSuccess && (
            <div className="glass-card slide-in" style={{
              padding: '32px',
              borderRadius: '16px',
              marginBottom: '24px',
              border: '1px solid rgba(0, 255, 136, 0.3)',
              background: 'rgba(0, 255, 136, 0.05)'
            }}>
              <div style={{ display: 'flex', alignItems: 'start', gap: '16px' }}>
                <div style={{ fontSize: '48px' }}>✅</div>
                <div style={{ flex: 1 }}>
                  <h3 style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '8px', color: '#00ff88' }}>
                    Registration Complete!
                  </h3>
                  <p style={{ color: 'rgba(232, 228, 217, 0.7)', marginBottom: '20px', fontSize: '14px' }}>
                    Your business has been registered on the blockchain and your unique ID has been generated.
                  </p>

                  {/* Business ID Badge */}
                  {generatedBusinessId && (
                    <div style={{ marginBottom: '20px' }}>
                      <div style={{ fontSize: '13px', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px' }}>
                        Your Business ID:
                      </div>
                      <div style={{
                        display: 'inline-flex',
                        padding: '12px 20px',
                        background: 'rgba(6, 182, 212, 0.15)',
                        border: '1px solid rgba(232, 228, 217, 0.3)',
                        borderRadius: '8px'
                      }}>
                        <span style={{
                          fontFamily: 'monospace',
                          fontSize: '24px',
                          fontWeight: 'bold',
                          color: '#e8e4d9',
                          letterSpacing: '2px'
                        }}>
                          {generatedBusinessId}
                        </span>
                      </div>
                    </div>
                  )}

                  <div style={{ fontSize: '13px', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '20px' }}>
                    💡 Save this ID - you'll use it for all business operations
                  </div>

                  <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                    <button
                      onClick={() => {
                        const data = `Business ID: ${generatedBusinessId}\nBusiness Name: ${legalName}\nBusiness Number: ${businessNumber}\nWallet: ${address}\nEmail: ${contactEmail}`;
                        navigator.clipboard.writeText(data);
                        alert('Business details copied to clipboard!');
                      }}
                      className="glass-card"
                      style={{
                        padding: '10px 20px',
                        borderRadius: '8px',
                        fontSize: '14px',
                        fontWeight: '500',
                        border: '1px solid rgba(232, 228, 217, 0.3)',
                        color: '#e8e4d9',
                        cursor: 'pointer',
                        background: 'rgba(232, 228, 217, 0.1)',
                        transition: 'all 0.2s ease'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(6, 182, 212, 0.2)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'rgba(232, 228, 217, 0.1)';
                      }}
                    >
                      📋 Copy Details
                    </button>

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
              </div>
            </div>
          )}

          {/* Registration Form */}
          {!registrationSuccess && !isRegistered && (
            <form onSubmit={handleRegister} className="glass-card" style={{
              padding: '32px',
              borderRadius: '16px'
            }}>
              {/* Wallet Connection Required */}
              {!address && (
                <div style={{ textAlign: 'center', padding: '48px 16px' }}>
                  <div style={{ fontSize: '64px', marginBottom: '24px' }}>🔐</div>
                  <h3 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '12px' }}>
                    Connect Your Wallet
                  </h3>
                  <p style={{ color: 'rgba(232, 228, 217, 0.7)', marginBottom: '24px', fontSize: '14px' }}>
                    Connect your Web3 wallet to begin business registration
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'center' }}>
                    <button
                      type="button"
                      onClick={handleConnect}
                      className="btn-primary"
                      style={{
                        padding: '12px 32px',
                        borderRadius: '12px',
                        fontWeight: '600',
                        border: 'none',
                        cursor: 'pointer',
                        color: '#1a2634'
                      }}
                    >
                      Connect Wallet
                    </button>
                    <Link
                      href="/"
                      style={{
                        color: 'rgba(232, 228, 217, 0.7)',
                        fontSize: '14px',
                        textDecoration: 'none',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        transition: 'color 0.2s'
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.color = '#e8e4d9'}
                      onMouseLeave={(e) => e.currentTarget.style.color = 'rgba(232, 228, 217, 0.7)'}
                    >
                      ← Back to Home
                    </Link>
                  </div>
                </div>
              )}

              {/* Wallet Info Bar */}
              {address && (
                <div style={{
                  padding: '16px',
                  borderRadius: '12px',
                  background: 'rgba(0, 212, 255, 0.1)',
                  border: '1px solid rgba(0, 212, 255, 0.3)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '24px'
                }}>
                  <div>
                    <div style={{ fontSize: '11px', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '4px' }}>
                      Connected Wallet
                    </div>
                    <div style={{ fontSize: '14px', fontWeight: '600', color: '#e8e4d9', fontFamily: 'monospace' }}>
                      {address.slice(0, 6)}...{address.slice(-4)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={disconnect}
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
              )}

              {/* Form Fields */}
              {address && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
                  {/* Business Information */}
                  <div>
                    <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="token-icon" style={{ width: '28px', height: '28px', fontSize: '14px' }}>1</span>
                      Business Information
                    </h3>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px' }}>
                          Legal Business Name *
                        </label>
                        <input
                          type="text"
                          value={legalName}
                          onChange={(e) => setLegalName(e.target.value)}
                          className="input-field"
                          style={{
                            width: '100%',
                            padding: '12px 16px',
                            borderRadius: '8px',
                            fontSize: '14px',
                            background: 'rgba(10, 14, 26, 0.8)',
                            color: 'white'
                          }}
                          placeholder="Acme Corporation Ltd."
                          required
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px' }}>
                          Business Registration Number *
                        </label>
                        <input
                          type="text"
                          value={businessNumber}
                          onChange={(e) => setBusinessNumber(e.target.value)}
                          className="input-field"
                          style={{
                            width: '100%',
                            padding: '12px 16px',
                            borderRadius: '8px',
                            fontSize: '14px',
                            background: 'rgba(10, 14, 26, 0.8)',
                            color: 'white'
                          }}
                          placeholder="12345678"
                          required
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px' }}>
                          Business Email *
                        </label>
                        <input
                          type="email"
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          className="input-field"
                          style={{
                            width: '100%',
                            padding: '12px 16px',
                            borderRadius: '8px',
                            fontSize: '14px',
                            background: 'rgba(10, 14, 26, 0.8)',
                            color: 'white'
                          }}
                          placeholder="business@example.com"
                          required
                        />
                      </div>
                    </div>
                  </div>

                  {/* Payment Preferences */}
                  <div style={{ paddingTop: '24px', borderTop: '1px solid rgba(156, 163, 175, 0.2)' }}>
                    <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="token-icon" style={{ width: '28px', height: '28px', fontSize: '14px' }}>2</span>
                      Accepted Currencies
                    </h3>

                    <div style={{ marginBottom: '20px' }}>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '12px' }}>
                        Select currencies you accept *
                      </label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                        {SUPPORTED_CURRENCIES.map((currency) => (
                          <button
                            key={currency.address}
                            type="button"
                            onClick={() => toggleCurrency(currency.address)}
                            className="glass-card"
                            style={{
                              padding: '16px',
                              borderRadius: '12px',
                              border: acceptedCurrencies.includes(currency.address)
                                ? '2px solid #e8e4d9'
                                : '1px solid rgba(0, 212, 255, 0.1)',
                              background: acceptedCurrencies.includes(currency.address)
                                ? 'rgba(0, 212, 255, 0.1)'
                                : 'rgba(19, 24, 35, 0.6)',
                              cursor: 'pointer',
                              transition: 'all 0.3s ease',
                              textAlign: 'center'
                            }}
                          >
                            <div style={{ fontSize: '32px', marginBottom: '8px' }}>
                              {currency.icon}
                            </div>
                            <div style={{
                              fontSize: '14px',
                              fontWeight: 'bold',
                              color: acceptedCurrencies.includes(currency.address) ? '#e8e4d9' : 'white',
                              marginBottom: '4px'
                            }}>
                              {currency.displayName}
                            </div>
                            <div style={{ fontSize: '11px', color: '#6b7280', lineHeight: '1.3' }}>
                              {currency.description}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Submit Button */}
                  <div style={{ paddingTop: '24px', borderTop: '1px solid rgba(156, 163, 175, 0.2)' }}>
                    <button
                      type="submit"
                      disabled={isLoading || acceptedCurrencies.length === 0}
                      className="btn-primary"
                      style={{
                        width: '100%',
                        padding: '16px',
                        borderRadius: '12px',
                        fontWeight: 'bold',
                        fontSize: '16px',
                        border: 'none',
                        cursor: 'pointer',
                        opacity: (isLoading || acceptedCurrencies.length === 0) ? 0.5 : 1,
                        color: 'white'
                      }}
                    >
                      {isLoading ? (
                        <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px' }}>
                          <span className="animate-pulse-slow">⏳</span>
                          {isExistingUser ? 'Completing Registration...' : 'Processing Registration...'}
                        </span>
                      ) : isExistingUser ? (
                        'Complete Registration'
                      ) : (
                        'Register Business'
                      )}
                    </button>
                  </div>
                </div>
              )}
            </form>
          )}

          {/* Already Registered */}
          {isRegistered && !registrationSuccess && payeeDetails && (
            <>
              {/* Wallet Info Bar for Registered Users */}
              {address && (
                <div style={{
                  padding: '16px',
                  borderRadius: '12px',
                  background: 'rgba(0, 212, 255, 0.1)',
                  border: '1px solid rgba(0, 212, 255, 0.3)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '16px'
                }}>
                  <div>
                    <div style={{ fontSize: '11px', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '4px' }}>
                      Connected Wallet
                    </div>
                    <div style={{ fontSize: '14px', fontWeight: '600', color: '#e8e4d9', fontFamily: 'monospace' }}>
                      {address.slice(0, 6)}...{address.slice(-4)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={disconnect}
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
              )}

              <div className="glass-card" style={{
                padding: '32px',
                borderRadius: '16px'
              }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '64px', marginBottom: '16px' }}>
                    {isVerified ? '✅' : '⏳'}
                  </div>
                  <h3 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '8px' }}>
                    {isVerified ? 'Business Verified' : 'Awaiting Verification'}
                  </h3>
                  <p style={{ color: 'rgba(232, 228, 217, 0.7)', marginBottom: '24px', fontSize: '14px' }}>
                    {isVerified
                      ? 'Your business account is verified and ready to accept payments.'
                      : 'Your registration is pending admin verification. You will be notified once approved.'
                    }
                  </p>
                  <Link
                    href="/payee/dashboard"
                    className="btn-primary"
                    style={{
                      display: 'inline-block',
                      padding: '12px 24px',
                      borderRadius: '8px',
                      fontWeight: '600',
                      textDecoration: 'none',
                      border: 'none',
                      color: 'white'
                    }}
                  >
                    Go to Dashboard
                  </Link>
                </div>
              </div>
            </>
          )}

          {/* Status Message */}
          {status && !registrationSuccess && (
            <div className="glass-card slide-in" style={{
              marginTop: '16px',
              padding: '16px',
              borderRadius: '12px',
              border: status.includes('✅') || status.includes('successful')
                ? '1px solid rgba(0, 255, 136, 0.3)'
                : status.includes('❌') || status.includes('failed')
                ? '1px solid rgba(255, 68, 68, 0.3)'
                : '1px solid rgba(232, 228, 217, 0.3)',
              background: status.includes('✅') || status.includes('successful')
                ? 'rgba(0, 255, 136, 0.05)'
                : status.includes('❌') || status.includes('failed')
                ? 'rgba(255, 68, 68, 0.05)'
                : 'rgba(6, 182, 212, 0.05)'
            }}>
              <p style={{
                fontSize: '14px',
                color: status.includes('✅') || status.includes('successful')
                  ? '#00ff88'
                  : status.includes('❌') || status.includes('failed')
                  ? '#ff4444'
                  : '#e8e4d9'
              }}>
                {status}
              </p>
              {showNetworkError && walletError?.includes('Wrong Network') && (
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
