'use client';

import { useState } from 'react';
import Link from 'next/link';
import { parseUnits } from 'ethers';
import { useWallet, NETWORK_NAME } from '@/contexts/WalletContext';
import { registerPayer } from '@/lib/web3-directdebit';

const SUPPORTED_CURRENCIES = [
  {
    name: 'USDT',
    symbol: 'USDT',
    address: '0xFc0836ed63e7Fd7418EE622B172B62B827953e57',
    decimals: 6,
  },
  {
    name: 'USDC',
    symbol: 'USDC',
    address: '0x5eD2289f28B19220Da80c586eD2E8604c7838118',
    decimals: 6,
  },
  {
    name: 'DAI',
    symbol: 'DAI',
    address: '0xA62a9E188892ED835EFC60344Eefe90ef9c50823',
    decimals: 18,
  },
];

export default function RegisterPayer() {
  const { address, provider, connect, switchNetwork, error: walletError } = useWallet();
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [showNetworkError, setShowNetworkError] = useState(false);
  const [registrationSuccess, setRegistrationSuccess] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredCurrencies, setPreferredCurrencies] = useState<string[]>([]);
  const [maxSpendingLimit, setMaxSpendingLimit] = useState('10000');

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
      const maxLimit = parseUnits(maxSpendingLimit, 8);

      await registerPayer(signer, {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        preferredCurrencies,
        maxSpendingLimit: maxLimit,
      });

      setStatus('✅ Registration successful! Your account is now pending admin verification.');
      setRegistrationSuccess(true);

      setName('');
      setEmail('');
      setPhone('');
      setPreferredCurrencies([]);
      setMaxSpendingLimit('10000');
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
            <div className="glass-card" style={{
              padding: '8px 16px',
              borderRadius: '8px',
              fontFamily: 'monospace',
              fontSize: '14px'
            }}>
              {address.slice(0, 6)}...{address.slice(-4)}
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
                  <h3 style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '8px', color: '#00ff88' }}>
                    Registration Submitted!
                  </h3>
                  <p style={{ color: '#9ca3af', marginBottom: '16px', fontSize: '14px' }}>
                    Your payer registration has been submitted to the blockchain and is now pending admin verification.
                    You'll be notified once your account is approved.
                  </p>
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
                            <div style={{
                              fontSize: '20px',
                              fontWeight: 'bold',
                              marginBottom: '4px',
                              color: preferredCurrencies.includes(currency.address) ? '#00d4ff' : 'white'
                            }}>
                              {currency.symbol}
                            </div>
                            <div style={{ fontSize: '11px', color: '#9ca3af' }}>{currency.name}</div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#9ca3af', marginBottom: '8px' }}>
                        Maximum Spending Limit (USD)
                      </label>
                      <div style={{ position: 'relative' }}>
                        <span style={{
                          position: 'absolute',
                          left: '16px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          color: '#9ca3af',
                          fontWeight: '600'
                        }}>
                          $
                        </span>
                        <input
                          type="number"
                          value={maxSpendingLimit}
                          onChange={(e) => setMaxSpendingLimit(e.target.value)}
                          className="input-field"
                          style={{
                            width: '100%',
                            paddingLeft: '36px',
                            paddingRight: '16px',
                            paddingTop: '12px',
                            paddingBottom: '12px',
                            borderRadius: '8px',
                            fontSize: '14px',
                            background: 'rgba(10, 14, 26, 0.8)',
                            color: 'white'
                          }}
                          placeholder="10000"
                          min="0"
                        />
                      </div>
                      <p style={{ fontSize: '11px', color: '#6b7280', marginTop: '6px' }}>
                        Maximum amount you can authorize for recurring payments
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
    </div>
  );
}
