'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  connectWallet,
  switchToAwakeningNetwork,
  NETWORK_NAME,
} from '@/lib/web3-universal';
import {
  getPayerMandates,
  getPayeeMandates,
  getMandateDetails,
  formatMandateStatus,
  formatTransactionType,
  MandateStatus,
} from '@/lib/web3-directdebit';
import { formatUnits } from 'ethers';

interface MandateInfo {
  address: string;
  details: any;
}

export default function Mandates() {
  const [address, setAddress] = useState<string | null>(null);
  const [signer, setSigner] = useState<any>(null);
  const [provider, setProvider] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [showNetworkError, setShowNetworkError] = useState(false);

  const [view, setView] = useState<'payer' | 'payee'>('payer');
  const [mandates, setMandates] = useState<MandateInfo[]>([]);
  const [filterStatus, setFilterStatus] = useState<'all' | MandateStatus>('all');

  const handleConnect = async () => {
    setStatus('');
    setShowNetworkError(false);

    try {
      const { provider, signer, address } = await connectWallet();
      setProvider(provider);
      setSigner(signer);
      setAddress(address);
      setStatus('Loading mandates...');

      // Load mandates
      await loadMandates(provider, address, view);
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

  const loadMandates = async (prov: any, addr: string, viewType: 'payer' | 'payee') => {
    setIsLoading(true);
    setStatus('Loading mandates...');

    try {
      const mandateAddresses = viewType === 'payer'
        ? await getPayerMandates(prov, addr)
        : await getPayeeMandates(prov, addr);

      const mandateInfos: MandateInfo[] = [];

      for (const mandateAddr of mandateAddresses) {
        try {
          const details = await getMandateDetails(prov, mandateAddr);
          mandateInfos.push({
            address: mandateAddr,
            details,
          });
        } catch (err) {
          console.error(`Error loading mandate ${mandateAddr}:`, err);
        }
      }

      setMandates(mandateInfos);
      setStatus(mandateInfos.length === 0 ? 'No mandates found' : '');
    } catch (err: any) {
      console.error('Error loading mandates:', err);
      setStatus('Error loading mandates');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (provider && address) {
      loadMandates(provider, address, view);
    }
  }, [view]);

  const filteredMandates = mandates.filter((mandate) => {
    if (filterStatus === 'all') return true;
    return mandate.details.status === filterStatus;
  });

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
              <p className="text-sm text-gray-400 mt-1">My Mandates</p>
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
              Connect your wallet to view your mandates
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
              </div>

              <div className="flex gap-2 items-center">
                <label className="text-sm text-gray-400">Filter:</label>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value as any)}
                  className="px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 text-sm"
                >
                  <option value="all">All Statuses</option>
                  <option value={MandateStatus.PENDING}>Pending</option>
                  <option value={MandateStatus.ACTIVE}>Active</option>
                  <option value={MandateStatus.SUSPENDED}>Suspended</option>
                  <option value={MandateStatus.CANCELLED}>Cancelled</option>
                </select>

                <Link
                  href="/mandates/create"
                  className="px-4 py-2 bg-gradient-to-r from-green-500 to-blue-500 rounded-lg font-semibold hover:from-green-600 hover:to-blue-600 transition-all"
                >
                  + New Mandate
                </Link>
              </div>
            </div>

            {/* Mandates List */}
            {isLoading ? (
              <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-12 text-center">
                <div className="text-4xl mb-4">⏳</div>
                <p className="text-gray-400">Loading mandates...</p>
              </div>
            ) : filteredMandates.length === 0 ? (
              <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-12 text-center">
                <div className="text-6xl mb-4">📋</div>
                <h3 className="text-xl font-semibold mb-2">No Mandates Found</h3>
                <p className="text-gray-400 mb-6">
                  {view === 'payer'
                    ? "You haven't created any mandates yet"
                    : "No one has created mandates with you as payee"
                  }
                </p>
                {view === 'payer' && (
                  <Link
                    href="/mandates/create"
                    className="inline-block px-8 py-3 bg-gradient-to-r from-green-500 to-blue-500 rounded-lg font-semibold hover:from-green-600 hover:to-blue-600 transition-all"
                  >
                    Create Your First Mandate
                  </Link>
                )}
              </div>
            ) : (
              <div className="grid gap-4">
                {filteredMandates.map((mandate) => (
                  <Link
                    key={mandate.address}
                    href={`/mandates/${mandate.address}`}
                    className="block bg-gray-800/50 border border-gray-700 rounded-lg p-6 hover:border-purple-500 transition-all"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <div className="font-mono text-sm text-gray-400 mb-1">
                          {mandate.address.slice(0, 10)}...{mandate.address.slice(-8)}
                        </div>
                        <div className="font-semibold text-lg">
                          {mandate.details.mandateReference}
                        </div>
                      </div>
                      <div className={`px-3 py-1 rounded-lg border text-sm font-semibold ${getStatusColor(mandate.details.status)}`}>
                        {formatMandateStatus(mandate.details.status)}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <div>
                        <div className="text-gray-400 mb-1">Type</div>
                        <div className="font-semibold">{formatTransactionType(mandate.details.txType)}</div>
                      </div>
                      <div>
                        <div className="text-gray-400 mb-1">Max Amount</div>
                        <div className="font-semibold">{formatUnits(mandate.details.maxAmount, 18)} tokens</div>
                      </div>
                      <div>
                        <div className="text-gray-400 mb-1">{view === 'payer' ? 'Payee' : 'Payer'}</div>
                        <div className="font-mono text-xs">
                          {view === 'payer'
                            ? `${mandate.details.payee.slice(0, 6)}...${mandate.details.payee.slice(-4)}`
                            : `${mandate.details.payer.slice(0, 6)}...${mandate.details.payer.slice(-4)}`
                          }
                        </div>
                      </div>
                      <div>
                        <div className="text-gray-400 mb-1">Created</div>
                        <div className="text-xs">
                          {new Date(Number(mandate.details.createdAt) * 1000).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                  </Link>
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
          <Link href="/" className="text-purple-400 hover:text-purple-300 transition-colors">
            ← Home
          </Link>
          <span className="text-gray-600">|</span>
          <Link href="/payee/register" className="text-purple-400 hover:text-purple-300 transition-colors">
            Payee Registration
          </Link>
        </div>
      </main>
    </div>
  );
}
