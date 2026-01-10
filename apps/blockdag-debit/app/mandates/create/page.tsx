'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useWallet, NETWORK_NAME } from '@/contexts/WalletContext';
import {
  createMandate,
  TransactionType,
  MandateType,
  PeriodType,
  isVerifiedPayee,
  getPayeeDetails,
} from '@/lib/web3-directdebit';
import { getPayeeByAddress, getPayerByAddress, registerMandateID } from '@/lib/id-system';
import WalletSelectorModal from '@/components/WalletSelectorModal';

// Base Sepolia test tokens
const SUPPORTED_CURRENCIES = [
  {
    displayName: 'USD Coin',
    symbol: 'USDC',
    address: '0x6F74A75dffc02BaafbDcEDeF4508F2931d0608BE',
    decimals: 6,
    icon: '💵',
  },
  {
    displayName: 'Tether',
    symbol: 'USDT',
    address: '0x0000000000000000000000000000000000000001', // TODO: Deploy
    decimals: 6,
    icon: '💵',
  },
];

const BASE_CURRENCIES = ['USD', 'EUR', 'GBP'];

export default function CreateMandate() {
  const { address, provider, connect, connectSpecific, disconnect, switchNetwork, showWalletSelector, setShowWalletSelector, error: walletError } = useWallet();
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [showNetworkError, setShowNetworkError] = useState(false);

  // Form fields
  const [payer, setPayer] = useState('');
  const [mandateType, setMandateType] = useState<MandateType>(MandateType.RECURRING);
  const [baseCurrency, setBaseCurrency] = useState('USD');
  const [allowedCurrencies, setAllowedCurrencies] = useState<string[]>([]);
  const [collectionAmount, setCollectionAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Recurring schedule fields
  const [paymentDay, setPaymentDay] = useState('1');
  const [periodUnit, setPeriodUnit] = useState('1');
  const [periodType, setPeriodType] = useState<PeriodType>(PeriodType.MONTH);
  const [dayOfWeek, setDayOfWeek] = useState('1'); // 0=Sunday, 1=Monday, etc.
  const [firstCollectionDate, setFirstCollectionDate] = useState('');

  // Optional fields
  const [mandateReference, setMandateReference] = useState('');
  const [creditorSchemeId, setCreditorSchemeId] = useState('');

  // Payee verification status
  const [isPayeeVerified, setIsPayeeVerified] = useState(false);
  const [payeeInfo, setPayeeInfo] = useState<any>(null);

  // IDs
  const [payeeId, setPayeeId] = useState<string | null>(null);
  const [payerId, setPayerId] = useState<string | null>(null);
  const [payerLookupError, setPayerLookupError] = useState<string>('');

  // Success state
  const [createdMandateAddress, setCreatedMandateAddress] = useState<string | null>(null);

  useEffect(() => {
    // Generate unique mandate reference
    const ref = `MNDT-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
    setMandateReference(ref);

    // Set default start date to tomorrow
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    setStartDate(tomorrow.toISOString().split('T')[0]);
    setFirstCollectionDate(tomorrow.toISOString().split('T')[0]);

    // Set default end date to 1 year from now
    const nextYear = new Date();
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    setEndDate(nextYear.toISOString().split('T')[0]);
  }, []);

  useEffect(() => {
    if (address && provider) {
      checkPayeeStatus();
      // Fetch payee ID (the logged-in business)
      const payee = getPayeeByAddress(address);
      setPayeeId(payee?.payeeId || null);
    }
  }, [address, provider]);

  // Fetch payer ID when payer address changes
  useEffect(() => {
    if (!payer) {
      setPayerId(null);
      setPayerLookupError('');
      return;
    }

    // Validate ethereum address format
    if (!payer.match(/^0x[a-fA-F0-9]{40}$/)) {
      setPayerId(null);
      setPayerLookupError('');
      return;
    }

    // Look up payer ID
    const payerData = getPayerByAddress(payer);
    if (payerData) {
      setPayerId(payerData.payerId);
      setPayerLookupError('');
    } else {
      setPayerId(null);
      setPayerLookupError('⚠️ Customer not registered yet. They can still use this mandate after registering.');
    }
  }, [payer]);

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

  const checkPayeeStatus = async () => {
    if (!address || !provider) return;

    try {
      const verified = await isVerifiedPayee(provider, address);
      setIsPayeeVerified(verified);

      if (verified) {
        const details = await getPayeeDetails(provider, address);
        setPayeeInfo(details);
      }
    } catch (err) {
      console.error('Error checking payee status:', err);
    }
  };

  const handleConnect = async () => {
    setStatus('');
    setShowNetworkError(false);
    try {
      await connect();
    } catch (err) {
      // Error handled by context
    }
  };

  const handleSwitchNetwork = async () => {
    try {
      setShowNetworkError(false);
      await switchNetwork();
    } catch (err) {
      // Error handled by context
    }
  };

  const toggleCurrency = (currencyAddress: string) => {
    setAllowedCurrencies(prev =>
      prev.includes(currencyAddress)
        ? prev.filter(addr => addr !== currencyAddress)
        : [...prev, currencyAddress]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!provider || !address) {
      setStatus('Please connect your wallet first');
      return;
    }

    if (!isPayeeVerified) {
      setStatus('❌ You must be a verified payee to create mandates. Please register and get verified first.');
      return;
    }

    if (allowedCurrencies.length === 0) {
      setStatus('Please select at least one accepted currency');
      return;
    }

    setIsLoading(true);
    setStatus('Creating mandate...');

    try {
      const signer = await provider.getSigner();

      // Determine the payment day based on period type
      let effectivePaymentDay = 1;
      let effectiveFirstPaymentDate = undefined;

      if (periodType === PeriodType.MONTH) {
        // Monthly: use day of month
        effectivePaymentDay = parseInt(paymentDay);
      } else if (periodType === PeriodType.WEEK) {
        // Weekly: use day of week (0-6)
        effectivePaymentDay = parseInt(dayOfWeek);
      } else if (periodType === PeriodType.DAY || periodType === PeriodType.YEAR) {
        // Daily or Yearly: use first collection date
        effectiveFirstPaymentDate = new Date(firstCollectionDate);
        effectivePaymentDay = effectiveFirstPaymentDate.getDate(); // Use day for compatibility
      }

      const mandateData = {
        payee: payer, // Payee address (the business receiving payments)
        mandateType: mandateType,
        baseCurrency: baseCurrency,
        allowedCurrencies: allowedCurrencies,
        collectionAmount: collectionAmount,
        maxAmount: maxAmount || collectionAmount, // Use collection amount as max if not specified
        startDate: new Date(startDate),
        endDate: endDate ? new Date(endDate) : null,
        paymentDay: effectivePaymentDay,
        periodUnit: parseInt(periodUnit),
        periodType: periodType,
        firstPaymentDate: effectiveFirstPaymentDate, // Optional - used for DAY and YEAR periods
        firstPaymentAmount: undefined, // Optional
        onceOffPaymentDate: undefined, // Optional
        txType: TransactionType.TT1,
        creditorSchemeId: creditorSchemeId || payeeInfo?.creditorSchemeId || '',
        mandateReference: mandateReference,
        mac: ''
      };

      const { receipt, mandateAddress } = await createMandate(signer, mandateData);

      // Register mandate with ID system
      if (mandateAddress) {
        try {
          registerMandateID({
            mandateAddress,
            mandateReference,
            payerAddress: payer,
            payeeAddress: address,
          });
          console.log('✅ Mandate registered in ID system');
        } catch (err) {
          console.error('Failed to register mandate in ID system:', err);
          // Non-critical error, continue
        }
      }

      setStatus('✅ Mandate created successfully!');
      setCreatedMandateAddress(mandateAddress || 'Check transaction receipt');

      // Reset form
      setPayer('');
      setCollectionAmount('');
      setMaxAmount('');
      setAllowedCurrencies([]);

    } catch (err: any) {
      console.error('Mandate creation error:', err);
      if (err.message?.includes('user rejected') || err.code === 'ACTION_REJECTED') {
        setStatus('❌ Transaction cancelled by user');
      } else {
        setStatus(`❌ Mandate creation failed: ${err.message || 'Unknown error'}`);
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Wallet not connected
  if (!address) {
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
            top: '-50%',
            right: '-20%',
            width: '800px',
            height: '800px',
            background: 'radial-gradient(circle, rgba(6,182,212,0.15) 0%, transparent 70%)',
            borderRadius: '50%',
            filter: 'blur(60px)'
          }} />
          <div style={{
            position: 'absolute',
            bottom: '-30%',
            left: '-10%',
            width: '600px',
            height: '600px',
            background: 'radial-gradient(circle, rgba(59,130,246,0.15) 0%, transparent 70%)',
            borderRadius: '50%',
            filter: 'blur(60px)'
          }} />
        </div>

        {/* Content */}
        <main style={{ position: 'relative', zIndex: 1, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
          <div className="glass-card" style={{ padding: '48px', borderRadius: '24px', maxWidth: '400px', textAlign: 'center' }}>
            <div style={{ fontSize: '64px', marginBottom: '24px' }}>🔐</div>
            <h1 style={{ fontSize: '28px', fontWeight: 'bold', marginBottom: '12px' }}>
              Connect Your Wallet
            </h1>
            <p style={{ color: '#9ca3af', marginBottom: '32px', fontSize: '14px' }}>
              Connect your wallet to create a recurring payment mandate
            </p>
            <button
              onClick={handleConnect}
              className="btn-primary"
              style={{
                width: '100%',
                padding: '14px',
                borderRadius: '12px',
                fontWeight: '600',
                fontSize: '16px',
                border: 'none',
                cursor: 'pointer',
                color: 'white'
              }}
            >
              Connect Wallet
            </button>
          </div>
        </main>
      </div>
    );
  }

  // Not verified payee
  if (!isPayeeVerified) {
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
            top: '-50%',
            right: '-20%',
            width: '800px',
            height: '800px',
            background: 'radial-gradient(circle, rgba(6,182,212,0.15) 0%, transparent 70%)',
            borderRadius: '50%',
            filter: 'blur(60px)'
          }} />
        </div>

        {/* Content */}
        <main style={{ position: 'relative', zIndex: 1, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
          <div className="glass-card" style={{ padding: '48px', borderRadius: '24px', maxWidth: '500px', textAlign: 'center' }}>
            <div style={{ fontSize: '64px', marginBottom: '24px' }}>⚠️</div>
            <h1 style={{ fontSize: '28px', fontWeight: 'bold', marginBottom: '12px' }}>
              Verification Required
            </h1>
            <p style={{ color: '#9ca3af', marginBottom: '32px', fontSize: '14px', lineHeight: '1.6' }}>
              Only verified businesses can create payment mandates.
              Please register as a payee and get verified first.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <Link
                href="/payee/register"
                className="btn-primary"
                style={{
                  padding: '14px',
                  borderRadius: '12px',
                  fontWeight: '600',
                  fontSize: '16px',
                  textDecoration: 'none',
                  border: 'none',
                  color: 'white',
                  textAlign: 'center'
                }}
              >
                Register as Business
              </Link>
              <button
                onClick={disconnect}
                style={{
                  padding: '14px',
                  borderRadius: '12px',
                  fontWeight: '500',
                  fontSize: '14px',
                  background: 'rgba(255, 68, 68, 0.1)',
                  border: '1px solid rgba(255, 68, 68, 0.3)',
                  color: '#ff4444',
                  cursor: 'pointer'
                }}
              >
                Disconnect Wallet
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // Success state
  if (createdMandateAddress) {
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
            top: '-50%',
            right: '-20%',
            width: '800px',
            height: '800px',
            background: 'radial-gradient(circle, rgba(0,255,136,0.15) 0%, transparent 70%)',
            borderRadius: '50%',
            filter: 'blur(60px)'
          }} />
        </div>

        {/* Content */}
        <main style={{ position: 'relative', zIndex: 1, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
          <div className="glass-card slide-in" style={{ padding: '48px', borderRadius: '24px', maxWidth: '600px', textAlign: 'center' }}>
            <div style={{ fontSize: '64px', marginBottom: '24px' }}>✅</div>
            <h1 style={{ fontSize: '28px', fontWeight: 'bold', marginBottom: '12px', color: '#00ff88' }}>
              Mandate Created!
            </h1>
            <p style={{ color: '#9ca3af', marginBottom: '24px', fontSize: '14px' }}>
              Your recurring payment mandate has been created successfully.
            </p>

            <div className="glass-card" style={{
              padding: '16px',
              borderRadius: '12px',
              marginBottom: '32px',
              textAlign: 'left',
              background: 'rgba(0, 212, 255, 0.05)',
              border: '1px solid rgba(0, 212, 255, 0.2)'
            }}>
              <div style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '8px' }}>
                Mandate Address
              </div>
              <div style={{
                fontFamily: 'monospace',
                fontSize: '14px',
                color: '#00d4ff',
                wordBreak: 'break-all'
              }}>
                {createdMandateAddress}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <Link
                href="/payee/dashboard"
                className="btn-primary"
                style={{
                  padding: '14px',
                  borderRadius: '12px',
                  fontWeight: '600',
                  fontSize: '16px',
                  textDecoration: 'none',
                  border: 'none',
                  color: 'white',
                  textAlign: 'center'
                }}
              >
                Go to Dashboard
              </Link>
              <button
                onClick={() => setCreatedMandateAddress(null)}
                className="glass-card"
                style={{
                  padding: '14px',
                  borderRadius: '12px',
                  fontWeight: '500',
                  fontSize: '14px',
                  border: '1px solid rgba(6, 182, 212, 0.3)',
                  cursor: 'pointer',
                  color: 'white'
                }}
              >
                Create Another Mandate
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // Main form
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
          top: '-50%',
          right: '-20%',
          width: '800px',
          height: '800px',
          background: 'radial-gradient(circle, rgba(6,182,212,0.15) 0%, transparent 70%)',
          borderRadius: '50%',
          filter: 'blur(60px)'
        }} />
        <div style={{
          position: 'absolute',
          bottom: '-30%',
          left: '-10%',
          width: '600px',
          height: '600px',
          background: 'radial-gradient(circle, rgba(59,130,246,0.15) 0%, transparent 70%)',
          borderRadius: '50%',
          filter: 'blur(60px)'
        }} />
      </div>

      {/* Navigation */}
      <nav style={{
        position: 'relative',
        zIndex: 2,
        padding: '20px 24px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        maxWidth: '1280px',
        margin: '0 auto'
      }}>
        <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: '12px', textDecoration: 'none' }}>
          <div className="token-icon" style={{
            width: '36px',
            height: '36px',
            fontSize: '18px',
            color: 'white'
          }}>
            DD
          </div>
          <h1 style={{
            fontSize: '20px',
            fontWeight: 'bold',
            background: 'linear-gradient(90deg, #06b6d4 0%, #3b82f6 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text'
          }}>
            Create Mandate
          </h1>
        </Link>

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
          >
            Disconnect
          </button>
        </div>
      </nav>

      {/* Main Content */}
      <main style={{ position: 'relative', zIndex: 1, maxWidth: '800px', margin: '0 auto', padding: '24px' }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '48px' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '8px 16px', borderRadius: '20px', background: 'rgba(0, 212, 255, 0.1)', border: '1px solid rgba(0, 212, 255, 0.3)', marginBottom: '16px' }}>
            <span style={{ fontSize: '20px' }}>📝</span>
            <span style={{ color: '#00d4ff', fontSize: '14px', fontWeight: '500' }}>
              Recurring Payment
            </span>
          </div>

          <h1 style={{ fontSize: '36px', fontWeight: 'bold', marginBottom: '12px' }}>
            Create New Mandate
          </h1>
          <p style={{ color: '#9ca3af', fontSize: '16px' }}>
            Set up a recurring payment mandate for your customer
          </p>
        </div>

        {/* Status Messages */}
        {(status || walletError) && (
          <div className="glass-card slide-in" style={{
            padding: '16px',
            borderRadius: '12px',
            marginBottom: '24px',
            border: status.includes('❌') || walletError
              ? '1px solid rgba(255, 68, 68, 0.3)'
              : status.includes('✅')
              ? '1px solid rgba(0, 255, 136, 0.3)'
              : '1px solid rgba(6, 182, 212, 0.3)',
            background: status.includes('❌') || walletError
              ? 'rgba(255, 68, 68, 0.05)'
              : status.includes('✅')
              ? 'rgba(0, 255, 136, 0.05)'
              : 'rgba(6, 182, 212, 0.05)'
          }}>
            <p style={{
              fontSize: '14px',
              color: status.includes('❌') || walletError ? '#ff4444' : status.includes('✅') ? '#00ff88' : '#00d4ff'
            }}>
              {walletError || status}
            </p>
            {showNetworkError && (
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

        {/* Form */}
        <form onSubmit={handleSubmit} className="glass-card" style={{
          padding: '32px',
          borderRadius: '16px'
        }}>
          {/* Section 1: Parties */}
          <div style={{ marginBottom: '32px' }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="token-icon" style={{ width: '28px', height: '28px', fontSize: '14px' }}>1</span>
              Payment Parties
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#9ca3af', marginBottom: '8px' }}>
                  Payee (Business) *
                </label>
                <input
                  type="text"
                  value={address}
                  disabled
                  className="input-field"
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: '8px',
                    fontSize: '14px',
                    background: 'rgba(10, 14, 26, 0.8)',
                    color: '#9ca3af',
                    fontFamily: 'monospace'
                  }}
                />
                {payeeId && (
                  <div style={{
                    marginTop: '8px',
                    padding: '8px 12px',
                    background: 'rgba(0, 212, 255, 0.1)',
                    border: '1px solid rgba(0, 212, 255, 0.3)',
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}>
                    <span style={{ fontSize: '11px', color: '#9ca3af' }}>Business ID:</span>
                    <span style={{
                      fontFamily: 'monospace',
                      fontSize: '14px',
                      fontWeight: 'bold',
                      color: '#00d4ff',
                      letterSpacing: '0.5px'
                    }}>
                      {payeeId}
                    </span>
                  </div>
                )}
                <div style={{ fontSize: '11px', color: '#6b7280', marginTop: '4px' }}>
                  Your wallet address (auto-filled)
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#9ca3af', marginBottom: '8px' }}>
                  Payer (Customer) Wallet Address *
                </label>
                <input
                  type="text"
                  value={payer}
                  onChange={(e) => setPayer(e.target.value)}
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
                {payerId && (
                  <div style={{
                    marginTop: '8px',
                    padding: '8px 12px',
                    background: 'rgba(0, 255, 136, 0.1)',
                    border: '1px solid rgba(0, 255, 136, 0.3)',
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}>
                    <span style={{ fontSize: '11px', color: '#9ca3af' }}>Customer ID:</span>
                    <span style={{
                      fontFamily: 'monospace',
                      fontSize: '14px',
                      fontWeight: 'bold',
                      color: '#00ff88',
                      letterSpacing: '0.5px'
                    }}>
                      {payerId}
                    </span>
                  </div>
                )}
                {payerLookupError && (
                  <div style={{
                    marginTop: '8px',
                    padding: '8px 12px',
                    background: 'rgba(255, 152, 0, 0.1)',
                    border: '1px solid rgba(255, 152, 0, 0.3)',
                    borderRadius: '8px',
                    fontSize: '11px',
                    color: '#ffb74d'
                  }}>
                    {payerLookupError}
                  </div>
                )}
                <div style={{ fontSize: '11px', color: '#6b7280', marginTop: '4px' }}>
                  Customer's wallet address
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Payment Details */}
          <div style={{ marginBottom: '32px', paddingTop: '24px', borderTop: '1px solid rgba(156, 163, 175, 0.2)' }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="token-icon" style={{ width: '28px', height: '28px', fontSize: '14px' }}>2</span>
              Payment Amount
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#9ca3af', marginBottom: '8px' }}>
                  Collection Amount *
                </label>
                <input
                  type="number"
                  value={collectionAmount}
                  onChange={(e) => setCollectionAmount(e.target.value)}
                  className="input-field"
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: '8px',
                    fontSize: '14px',
                    background: 'rgba(10, 14, 26, 0.8)',
                    color: 'white'
                  }}
                  placeholder="50"
                  step="0.01"
                  required
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#9ca3af', marginBottom: '8px' }}>
                  Maximum Amount *
                </label>
                <input
                  type="number"
                  value={maxAmount}
                  onChange={(e) => setMaxAmount(e.target.value)}
                  className="input-field"
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: '8px',
                    fontSize: '14px',
                    background: 'rgba(10, 14, 26, 0.8)',
                    color: 'white'
                  }}
                  placeholder="60"
                  step="0.01"
                  required
                />
              </div>
            </div>

            <div style={{ marginTop: '16px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#9ca3af', marginBottom: '8px' }}>
                Base Currency *
              </label>
              <select
                value={baseCurrency}
                onChange={(e) => setBaseCurrency(e.target.value)}
                className="input-field"
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  borderRadius: '8px',
                  fontSize: '14px',
                  background: 'rgba(10, 14, 26, 0.8)',
                  color: 'white',
                  cursor: 'pointer'
                }}
              >
                {BASE_CURRENCIES.map(currency => (
                  <option key={currency} value={currency}>{currency}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Section 3: Accepted Currencies */}
          <div style={{ marginBottom: '32px', paddingTop: '24px', borderTop: '1px solid rgba(156, 163, 175, 0.2)' }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="token-icon" style={{ width: '28px', height: '28px', fontSize: '14px' }}>3</span>
              Accepted Currencies
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
              {SUPPORTED_CURRENCIES.map((currency) => (
                <button
                  key={currency.address}
                  type="button"
                  onClick={() => toggleCurrency(currency.address)}
                  className="glass-card"
                  style={{
                    padding: '16px',
                    borderRadius: '12px',
                    border: allowedCurrencies.includes(currency.address)
                      ? '2px solid #00d4ff'
                      : '1px solid rgba(0, 212, 255, 0.1)',
                    background: allowedCurrencies.includes(currency.address)
                      ? 'rgba(0, 212, 255, 0.1)'
                      : 'rgba(19, 24, 35, 0.6)',
                    cursor: 'pointer',
                    transition: 'all 0.3s ease',
                    textAlign: 'left'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                    <div style={{ fontSize: '24px' }}>
                      {currency.icon}
                    </div>
                    <div>
                      <div style={{
                        fontSize: '16px',
                        fontWeight: 'bold',
                        color: allowedCurrencies.includes(currency.address) ? '#00d4ff' : 'white',
                        marginBottom: '2px'
                      }}>
                        {currency.displayName}
                      </div>
                      <div style={{
                        fontSize: '10px',
                        color: '#9ca3af',
                        fontWeight: '500'
                      }}>
                        {currency.symbol}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Section 4: Schedule */}
          <div style={{ marginBottom: '32px', paddingTop: '24px', borderTop: '1px solid rgba(156, 163, 175, 0.2)' }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="token-icon" style={{ width: '28px', height: '28px', fontSize: '14px' }}>4</span>
              Payment Schedule
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px', marginBottom: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#9ca3af', marginBottom: '8px' }}>
                  Start Date *
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="input-field"
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: '8px',
                    fontSize: '14px',
                    background: 'rgba(10, 14, 26, 0.8)',
                    color: 'white'
                  }}
                  required
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#9ca3af', marginBottom: '8px' }}>
                  End Date *
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="input-field"
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: '8px',
                    fontSize: '14px',
                    background: 'rgba(10, 14, 26, 0.8)',
                    color: 'white'
                  }}
                  required
                />
              </div>
            </div>

            {/* Frequency Selection */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '16px', marginBottom: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#9ca3af', marginBottom: '8px' }}>
                  Every *
                </label>
                <input
                  type="number"
                  value={periodUnit}
                  onChange={(e) => setPeriodUnit(e.target.value)}
                  className="input-field"
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: '8px',
                    fontSize: '14px',
                    background: 'rgba(10, 14, 26, 0.8)',
                    color: 'white'
                  }}
                  min="1"
                  required
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#9ca3af', marginBottom: '8px' }}>
                  Period *
                </label>
                <select
                  value={periodType}
                  onChange={(e) => setPeriodType(parseInt(e.target.value) as PeriodType)}
                  className="input-field"
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: '8px',
                    fontSize: '14px',
                    background: 'rgba(10, 14, 26, 0.8)',
                    color: 'white',
                    cursor: 'pointer'
                  }}
                >
                  <option value={PeriodType.DAY}>Day(s)</option>
                  <option value={PeriodType.WEEK}>Week(s)</option>
                  <option value={PeriodType.MONTH}>Month(s)</option>
                  <option value={PeriodType.YEAR}>Year(s)</option>
                </select>
              </div>
            </div>

            {/* Dynamic schedule fields based on period type */}
            {periodType === PeriodType.MONTH && (
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#9ca3af', marginBottom: '8px' }}>
                  Day of Month *
                </label>
                <input
                  type="number"
                  value={paymentDay}
                  onChange={(e) => setPaymentDay(e.target.value)}
                  className="input-field"
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: '8px',
                    fontSize: '14px',
                    background: 'rgba(10, 14, 26, 0.8)',
                    color: 'white'
                  }}
                  min="1"
                  max="31"
                  placeholder="e.g., 1 for 1st of the month"
                  required
                />
                <div style={{ fontSize: '11px', color: '#6b7280', marginTop: '4px' }}>
                  Which day of the month should the payment be collected? (1-31)
                </div>
              </div>
            )}

            {periodType === PeriodType.WEEK && (
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#9ca3af', marginBottom: '8px' }}>
                  Day of Week *
                </label>
                <select
                  value={dayOfWeek}
                  onChange={(e) => setDayOfWeek(e.target.value)}
                  className="input-field"
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: '8px',
                    fontSize: '14px',
                    background: 'rgba(10, 14, 26, 0.8)',
                    color: 'white',
                    cursor: 'pointer'
                  }}
                  required
                >
                  <option value="1">Monday</option>
                  <option value="2">Tuesday</option>
                  <option value="3">Wednesday</option>
                  <option value="4">Thursday</option>
                  <option value="5">Friday</option>
                  <option value="6">Saturday</option>
                  <option value="0">Sunday</option>
                </select>
                <div style={{ fontSize: '11px', color: '#6b7280', marginTop: '4px' }}>
                  Which day of the week should the payment be collected?
                </div>
              </div>
            )}

            {(periodType === PeriodType.DAY || periodType === PeriodType.YEAR) && (
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#9ca3af', marginBottom: '8px' }}>
                  First Collection Date *
                </label>
                <input
                  type="date"
                  value={firstCollectionDate}
                  onChange={(e) => setFirstCollectionDate(e.target.value)}
                  className="input-field"
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: '8px',
                    fontSize: '14px',
                    background: 'rgba(10, 14, 26, 0.8)',
                    color: 'white'
                  }}
                  required
                />
                <div style={{ fontSize: '11px', color: '#6b7280', marginTop: '4px' }}>
                  {periodType === PeriodType.DAY
                    ? 'When should the first payment be collected? Subsequent payments will be collected every ' + periodUnit + ' day(s).'
                    : 'When should the payment be collected each year? (e.g., January 15)'}
                </div>
              </div>
            )}

            {/* Preview message */}
            <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '12px', padding: '12px', background: 'rgba(6, 182, 212, 0.05)', borderRadius: '8px', border: '1px solid rgba(6, 182, 212, 0.2)' }}>
              💡 {periodType === PeriodType.MONTH && (
                <>Customer will be charged on day <strong>{paymentDay}</strong> of every <strong>{periodUnit}</strong> month(s)</>
              )}
              {periodType === PeriodType.WEEK && (
                <>Customer will be charged every <strong>{['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][parseInt(dayOfWeek)]}</strong> (every <strong>{periodUnit}</strong> week(s))</>
              )}
              {periodType === PeriodType.DAY && (
                <>Customer will be charged every <strong>{periodUnit}</strong> day(s), starting from <strong>{firstCollectionDate || 'the first collection date'}</strong></>
              )}
              {periodType === PeriodType.YEAR && (
                <>Customer will be charged once every <strong>{periodUnit}</strong> year(s) on <strong>{firstCollectionDate || 'the first collection date'}</strong></>
              )}
            </div>
          </div>

          {/* Submit Button */}
          <div style={{ paddingTop: '24px', borderTop: '1px solid rgba(156, 163, 175, 0.2)' }}>
            <button
              type="submit"
              disabled={isLoading || allowedCurrencies.length === 0}
              className="btn-primary"
              style={{
                width: '100%',
                padding: '16px',
                borderRadius: '12px',
                fontWeight: 'bold',
                fontSize: '16px',
                border: 'none',
                cursor: 'pointer',
                opacity: (isLoading || allowedCurrencies.length === 0) ? 0.5 : 1,
                color: 'white'
              }}
            >
              {isLoading ? (
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px' }}>
                  <span className="animate-pulse-slow">⏳</span>
                  Creating Mandate...
                </span>
              ) : (
                'Create Mandate'
              )}
            </button>

            {allowedCurrencies.length === 0 && (
              <div style={{ fontSize: '12px', color: '#ff4444', marginTop: '8px', textAlign: 'center' }}>
                Please select at least one accepted currency
              </div>
            )}
          </div>
        </form>
      </main>

      {/* Wallet Selector Modal */}
      <WalletSelectorModal
        isOpen={showWalletSelector}
        onClose={() => setShowWalletSelector(false)}
        onSelectWallet={connectSpecific}
      />
    </div>
  );
}
