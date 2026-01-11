'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { parseUnits } from 'ethers';
import { useWallet, NETWORK_NAME } from '@/contexts/WalletContext';
import { registerPayer } from '@/lib/web3-directdebit';
import WalletSelectorModal from '@/components/WalletSelectorModal';
import { registerPayerID, getPayerByAddress } from '@/lib/id-system';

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
    recommended: true,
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

export default function RegisterPayer() {
  const { address, provider, connect, connectSpecific, disconnect, switchNetwork, showWalletSelector, setShowWalletSelector, error: walletError } = useWallet();
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [showNetworkError, setShowNetworkError] = useState(false);
  const [registrationSuccess, setRegistrationSuccess] = useState(false);
  const [showDisconnectMenu, setShowDisconnectMenu] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredCurrencies, setPreferredCurrencies] = useState<string[]>([]);
  const [generatedPayerId, setGeneratedPayerId] = useState<string | null>(null);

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

  // Check if wallet is already registered
  useEffect(() => {
    if (address) {
      const existingPayer = getPayerByAddress(address);
      if (existingPayer) {
        setName(existingPayer.name);
        setEmail(existingPayer.email);
        setRegistrationSuccess(true);
        setGeneratedPayerId(existingPayer.payerId);
        setStatus(`✅ Already registered as ${existingPayer.payerId}`);
      }
    }
  }, [address]);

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

    if (!name.trim() || !email.trim() || !phone.trim()) {
      setStatus('Please fill in all required fields');
      return;
    }

    if (preferredCurrencies.length === 0) {
      setStatus('Please select at least one preferred currency');
      return;
    }

    setIsLoading(true);
    setStatus('Submitting registration to blockchain...');

    try {
      const signer = await provider.getSigner();
      // Set a high default limit - actual limits are enforced at mandate level
      const maxLimit = parseUnits('1000000', 8); // $1M default cap

      await registerPayer(signer, {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        preferredCurrencies,
        maxSpendingLimit: maxLimit,
      });

      // Register in ID system
      const payerID = registerPayerID({
        address: address,
        name: name.trim(),
        email: email.trim(),
      });

      setGeneratedPayerId(payerID.payerId);
      setStatus(`✅ Registration successful! Your Payer ID: ${payerID.payerId}`);
      setRegistrationSuccess(true);

      // Don't clear form - keep for reference
      // setName('');
      // setEmail('');
      // setPhone('');
      // setPreferredCurrencies([]);
    } catch (err: any) {
      console.error('Registration error:', err);
      if (err.message?.includes('user rejected') || err.code === 'ACTION_REJECTED') {
        setStatus('❌ Transaction cancelled by user');
      } else if (err.message?.includes('already registered')) {
        setStatus('⚠️ This wallet is already registered as a payer');
      } else {
        setStatus(`❌ Registration failed: ${err.message || 'Unknown error'}`);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const toggleCurrency = (currencyAddress: string) => {
    setPreferredCurrencies(prev =>
      prev.includes(currencyAddress)
        ? prev.filter(addr => addr !== currencyAddress)
        : [...prev, currencyAddress]
    );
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
            <div>
              <div style={{
                fontSize: '20px',
                fontWeight: 'bold',
                background: 'linear-gradient(90deg, #06b6d4 0%, #3b82f6 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text'
              }}>
                Payer Registration
              </div>
            </div>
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
                <span style={{ color: '#9ca3af' }}>{NETWORK_NAME}</span>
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
                      <div style={{ fontSize: '12px', color: '#9ca3af' }}>
                        Disconnect from app only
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
              <span style={{ fontSize: '20px' }}>👤</span>
              <span style={{ color: '#9ca3af', fontSize: '14px', fontWeight: '500' }}>
                Payer Account
              </span>
            </div>

            <h1 style={{ fontSize: '36px', fontWeight: 'bold', marginBottom: '12px' }}>
              Register as a Payer
            </h1>
            <p style={{ color: '#9ca3af', fontSize: '16px' }}>
              Set up your account to authorize recurring crypto payments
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
                  <h3 style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '12px', color: '#00ff88' }}>
                    Registration Successful!
                  </h3>

                  {/* Payer ID Badge */}
                  {generatedPayerId && (
                    <div style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '12px 20px',
                      background: 'rgba(6, 182, 212, 0.15)',
                      border: '1px solid rgba(6, 182, 212, 0.3)',
                      borderRadius: '8px',
                      marginBottom: '16px'
                    }}>
                      <span style={{ fontSize: '14px', color: '#9ca3af' }}>Your Payer ID:</span>
                      <span style={{
                        fontFamily: 'monospace',
                        fontSize: '18px',
                        fontWeight: 'bold',
                        color: '#00d4ff',
                        letterSpacing: '1px'
                      }}>
                        {generatedPayerId}
                      </span>
                    </div>
                  )}

                  <p style={{ color: '#9ca3af', marginBottom: '8px', fontSize: '14px' }}>
                    Your registration has been submitted to the blockchain and is pending admin verification.
                  </p>
                  <p style={{ color: '#6b7280', marginBottom: '16px', fontSize: '13px' }}>
                    💡 Save your Payer ID for reference when creating mandates or contacting support.
                  </p>

                  <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                    <Link
                      href="/payer/dashboard"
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
                    <button
                      onClick={() => {
                        const data = `Payer ID: ${generatedPayerId}\nWallet: ${address}\nName: ${name}\nEmail: ${email}`;
                        navigator.clipboard.writeText(data);
                        alert('Registration details copied to clipboard!');
                      }}
                      className="glass-card"
                      style={{
                        padding: '12px 24px',
                        borderRadius: '8px',
                        fontWeight: '600',
                        border: '1px solid rgba(6, 182, 212, 0.3)',
                        color: '#00d4ff',
                        cursor: 'pointer',
                        background: 'transparent'
                      }}
                    >
                      📋 Copy Details
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Registration Form */}
          {!registrationSuccess && (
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
                  <p style={{ color: '#9ca3af', marginBottom: '24px', fontSize: '14px' }}>
                    Connect your Web3 wallet to begin registration
                  </p>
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
                      color: 'white'
                    }}
                  >
                    Connect Wallet
                  </button>
                </div>
              )}

              {/* Form Fields */}
              {address && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
                  {/* Personal Information */}
                  <div>
                    <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="token-icon" style={{ width: '28px', height: '28px', fontSize: '14px' }}>1</span>
                      Personal Information
                    </h3>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#9ca3af', marginBottom: '8px' }}>
                          Full Name *
                        </label>
                        <input
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className="input-field"
                          style={{
                            width: '100%',
                            padding: '12px 16px',
                            borderRadius: '8px',
                            fontSize: '14px',
                            background: 'rgba(10, 14, 26, 0.8)',
                            color: 'white'
                          }}
                          placeholder="John Doe"
                          required
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#9ca3af', marginBottom: '8px' }}>
                          Email Address *
                        </label>
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="input-field"
                          style={{
                            width: '100%',
                            padding: '12px 16px',
                            borderRadius: '8px',
                            fontSize: '14px',
                            background: 'rgba(10, 14, 26, 0.8)',
                            color: 'white'
                          }}
                          placeholder="john@example.com"
                          required
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#9ca3af', marginBottom: '8px' }}>
                          Phone Number *
                        </label>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="input-field"
                          style={{
                            width: '100%',
                            padding: '12px 16px',
                            borderRadius: '8px',
                            fontSize: '14px',
                            background: 'rgba(10, 14, 26, 0.8)',
                            color: 'white'
                          }}
                          placeholder="+1 (555) 000-0000"
                          required
                        />
                      </div>
                    </div>
                  </div>

                  {/* Payment Preferences */}
                  <div style={{ paddingTop: '24px', borderTop: '1px solid rgba(156, 163, 175, 0.2)' }}>
                    <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="token-icon" style={{ width: '28px', height: '28px', fontSize: '14px' }}>2</span>
                      Payment Preferences
                    </h3>

                    <div style={{ marginBottom: '20px' }}>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#9ca3af', marginBottom: '12px' }}>
                        Preferred Currencies *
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
                              border: preferredCurrencies.includes(currency.address)
                                ? '2px solid #00d4ff'
                                : '1px solid rgba(0, 212, 255, 0.1)',
                              background: preferredCurrencies.includes(currency.address)
                                ? 'rgba(0, 212, 255, 0.1)'
                                : 'rgba(19, 24, 35, 0.6)',
                              cursor: 'pointer',
                              transition: 'all 0.3s ease',
                              textAlign: 'center'
                            }}
                          >
                            <div style={{ fontSize: '28px', marginBottom: '8px' }}>
                              {currency.icon}
                            </div>
                            <div style={{
                              fontSize: '18px',
                              fontWeight: 'bold',
                              marginBottom: '4px',
                              color: preferredCurrencies.includes(currency.address) ? '#00d4ff' : 'white'
                            }}>
                              {currency.displayName}
                            </div>
                            <div style={{ fontSize: '11px', color: '#9ca3af' }}>{currency.name}</div>
                          </button>
                        ))}
                      </div>
                      <p style={{ fontSize: '12px', color: '#6b7280', marginTop: '8px' }}>
                        💡 Select the cryptocurrencies you're willing to use for payments. Spending limits will be set per mandate.
                      </p>
                    </div>
                  </div>

                  {/* Submit Button */}
                  <div style={{ paddingTop: '24px', borderTop: '1px solid rgba(156, 163, 175, 0.2)' }}>
                    <button
                      type="submit"
                      disabled={isLoading || preferredCurrencies.length === 0}
                      className="btn-primary"
                      style={{
                        width: '100%',
                        padding: '16px',
                        borderRadius: '12px',
                        fontWeight: 'bold',
                        fontSize: '16px',
                        border: 'none',
                        cursor: 'pointer',
                        opacity: (isLoading || preferredCurrencies.length === 0) ? 0.5 : 1,
                        color: 'white'
                      }}
                    >
                      {isLoading ? (
                        <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px' }}>
                          <span className="animate-pulse-slow">⏳</span>
                          Processing Registration...
                        </span>
                      ) : (
                        'Register as Payer'
                      )}
                    </button>
                  </div>
                </div>
              )}
            </form>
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
                : '1px solid rgba(6, 182, 212, 0.3)',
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
                  : '#00d4ff'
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
