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
import { getPayeeByAddress, getPayerByAddress, getPayerById, registerMandate } from '@/lib/database';
import { notifyMandateCreated, formatFrequencyForEmail } from '@/lib/email';
import WalletSelectorModal from '@/components/WalletSelectorModal';
import WalletDropdown from '@/components/WalletDropdown';
import Logo from '@/components/Logo';

// Supported currencies: widely-used, widely-understood, low-fee tokens on Base
// Note: wETH is displayed as "ETH" for user simplicity (it's wrapped ETH under the hood)
const SUPPORTED_CURRENCIES = [
  {
    displayName: 'Ethereum',
    symbol: 'WETH',
    address: '0x4200000000000000000000000000000000000006', // Canonical wETH on Base
    decimals: 18,
    icon: '⟠',
    userDisplayName: 'ETH',  // Display as ETH for simplicity
  },
  {
    displayName: 'USD Coin',
    symbol: 'USDC',
    address: '0x6F74A75dffc02BaafbDcEDeF4508F2931d0608BE',
    decimals: 6,
    icon: '💵',
    userDisplayName: 'USDC',
  },
  {
    displayName: 'Dai Stablecoin',
    symbol: 'DAI',
    address: '0x4BBe9439A8Bb3D2E4762e4163885e2506113A407',
    decimals: 18,
    icon: '💰',
    userDisplayName: 'DAI',
  },
  {
    displayName: 'Tether',
    symbol: 'USDT',
    address: '0xF19f4490A7fCCfEf2DaB8199ACDB2Dc1B9027C18',
    decimals: 6,
    icon: '💲',
    userDisplayName: 'USDT',
  },
];

const BASE_CURRENCIES = ['USD', 'EUR', 'GBP'];

export default function CreateMandate() {
  const { address, provider, connect, connectSpecific, disconnect, switchNetwork, showWalletSelector, setShowWalletSelector, error: walletError, isInitializing } = useWallet();
  const [mounted, setMounted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [showNetworkError, setShowNetworkError] = useState(false);

  // Form fields
  const [payer, setPayer] = useState('');
  const [mandateType, setMandateType] = useState<MandateType>(MandateType.RECURRING);
  const [baseCurrency, setBaseCurrency] = useState('USD');
  const [selectedCurrency, setSelectedCurrency] = useState<string>('');
  const [collectionAmount, setCollectionAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  // Helper function to format date in local timezone as YYYY-MM-DD
  const formatDateLocal = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Calculate minimum valid start date
  // Contract validates: startDate (midnight local) > block.timestamp (current UTC)
  const calculateMinStartDate = (): Date => {
    const now = new Date();

    // Get current UTC time in milliseconds
    const nowUtc = Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      now.getUTCHours(),
      now.getUTCMinutes(),
      now.getUTCSeconds()
    );

    // Get today midnight local time in UTC milliseconds
    const todayMidnightLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    const todayMidnightUtc = todayMidnightLocal.getTime();

    // If today's midnight (local) is still in the future (UTC), we can use today
    if (todayMidnightUtc > nowUtc) {
      return todayMidnightLocal;
    }

    // Otherwise, use tomorrow
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    return new Date(tomorrow.getFullYear(), tomorrow.getMonth(), tomorrow.getDate(), 0, 0, 0);
  };

  const [minStartDate, setMinStartDate] = useState<string>('');
  const safeStartDate = calculateMinStartDate();
  const startDateStr = formatDateLocal(safeStartDate);
  const [startDate, setStartDate] = useState(startDateStr);

  // Default to one year from start date in LOCAL timezone
  const oneYearFromStart = new Date(safeStartDate);
  oneYearFromStart.setFullYear(oneYearFromStart.getFullYear() + 1);
  const endDateStr = formatDateLocal(oneYearFromStart);
  const [endDate, setEndDate] = useState(endDateStr);

  // Recurring schedule fields
  const [paymentDay, setPaymentDay] = useState('1');
  const [periodUnit, setPeriodUnit] = useState('1');
  const [periodType, setPeriodType] = useState<PeriodType>(PeriodType.MONTH);
  const [dayOfWeek, setDayOfWeek] = useState('1'); // 0=Sunday, 1=Monday, etc.
  const [firstCollectionDate, setFirstCollectionDate] = useState(startDateStr); // Default to same as start date

  // Optional fields
  const [mandateReference, setMandateReference] = useState('');
  const [creditorSchemeId, setCreditorSchemeId] = useState('');

  // Payee verification status
  const [isPayeeVerified, setIsPayeeVerified] = useState(false);
  const [isCheckingPayee, setIsCheckingPayee] = useState(true); // Add loading state
  const [payeeInfo, setPayeeInfo] = useState<any>(null);
  const [payeeCurrencies, setPayeeCurrencies] = useState<typeof SUPPORTED_CURRENCIES>([]);

  // IDs
  const [payeeId, setPayeeId] = useState<string | null>(null);
  const [payerId, setPayerId] = useState<string | null>(null);
  const [payerLookupError, setPayerLookupError] = useState<string>('');
  const [resolvedPayerAddress, setResolvedPayerAddress] = useState<string>('');

  // Success state
  const [createdMandateAddress, setCreatedMandateAddress] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    // Generate unique mandate reference
    const ref = `MNDT-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
    setMandateReference(ref);

    // Set minimum start date (for form validation)
    setMinStartDate(startDateStr);
  }, []);

  useEffect(() => {
    const loadPayeeId = async () => {
      if (address && provider) {
        checkPayeeStatus();
        // Fetch payee ID (the logged-in business)
        const payee = await getPayeeByAddress(address);
        setPayeeId(payee?.payee_id || null);
      }
    };
    loadPayeeId();
  }, [address, provider]);

  // Filter currencies based on payee's accepted currencies
  useEffect(() => {
    if (payeeInfo && payeeInfo.acceptedCurrencies && payeeInfo.acceptedCurrencies.length > 0) {
      const filtered = SUPPORTED_CURRENCIES.filter(curr =>
        payeeInfo.acceptedCurrencies.some(
          (addr: string) => addr.toLowerCase() === curr.address.toLowerCase()
        )
      );
      setPayeeCurrencies(filtered);
      // Clear selected currency if it's no longer valid
      setSelectedCurrency(prev =>
        filtered.some(c => c.address.toLowerCase() === prev.toLowerCase()) ? prev : ''
      );
    } else {
      setPayeeCurrencies([]);
    }
  }, [payeeInfo]);

  // Fetch payer ID when payer input changes (handles both PAY-ID and wallet address)
  useEffect(() => {
    const lookupPayer = async () => {
      if (!payer) {
        setPayerId(null);
        setResolvedPayerAddress('');
        setPayerLookupError('');
        return;
      }

      // Check if PAY-ID format (PAY-XXXXXXXX)
      if (payer.match(/^PAY-\d{8}$/i)) {
        const payerData = await getPayerById(payer.toUpperCase());
        if (payerData) {
          setPayerId(payer.toUpperCase());
          setResolvedPayerAddress(payerData.address);
          setPayerLookupError('');
        } else {
          setPayerId(null);
          setResolvedPayerAddress('');
          setPayerLookupError('⚠️ Payer ID not found. Please check the ID and try again.');
        }
        return;
      }

      // Check if wallet address format
      if (payer.match(/^0x[a-fA-F0-9]{40}$/)) {
        setResolvedPayerAddress(payer);
        // Look up payer ID
        const payerData = await getPayerByAddress(payer);
        if (payerData) {
          setPayerId(payerData.payer_id);
          setPayerLookupError('');
        } else {
          setPayerId(null);
          setPayerLookupError('⚠️ Customer not registered yet. They can still use this mandate after registering.');
        }
        return;
      }

      // Invalid format - partial entry or typo
      setPayerId(null);
      setResolvedPayerAddress('');
      setPayerLookupError('');
    };

    lookupPayer();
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
    if (!address || !provider) {
      setIsCheckingPayee(false);
      return;
    }

    setIsCheckingPayee(true);
    try {
      const verified = await isVerifiedPayee(provider, address);
      setIsPayeeVerified(verified);

      if (verified) {
        const details = await getPayeeDetails(provider, address);
        setPayeeInfo(details);
      }
    } catch (err) {
      console.error('Error checking payee status:', err);
    } finally {
      setIsCheckingPayee(false);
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

  const selectCurrency = (currencyAddress: string) => {
    setSelectedCurrency(currencyAddress);
  };

  // Helper function to parse date string as midnight in LOCAL timezone
  const parseDateLocal = (dateString: string): Date => {
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day, 0, 0, 0, 0);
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

    if (!selectedCurrency) {
      setStatus('Please select a payment currency');
      return;
    }

    if (!resolvedPayerAddress) {
      setStatus('Please enter a valid payer wallet address or Payer ID (PAY-XXXXXXXX)');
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
        effectiveFirstPaymentDate = parseDateLocal(firstCollectionDate);
        effectivePaymentDay = effectiveFirstPaymentDate.getDate(); // Use day for compatibility
      }

      const mandateData = {
        payer: resolvedPayerAddress, // PAYER = Customer wallet (will need to authorize)
        payee: address, // PAYEE = Your business wallet (verified payee)
        mandateType: mandateType,
        baseCurrency: baseCurrency,
        allowedCurrencies: [selectedCurrency],
        collectionAmount: collectionAmount,
        maxAmount: maxAmount || collectionAmount, // Use collection amount as max if not specified
        startDate: parseDateLocal(startDate),
        endDate: endDate ? parseDateLocal(endDate) : null,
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

      // Register mandate in database
      if (mandateAddress) {
        try {
          await registerMandate({
            mandateAddress,
            mandateReference,
            payerAddress: resolvedPayerAddress,
            payeeAddress: address,
          });
          console.log('✅ Mandate registered in database');
        } catch (err) {
          console.error('Failed to register mandate in database:', err);
          // Non-critical error, continue
        }
      }

      setStatus('✅ Mandate created successfully!');
      setCreatedMandateAddress(mandateAddress || 'Check transaction receipt');

      // Send email notification to payer
      try {
        // Get payer's email from database
        const payerData = await getPayerByAddress(resolvedPayerAddress);
        if (payerData?.email) {
          const payeeData = await getPayeeByAddress(address);
          const emailResult = await notifyMandateCreated(payerData.email, {
            mandateReference,
            mandateAddress: mandateAddress || '',
            payeeName: payeeData?.legal_name || 'A Business',
            payerName: payerData.name || undefined,
            amount: collectionAmount,
            maxAmount: maxAmount || collectionAmount,
            currency: baseCurrency,
            frequency: mandateType === MandateType.ONCE_OFF
              ? 'One-time payment'
              : formatFrequencyForEmail(parseInt(periodUnit) || 1, periodType),
            startDate: startDate,
            endDate: endDate || undefined,
          });

          if (emailResult.success) {
            console.log('✅ Email notification sent to payer');
            setStatus('✅ Mandate created successfully! Email notification sent to payer.');
          } else {
            console.warn('Email notification failed:', emailResult.error);
          }
        } else {
          console.log('No email on file for payer - skipping notification');
        }
      } catch (emailErr) {
        console.error('Error sending email notification:', emailErr);
        // Non-critical - don't change success status
      }

      // Reset form
      setPayer('');
      setResolvedPayerAddress('');
      setCollectionAmount('');
      setMaxAmount('');
      setSelectedCurrency('');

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

  // Wallet not connected
  if (!address) {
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
            <p style={{ color: 'rgba(232, 228, 217, 0.7)', marginBottom: '32px', fontSize: '14px' }}>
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

  // Show loading state while checking payee status
  if (isCheckingPayee) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1a2634' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="animate-pulse-slow" style={{ fontSize: '48px', marginBottom: '16px' }}>...</div>
          <p style={{ color: 'rgba(232, 228, 217, 0.7)' }}>Verifying payee status...</p>
        </div>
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
          background: '#1a2634',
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
            <p style={{ color: 'rgba(232, 228, 217, 0.7)', marginBottom: '32px', fontSize: '14px', lineHeight: '1.6' }}>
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
          background: '#1a2634',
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
            <p style={{ color: 'rgba(232, 228, 217, 0.7)', marginBottom: '24px', fontSize: '14px' }}>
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
              <div style={{ fontSize: '12px', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px' }}>
                Mandate Address
              </div>
              <div style={{
                fontFamily: 'monospace',
                fontSize: '14px',
                color: '#e8e4d9',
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
                  border: '1px solid rgba(232, 228, 217, 0.3)',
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
        background: '#1a2634',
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
            Create Mandate
          </h1>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Link
            href="/payee/dashboard"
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
          >
            ← Back to Dashboard
          </Link>
          <WalletDropdown />
        </div>
      </nav>

      {/* Main Content */}
      <main style={{ position: 'relative', zIndex: 1, maxWidth: '800px', margin: '0 auto', padding: '24px' }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '48px' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '8px 16px', borderRadius: '20px', background: 'rgba(0, 212, 255, 0.1)', border: '1px solid rgba(0, 212, 255, 0.3)', marginBottom: '16px' }}>
            <span style={{ fontSize: '20px' }}>📝</span>
            <span style={{ color: '#e8e4d9', fontSize: '14px', fontWeight: '500' }}>
              Recurring Payment
            </span>
          </div>

          <h1 style={{ fontSize: '36px', fontWeight: 'bold', marginBottom: '12px' }}>
            Create New Mandate
          </h1>
          <p style={{ color: 'rgba(232, 228, 217, 0.7)', fontSize: '16px' }}>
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
              : '1px solid rgba(232, 228, 217, 0.3)',
            background: status.includes('❌') || walletError
              ? 'rgba(255, 68, 68, 0.05)'
              : status.includes('✅')
              ? 'rgba(0, 255, 136, 0.05)'
              : 'rgba(6, 182, 212, 0.05)'
          }}>
            <p style={{
              fontSize: '14px',
              color: status.includes('❌') || walletError ? '#ff4444' : status.includes('✅') ? '#00ff88' : '#e8e4d9'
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
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px' }}>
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
                    color: 'rgba(232, 228, 217, 0.7)',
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
                    <span style={{ fontSize: '11px', color: 'rgba(232, 228, 217, 0.7)' }}>Business ID:</span>
                    <span style={{
                      fontFamily: 'monospace',
                      fontSize: '14px',
                      fontWeight: 'bold',
                      color: '#e8e4d9',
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
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px' }}>
                  Payer (Customer) *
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
                  placeholder="0x... or PAY-00000001"
                  required
                />
                {/* Show resolved address when PAY-ID is used */}
                {resolvedPayerAddress && payer.match(/^PAY-\d{8}$/i) && (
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
                    <span style={{ fontSize: '11px', color: 'rgba(232, 228, 217, 0.7)' }}>Resolved Address:</span>
                    <span style={{
                      fontFamily: 'monospace',
                      fontSize: '12px',
                      color: '#e8e4d9'
                    }}>
                      {resolvedPayerAddress.slice(0, 10)}...{resolvedPayerAddress.slice(-8)}
                    </span>
                  </div>
                )}
                {/* Show Customer ID when wallet address is used */}
                {payerId && !payer.match(/^PAY-\d{8}$/i) && (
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
                    <span style={{ fontSize: '11px', color: 'rgba(232, 228, 217, 0.7)' }}>Customer ID:</span>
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
                  Enter wallet address (0x...) or Payer ID (PAY-XXXXXXXX)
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
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px' }}>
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
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px' }}>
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
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px' }}>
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

          {/* Section 3: Payment Currency (Payee's receive currency) */}
          <div style={{ marginBottom: '32px', paddingTop: '24px', borderTop: '1px solid rgba(156, 163, 175, 0.2)' }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="token-icon" style={{ width: '28px', height: '28px', fontSize: '14px' }}>3</span>
              Payment Currency
            </h3>
            <p style={{ fontSize: '12px', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '16px' }}>
              Select the currency in which you will receive payments for this mandate.
            </p>

            {payeeCurrencies.length === 0 ? (
              <div style={{
                padding: '24px',
                borderRadius: '12px',
                background: 'rgba(255, 152, 0, 0.1)',
                border: '1px solid rgba(255, 152, 0, 0.3)',
                textAlign: 'center'
              }}>
                <div style={{ fontSize: '32px', marginBottom: '12px' }}>⚠️</div>
                <div style={{ fontSize: '14px', color: '#ffb74d', marginBottom: '8px', fontWeight: '500' }}>
                  No Currencies Configured
                </div>
                <div style={{ fontSize: '12px', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '16px' }}>
                  Please configure your accepted currencies in the Payee Dashboard first.
                </div>
                <a
                  href="/payee/dashboard"
                  className="btn-primary"
                  style={{
                    display: 'inline-block',
                    padding: '10px 20px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: '500',
                    textDecoration: 'none',
                    color: 'white'
                  }}
                >
                  Go to Dashboard
                </a>
              </div>
            ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
              {payeeCurrencies.map((currency) => {
                const isSelected = selectedCurrency.toLowerCase() === currency.address.toLowerCase();
                return (
                  <button
                    key={currency.address}
                    type="button"
                    onClick={() => selectCurrency(currency.address)}
                    className="glass-card"
                    style={{
                      padding: '16px',
                      borderRadius: '12px',
                      border: isSelected
                        ? '2px solid #e8e4d9'
                        : '1px solid rgba(0, 212, 255, 0.1)',
                      background: isSelected
                        ? 'rgba(0, 212, 255, 0.1)'
                        : 'rgba(19, 24, 35, 0.6)',
                      cursor: 'pointer',
                      transition: 'all 0.3s ease',
                      textAlign: 'left',
                      position: 'relative'
                    }}
                  >
                    {/* Selection indicator */}
                    <div style={{
                      position: 'absolute',
                      top: '12px',
                      right: '12px',
                      width: '20px',
                      height: '20px',
                      borderRadius: '50%',
                      border: isSelected ? '2px solid #e8e4d9' : '2px solid rgba(232, 228, 217, 0.3)',
                      background: isSelected ? '#e8e4d9' : 'transparent',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      {isSelected && (
                        <span style={{ color: '#1a2634', fontSize: '12px', fontWeight: 'bold' }}>✓</span>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ fontSize: '24px' }}>
                        {currency.icon}
                      </div>
                      <div>
                        <div style={{
                          fontSize: '16px',
                          fontWeight: 'bold',
                          color: isSelected ? '#e8e4d9' : 'white',
                          marginBottom: '2px'
                        }}>
                          {currency.userDisplayName || currency.displayName}
                        </div>
                        <div style={{
                          fontSize: '10px',
                          color: 'rgba(232, 228, 217, 0.7)',
                          fontWeight: '500'
                        }}>
                          {currency.displayName}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            )}
          </div>

          {/* Section 4: Schedule */}
          <div style={{ marginBottom: '32px', paddingTop: '24px', borderTop: '1px solid rgba(156, 163, 175, 0.2)' }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="token-icon" style={{ width: '28px', height: '28px', fontSize: '14px' }}>4</span>
              Payment Schedule
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px', marginBottom: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px' }}>
                  Start Date * <span style={{ fontSize: '11px', color: '#6b7280' }}>(Blockchain uses UTC)</span>
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  min={minStartDate}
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
                {minStartDate && (
                  <div style={{ fontSize: '11px', color: '#6b7280', marginTop: '4px' }}>
                    Minimum date: {minStartDate}
                  </div>
                )}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px' }}>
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
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px' }}>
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
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px' }}>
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
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px' }}>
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
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px' }}>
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
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px' }}>
                  First Collection Date * <span style={{ fontSize: '11px', color: '#6b7280' }}>(Blockchain uses UTC)</span>
                </label>
                <input
                  type="date"
                  value={firstCollectionDate}
                  onChange={(e) => setFirstCollectionDate(e.target.value)}
                  min={minStartDate}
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
              disabled={isLoading || !selectedCurrency}
              style={{
                width: '100%',
                padding: '16px',
                borderRadius: '12px',
                fontWeight: '600',
                fontSize: '16px',
                border: 'none',
                cursor: 'pointer',
                opacity: (isLoading || !selectedCurrency) ? 0.5 : 1,
                background: 'linear-gradient(135deg, #4a8f7f 0%, #3d7a6a 100%)',
                color: 'white',
                transition: 'all 0.2s ease'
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

            {!selectedCurrency && payeeCurrencies.length > 0 && (
              <div style={{ fontSize: '12px', color: '#ff4444', marginTop: '8px', textAlign: 'center' }}>
                Please select a payment currency
              </div>
            )}
          </div>
        </form>

        {/* Bottom Navigation */}
        <div style={{ marginTop: '48px', textAlign: 'center' }}>
          <Link href="/payee/dashboard" style={{
            color: '#e8e4d9',
            textDecoration: 'none',
            fontSize: '14px',
            fontWeight: '500'
          }}>
            ← Back to Dashboard
          </Link>
        </div>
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
