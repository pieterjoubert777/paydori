'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  connectWallet,
  switchToAwakeningNetwork,
  NETWORK_NAME,
} from '@/lib/web3-universal';
import {
  getMandateDetails,
  activateMandate,
  suspendMandate,
  resumeMandate,
  cancelMandate,
  amendMandateMaxAmount,
  formatMandateStatus,
  formatTransactionType,
  MandateStatus,
} from '@/lib/web3-directdebit';
import { formatUnits } from 'ethers';

export default function MandateDetail() {
  const params = useParams();
  const mandateId = params.mandateId as string;

  const [address, setAddress] = useState<string | null>(null);
  const [signer, setSigner] = useState<any>(null);
  const [provider, setProvider] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [showNetworkError, setShowNetworkError] = useState(false);

  const [mandate, setMandate] = useState<any>(null);
  const [isPayer, setIsPayer] = useState(false);
  const [isPayee, setIsPayee] = useState(false);

  // Amendment modal
  const [showAmendModal, setShowAmendModal] = useState(false);
  const [newMaxAmount, setNewMaxAmount] = useState('');

  const handleConnect = async () => {
    setStatus('');
    setShowNetworkError(false);

    try {
      const { provider, signer, address } = await connectWallet();
      setProvider(provider);
      setSigner(signer);
      setAddress(address);
      setStatus('Loading mandate...');

      await loadMandate(provider, address);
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

  const loadMandate = async (prov: any, addr: string) => {
    setIsLoading(true);
    setStatus('Loading mandate details...');

    try {
      const details = await getMandateDetails(prov, mandateId);
      setMandate(details);

      setIsPayer(details.payer.toLowerCase() === addr.toLowerCase());
      setIsPayee(details.payee.toLowerCase() === addr.toLowerCase());

      setStatus('');
    } catch (err: any) {
      console.error('Error loading mandate:', err);
      setStatus('Error loading mandate details');
    } finally {
      setIsLoading(false);
    }
  };

  const handleActivate = async () => {
    if (!signer) return;

    setIsLoading(true);
    setStatus('Activating mandate...');

    try {
      await activateMandate(signer, mandateId);
      setStatus('Mandate activated successfully!');
      await loadMandate(provider, address!);
    } catch (err: any) {
      console.error('Activation error:', err);
      setStatus(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSuspend = async () => {
    if (!signer) return;

    setIsLoading(true);
    setStatus('Suspending mandate...');

    try {
      await suspendMandate(signer, mandateId);
      setStatus('Mandate suspended successfully!');
      await loadMandate(provider, address!);
    } catch (err: any) {
      console.error('Suspension error:', err);
      setStatus(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResume = async () => {
    if (!signer) return;

    setIsLoading(true);
    setStatus('Resuming mandate...');

    try {
      await resumeMandate(signer, mandateId);
      setStatus('Mandate resumed successfully!');
      await loadMandate(provider, address!);
    } catch (err: any) {
      console.error('Resume error:', err);
      setStatus(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!signer) return;

    const confirmed = window.confirm(
      'Are you sure you want to cancel this mandate? This action cannot be undone.'
    );

    if (!confirmed) return;

    setIsLoading(true);
    setStatus('Cancelling mandate...');

    try {
      await cancelMandate(signer, mandateId);
      setStatus('Mandate cancelled successfully!');
      await loadMandate(provider, address!);
    } catch (err: any) {
      console.error('Cancellation error:', err);
      setStatus(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAmendMaxAmount = async () => {
    if (!signer || !newMaxAmount) return;

    setIsLoading(true);
    setStatus('Amending max amount...');

    try {
      await amendMandateMaxAmount(signer, mandateId, newMaxAmount);
      setStatus('Max amount amended successfully!');
      setShowAmendModal(false);
      setNewMaxAmount('');
      await loadMandate(provider, address!);
    } catch (err: any) {
      console.error('Amendment error:', err);
      setStatus(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusColor = (status: MandateStatus) => {
    switch (status) {
      case MandateStatus.ACTIVE:
        return 'text-green-400 bg-green-900/30 border-green-500';
      case MandateStatus.PENDING:
        return 'text-yellow-400 bg-yellow-900/30 border-yellow-500';
      case MandateStatus.SUSPENDED:
        return 'text-orange-400 bg-orange-900/30 border-orange-500';
      case MandateStatus.CANCELLED:
        return 'text-red-400 bg-red-900/30 border-red-500';
      default:
        return 'text-gray-400 bg-gray-900/30 border-gray-500';
    }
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
              <p className="text-sm text-gray-400 mt-1">Mandate Details</p>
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
      <main className="max-w-5xl mx-auto px-6 py-12">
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

        {!address ? (
          <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-12 text-center">
            <div className="text-6xl mb-4">🔌</div>
            <h3 className="text-xl font-semibold mb-2">Connect Your Wallet</h3>
            <p className="text-gray-400 mb-6">
              Connect your wallet to view mandate details
            </p>
            <button
              onClick={handleConnect}
              className="px-8 py-3 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg font-semibold hover:from-purple-600 hover:to-pink-600 transition-all"
            >
              Connect Wallet
            </button>
          </div>
        ) : isLoading && !mandate ? (
          <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-12 text-center">
            <div className="text-4xl mb-4">⏳</div>
            <p className="text-gray-400">Loading mandate details...</p>
          </div>
        ) : mandate ? (
          <>
            {/* Mandate Header */}
            <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-6 mb-6">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <div className="text-sm text-gray-400 mb-1">Mandate Reference</div>
                  <div className="text-2xl font-bold">{mandate.mandateReference}</div>
                  <div className="text-xs font-mono text-gray-500 mt-2">{mandateId}</div>
                </div>
                <div className={`px-4 py-2 rounded-lg border text-sm font-semibold ${getStatusColor(mandate.status)}`}>
                  {formatMandateStatus(mandate.status)}
                </div>
              </div>

              {isPayer && (
                <div className="text-sm text-blue-400 bg-blue-900/30 px-3 py-1 rounded inline-block">
                  You are the Payer
                </div>
              )}
              {isPayee && (
                <div className="text-sm text-green-400 bg-green-900/30 px-3 py-1 rounded inline-block">
                  You are the Payee
                </div>
              )}
            </div>

            {/* Mandate Details Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              {/* Parties */}
              <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-6">
                <h3 className="text-lg font-semibold mb-4">Parties</h3>
                <div className="space-y-3">
                  <div>
                    <div className="text-sm text-gray-400 mb-1">Payer</div>
                    <div className="font-mono text-sm">{mandate.payer}</div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-400 mb-1">Payee</div>
                    <div className="font-mono text-sm">{mandate.payee}</div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-400 mb-1">Creditor Scheme ID</div>
                    <div className="text-sm">{mandate.creditorSchemeId || 'N/A'}</div>
                  </div>
                </div>
              </div>

              {/* Payment Terms */}
              <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-6">
                <h3 className="text-lg font-semibold mb-4">Payment Terms</h3>
                <div className="space-y-3">
                  <div>
                    <div className="text-sm text-gray-400 mb-1">Transaction Type</div>
                    <div className="font-semibold">{formatTransactionType(mandate.txType)}</div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-400 mb-1">Maximum Amount</div>
                    <div className="text-lg font-bold text-purple-400">
                      {formatUnits(mandate.maxAmount, 18)} tokens
                    </div>
                  </div>
                  {mandate.recurringAmount > BigInt(0) && (
                    <div>
                      <div className="text-sm text-gray-400 mb-1">Recurring Amount</div>
                      <div className="font-semibold">
                        {formatUnits(mandate.recurringAmount, 18)} tokens
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Schedule */}
              <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-6">
                <h3 className="text-lg font-semibold mb-4">Schedule</h3>
                <div className="space-y-3">
                  <div>
                    <div className="text-sm text-gray-400 mb-1">Start Date</div>
                    <div>{new Date(Number(mandate.startDate) * 1000).toLocaleDateString()}</div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-400 mb-1">End Date</div>
                    <div>
                      {mandate.endDate > BigInt(0)
                        ? new Date(Number(mandate.endDate) * 1000).toLocaleDateString()
                        : 'Indefinite'
                      }
                    </div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-400 mb-1">Frequency</div>
                    <div>
                      {mandate.frequency === BigInt(0)
                        ? 'One-time'
                        : `Every ${Number(mandate.frequency)} seconds`
                      }
                    </div>
                  </div>
                </div>
              </div>

              {/* Metadata */}
              <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-6">
                <h3 className="text-lg font-semibold mb-4">Metadata</h3>
                <div className="space-y-3">
                  <div>
                    <div className="text-sm text-gray-400 mb-1">Created</div>
                    <div>{new Date(Number(mandate.createdAt) * 1000).toLocaleString()}</div>
                  </div>
                  {mandate.activatedAt > BigInt(0) && (
                    <div>
                      <div className="text-sm text-gray-400 mb-1">Activated</div>
                      <div>{new Date(Number(mandate.activatedAt) * 1000).toLocaleString()}</div>
                    </div>
                  )}
                  {mandate.mac && (
                    <div>
                      <div className="text-sm text-gray-400 mb-1">MAC</div>
                      <div className="font-mono text-sm">{mandate.mac}</div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Actions */}
            {isPayer && mandate.status !== MandateStatus.CANCELLED && (
              <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-6 mb-6">
                <h3 className="text-lg font-semibold mb-4">Actions</h3>
                <div className="flex flex-wrap gap-3">
                  {mandate.status === MandateStatus.PENDING && (
                    <button
                      onClick={handleActivate}
                      disabled={isLoading}
                      className="px-6 py-2 bg-green-600 rounded-lg font-semibold hover:bg-green-700 transition-all disabled:opacity-50"
                    >
                      Activate Mandate
                    </button>
                  )}

                  {mandate.status === MandateStatus.ACTIVE && (
                    <>
                      <button
                        onClick={handleSuspend}
                        disabled={isLoading}
                        className="px-6 py-2 bg-orange-600 rounded-lg font-semibold hover:bg-orange-700 transition-all disabled:opacity-50"
                      >
                        Suspend
                      </button>
                      <button
                        onClick={() => setShowAmendModal(true)}
                        disabled={isLoading}
                        className="px-6 py-2 bg-blue-600 rounded-lg font-semibold hover:bg-blue-700 transition-all disabled:opacity-50"
                      >
                        Amend Max Amount
                      </button>
                    </>
                  )}

                  {mandate.status === MandateStatus.SUSPENDED && (
                    <button
                      onClick={handleResume}
                      disabled={isLoading}
                      className="px-6 py-2 bg-green-600 rounded-lg font-semibold hover:bg-green-700 transition-all disabled:opacity-50"
                    >
                      Resume
                    </button>
                  )}

                  <button
                    onClick={handleCancel}
                    disabled={isLoading}
                    className="px-6 py-2 bg-red-600 rounded-lg font-semibold hover:bg-red-700 transition-all disabled:opacity-50"
                  >
                    Cancel Mandate
                  </button>
                </div>
              </div>
            )}

            {/* Amend Modal */}
            {showAmendModal && (
              <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
                <div className="bg-gray-800 border border-gray-700 rounded-lg p-6 max-w-md w-full">
                  <h3 className="text-xl font-semibold mb-4">Amend Maximum Amount</h3>
                  <p className="text-gray-400 text-sm mb-4">
                    Current max amount: {formatUnits(mandate.maxAmount, 18)} tokens
                  </p>
                  <input
                    type="number"
                    step="0.01"
                    value={newMaxAmount}
                    onChange={(e) => setNewMaxAmount(e.target.value)}
                    placeholder="Enter new max amount"
                    className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors mb-4"
                  />
                  <div className="flex gap-3">
                    <button
                      onClick={handleAmendMaxAmount}
                      disabled={isLoading || !newMaxAmount}
                      className="flex-1 px-6 py-2 bg-purple-600 rounded-lg font-semibold hover:bg-purple-700 transition-all disabled:opacity-50"
                    >
                      {isLoading ? 'Amending...' : 'Confirm'}
                    </button>
                    <button
                      onClick={() => {
                        setShowAmendModal(false);
                        setNewMaxAmount('');
                      }}
                      disabled={isLoading}
                      className="flex-1 px-6 py-2 bg-gray-700 rounded-lg font-semibold hover:bg-gray-600 transition-all disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        ) : null}

        {/* Status Message */}
        {status && !showNetworkError && (
          <div className="mt-6 p-4 bg-gray-800/50 border border-gray-700 rounded-lg">
            <p className="text-center text-sm text-gray-300">{status}</p>
          </div>
        )}

        {/* Navigation */}
        <div className="mt-8 text-center space-x-4">
          <Link href="/mandates" className="text-purple-400 hover:text-purple-300 transition-colors">
            ← Back to Mandates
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
