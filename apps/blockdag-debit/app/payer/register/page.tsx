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
      [PayerStatus.VERIFIED]: { text: 'Verified', color: 'text-green-700 bg-green-50' },
      [PayerStatus.PENDING]: { text: 'Pending', color: 'text-yellow-700 bg-yellow-50' },
      [PayerStatus.REJECTED]: { text: 'Rejected', color: 'text-red-700 bg-red-50' },
      [PayerStatus.SUSPENDED]: { text: 'Suspended', color: 'text-orange-700 bg-orange-50' },
      [PayerStatus.UNVERIFIED]: { text: 'Unverified', color: 'text-gray-700 bg-gray-50' },
    };
    const badge = badges[status] || badges[PayerStatus.UNVERIFIED];
    return (
      <span className={`px-2 py-1 rounded text-xs font-medium ${badge.color}`}>
        {badge.text}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Simple, clean navigation - same as landing page */}
      <nav className="border-b border-gray-200 bg-white">
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex items-center justify-between h-16">
            <Link href="/" className="flex items-center gap-2">
              <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-sm">BD</span>
              </div>
              <span className="font-semibold text-gray-900">BlockDAG Direct Debit</span>
            </Link>

            <div className="flex items-center gap-6">
              <Link href="/payer/dashboard" className="text-sm text-gray-600 hover:text-gray-900">
                Dashboard
              </Link>
              <Link href="/payee/register" className="text-sm text-gray-600 hover:text-gray-900">
                Business Registration
              </Link>

              {address ? (
                <div className="flex items-center gap-3">
                  <span className="text-sm text-gray-500">{NETWORK_NAME}</span>
                  <div className="px-3 py-1.5 bg-gray-100 rounded-lg text-sm font-mono text-gray-700">
                    {address.slice(0, 6)}...{address.slice(-4)}
                  </div>
                </div>
              ) : (
                <button
                  onClick={handleConnect}
                  className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Connect Wallet
                </button>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Main content */}
      <div className="max-w-3xl mx-auto px-6 py-16">
        {/* Header */}
        <div className="mb-12">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Payer Registration
          </h1>
          <p className="text-gray-600">
            Register to authorize recurring crypto payments
          </p>
        </div>

        {/* Registered status card */}
        {isRegistered && payerDetails && (
          <div className="bg-gray-50 rounded-lg border border-gray-200 p-6 mb-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-900">Account Status</h3>
              {getStatusBadge(payerDetails.status)}
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <div className="text-gray-500 mb-1">Name</div>
                <div className="text-gray-900 font-medium">{payerDetails.name}</div>
              </div>
              <div>
                <div className="text-gray-500 mb-1">Email</div>
                <div className="text-gray-900 font-medium">{payerDetails.email}</div>
              </div>
              <div>
                <div className="text-gray-500 mb-1">Phone</div>
                <div className="text-gray-900 font-medium">{payerDetails.phone}</div>
              </div>
              <div>
                <div className="text-gray-500 mb-1">Registered</div>
                <div className="text-gray-900 font-medium">
                  {new Date(Number(payerDetails.registeredAt) * 1000).toLocaleDateString()}
                </div>
              </div>
            </div>

            {isVerified && (
              <div className="mt-4 pt-4 border-t border-gray-200">
                <Link
                  href="/payer/dashboard"
                  className="inline-flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700 font-medium"
                >
                  Go to Dashboard →
                </Link>
              </div>
            )}
          </div>
        )}

        {/* Registration form */}
        {!isRegistered && (
          <form onSubmit={handleRegister} className="border border-gray-200 rounded-lg p-8">
            {/* Wallet connection required */}
            {!address && (
              <div className="text-center py-12">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Connect Your Wallet</h3>
                <p className="text-gray-600 mb-6">Connect your Web3 wallet to begin registration</p>
                <button
                  type="button"
                  onClick={handleConnect}
                  className="px-5 py-2.5 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Connect Wallet
                </button>
              </div>
            )}

            {/* Form fields */}
            {address && (
              <div className="space-y-6">
                <div>
                  <h3 className="font-semibold text-gray-900 mb-4">Personal Information</h3>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="John Doe"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="john@example.com"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">
                        Phone Number *
                      </label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="+1 (555) 000-0000"
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-6 border-t border-gray-200">
                  <h3 className="font-semibold text-gray-900 mb-4">Payment Preferences</h3>

                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Preferred Currencies *
                    </label>
                    <div className="grid grid-cols-3 gap-3">
                      {SUPPORTED_CURRENCIES.map((currency) => (
                        <button
                          key={currency.address}
                          type="button"
                          onClick={() => toggleCurrency(currency.address)}
                          className={`p-3 rounded-lg border transition-colors ${
                            preferredCurrencies.includes(currency.address)
                              ? 'border-blue-600 bg-blue-50'
                              : 'border-gray-300 hover:border-gray-400'
                          }`}
                        >
                          <div className="text-sm font-semibold text-gray-900">{currency.symbol}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      Maximum Spending Limit (USD)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>
                      <input
                        type="number"
                        value={maxSpendingLimit}
                        onChange={(e) => setMaxSpendingLimit(e.target.value)}
                        className="w-full pl-7 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="10000"
                        min="0"
                      />
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      Maximum amount you can authorize for recurring payments
                    </p>
                  </div>
                </div>

                <div className="pt-6 border-t border-gray-200">
                  <button
                    type="submit"
                    disabled={isLoading || preferredCurrencies.length === 0}
                    className="w-full px-5 py-2.5 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? 'Processing...' : 'Register as Payer'}
                  </button>
                </div>
              </div>
            )}
          </form>
        )}

        {/* Status message */}
        {status && (
          <div className={`mt-6 p-4 rounded-lg border ${
            status.includes('successful') || status.includes('verified')
              ? 'bg-green-50 border-green-200 text-green-700'
              : status.includes('Error') || status.includes('rejected')
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-blue-50 border-blue-200 text-blue-700'
          }`}>
            <p className="text-sm">{status}</p>
            {showNetworkError && (
              <button
                onClick={handleSwitchNetwork}
                className="mt-2 px-3 py-1.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
              >
                Switch to {NETWORK_NAME}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
