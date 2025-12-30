'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  connectWallet,
  switchToAwakeningNetwork,
  NETWORK_NAME,
} from '@/lib/web3-universal';
import {
  getPayeeMandates,
  getMandateDetails,
  submitPaymentRequest,
  formatMandateStatus,
  MandateStatus,
} from '@/lib/web3-directdebit';
import { formatUnits } from 'ethers';

interface MandateOption {
  address: string;
  details: any;
}

export default function SubmitPayment() {
  const [address, setAddress] = useState<string | null>(null);
  const [signer, setSigner] = useState<any>(null);
  const [provider, setProvider] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [showNetworkError, setShowNetworkError] = useState(false);

  const [mandates, setMandates] = useState<MandateOption[]>([]);
  const [selectedMandate, setSelectedMandate] = useState<string>('');
  const [mandateDetails, setMandateDetails] = useState<any>(null);

  // Form fields
  const [amount, setAmount] = useState('');
  const [actionDate, setActionDate] = useState('');
  const [description, setDescription] = useState('');
  const [endToEndId, setEndToEndId] = useState('');

  // Success state
  const [submittedPaymentId, setSubmittedPaymentId] = useState<string | null>(null);

  useEffect(() => {
    // Generate unique end-to-end ID
    const e2eId = `E2E-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
    setEndToEndId(e2eId);

    // Set default action date to today
    const today = new Date().toISOString().split('T')[0];
    setActionDate(today);
  }, []);

  const handleConnect = async () => {
    setStatus('');
    setShowNetworkError(false);

    try {
      const { provider, signer, address } = await connectWallet();
      setProvider(provider);
      setSigner(signer);
      setAddress(address);
      setStatus('Loading your mandates...');

      // Load mandates where user is payee
      await loadMandates(provider, address);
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

  const loadMandates = async (prov: any, addr: string) => {
    setIsLoading(true);

    try {
      const mandateAddresses = await getPayeeMandates(prov, addr);
      const mandateOptions: MandateOption[] = [];

      for (const mandateAddr of mandateAddresses) {
        try {
          const details = await getMandateDetails(prov, mandateAddr);

          // Only include active mandates
          if (details.status === MandateStatus.ACTIVE) {
            mandateOptions.push({
              address: mandateAddr,
              details,
            });
          }
        } catch (err) {
          console.error(`Error loading mandate ${mandateAddr}:`, err);
        }
      }

      setMandates(mandateOptions);
      setStatus(mandateOptions.length === 0 ? 'No active mandates found' : '');
    } catch (err: any) {
      console.error('Error loading mandates:', err);
      setStatus('Error loading mandates');
    } finally {
      setIsLoading(false);
    }
  };

  const handleMandateSelect = async (mandateAddress: string) => {
    setSelectedMandate(mandateAddress);

    if (!mandateAddress) {
      setMandateDetails(null);
      return;
    }

    const mandate = mandates.find(m => m.address === mandateAddress);
    if (mandate) {
      setMandateDetails(mandate.details);

      // Pre-fill amount with recurring amount if available
      if (mandate.details.recurringAmount > BigInt(0)) {
        setAmount(formatUnits(mandate.details.recurringAmount, 18));
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!signer || !selectedMandate) {
      setStatus('Please select a mandate');
      return;
    }

    setIsLoading(true);
    setStatus('Submitting payment request...');

    try {
      const actionDateObj = new Date(actionDate);

      const result = await submitPaymentRequest(signer, {
        mandateAddress: selectedMandate,
        amount,
        actionDate: actionDateObj,
        description,
        endToEndId,
      });

      setStatus('Payment request submitted successfully!');
      setSubmittedPaymentId(result.paymentId ? result.paymentId.toString() : null);
    } catch (err: any) {
      console.error('Payment submission error:', err);
      setStatus(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  if (submittedPaymentId) {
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
            <h2 className="text-2xl font-bold text-green-400 mb-4">Payment Request Submitted!</h2>
            <p className="text-gray-300 mb-6">
              Your payment request has been submitted to the queue.
            </p>

            <div className="bg-gray-900/50 p-6 rounded-lg mb-6 text-left">
              <h3 className="font-semibold mb-4">Payment Details</h3>
              <div className="space-y-2 text-sm">
                <div>
                  <span className="text-gray-400">Payment ID:</span>
                  <div className="font-mono text-purple-400">{submittedPaymentId}</div>
                </div>
                <div>
                  <span className="text-gray-400">End-to-End ID:</span>
                  <div className="font-mono">{endToEndId}</div>
                </div>
                <div>
                  <span className="text-gray-400">Amount:</span>
                  <div>{amount} tokens</div>
                </div>
                <div>
                  <span className="text-gray-400">Action Date:</span>
                  <div>{new Date(actionDate).toLocaleDateString()}</div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="p-4 bg-blue-900/30 border border-blue-500 rounded-lg text-sm">
                <p className="text-blue-300">
                  <strong>Next:</strong> The payment will be executed automatically on or after the action date.
                </p>
              </div>

              <div className="flex gap-3">
                <Link
                  href="/payments/queue"
                  className="flex-1 px-6 py-3 bg-gradient-to-r from-green-500 to-blue-500 rounded-lg font-semibold hover:from-green-600 hover:to-blue-600 transition-all text-center"
                >
                  View Payment Queue
                </Link>
                <button
                  onClick={() => {
                    setSubmittedPaymentId(null);
                    setSelectedMandate('');
                    setAmount('');
                    setDescription('');
                    const e2eId = `E2E-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
                    setEndToEndId(e2eId);
                  }}
                  className="flex-1 px-6 py-3 bg-gray-700 rounded-lg font-semibold hover:bg-gray-600 transition-all"
                >
                  Submit Another
                </button>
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
              <p className="text-sm text-gray-400 mt-1">Submit Payment Request</p>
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
          <h2 className="text-xl font-bold mb-3">Submit Payment Request</h2>
          <p className="text-gray-300 mb-2">
            As a payee, you can submit payment requests against active mandates. The payment will be executed automatically on the specified action date.
          </p>
          <ul className="text-sm text-gray-400 space-y-1 mt-4">
            <li>• Select an active mandate from your collection</li>
            <li>• Specify the amount (must not exceed mandate maximum)</li>
            <li>• Set the action date (when payment should be collected)</li>
          </ul>
        </div>

        {/* Payment Form */}
        <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-8">
          {!address ? (
            <div className="text-center py-12">
              <div className="text-6xl mb-4">🔌</div>
              <h3 className="text-xl font-semibold mb-2">Connect Your Wallet</h3>
              <p className="text-gray-400 mb-6">
                Connect your wallet to submit payment requests
              </p>
              <button
                onClick={handleConnect}
                className="px-8 py-3 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg font-semibold hover:from-purple-600 hover:to-pink-600 transition-all"
              >
                Connect Wallet
              </button>
            </div>
          ) : isLoading && mandates.length === 0 ? (
            <div className="text-center py-12">
              <div className="text-4xl mb-4">⏳</div>
              <p className="text-gray-400">Loading mandates...</p>
            </div>
          ) : mandates.length === 0 ? (
            <div className="text-center py-12">
              <div className="text-6xl mb-4">📋</div>
              <h3 className="text-xl font-semibold mb-2">No Active Mandates</h3>
              <p className="text-gray-400 mb-6">
                You don't have any active mandates to collect payments from.
              </p>
              <Link
                href="/mandates"
                className="inline-block px-8 py-3 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg font-semibold hover:from-purple-600 hover:to-pink-600 transition-all"
              >
                View Mandates
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Mandate Selection */}
              <div>
                <label className="block text-sm font-medium mb-2">
                  Select Mandate <span className="text-red-400">*</span>
                </label>
                <select
                  value={selectedMandate}
                  onChange={(e) => handleMandateSelect(e.target.value)}
                  required
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors"
                >
                  <option value="">-- Select a mandate --</option>
                  {mandates.map((mandate) => (
                    <option key={mandate.address} value={mandate.address}>
                      {mandate.details.mandateReference} - Max: {formatUnits(mandate.details.maxAmount, 18)} tokens
                    </option>
                  ))}
                </select>
              </div>

              {/* Mandate Details Display */}
              {mandateDetails && (
                <div className="p-4 bg-gray-900/50 border border-gray-600 rounded-lg">
                  <h4 className="font-semibold mb-3">Mandate Details</h4>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <div className="text-gray-400">Payer</div>
                      <div className="font-mono text-xs">{mandateDetails.payer.slice(0, 10)}...{mandateDetails.payer.slice(-8)}</div>
                    </div>
                    <div>
                      <div className="text-gray-400">Max Amount</div>
                      <div className="text-purple-400 font-semibold">{formatUnits(mandateDetails.maxAmount, 18)} tokens</div>
                    </div>
                    <div>
                      <div className="text-gray-400">Status</div>
                      <div className="text-green-400">{formatMandateStatus(mandateDetails.status)}</div>
                    </div>
                    <div>
                      <div className="text-gray-400">Frequency</div>
                      <div>
                        {mandateDetails.frequency === BigInt(0)
                          ? 'One-time'
                          : `Every ${Number(mandateDetails.frequency)} sec`
                        }
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Payment Details */}
              <div className="pb-6 border-b border-gray-700">
                <h3 className="text-lg font-semibold mb-4">Payment Details</h3>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Amount <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0.00"
                      required
                      max={mandateDetails ? formatUnits(mandateDetails.maxAmount, 18) : undefined}
                      className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors"
                    />
                    {mandateDetails && (
                      <p className="text-xs text-gray-500 mt-1">
                        Maximum allowed: {formatUnits(mandateDetails.maxAmount, 18)} tokens
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Action Date <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="date"
                      value={actionDate}
                      onChange={(e) => setActionDate(e.target.value)}
                      required
                      min={new Date().toISOString().split('T')[0]}
                      className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      The date when payment should be executed
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Description
                    </label>
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Payment description or reference"
                      className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      End-to-End ID <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      value={endToEndId}
                      onChange={(e) => setEndToEndId(e.target.value)}
                      required
                      className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors font-mono text-sm"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Unique identifier for this payment (auto-generated)
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading || !selectedMandate}
                className="w-full px-6 py-3 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg font-semibold hover:from-purple-600 hover:to-pink-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? 'Submitting...' : 'Submit Payment Request'}
              </button>
            </form>
          )}
        </div>

        {/* Status Message */}
        {status && !showNetworkError && !isLoading && (
          <div className="mt-6 p-4 bg-gray-800/50 border border-gray-700 rounded-lg">
            <p className="text-center text-sm text-gray-300">{status}</p>
          </div>
        )}

        {/* Navigation */}
        <div className="mt-8 text-center space-x-4">
          <Link href="/payments/queue" className="text-purple-400 hover:text-purple-300 transition-colors">
            Payment Queue →
          </Link>
          <span className="text-gray-600">|</span>
          <Link href="/mandates" className="text-purple-400 hover:text-purple-300 transition-colors">
            My Mandates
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
