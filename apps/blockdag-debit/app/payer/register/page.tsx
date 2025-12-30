'use client';

import { useState } from 'react';
import Link from 'next/link';
import { parseUnits } from 'ethers';
import {
  connectWallet,
  switchToAwakeningNetwork,
  NETWORK_NAME,
} from '@/lib/web3-universal';
import {
  registerPayer,
  getPayerDetails,
  isVerifiedPayer,
  isRegisteredPayer,
  setSpendingLimit,
  PayerType,
  PayerStatus,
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

export default function RegisterPayer() {
  const [address, setAddress] = useState<string | null>(null);
  const [signer, setSigner] = useState<any>(null);
  const [provider, setProvider] = useState<any>(null);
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

  const handleConnect = async () => {
    setStatus('');
    setShowNetworkError(false);

    try {
      const { provider, signer, address } = await connectWallet();
      setProvider(provider);
      setSigner(signer);
      setAddress(address);
      setStatus('Checking registration status...');

      // Check if already registered
      try {
        const registered = await isRegisteredPayer(provider, address);
        if (registered) {
          const details = await getPayerDetails(provider, address);
          setIsRegistered(true);
          setPayerDetails(details);
          setName(details.name);
          setEmail(details.email);
          setPhone(details.phone);
          setPreferredCurrencies(details.preferredCurrencies);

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
          setStatus('Ready to register');
        }
      } catch (err) {
        setStatus('Ready to register');
      }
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

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!signer) {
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
      const maxLimit = parseUnits(maxSpendingLimit, 8); // Fiat amount with 8 decimals

      const { receipt } = await registerPayer(signer, {
        name,
        email,
        phone,
        preferredCurrencies,
        maxSpendingLimit: maxLimit,
      });

      setStatus('Registration successful! Awaiting verification from admin.');
      setIsRegistered(true);

      // Refresh payer details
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

  const getStatusColor = (status: PayerStatus) => {
    switch (status) {
      case PayerStatus.VERIFIED:
        return 'text-green-400';
      case PayerStatus.PENDING:
        return 'text-yellow-400';
      case PayerStatus.REJECTED:
        return 'text-red-400';
      case PayerStatus.SUSPENDED:
        return 'text-orange-400';
      default:
        return 'text-gray-400';
    }
  };

  const getStatusText = (status: PayerStatus) => {
    switch (status) {
      case PayerStatus.UNVERIFIED:
        return 'Unverified';
      case PayerStatus.PENDING:
        return 'Pending Verification';
      case PayerStatus.VERIFIED:
        return 'Verified';
      case PayerStatus.REJECTED:
        return 'Rejected';
      case PayerStatus.SUSPENDED:
        return 'Suspended';
      default:
        return 'Unknown';
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-gray-900">
      {/* Header */}
      <header className="border-b border-gray-800 bg-gray-900/50 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex justify-between items-center">
            <div>
              <Link href="/" className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-400">
                BdagSwap Direct Debit
              </Link>
              <p className="text-sm text-gray-400 mt-1">Payer Registration</p>
            </div>
            {!address ? (
              <button
                onClick={handleConnect}
                className="px-6 py-2 bg-gradient-to-r from-blue-500 to-cyan-500 rounded-lg font-semibold hover:from-blue-600 hover:to-cyan-600 transition-all"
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
      <main className="max-w-3xl mx-auto px-6 py-12">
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
          <h2 className="text-xl font-bold mb-3">Register as a Payer</h2>
          <p className="text-gray-300 mb-2">
            To set up direct debit mandates and make automatic payments, you must register as a verified payer.
            This registration requires admin verification before you can create mandates.
          </p>
          <ul className="text-sm text-gray-400 space-y-1 mt-4">
            <li>• Provide your name and contact information</li>
            <li>• Select your preferred payment currencies (USDT, USDC, DAI)</li>
            <li>• Set a maximum spending limit for security</li>
            <li>• Wait for admin verification (required for mandate creation)</li>
            <li>• Once verified, you can authorize direct debit mandates</li>
          </ul>
        </div>

        {/* Registration Form */}
        <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-8">
          {!address ? (
            <div className="text-center py-12">
              <div className="text-6xl mb-4">🔌</div>
              <h3 className="text-xl font-semibold mb-2">Connect Your Wallet</h3>
              <p className="text-gray-400 mb-6">
                Connect your wallet to register as a payer
              </p>
              <button
                onClick={handleConnect}
                className="px-8 py-3 bg-gradient-to-r from-blue-500 to-cyan-500 rounded-lg font-semibold hover:from-blue-600 hover:to-cyan-600 transition-all"
              >
                Connect Wallet
              </button>
            </div>
          ) : isRegistered ? (
            <div>
              <div className="text-center py-6 mb-6">
                {payerDetails?.status === PayerStatus.VERIFIED ? (
                  <>
                    <div className="text-6xl mb-4">✅</div>
                    <h3 className="text-2xl font-bold text-green-400 mb-2">
                      Verified Payer
                    </h3>
                    <p className="text-gray-400">
                      You are registered and verified. You can now authorize mandates!
                    </p>
                  </>
                ) : payerDetails?.status === PayerStatus.PENDING ? (
                  <>
                    <div className="text-6xl mb-4">⏳</div>
                    <h3 className="text-2xl font-bold text-yellow-400 mb-2">
                      Awaiting Verification
                    </h3>
                    <p className="text-gray-400">
                      Your registration has been submitted. Please wait for admin verification.
                    </p>
                  </>
                ) : payerDetails?.status === PayerStatus.REJECTED ? (
                  <>
                    <div className="text-6xl mb-4">❌</div>
                    <h3 className="text-2xl font-bold text-red-400 mb-2">
                      Registration Rejected
                    </h3>
                    <p className="text-gray-400">
                      Your registration was not approved. Please contact support for assistance.
                    </p>
                  </>
                ) : payerDetails?.status === PayerStatus.SUSPENDED ? (
                  <>
                    <div className="text-6xl mb-4">⚠️</div>
                    <h3 className="text-2xl font-bold text-orange-400 mb-2">
                      Account Suspended
                    </h3>
                    <p className="text-gray-400">
                      Your account has been suspended. Please contact support.
                    </p>
                  </>
                ) : (
                  <>
                    <div className="text-6xl mb-4">📝</div>
                    <h3 className="text-2xl font-bold text-gray-400 mb-2">
                      Registered
                    </h3>
                    <p className="text-gray-400">
                      Your registration is pending verification.
                    </p>
                  </>
                )}
              </div>

              {/* Display Registration Details */}
              <div className="space-y-4 bg-gray-900/50 p-6 rounded-lg">
                <h4 className="font-semibold text-lg mb-4">Registration Details</h4>

                <div>
                  <label className="text-sm text-gray-400">Name</label>
                  <div className="text-white mt-1">{payerDetails?.name || name}</div>
                </div>

                <div>
                  <label className="text-sm text-gray-400">Email</label>
                  <div className="text-white mt-1">{payerDetails?.email || email}</div>
                </div>

                <div>
                  <label className="text-sm text-gray-400">Phone</label>
                  <div className="text-white mt-1">{payerDetails?.phone || phone}</div>
                </div>

                <div>
                  <label className="text-sm text-gray-400">Status</label>
                  <div className={`mt-1 font-semibold ${getStatusColor(payerDetails?.status || PayerStatus.UNVERIFIED)}`}>
                    {getStatusText(payerDetails?.status || PayerStatus.UNVERIFIED)}
                  </div>
                </div>

                <div>
                  <label className="text-sm text-gray-400">Preferred Currencies</label>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {(payerDetails?.preferredCurrencies || preferredCurrencies).map((addr: string) => {
                      const currency = SUPPORTED_CURRENCIES.find(c => c.address.toLowerCase() === addr.toLowerCase());
                      return (
                        <span
                          key={addr}
                          className="px-3 py-1 bg-blue-500/20 border border-blue-500/50 rounded-full text-sm text-blue-300"
                        >
                          {currency?.symbol || addr.slice(0, 6)}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="text-sm text-gray-400">Registered At</label>
                  <div className="text-white mt-1">
                    {payerDetails?.registeredAt
                      ? new Date(Number(payerDetails.registeredAt) * 1000).toLocaleString()
                      : 'N/A'
                    }
                  </div>
                </div>

                {isVerified && payerDetails?.verifiedAt > BigInt(0) && (
                  <div>
                    <label className="text-sm text-gray-400">Verified At</label>
                    <div className="text-white mt-1">
                      {new Date(Number(payerDetails.verifiedAt) * 1000).toLocaleString()}
                    </div>
                  </div>
                )}
              </div>

              {isVerified && (
                <div className="mt-6 text-center">
                  <Link
                    href="/mandates/create"
                    className="inline-block px-8 py-3 bg-gradient-to-r from-green-500 to-blue-500 rounded-lg font-semibold hover:from-green-600 hover:to-blue-600 transition-all"
                  >
                    Create Mandate
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleRegister} className="space-y-6">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Full Name <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="John Doe"
                  required
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-blue-500 transition-colors"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Your full legal name
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Email Address <span className="text-red-400">*</span>
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="john@example.com"
                  required
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-blue-500 transition-colors"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Contact email for payment notifications
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Phone Number <span className="text-red-400">*</span>
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 234 567 8900"
                  required
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-blue-500 transition-colors"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Contact phone number
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Max Spending Limit (USD) <span className="text-red-400">*</span>
                </label>
                <input
                  type="number"
                  value={maxSpendingLimit}
                  onChange={(e) => setMaxSpendingLimit(e.target.value)}
                  placeholder="10000"
                  min="0"
                  step="0.01"
                  required
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-blue-500 transition-colors"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Maximum amount you can spend per mandate (in USD equivalent)
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Preferred Currencies <span className="text-red-400">*</span>
                </label>
                <div className="space-y-3">
                  {SUPPORTED_CURRENCIES.map(currency => (
                    <label
                      key={currency.address}
                      className="flex items-center p-4 bg-gray-900 border border-gray-700 rounded-lg hover:border-blue-500 cursor-pointer transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={preferredCurrencies.includes(currency.address)}
                        onChange={() => toggleCurrency(currency.address)}
                        className="w-5 h-5 text-blue-500 bg-gray-800 border-gray-600 rounded focus:ring-blue-500 focus:ring-2"
                      />
                      <div className="ml-3 flex-1">
                        <div className="font-medium">{currency.name} ({currency.symbol})</div>
                        <div className="text-xs text-gray-500 mt-1">
                          {currency.address.slice(0, 10)}...{currency.address.slice(-8)}
                        </div>
                      </div>
                      <div className="text-sm text-gray-400">
                        {currency.decimals} decimals
                      </div>
                    </label>
                  ))}
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  Select which stablecoins you prefer to use for payments
                </p>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full px-6 py-3 bg-gradient-to-r from-blue-500 to-cyan-500 rounded-lg font-semibold hover:from-blue-600 hover:to-cyan-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? 'Registering...' : 'Register as Payer'}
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

        {/* Navigation Links */}
        <div className="mt-8 text-center space-x-4">
          <Link href="/" className="text-blue-400 hover:text-blue-300 transition-colors">
            ← Back to Swap
          </Link>
          {isVerified && (
            <>
              <span className="text-gray-600">|</span>
              <Link href="/mandates" className="text-blue-400 hover:text-blue-300 transition-colors">
                View Mandates
              </Link>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
