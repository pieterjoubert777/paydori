'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useWallet, NETWORK_NAME } from '@/contexts/WalletContext';
import {
  registerPayee,
  getPayeeDetails,
  isVerifiedPayee,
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

export default function RegisterPayee() {
  const { address, provider, connect, switchNetwork, error: walletError } = useWallet();
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [showNetworkError, setShowNetworkError] = useState(false);

  // Form fields
  const [legalName, setLegalName] = useState('');
  const [businessNumber, setBusinessNumber] = useState('');
  const [creditorSchemeId, setCreditorSchemeId] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [acceptedCurrencies, setAcceptedCurrencies] = useState<string[]>([]);

  // Registration status
  const [isRegistered, setIsRegistered] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [payeeDetails, setPayeeDetails] = useState<any>(null);

  // Check registration status when wallet is connected
  useEffect(() => {
    const checkRegistration = async () => {
      if (!address || !provider) return;

      setStatus('Checking registration status...');

      try {
        const details = await getPayeeDetails(provider, address);
        if (details.registeredAt > BigInt(0)) {
          setIsRegistered(true);
          setPayeeDetails(details);
          // DO NOT auto-populate form fields - user must manually enter data

          const verified = await isVerifiedPayee(provider, address);
          setIsVerified(verified);

          setStatus(verified ? 'You are a verified payee!' : 'Awaiting verification...');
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

    if (!legalName || !businessNumber || !contactEmail) {
      setStatus('Please fill in all required fields');
      return;
    }

    if (acceptedCurrencies.length === 0) {
      setStatus('Please select at least one accepted currency');
      return;
    }

    setIsLoading(true);
    setStatus('Submitting registration...');

    try {
      const signer = await provider.getSigner();
      const receipt = await registerPayee(
        signer,
        legalName,
        businessNumber,
        creditorSchemeId || '',
        contactEmail,
        acceptedCurrencies
      );

      setStatus('Registration successful! Awaiting verification from admin.');
      setIsRegistered(true);

      if (provider && address) {
        const details = await getPayeeDetails(provider, address);
        setPayeeDetails(details);
      }
    } catch (err: any) {
      console.error('Registration error:', err);
      setStatus(err.message);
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
              <Link href="/payee/dashboard" className="text-sm text-gray-600 hover:text-gray-900">
                Dashboard
              </Link>
              <Link href="/payer/register" className="text-sm text-gray-600 hover:text-gray-900">
                Payer Registration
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
            Business Registration
          </h1>
          <p className="text-gray-600">
            Register your business to collect recurring crypto payments
          </p>
        </div>

        {/* Registered status card */}
        {isRegistered && payeeDetails && (
          <div className="bg-gray-50 rounded-lg border border-gray-200 p-6 mb-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-900">Business Account Status</h3>
              <span className={`px-2 py-1 rounded text-xs font-medium ${
                isVerified
                  ? 'text-green-700 bg-green-50'
                  : 'text-yellow-700 bg-yellow-50'
              }`}>
                {isVerified ? 'Verified' : 'Pending'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <div className="text-gray-500 mb-1">Legal Name</div>
                <div className="text-gray-900 font-medium">{payeeDetails.legalName}</div>
              </div>
              <div>
                <div className="text-gray-500 mb-1">Business Number</div>
                <div className="text-gray-900 font-medium">{payeeDetails.businessNumber}</div>
              </div>
              <div>
                <div className="text-gray-500 mb-1">Contact Email</div>
                <div className="text-gray-900 font-medium">{payeeDetails.contactEmail}</div>
              </div>
              <div>
                <div className="text-gray-500 mb-1">Registered</div>
                <div className="text-gray-900 font-medium">
                  {new Date(Number(payeeDetails.registeredAt) * 1000).toLocaleDateString()}
                </div>
              </div>
            </div>

            {isVerified && (
              <div className="mt-4 pt-4 border-t border-gray-200">
                <Link
                  href="/payee/dashboard"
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
                <p className="text-gray-600 mb-6">Connect your Web3 wallet to begin business registration</p>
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
                  <h3 className="font-semibold text-gray-900 mb-4">Business Information</h3>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">
                        Legal Business Name *
                      </label>
                      <input
                        type="text"
                        value={legalName}
                        onChange={(e) => setLegalName(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="Acme Corporation Inc."
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">
                        Business Registration Number *
                      </label>
                      <input
                        type="text"
                        value={businessNumber}
                        onChange={(e) => setBusinessNumber(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="123456789"
                        required
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        Official business registration or tax ID number
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">
                        Creditor Scheme ID <span className="text-gray-400">(Optional)</span>
                      </label>
                      <input
                        type="text"
                        value={creditorSchemeId}
                        onChange={(e) => setCreditorSchemeId(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="CRED-12345"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        ISO 20022 creditor identifier if applicable
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">
                        Business Contact Email *
                      </label>
                      <input
                        type="email"
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="billing@acme.com"
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-6 border-t border-gray-200">
                  <h3 className="font-semibold text-gray-900 mb-4">Accepted Currencies</h3>

                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Select which currencies you'll accept for payments *
                    </label>
                    <div className="grid grid-cols-3 gap-3">
                      {SUPPORTED_CURRENCIES.map((currency) => (
                        <button
                          key={currency.address}
                          type="button"
                          onClick={() => toggleCurrency(currency.address)}
                          className={`p-3 rounded-lg border transition-colors ${
                            acceptedCurrencies.includes(currency.address)
                              ? 'border-blue-600 bg-blue-50'
                              : 'border-gray-300 hover:border-gray-400'
                          }`}
                        >
                          <div className="text-sm font-semibold text-gray-900">{currency.symbol}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-6 border-t border-gray-200">
                  <button
                    type="submit"
                    disabled={isLoading || acceptedCurrencies.length === 0}
                    className="w-full px-5 py-2.5 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? 'Processing...' : 'Register Business'}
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
