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
  getPaymentDetails,
  PaymentStatus,
  SequenceType,
  formatPaymentStatus,
  PaymentRequestDetails,
} from '@/lib/web3-directdebit';
import { formatUnits } from 'ethers';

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

export default function PaymentDashboard() {
  const [address, setAddress] = useState<string | null>(null);
  const [provider, setProvider] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [showNetworkError, setShowNetworkError] = useState(false);

  // View mode
  const [viewMode, setViewMode] = useState<'payer' | 'payee'>('payer');

  // Payments data
  const [payments, setPayments] = useState<PaymentRequestDetails[]>([]);
  const [filteredPayments, setFilteredPayments] = useState<PaymentRequestDetails[]>([]);

  // Filters
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const handleConnect = async () => {
    setStatus('');
    setShowNetworkError(false);

    try {
      const { provider, signer, address } = await connectWallet();
      setProvider(provider);
      setAddress(address);
      setStatus('Connected successfully');

      // Load payments
      await loadPayments(provider, address, viewMode);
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

  const loadPayments = async (prov: any, addr: string, mode: 'payer' | 'payee') => {
    setIsLoading(true);
    setStatus('Loading payments...');

    try {
      // Get payment IDs
      const paymentIds = mode === 'payer'
        ? await getPaymentsForPayer(prov, addr)
        : await getPaymentsForPayee(prov, addr);

      if (paymentIds.length === 0) {
        setPayments([]);
        setFilteredPayments([]);
        setStatus(`No payments found as ${mode}`);
        return;
      }

      // Fetch details for each payment
      const paymentDetails = await Promise.all(
        paymentIds.map(async (id) => {
          try {
            return await getPaymentDetails(prov, Number(id));
          } catch (err) {
            console.error(`Error fetching payment ${id}:`, err);
            return null;
          }
        })
      );

      const validPayments = paymentDetails.filter(p => p !== null) as PaymentRequestDetails[];

      // Sort by submission date (newest first)
      validPayments.sort((a, b) => Number(b.submittedAt) - Number(a.submittedAt));

      setPayments(validPayments);
      setFilteredPayments(validPayments);
      setStatus(`Loaded ${validPayments.length} payment(s)`);
    } catch (err: any) {
      console.error('Error loading payments:', err);
      setStatus('Error loading payments');
    } finally {
      setIsLoading(false);
    }
  };

  const handleViewModeChange = async (mode: 'payer' | 'payee') => {
    setViewMode(mode);
    if (provider && address) {
      await loadPayments(provider, address, mode);
    }
  };

  const getCurrencyInfo = (address: string) => {
    return SUPPORTED_CURRENCIES.find(c => c.address.toLowerCase() === address.toLowerCase());
  };

  const formatFiatAmount = (amount: bigint, decimals: number = 8) => {
    return formatUnits(amount, decimals);
  };

  const getStatusColor = (status: PaymentStatus) => {
    switch (status) {
      case PaymentStatus.EXECUTED:
        return 'text-green-400 bg-green-900/30 border-green-500';
      case PaymentStatus.PENDING:
        return 'text-yellow-400 bg-yellow-900/30 border-yellow-500';
      case PaymentStatus.PROCESSING:
        return 'text-blue-400 bg-blue-900/30 border-blue-500';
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

  const getSequenceTypeLabel = (seqType: SequenceType) => {
    switch (seqType) {
      case SequenceType.FRST:
        return 'First';
      case SequenceType.RCUR:
        return 'Recurring';
      case SequenceType.FNAL:
        return 'Final';
      case SequenceType.OOFF:
        return 'Once-off';
      default:
        return 'Unknown';
    }
  };

  // Apply filters
  useEffect(() => {
    let filtered = [...payments];

    // Status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(p => p.status === statusFilter);
    }

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(p =>
        p.endToEndId.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.mandateAddress.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    setFilteredPayments(filtered);
  }, [payments, statusFilter, searchTerm]);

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
              <p className="text-sm text-gray-400 mt-1">Payment Dashboard</p>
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
          <div className="text-center py-20">
            <div className="text-6xl mb-4">💳</div>
            <h3 className="text-2xl font-semibold mb-2">Payment Dashboard</h3>
            <p className="text-gray-400 mb-6">
              View your payment history with multi-currency details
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
            {/* View Mode Toggle */}
            <div className="mb-6 flex gap-4">
              <button
                onClick={() => handleViewModeChange('payer')}
                className={`px-6 py-3 rounded-lg font-semibold transition-all ${
                  viewMode === 'payer'
                    ? 'bg-gradient-to-r from-purple-500 to-pink-500'
                    : 'bg-gray-800 hover:bg-gray-700'
                }`}
              >
                Payments I'm Making
              </button>
              <button
                onClick={() => handleViewModeChange('payee')}
                className={`px-6 py-3 rounded-lg font-semibold transition-all ${
                  viewMode === 'payee'
                    ? 'bg-gradient-to-r from-purple-500 to-pink-500'
                    : 'bg-gray-800 hover:bg-gray-700'
                }`}
              >
                Payments I'm Receiving
              </button>
            </div>

            {/* Filters */}
            <div className="mb-6 bg-gray-800/50 border border-gray-700 rounded-lg p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Search</label>
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search by ID, description, or mandate..."
                    className="w-full px-4 py-2 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Status Filter</label>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value === 'all' ? 'all' : parseInt(e.target.value) as PaymentStatus)}
                    className="w-full px-4 py-2 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 transition-colors"
                  >
                    <option value="all">All Statuses</option>
                    <option value={PaymentStatus.PENDING}>Pending</option>
                    <option value={PaymentStatus.PROCESSING}>Processing</option>
                    <option value={PaymentStatus.EXECUTED}>Executed</option>
                    <option value={PaymentStatus.FAILED}>Failed</option>
                    <option value={PaymentStatus.CANCELLED}>Cancelled</option>
                    <option value={PaymentStatus.RETURNED}>Returned</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Loading State */}
            {isLoading && (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500 mx-auto mb-4"></div>
                <p className="text-gray-400">Loading payments...</p>
              </div>
            )}

            {/* Payments List */}
            {!isLoading && filteredPayments.length === 0 && (
              <div className="text-center py-12 bg-gray-800/50 border border-gray-700 rounded-lg">
                <div className="text-6xl mb-4">📭</div>
                <h3 className="text-xl font-semibold mb-2">No Payments Found</h3>
                <p className="text-gray-400">
                  {payments.length === 0
                    ? `You don't have any payments as ${viewMode}`
                    : 'No payments match your filters'}
                </p>
              </div>
            )}

            {!isLoading && filteredPayments.length > 0 && (
              <div className="space-y-4">
                {filteredPayments.map((payment) => {
                  const currency = payment.executedCurrency !== '0x0000000000000000000000000000000000000000'
                    ? getCurrencyInfo(payment.executedCurrency)
                    : null;

                  return (
                    <div
                      key={payment.id.toString()}
                      className="bg-gray-800/50 border border-gray-700 rounded-lg p-6 hover:border-purple-500 transition-colors"
                    >
                      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                        {/* Left Side - Payment Info */}
                        <div className="flex-1">
                          <div className="flex items-start gap-3 mb-3">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-2">
                                <h3 className="font-semibold text-lg">
                                  Payment #{payment.id.toString()}
                                </h3>
                                <span className={`px-2 py-1 rounded text-xs border ${getStatusColor(payment.status)}`}>
                                  {formatPaymentStatus(payment.status)}
                                </span>
                                <span className="px-2 py-1 rounded text-xs bg-gray-700 text-gray-300">
                                  {getSequenceTypeLabel(payment.sequenceType)}
                                </span>
                              </div>
                              <p className="text-sm text-gray-400">{payment.description}</p>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                            <div>
                              <span className="text-gray-400">End-to-End ID:</span>
                              <div className="font-mono text-xs mt-1">{payment.endToEndId}</div>
                            </div>

                            <div>
                              <span className="text-gray-400">Mandate:</span>
                              <Link
                                href={`/mandates/${payment.mandateAddress}`}
                                className="font-mono text-xs text-purple-400 hover:text-purple-300 block mt-1"
                              >
                                {payment.mandateAddress.slice(0, 10)}...{payment.mandateAddress.slice(-8)}
                              </Link>
                            </div>

                            <div>
                              <span className="text-gray-400">Submitted:</span>
                              <div className="mt-1">
                                {new Date(Number(payment.submittedAt) * 1000).toLocaleString()}
                              </div>
                            </div>

                            {payment.executedAt > 0n && (
                              <div>
                                <span className="text-gray-400">Executed:</span>
                                <div className="mt-1">
                                  {new Date(Number(payment.executedAt) * 1000).toLocaleString()}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Right Side - Amount Info */}
                        <div className="lg:text-right">
                          <div className="mb-3">
                            <div className="text-sm text-gray-400 mb-1">Fiat Amount</div>
                            <div className="text-2xl font-bold">
                              {formatFiatAmount(payment.amount, 8)}
                            </div>
                          </div>

                          {payment.status === PaymentStatus.EXECUTED && currency && (
                            <div className="space-y-2">
                              <div className="p-3 bg-green-900/20 border border-green-500/50 rounded-lg">
                                <div className="text-xs text-gray-400 mb-1">Executed in</div>
                                <div className="font-semibold text-green-400">
                                  {formatUnits(payment.executedAmount, currency.decimals)} {currency.symbol}
                                </div>
                              </div>

                              <div className="p-3 bg-gray-900/50 rounded-lg">
                                <div className="text-xs text-gray-400 mb-1">Exchange Rate</div>
                                <div className="text-sm font-mono">
                                  {formatUnits(payment.exchangeRate, 18)}
                                </div>
                              </div>
                            </div>
                          )}

                          {payment.status === PaymentStatus.FAILED && payment.failureReason && (
                            <div className="p-3 bg-red-900/20 border border-red-500/50 rounded-lg mt-2">
                              <div className="text-xs text-gray-400 mb-1">Failure Reason</div>
                              <div className="text-sm text-red-400">{payment.failureReason}</div>
                            </div>
                          )}

                          {payment.status === PaymentStatus.RETURNED && payment.returnReason && (
                            <div className="p-3 bg-orange-900/20 border border-orange-500/50 rounded-lg mt-2">
                              <div className="text-xs text-gray-400 mb-1">Return Reason</div>
                              <div className="text-sm text-orange-400">{payment.returnReason}</div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Summary Stats */}
            {!isLoading && payments.length > 0 && (
              <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-4">
                  <div className="text-sm text-gray-400 mb-1">Total Payments</div>
                  <div className="text-2xl font-bold">{payments.length}</div>
                </div>

                <div className="bg-green-900/20 border border-green-500/50 rounded-lg p-4">
                  <div className="text-sm text-gray-400 mb-1">Executed</div>
                  <div className="text-2xl font-bold text-green-400">
                    {payments.filter(p => p.status === PaymentStatus.EXECUTED).length}
                  </div>
                </div>

                <div className="bg-yellow-900/20 border border-yellow-500/50 rounded-lg p-4">
                  <div className="text-sm text-gray-400 mb-1">Pending</div>
                  <div className="text-2xl font-bold text-yellow-400">
                    {payments.filter(p => p.status === PaymentStatus.PENDING).length}
                  </div>
                </div>

                <div className="bg-red-900/20 border border-red-500/50 rounded-lg p-4">
                  <div className="text-sm text-gray-400 mb-1">Failed</div>
                  <div className="text-2xl font-bold text-red-400">
                    {payments.filter(p => p.status === PaymentStatus.FAILED).length}
                  </div>
                </div>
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
          <Link href="/" className="text-purple-400 hover:text-purple-300 transition-colors">
            ← Home
          </Link>
          <span className="text-gray-600">|</span>
          <Link href="/mandates" className="text-purple-400 hover:text-purple-300 transition-colors">
            My Mandates
          </Link>
          <span className="text-gray-600">|</span>
          <Link href="/payments/submit" className="text-purple-400 hover:text-purple-300 transition-colors">
            Submit Payment
          </Link>
        </div>
      </main>
    </div>
  );
}
