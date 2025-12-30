'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  connectWallet,
  switchToAwakeningNetwork,
  NETWORK_NAME,
} from '@/lib/web3-universal';
import {
  registerPayee,
  getPayeeDetails,
  isVerifiedPayee,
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

export default function RegisterPayee() {
  const [address, setAddress] = useState<string | null>(null);
  const [signer, setSigner] = useState<any>(null);
  const [provider, setProvider] = useState<any>(null);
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
        const details = await getPayeeDetails(provider, address);
        if (details.registeredAt > BigInt(0)) {
          setIsRegistered(true);
          setPayeeDetails(details);
          setLegalName(details.legalName);
          setBusinessNumber(details.businessNumber);
          setCreditorSchemeId(details.creditorSchemeId);
          setContactEmail(details.contactEmail);
          setAcceptedCurrencies(details.acceptedCurrencies);

          const verified = await isVerifiedPayee(provider, address);
          setIsVerified(verified);

          setStatus(verified ? 'You are a verified payee!' : 'Awaiting verification...');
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

      // Refresh payee details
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
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900 to-gray-900">
      {/* Header */}
      <header className="border-b border-gray-800 bg-gray-900/50 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex justify-between items-center">
            <div>
              <Link href="/" className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400">
                BdagSwap Direct Debit
              </Link>
              <p className="text-sm text-gray-400 mt-1">Payee Registration</p>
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
          <h2 className="text-xl font-bold mb-3">Register as a Payee (Creditor)</h2>
          <p className="text-gray-300 mb-2">
            To collect direct debit payments, you must register as a verified payee.
            This registration requires admin verification before you can create mandates.
          </p>
          <ul className="text-sm text-gray-400 space-y-1 mt-4">
            <li>• Provide your legal business name and registration number</li>
            <li>• Add contact email for payment notifications</li>
            <li>• Select which stablecoins (USDT, USDC, DAI) you accept</li>
            <li>• Optional: Add your creditor scheme ID (for SEPA compliance)</li>
            <li>• Wait for admin verification (required for mandate creation)</li>
          </ul>
        </div>

        {/* Registration Form */}
        <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-8">
          {!address ? (
            <div className="text-center py-12">
              <div className="text-6xl mb-4">🔌</div>
              <h3 className="text-xl font-semibold mb-2">Connect Your Wallet</h3>
              <p className="text-gray-400 mb-6">
                Connect your wallet to register as a payee
              </p>
              <button
                onClick={handleConnect}
                className="px-8 py-3 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg font-semibold hover:from-purple-600 hover:to-pink-600 transition-all"
              >
                Connect Wallet
              </button>
            </div>
          ) : isRegistered ? (
            <div>
              <div className="text-center py-6 mb-6">
                {isVerified ? (
                  <>
                    <div className="text-6xl mb-4">✅</div>
                    <h3 className="text-2xl font-bold text-green-400 mb-2">
                      Verified Payee
                    </h3>
                    <p className="text-gray-400">
                      You are registered and verified. You can now create mandates!
                    </p>
                  </>
                ) : (
                  <>
                    <div className="text-6xl mb-4">⏳</div>
                    <h3 className="text-2xl font-bold text-yellow-400 mb-2">
                      Awaiting Verification
                    </h3>
                    <p className="text-gray-400">
                      Your registration has been submitted. Please wait for admin verification.
                    </p>
                  </>
                )}
              </div>

              {/* Display Registration Details */}
              <div className="space-y-4 bg-gray-900/50 p-6 rounded-lg">
                <h4 className="font-semibold text-lg mb-4">Registration Details</h4>

                <div>
                  <label className="text-sm text-gray-400">Legal Name</label>
                  <div className="text-white mt-1">{payeeDetails?.legalName || legalName}</div>
                </div>

                <div>
                  <label className="text-sm text-gray-400">Business Number</label>
                  <div className="text-white mt-1">{payeeDetails?.businessNumber || businessNumber}</div>
                </div>

                {creditorSchemeId && (
                  <div>
                    <label className="text-sm text-gray-400">Creditor Scheme ID</label>
                    <div className="text-white mt-1">{creditorSchemeId}</div>
                  </div>
                )}

                <div>
                  <label className="text-sm text-gray-400">Contact Email</label>
                  <div className="text-white mt-1">{payeeDetails?.contactEmail || contactEmail}</div>
                </div>

                <div>
                  <label className="text-sm text-gray-400">Accepted Currencies</label>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {(payeeDetails?.acceptedCurrencies || acceptedCurrencies).map((addr: string) => {
                      const currency = SUPPORTED_CURRENCIES.find(c => c.address.toLowerCase() === addr.toLowerCase());
                      return (
                        <span
                          key={addr}
                          className="px-3 py-1 bg-purple-500/20 border border-purple-500/50 rounded-full text-sm text-purple-300"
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
                    {payeeDetails?.registeredAt
                      ? new Date(Number(payeeDetails.registeredAt) * 1000).toLocaleString()
                      : 'N/A'
                    }
                  </div>
                </div>

                {isVerified && payeeDetails?.verifiedAt > BigInt(0) && (
                  <div>
                    <label className="text-sm text-gray-400">Verified At</label>
                    <div className="text-white mt-1">
                      {new Date(Number(payeeDetails.verifiedAt) * 1000).toLocaleString()}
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
                  Legal Name <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                  placeholder="Company Name Ltd."
                  required
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Your legal business or company name
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Business Number <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  value={businessNumber}
                  onChange={(e) => setBusinessNumber(e.target.value)}
                  placeholder="123456789"
                  required
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Tax ID or business registration number
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Creditor Scheme ID <span className="text-gray-500">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={creditorSchemeId}
                  onChange={(e) => setCreditorSchemeId(e.target.value)}
                  placeholder="DE98ZZZ09999999999"
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors"
                />
                <p className="text-xs text-gray-500 mt-1">
                  SEPA creditor scheme ID or equivalent (if applicable)
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Contact Email <span className="text-red-400">*</span>
                </label>
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="contact@business.com"
                  required
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Contact email for payment notifications
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Accepted Currencies <span className="text-red-400">*</span>
                </label>
                <div className="space-y-3">
                  {SUPPORTED_CURRENCIES.map(currency => (
                    <label
                      key={currency.address}
                      className="flex items-center p-4 bg-gray-900 border border-gray-700 rounded-lg hover:border-purple-500 cursor-pointer transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={acceptedCurrencies.includes(currency.address)}
                        onChange={() => toggleCurrency(currency.address)}
                        className="w-5 h-5 text-purple-500 bg-gray-800 border-gray-600 rounded focus:ring-purple-500 focus:ring-2"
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
                  Select the stablecoins you want to accept for payments
                </p>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full px-6 py-3 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg font-semibold hover:from-purple-600 hover:to-pink-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? 'Registering...' : 'Register as Payee'}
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
          <Link href="/" className="text-purple-400 hover:text-purple-300 transition-colors">
            ← Back to Swap
          </Link>
          {isVerified && (
            <>
              <span className="text-gray-600">|</span>
              <Link href="/mandates" className="text-purple-400 hover:text-purple-300 transition-colors">
                View Mandates
              </Link>
              <span className="text-gray-600">|</span>
              <Link href="/payments/submit" className="text-purple-400 hover:text-purple-300 transition-colors">
                Submit Payment
              </Link>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
