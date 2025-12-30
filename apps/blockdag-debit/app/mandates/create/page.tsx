'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  connectWallet,
  switchToAwakeningNetwork,
  NETWORK_NAME,
  CONTRACTS,
} from '@/lib/web3-universal';
import {
  createMandate,
  TransactionType,
  MandateType,
  PeriodType,
  isVerifiedPayee,
  getPayeeDetails,
} from '@/lib/web3-directdebit';

// Test ERC20 tokens on Awakening testnet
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

const BASE_CURRENCIES = ['USD', 'ZAR', 'EUR'];

export default function CreateMandate() {
  const [address, setAddress] = useState<string | null>(null);
  const [signer, setSigner] = useState<any>(null);
  const [provider, setProvider] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [showNetworkError, setShowNetworkError] = useState(false);

  // Form fields
  const [payee, setPayee] = useState('');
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

  // Optional fields
  const [firstPaymentDate, setFirstPaymentDate] = useState('');
  const [firstPaymentAmount, setFirstPaymentAmount] = useState('');
  const [onceOffPaymentDate, setOnceOffPaymentDate] = useState('');

  const [txType, setTxType] = useState<TransactionType>(TransactionType.TT1);
  const [creditorSchemeId, setCreditorSchemeId] = useState('');
  const [mandateReference, setMandateReference] = useState('');
  const [mac, setMac] = useState('');

  // Payee verification status
  const [isPayeeVerified, setIsPayeeVerified] = useState(false);
  const [payeeInfo, setPayeeInfo] = useState<any>(null);

  // Success state
  const [createdMandateAddress, setCreatedMandateAddress] = useState<string | null>(null);

  useEffect(() => {
    // Generate a unique mandate reference
    const ref = `MNDT-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
    setMandateReference(ref);

    // Set default start date to tomorrow (mandates require future start dates)
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    setStartDate(tomorrow.toISOString().split('T')[0]);
  }, []);

  const handleConnect = async () => {
    setStatus('');
    setShowNetworkError(false);

    try {
      const { provider, signer, address } = await connectWallet();
      setProvider(provider);
      setSigner(signer);
      setAddress(address);
      setStatus('Connected successfully');
    } catch (err: any) {
      console.error('Connection error:', err);

      if (err.message.includes('Wrong Network') || err.message.includes('Chain ID')) {
        setShowNetworkError(true);
        setStatus(err.message);
      } else if (err.message.includes('MetaMask not found')) {
        setStatus('MetaMask not detected. Please install MetaMask extension.');
      } else {
        setStatus(err.message);
      }
    }
  };

  const handleSwitchNetwork = async () => {
    try {
      setStatus('Switching network...');
      await switchToAwakeningNetwork();
      setStatus('Network switched! Reconnecting...');
      setShowNetworkError(false);
      setTimeout(() => handleConnect(), 1000);
    } catch (err: any) {
      console.error('Network switch error:', err);
      setStatus(err.message);
    }
  };

  const handleCheckPayee = async () => {
    if (!provider || !payee) return;

    setStatus('Checking payee status...');
    setIsPayeeVerified(false);
    setPayeeInfo(null);
    setAllowedCurrencies([]);

    try {
      const verified = await isVerifiedPayee(provider, payee);
      setIsPayeeVerified(verified);

      if (verified) {
        const details = await getPayeeDetails(provider, payee);
        setPayeeInfo(details);
        setCreditorSchemeId(details.creditorSchemeId);

        // Pre-select all accepted currencies
        setAllowedCurrencies(details.acceptedCurrencies);

        setStatus(`Payee verified ✓ - Accepts ${details.acceptedCurrencies.length} currencies`);
      } else {
        setStatus('This payee is not verified. They must register and be verified first.');
      }
    } catch (err: any) {
      console.error('Error checking payee:', err);
      setStatus('Error checking payee status');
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

    if (!signer || !provider) {
      setStatus('Please connect your wallet first');
      return;
    }

    if (!isPayeeVerified) {
      setStatus('Payee must be verified before creating a mandate');
      return;
    }

    if (allowedCurrencies.length === 0) {
      setStatus('Please select at least one accepted currency');
      return;
    }

    if (!collectionAmount || !maxAmount) {
      setStatus('Please fill in all required amount fields');
      return;
    }

    setIsLoading(true);
    setStatus('Creating mandate...');

    try {
      const startDateObj = new Date(startDate);
      const endDateObj = endDate ? new Date(endDate) : null;
      const firstPaymentDateObj = firstPaymentDate ? new Date(firstPaymentDate) : undefined;
      const onceOffPaymentDateObj = onceOffPaymentDate ? new Date(onceOffPaymentDate) : undefined;

      const result = await createMandate(signer, {
        payee,
        mandateType,
        collectionAmount,
        maxAmount,
        baseCurrency,
        allowedCurrencies,
        startDate: startDateObj,
        endDate: endDateObj,
        paymentDay: mandateType === MandateType.RECURRING ? parseInt(paymentDay) : undefined,
        periodUnit: mandateType === MandateType.RECURRING ? parseInt(periodUnit) : undefined,
        periodType: mandateType === MandateType.RECURRING ? periodType : undefined,
        firstPaymentDate: firstPaymentDateObj,
        firstPaymentAmount,
        onceOffPaymentDate: onceOffPaymentDateObj,
        txType,
        creditorSchemeId,
        mandateReference,
        mac,
      });

      setStatus('Mandate created successfully!');
      setCreatedMandateAddress(result.mandateAddress);
    } catch (err: any) {
      console.error('Mandate creation error:', err);
      setStatus(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const getTransactionTypeDescription = (type: TransactionType) => {
    switch (type) {
      case TransactionType.TT1:
        return 'Recurring payments, no max amount check';
      case TransactionType.TT2:
        return 'Recurring payments with max amount check';
      case TransactionType.TT3:
        return 'Variable amount payments (requires pre-notification)';
      case TransactionType.TT4:
        return 'Authenticated collection (ISO 20022)';
      default:
        return '';
    }
  };

  if (createdMandateAddress) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900 to-gray-900">
        <header className="border-b border-gray-800 bg-gray-900/50 backdrop-blur-sm">
          <div className="max-w-7xl mx-auto px-6 py-4">
            <Link href="/" className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400">
              BdagSwap Direct Debit
            </Link>
          </div>
        </header>

        <main className="max-w-3xl mx-auto px-6 py-12">
          <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-8 text-center">
            <div className="text-6xl mb-4">✅</div>
            <h2 className="text-2xl font-bold text-green-400 mb-4">Mandate Created!</h2>
            <p className="text-gray-300 mb-6">
              Your direct debit mandate has been created successfully.
            </p>

            <div className="bg-gray-900/50 p-6 rounded-lg mb-6 text-left">
              <h3 className="font-semibold mb-4">Mandate Details</h3>
              <div className="space-y-2 text-sm">
                <div>
                  <span className="text-gray-400">Mandate Address:</span>
                  <div className="font-mono text-purple-400 break-all">{createdMandateAddress}</div>
                </div>
                <div>
                  <span className="text-gray-400">Reference:</span>
                  <div className="font-mono">{mandateReference}</div>
                </div>
                <div>
                  <span className="text-gray-400">Payee:</span>
                  <div className="font-mono">{payee}</div>
                </div>
                <div>
                  <span className="text-gray-400">Type:</span>
                  <div>{mandateType === MandateType.RECURRING ? 'Recurring' : 'Once-off'}</div>
                </div>
                <div>
                  <span className="text-gray-400">Collection Amount:</span>
                  <div>{collectionAmount} {baseCurrency}</div>
                </div>
                <div>
                  <span className="text-gray-400">Max Amount:</span>
                  <div>{maxAmount} {baseCurrency}</div>
                </div>
                <div>
                  <span className="text-gray-400">Accepted Currencies:</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {allowedCurrencies.map(addr => {
                      const currency = SUPPORTED_CURRENCIES.find(c => c.address.toLowerCase() === addr.toLowerCase());
                      return (
                        <span key={addr} className="px-2 py-1 bg-purple-500/20 rounded text-xs">
                          {currency?.symbol || addr.slice(0, 6)}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="p-4 bg-blue-900/30 border border-blue-500 rounded-lg text-sm">
                <p className="text-blue-300">
                  <strong>Next Step:</strong> You need to authorize this mandate before payments can be processed.
                </p>
              </div>

              <div className="flex gap-3">
                <Link
                  href={`/mandates/${createdMandateAddress}`}
                  className="flex-1 px-6 py-3 bg-gradient-to-r from-green-500 to-blue-500 rounded-lg font-semibold hover:from-green-600 hover:to-blue-600 transition-all text-center"
                >
                  View Mandate
                </Link>
                <Link
                  href="/mandates"
                  className="flex-1 px-6 py-3 bg-gray-700 rounded-lg font-semibold hover:bg-gray-600 transition-all text-center"
                >
                  My Mandates
                </Link>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900 to-gray-900">
      {/* Header */}
      <header className="border-b border-gray-800 bg-gray-900/50 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex justify-between items-center">
            <div>
              <Link href="/" className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400">
                BdagSwap Direct Debit
              </Link>
              <p className="text-sm text-gray-400 mt-1">Create Mandate</p>
            </div>
            {!address ? (
              <button
                onClick={handleConnect}
                className="px-6 py-2 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg font-semibold hover:from-purple-600 hover:to-pink-600 transition-all"
              >
                Connect Wallet
              </button>
            ) : (
              <div className="text-right">
                <div className="text-sm text-gray-400">Connected</div>
                <div className="text-sm font-mono">
                  {address.slice(0, 6)}...{address.slice(-4)}
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-6 py-12">
        {/* Network Error Alert */}
        {showNetworkError && (
          <div className="mb-6 p-4 bg-red-900/30 border border-red-500 rounded-lg">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-semibold text-red-400 mb-1">Wrong Network</h3>
                <p className="text-sm text-gray-300">{status}</p>
              </div>
              <button
                onClick={handleSwitchNetwork}
                className="px-4 py-2 bg-red-500 rounded-lg text-sm font-semibold hover:bg-red-600 transition-all"
              >
                Switch to {NETWORK_NAME}
              </button>
            </div>
          </div>
        )}

        {/* Info Box */}
        <div className="mb-8 p-6 bg-gray-800/50 border border-gray-700 rounded-lg">
          <h2 className="text-xl font-bold mb-3">Create Multi-Currency Direct Debit Mandate</h2>
          <p className="text-gray-300 mb-2">
            A mandate authorizes a verified payee to collect payments from your account in multiple currencies.
          </p>
          <ul className="text-sm text-gray-400 space-y-1 mt-4">
            <li>• Set collection and maximum amounts in fiat currency (USD, ZAR, EUR)</li>
            <li>• Select which stablecoins can be used for payment</li>
            <li>• Choose between recurring or once-off payments</li>
            <li>• For recurring: set payment day and frequency</li>
            <li>• You must authorize the mandate before payments can be processed</li>
          </ul>
        </div>

        {/* Mandate Form */}
        <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-8">
          {!address ? (
            <div className="text-center py-12">
              <div className="text-6xl mb-4">🔌</div>
              <h3 className="text-xl font-semibold mb-2">Connect Your Wallet</h3>
              <p className="text-gray-400 mb-6">
                Connect your wallet to create a mandate
              </p>
              <button
                onClick={handleConnect}
                className="px-8 py-3 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg font-semibold hover:from-purple-600 hover:to-pink-600 transition-all"
              >
                Connect Wallet
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Payee Section */}
              <div className="pb-6 border-b border-gray-700">
                <h3 className="text-lg font-semibold mb-4">Payee Information</h3>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Payee Address <span className="text-red-400">*</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={payee}
                      onChange={(e) => setPayee(e.target.value)}
                      placeholder="0x..."
                      required
                      className="flex-1 px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors font-mono text-sm"
                    />
                    <button
                      type="button"
                      onClick={handleCheckPayee}
                      disabled={!payee || !provider}
                      className="px-6 py-3 bg-blue-600 rounded-lg font-semibold hover:bg-blue-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Verify
                    </button>
                  </div>
                  {isPayeeVerified && payeeInfo && (
                    <div className="mt-2 p-3 bg-green-900/30 border border-green-500 rounded text-sm">
                      <div className="text-green-400 font-semibold mb-1">✓ Verified Payee</div>
                      <div className="text-gray-300">{payeeInfo.legalName}</div>
                      <div className="text-gray-400 text-xs">{payeeInfo.businessNumber}</div>
                      <div className="text-gray-400 text-xs mt-1">
                        Accepts: {payeeInfo.acceptedCurrencies.map((addr: string) => {
                          const currency = SUPPORTED_CURRENCIES.find(c => c.address.toLowerCase() === addr.toLowerCase());
                          return currency?.symbol || addr.slice(0, 6);
                        }).join(', ')}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Payment Terms */}
              <div className="pb-6 border-b border-gray-700">
                <h3 className="text-lg font-semibold mb-4">Payment Terms</h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Mandate Type <span className="text-red-400">*</span>
                    </label>
                    <select
                      value={mandateType}
                      onChange={(e) => setMandateType(parseInt(e.target.value) as MandateType)}
                      required
                      className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors"
                    >
                      <option value={MandateType.RECURRING}>Recurring</option>
                      <option value={MandateType.ONCE_OFF}>Once-off</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Base Currency <span className="text-red-400">*</span>
                    </label>
                    <select
                      value={baseCurrency}
                      onChange={(e) => setBaseCurrency(e.target.value)}
                      required
                      className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors"
                    >
                      {BASE_CURRENCIES.map(currency => (
                        <option key={currency} value={currency}>{currency}</option>
                      ))}
                    </select>
                    <p className="text-xs text-gray-500 mt-1">
                      Fiat currency for amounts
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Collection Amount <span className="text-red-400">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.01"
                        value={collectionAmount}
                        onChange={(e) => setCollectionAmount(e.target.value)}
                        placeholder="99.99"
                        required
                        className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors"
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500">
                        {baseCurrency}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      Normal payment amount
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Maximum Amount <span className="text-red-400">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.01"
                        value={maxAmount}
                        onChange={(e) => setMaxAmount(e.target.value)}
                        placeholder="150.00"
                        required
                        className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors"
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500">
                        {baseCurrency}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      Maximum allowed per payment
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <label className="block text-sm font-medium mb-2">
                    Accepted Currencies <span className="text-red-400">*</span>
                  </label>
                  {isPayeeVerified && payeeInfo ? (
                    <div className="space-y-2">
                      {payeeInfo.acceptedCurrencies.map((currencyAddr: string) => {
                        const currency = SUPPORTED_CURRENCIES.find(c => c.address.toLowerCase() === currencyAddr.toLowerCase());
                        if (!currency) return null;

                        return (
                          <label
                            key={currencyAddr}
                            className="flex items-center p-3 bg-gray-900 border border-gray-700 rounded-lg hover:border-purple-500 cursor-pointer transition-colors"
                          >
                            <input
                              type="checkbox"
                              checked={allowedCurrencies.includes(currencyAddr)}
                              onChange={() => toggleCurrency(currencyAddr)}
                              className="w-4 h-4 text-purple-500 bg-gray-800 border-gray-600 rounded focus:ring-purple-500"
                            />
                            <div className="ml-3 flex-1">
                              <div className="font-medium text-sm">{currency.symbol}</div>
                              <div className="text-xs text-gray-500">{currency.name}</div>
                            </div>
                            <div className="text-xs text-gray-400">
                              {currency.decimals} decimals
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-4 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-400">
                      Verify payee first to see accepted currencies
                    </div>
                  )}
                  <p className="text-xs text-gray-500 mt-2">
                    Select which stablecoins can be used for payments
                  </p>
                </div>

                <div className="mt-4">
                  <label className="block text-sm font-medium mb-2">
                    Transaction Type <span className="text-red-400">*</span>
                  </label>
                  <select
                    value={txType}
                    onChange={(e) => setTxType(parseInt(e.target.value) as TransactionType)}
                    required
                    className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors"
                  >
                    <option value={TransactionType.TT1}>TT1 - Recurring (No Max Check)</option>
                    <option value={TransactionType.TT2}>TT2 - Recurring (Max Check)</option>
                    <option value={TransactionType.TT3}>TT3 - Variable Amount</option>
                    <option value={TransactionType.TT4}>TT4 - Authenticated</option>
                  </select>
                  <p className="text-xs text-gray-500 mt-1">
                    {getTransactionTypeDescription(txType)}
                  </p>
                </div>
              </div>

              {/* Schedule */}
              <div className="pb-6 border-b border-gray-700">
                <h3 className="text-lg font-semibold mb-4">Schedule</h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Start Date <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      required
                      className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Must be in the future
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      End Date <span className="text-gray-500">(Optional)</span>
                    </label>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Leave empty for indefinite mandate
                    </p>
                  </div>
                </div>

                {mandateType === MandateType.RECURRING && (
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Payment Day <span className="text-red-400">*</span>
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="31"
                        value={paymentDay}
                        onChange={(e) => setPaymentDay(e.target.value)}
                        required={mandateType === MandateType.RECURRING}
                        className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        Day of month (1-31)
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Every <span className="text-red-400">*</span>
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={periodUnit}
                        onChange={(e) => setPeriodUnit(e.target.value)}
                        required={mandateType === MandateType.RECURRING}
                        className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        Number of periods
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Period <span className="text-red-400">*</span>
                      </label>
                      <select
                        value={periodType}
                        onChange={(e) => setPeriodType(parseInt(e.target.value) as PeriodType)}
                        required={mandateType === MandateType.RECURRING}
                        className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors"
                      >
                        <option value={PeriodType.DAY}>Day(s)</option>
                        <option value={PeriodType.WEEK}>Week(s)</option>
                        <option value={PeriodType.MONTH}>Month(s)</option>
                        <option value={PeriodType.YEAR}>Year(s)</option>
                      </select>
                    </div>
                  </div>
                )}

                {mandateType === MandateType.ONCE_OFF && (
                  <div className="mt-4">
                    <label className="block text-sm font-medium mb-2">
                      Payment Date <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="date"
                      value={onceOffPaymentDate}
                      onChange={(e) => setOnceOffPaymentDate(e.target.value)}
                      required={mandateType === MandateType.ONCE_OFF}
                      className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      When the once-off payment should be collected
                    </p>
                  </div>
                )}

                {/* Optional: First Payment Overrides */}
                <div className="mt-6 pt-6 border-t border-gray-700">
                  <h4 className="font-medium mb-3 text-sm">Optional: Different First Payment</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        First Payment Date
                      </label>
                      <input
                        type="date"
                        value={firstPaymentDate}
                        onChange={(e) => setFirstPaymentDate(e.target.value)}
                        className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">
                        First Payment Amount
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.01"
                          value={firstPaymentAmount}
                          onChange={(e) => setFirstPaymentAmount(e.target.value)}
                          placeholder="Different amount"
                          className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors"
                        />
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500">
                          {baseCurrency}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Additional Information */}
              <div>
                <h3 className="text-lg font-semibold mb-4">Additional Information</h3>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Mandate Reference <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      value={mandateReference}
                      onChange={(e) => setMandateReference(e.target.value)}
                      required
                      className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors font-mono text-sm"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Unique reference for this mandate
                    </p>
                  </div>

                  {(txType === TransactionType.TT3 || txType === TransactionType.TT4) && (
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        MAC (Maximum Amount Code)
                      </label>
                      <input
                        type="text"
                        value={mac}
                        onChange={(e) => setMac(e.target.value)}
                        placeholder="Enter MAC for variable/authenticated mandates"
                        className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        Required for TT3 and TT4 transaction types
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading || !isPayeeVerified}
                className="w-full px-6 py-3 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg font-semibold hover:from-purple-600 hover:to-pink-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? 'Creating Mandate...' : 'Create Mandate'}
              </button>
            </form>
          )}
        </div>

        {/* Status Message */}
        {status && !showNetworkError && (
          <div className="mt-6 p-4 bg-gray-800/50 border border-gray-700 rounded-lg">
            <p className="text-center text-sm text-gray-300">{status}</p>
          </div>
        )}

        {/* Navigation */}
        <div className="mt-8 text-center space-x-4">
          <Link href="/mandates" className="text-purple-400 hover:text-purple-300 transition-colors">
            ← My Mandates
          </Link>
          <span className="text-gray-600">|</span>
          <Link href="/" className="text-purple-400 hover:text-purple-300 transition-colors">
            Home
          </Link>
        </div>
      </main>
    </div>
  );
}
