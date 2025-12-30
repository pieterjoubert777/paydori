'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  connectWallet,
  switchToAwakeningNetwork,
  NETWORK_NAME,
} from '@/lib/web3-universal';
import {
  getPaymentsForPayer,
  getPaymentsForPayee,
  getDuePayments,
  getPaymentDetails,
  executeDuePayments,
  formatPaymentStatus,
  PaymentStatus,
} from '@/lib/web3-directdebit';
import { formatUnits } from 'ethers';

interface PaymentInfo {
  id: string;
  details: any;
}

export default function PaymentQueue() {
  const [address, setAddress] = useState<string | null>(null);
  const [signer, setSigner] = useState<any>(null);
  const [provider, setProvider] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [status, setStatus] = useState('');
  const [showNetworkError, setShowNetworkError] = useState(false);

  const [view, setView] = useState<'payer' | 'payee' | 'due'>('payer');
  const [payments, setPayments] = useState<PaymentInfo[]>([]);
  const [filterStatus, setFilterStatus] = useState<'all' | PaymentStatus>('all');
  const [dueCount, setDueCount] = useState(0);

  const handleConnect = async () => {
    setStatus('');
    setShowNetworkError(false);

    try {
      const { provider, signer, address } = await connectWallet();
      setProvider(provider);
      setSigner(signer);
      setAddress(address);
      setStatus('Loading payments...');

      await loadPayments(provider, address, view);
      await loadDueCount(provider);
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

  const loadDueCount = async (prov: any) => {
    try {
      const duePaymentIds = await getDuePayments(prov);
      setDueCount(duePaymentIds.length);
    } catch (err) {
      console.error('Error loading due count:', err);
    }
  };

  const loadPayments = async (prov: any, addr: string, viewType: 'payer' | 'payee' | 'due') => {
    setIsLoading(true);
    setStatus('Loading payments...');

    try {
      let paymentIds: bigint[] = [];

      if (viewType === 'due') {
        paymentIds = await getDuePayments(prov);
      } else if (viewType === 'payer') {
        paymentIds = await getPaymentsForPayer(prov, addr);
      } else {
        paymentIds = await getPaymentsForPayee(prov, addr);
      }

      const paymentInfos: PaymentInfo[] = [];

      for (const paymentId of paymentIds) {
        try {
          const details = await getPaymentDetails(prov, Number(paymentId));
          paymentInfos.push({
            id: paymentId.toString(),
            details,
          });
        } catch (err) {
          console.error(`Error loading payment ${paymentId}:`, err);
        }
      }

      // Sort by action date (newest first)
      paymentInfos.sort((a, b) => Number(b.details.actionDate) - Number(a.details.actionDate));

      setPayments(paymentInfos);
      setStatus(paymentInfos.length === 0 ? 'No payments found' : '');
    } catch (err: any) {
      console.error('Error loading payments:', err);
      setStatus('Error loading payments');
    } finally {
      setIsLoading(false);
    }
  };

  const handleExecuteDuePayments = async () => {
    if (!signer) return;

    const confirmed = window.confirm(
      `Execute all ${dueCount} due payments? This will process payments that are ready for collection.`
    );

    if (!confirmed) return;

    setIsExecuting(true);
    setStatus('Executing due payments...');

    try {
      await executeDuePayments(signer);
      setStatus('Payments executed successfully!');

      // Reload payments
      if (provider && address) {
        await loadPayments(provider, address, view);
        await loadDueCount(provider);
      }
    } catch (err: any) {
      console.error('Execution error:', err);
      setStatus(err.message);
    } finally {
      setIsExecuting(false);
    }
  };

  useEffect(() => {
    if (provider && address) {
      loadPayments(provider, address, view);
    }
  }, [view]);

  const filteredPayments = payments.filter((payment) => {
    if (filterStatus === 'all') return true;
    return payment.details.status === filterStatus;
  });

  const getStatusColor = (status: PaymentStatus) => {
    switch (status) {
      case PaymentStatus.EXECUTED:
        return 'text-green-400 bg-green-900/30 border-green-500';
      case PaymentStatus.PENDING:
        return 'text-yellow-400 bg-yellow-900/30 border-yellow-500';
      case PaymentStatus.FAILED:
        return 'text-red-400 bg-red-900/30 border-red-500';
      case PaymentStatus.CANCELLED:
        return 'text-gray-400 bg-gray-900/30 border-gray-500';
      case PaymentStatus.RETURNED:
        return 'text-orange-400 bg-orange-900/30 border-orange-500';
      default:
        return 'text-gray-400 bg-gray-900/30 border-gray-500';
    }
  };

  const isDue = (actionDate: bigint) => {
    const now = Math.floor(Date.now() / 1000);
    return Number(actionDate) <= now;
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
              <p className="text-sm text-gray-400 mt-1">Payment Queue</p>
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
      <main className="max-w-7xl mx-auto px-6 py-12">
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
              Connect your wallet to view payment queue
            </p>
            <button
              onClick={handleConnect}
              className="px-8 py-3 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg font-semibold hover:from-purple-600 hover:to-pink-600 transition-all"
            >
              Connect Wallet
            </button>
          </div>
        ) : (
          <>
            {/* Due Payments Alert */}
            {dueCount > 0 && (
              <div className="mb-6 p-4 bg-yellow-900/30 border border-yellow-500 rounded-lg">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold text-yellow-400 mb-1">
                      {dueCount} Payment{dueCount !== 1 ? 's' : ''} Due
                    </h3>
                    <p className="text-sm text-gray-300">
                      There are payments ready to be executed
                    </p>
                  </div>
                  <button
                    onClick={handleExecuteDuePayments}
                    disabled={isExecuting}
                    className="px-4 py-2 bg-yellow-600 rounded-lg text-sm font-semibold hover:bg-yellow-700 transition-all disabled:opacity-50"
                  >
                    {isExecuting ? 'Executing...' : 'Execute Due Payments'}
                  </button>
                </div>
              </div>
            )}

            {/* Controls */}
            <div className="mb-6 flex flex-wrap gap-4 justify-between items-center">
              <div className="flex gap-2">
                <button
                  onClick={() => setView('payer')}
                  className={`px-4 py-2 rounded-lg font-semibold transition-all ${
                    view === 'payer'
                      ? 'bg-purple-600 text-white'
                      : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                  }`}
                >
                  As Payer
                </button>
                <button
                  onClick={() => setView('payee')}
                  className={`px-4 py-2 rounded-lg font-semibold transition-all ${
                    view === 'payee'
                      ? 'bg-purple-600 text-white'
                      : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                  }`}
                >
                  As Payee
                </button>
                <button
                  onClick={() => setView('due')}
                  className={`px-4 py-2 rounded-lg font-semibold transition-all ${
                    view === 'due'
                      ? 'bg-purple-600 text-white'
                      : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                  }`}
                >
                  Due Now {dueCount > 0 && `(${dueCount})`}
                </button>
              </div>

              <div className="flex gap-2 items-center">
                <label className="text-sm text-gray-400">Filter:</label>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value as any)}
                  className="px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 text-sm"
                >
                  <option value="all">All Statuses</option>
                  <option value={PaymentStatus.PENDING}>Pending</option>
                  <option value={PaymentStatus.EXECUTED}>Executed</option>
                  <option value={PaymentStatus.FAILED}>Failed</option>
                  <option value={PaymentStatus.CANCELLED}>Cancelled</option>
                  <option value={PaymentStatus.RETURNED}>Returned</option>
                </select>

                <Link
                  href="/payments/submit"
                  className="px-4 py-2 bg-gradient-to-r from-green-500 to-blue-500 rounded-lg font-semibold hover:from-green-600 hover:to-blue-600 transition-all"
                >
                  + Submit Payment
                </Link>
              </div>
            </div>

            {/* Payments List */}
            {isLoading ? (
              <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-12 text-center">
                <div className="text-4xl mb-4">⏳</div>
                <p className="text-gray-400">Loading payments...</p>
              </div>
            ) : filteredPayments.length === 0 ? (
              <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-12 text-center">
                <div className="text-6xl mb-4">💳</div>
                <h3 className="text-xl font-semibold mb-2">No Payments Found</h3>
                <p className="text-gray-400 mb-6">
                  {view === 'payer'
                    ? "No payments have been requested from your mandates"
                    : view === 'payee'
                    ? "You haven't submitted any payment requests yet"
                    : "No payments are currently due"
                  }
                </p>
                {view === 'payee' && (
                  <Link
                    href="/payments/submit"
                    className="inline-block px-8 py-3 bg-gradient-to-r from-green-500 to-blue-500 rounded-lg font-semibold hover:from-green-600 hover:to-blue-600 transition-all"
                  >
                    Submit Payment Request
                  </Link>
                )}
              </div>
            ) : (
              <div className="grid gap-4">
                {filteredPayments.map((payment) => (
                  <div
                    key={payment.id}
                    className="bg-gray-800/50 border border-gray-700 rounded-lg p-6 hover:border-purple-500 transition-all"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <div className="text-sm text-gray-400 mb-1">Payment ID: {payment.id}</div>
                        <div className="font-mono text-lg">{payment.details.endToEndId}</div>
                        {payment.details.description && (
                          <div className="text-sm text-gray-400 mt-1">{payment.details.description}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {payment.details.status === PaymentStatus.PENDING && isDue(payment.details.actionDate) && (
                          <div className="px-3 py-1 rounded-lg border text-xs font-semibold text-red-400 bg-red-900/30 border-red-500">
                            DUE NOW
                          </div>
                        )}
                        <div className={`px-3 py-1 rounded-lg border text-sm font-semibold ${getStatusColor(payment.details.status)}`}>
                          {formatPaymentStatus(payment.details.status)}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
                      <div>
                        <div className="text-gray-400 mb-1">Amount</div>
                        <div className="font-semibold text-purple-400">
                          {formatUnits(payment.details.amount, 18)} tokens
                        </div>
                      </div>
                      <div>
                        <div className="text-gray-400 mb-1">Action Date</div>
                        <div>{new Date(Number(payment.details.actionDate) * 1000).toLocaleDateString()}</div>
                      </div>
                      <div>
                        <div className="text-gray-400 mb-1">{view === 'payer' ? 'Payee' : 'Payer'}</div>
                        <div className="font-mono text-xs">
                          {view === 'payer'
                            ? `${payment.details.payee.slice(0, 6)}...${payment.details.payee.slice(-4)}`
                            : `${payment.details.payer.slice(0, 6)}...${payment.details.payer.slice(-4)}`
                          }
                        </div>
                      </div>
                      <div>
                        <div className="text-gray-400 mb-1">Submitted</div>
                        <div className="text-xs">
                          {new Date(Number(payment.details.submittedAt) * 1000).toLocaleDateString()}
                        </div>
                      </div>
                      <div>
                        <div className="text-gray-400 mb-1">
                          {payment.details.status === PaymentStatus.EXECUTED ? 'Executed' : 'Status'}
                        </div>
                        <div className="text-xs">
                          {payment.details.executedAt > BigInt(0)
                            ? new Date(Number(payment.details.executedAt) * 1000).toLocaleDateString()
                            : '-'
                          }
                        </div>
                      </div>
                    </div>

                    {payment.details.returnReason && (
                      <div className="mt-3 p-3 bg-orange-900/30 border border-orange-500 rounded text-sm">
                        <div className="text-orange-400 font-semibold">Return Reason:</div>
                        <div className="text-gray-300">{payment.details.returnReason}</div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* Status Message */}
        {status && !showNetworkError && !isLoading && (
          <div className="mt-6 p-4 bg-gray-800/50 border border-gray-700 rounded-lg">
            <p className="text-center text-sm text-gray-300">{status}</p>
          </div>
        )}

        {/* Navigation */}
        <div className="mt-8 text-center space-x-4">
          <Link href="/payments/submit" className="text-purple-400 hover:text-purple-300 transition-colors">
            Submit Payment →
          </Link>
          <span className="text-gray-600">|</span>
          <Link href="/mandates" className="text-purple-400 hover:text-purple-300 transition-colors">
            Mandates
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
