'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { parseUnits } from 'ethers';
import { useWallet, NETWORK_NAME } from '@/contexts/WalletContext';
import {
  registerPayer,
  getPayerDetails,
  isVerifiedPayer,
  isRegisteredPayer,
  PayerStatus,
} from '@/lib/web3-directdebit';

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

  // Form fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredCurrencies, setPreferredCurrencies] = useState<string[]>([]);
  const [maxSpendingLimit, setMaxSpendingLimit] = useState('10000');

  // Registration status
  const [isRegistered, setIsRegistered] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [payerDetails, setPayerDetails] = useState<any>(null);

  // Check registration status when wallet is connected
  useEffect(() => {
    const checkRegistration = async () => {
      if (!address || !provider) return;

      setStatus('Checking registration status...');

      try {
        const registered = await isRegisteredPayer(provider, address);
        if (registered) {
          const details = await getPayerDetails(provider, address);
          setIsRegistered(true);
          setPayerDetails(details);
          // DO NOT auto-populate form fields - user must manually enter data

          const verified = await isVerifiedPayer(provider, address);
          setIsVerified(verified);

          if (details.status === PayerStatus.VERIFIED) {
            setStatus('You are a verified payer!');
          } else if (details.status === PayerStatus.PENDING) {
            setStatus('Awaiting verification...');
          } else if (details.status === PayerStatus.REJECTED) {
            setStatus('Your registration was rejected. Please contact support.');
          } else if (details.status === PayerStatus.SUSPENDED) {
            setStatus('Your account is suspended. Please contact support.');
          } else {
            setStatus('Please complete verification.');
          }
        } else {
          setStatus('');
        }
      } catch (err) {
        console.error('Error checking registration:', err);
        setStatus('');
      }
    };

    checkRegistration();
  }, [address, provider]);

  // Handle wallet errors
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

    if (!name || !email || !phone) {
      setStatus('Please fill in all required fields');
      return;
    }

    if (preferredCurrencies.length === 0) {
      setStatus('Please select at least one preferred currency');
      return;
    }

    setIsLoading(true);
    setStatus('Submitting registration...');

    try {
      const signer = await provider.getSigner();
      const maxLimit = parseUnits(maxSpendingLimit, 8);

      const { receipt } = await registerPayer(signer, {
        name,
        email,
        phone,
        preferredCurrencies,
        maxSpendingLimit: maxLimit,
      });

      setStatus('Registration successful! Awaiting verification from admin.');
      setIsRegistered(true);

      if (provider && address) {
        const details = await getPayerDetails(provider, address);
        setPayerDetails(details);
      }
    } catch (err: any) {
      console.error('Registration error:', err);
      setStatus(err.message);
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

  const getStatusBadge = (status: PayerStatus) => {
    const badges = {
      [PayerStatus.VERIFIED]: { text: 'Verified', color: 'text-green-700 bg-green-50 border-green-200' },
      [PayerStatus.PENDING]: { text: 'Pending', color: 'text-yellow-700 bg-yellow-50 border-yellow-200' },
      [PayerStatus.REJECTED]: { text: 'Rejected', color: 'text-red-700 bg-red-50 border-red-200' },
      [PayerStatus.SUSPENDED]: { text: 'Suspended', color: 'text-orange-700 bg-orange-50 border-orange-200' },
      [PayerStatus.UNVERIFIED]: { text: 'Unverified', color: 'text-gray-700 bg-gray-50 border-gray-200' },
    };
    const badge = badges[status] || badges[PayerStatus.UNVERIFIED];
    return (
      <span className={`px-3 py-1 rounded-lg text-xs font-semibold border ${badge.color}`}>
        {badge.text}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-gray-50">
      {/* Navigation - matching landing page */}
      <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link href="/" className="flex items-center gap-3">
              <div className="relative">
                <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl flex items-center justify-center shadow-lg shadow-blue-600/20">
                  <span className="text-white font-bold text-lg">BD</span>
                </div>
                <div className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full border-2 border-white animate-pulse"></div>
              </div>
              <div>
                <div className="font-bold text-gray-900">BlockDAG Direct Debit</div>
                <div className="text-xs text-gray-500">Payer Registration</div>
              </div>
            </Link>

            <div className="hidden md:flex items-center gap-6">
              <Link href="/" className="text-sm font-medium text-gray-700 hover:text-blue-600 transition-colors">
                Home
              </Link>
              <Link href="/payer/dashboard" className="text-sm font-medium text-gray-700 hover:text-blue-600 transition-colors">
                Dashboard
              </Link>
              <Link href="/payee/register" className="text-sm font-medium text-blue-600">
                Business Registration
              </Link>
            </div>

            <div className="flex items-center gap-3">
              {address ? (
                <div className="flex items-center gap-3">
                  <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-green-50 border border-green-200 rounded-lg">
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                    <span className="text-xs font-medium text-green-700">{NETWORK_NAME}</span>
                  </div>
                  <div className="px-3 py-2 bg-gray-100 rounded-lg text-sm font-mono text-gray-900 border border-gray-200">
                    {address.slice(0, 6)}...{address.slice(-4)}
                  </div>
                </div>
              ) : (
                <button
                  onClick={handleConnect}
                  className="px-5 py-2 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 transition-all shadow-sm hover:shadow-md"
                >
                  Connect Wallet
                </button>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Main content */}
      <div className="max-w-4xl mx-auto px-6 py-16">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-blue-50 border border-blue-200 rounded-full mb-4">
            <svg className="w-4 h-4 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
              <path d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" />
            </svg>
            <span className="text-sm font-semibold text-blue-700">Payer</span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-bold text-gray-900 mb-4">
            Register as a Payer
          </h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Set up your account to authorize recurring crypto payments
          </p>
        </div>

        {/* Registered status card */}
        {isRegistered && payerDetails && (
          <div className="bg-white rounded-2xl border border-gray-200 p-8 mb-8 shadow-lg">
            <div className="flex items-start justify-between mb-6">
              <div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">Account Status</h3>
                <p className="text-sm text-gray-600">Your payer account information</p>
              </div>
              {getStatusBadge(payerDetails.status)}
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Name</div>
                <div className="text-sm font-medium text-gray-900">{payerDetails.name}</div>
              </div>
              <div>
                <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Email</div>
                <div className="text-sm font-medium text-gray-900">{payerDetails.email}</div>
              </div>
              <div>
                <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Phone</div>
                <div className="text-sm font-medium text-gray-900">{payerDetails.phone}</div>
              </div>
              <div>
                <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Registered</div>
                <div className="text-sm font-medium text-gray-900">
                  {new Date(Number(payerDetails.registeredAt) * 1000).toLocaleDateString()}
                </div>
              </div>
            </div>

            {isVerified && (
              <div className="mt-6 pt-6 border-t border-gray-200">
                <Link
                  href="/payer/dashboard"
                  className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition-all shadow-lg hover:shadow-xl"
                >
                  Go to Dashboard
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </Link>
              </div>
            )}
          </div>
        )}

        {/* Registration form */}
        {!isRegistered && (
          <form onSubmit={handleRegister} className="bg-white rounded-2xl border border-gray-200 p-8 shadow-lg">
            {/* Wallet connection required */}
            {!address && (
              <div className="text-center py-16">
                <div className="w-20 h-20 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-6">
                  <svg className="w-10 h-10 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                </div>
                <h3 className="text-2xl font-bold text-gray-900 mb-3">Connect Your Wallet</h3>
                <p className="text-gray-600 mb-8 max-w-md mx-auto">Connect your Web3 wallet to begin registration</p>
                <button
                  type="button"
                  onClick={handleConnect}
                  className="px-8 py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition-all shadow-lg hover:shadow-xl"
                >
                  Connect Wallet
                </button>
              </div>
            )}

            {/* Form fields */}
            {address && (
              <div className="space-y-8">
                <div>
                  <h3 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
                    <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-sm">1</div>
                    Personal Information
                  </h3>

                  <div className="space-y-5">
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                        placeholder="John Doe"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                        placeholder="john@example.com"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">
                        Phone Number *
                      </label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                        placeholder="+1 (555) 000-0000"
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-8 border-t border-gray-200">
                  <h3 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
                    <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-sm">2</div>
                    Payment Preferences
                  </h3>

                  <div className="mb-6">
                    <label className="block text-sm font-semibold text-gray-700 mb-3">
                      Preferred Currencies *
                    </label>
                    <div className="grid grid-cols-3 gap-4">
                      {SUPPORTED_CURRENCIES.map((currency) => (
                        <button
                          key={currency.address}
                          type="button"
                          onClick={() => toggleCurrency(currency.address)}
                          className={`p-4 rounded-xl border-2 transition-all ${
                            preferredCurrencies.includes(currency.address)
                              ? 'border-blue-500 bg-blue-50 shadow-lg'
                              : 'border-gray-200 hover:border-gray-300 hover:shadow-md'
                          }`}
                        >
                          <div className="text-center">
                            <div className={`text-2xl font-bold mb-1 ${
                              preferredCurrencies.includes(currency.address) ? 'text-blue-600' : 'text-gray-900'
                            }`}>
                              {currency.symbol}
                            </div>
                            <div className="text-xs text-gray-500">{currency.name}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Maximum Spending Limit (USD)
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-semibold">$</span>
                      <input
                        type="number"
                        value={maxSpendingLimit}
                        onChange={(e) => setMaxSpendingLimit(e.target.value)}
                        className="w-full pl-8 pr-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                        placeholder="10000"
                        min="0"
                      />
                    </div>
                    <p className="text-xs text-gray-500 mt-2">
                      Maximum amount you can authorize for recurring payments
                    </p>
                  </div>
                </div>

                <div className="pt-8 border-t border-gray-200">
                  <button
                    type="submit"
                    disabled={isLoading || preferredCurrencies.length === 0}
                    className="w-full px-8 py-4 bg-gradient-to-r from-blue-600 to-blue-700 text-white font-semibold rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? (
                      <span className="flex items-center justify-center gap-3">
                        <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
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

        {/* Status message */}
        {status && (
          <div className={`mt-6 p-4 rounded-xl border shadow-sm ${
            status.includes('successful') || status.includes('verified')
              ? 'bg-green-50 border-green-200'
              : status.includes('Error') || status.includes('rejected')
              ? 'bg-red-50 border-red-200'
              : 'bg-blue-50 border-blue-200'
          }`}>
            <div className="flex items-start gap-3">
              <svg className="w-5 h-5 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
              </svg>
              <div className="flex-1">
                <p className={`text-sm font-medium ${
                  status.includes('successful') || status.includes('verified')
                    ? 'text-green-700'
                    : status.includes('Error') || status.includes('rejected')
                    ? 'text-red-700'
                    : 'text-blue-700'
                }`}>
                  {status}
                </p>
                {showNetworkError && (
                  <button
                    onClick={handleSwitchNetwork}
                    className="mt-3 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    Switch to {NETWORK_NAME}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
