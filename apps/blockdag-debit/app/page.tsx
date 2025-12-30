'use client';

import { useState } from 'react';
import Link from 'next/link';
import { connectWallet, switchToAwakeningNetwork, NETWORK_NAME } from '@/lib/web3-universal';

export default function Home() {
  const [address, setAddress] = useState<string | null>(null);
  const [status, setStatus] = useState('');

  const handleConnect = async () => {
    setStatus('');
    try {
      const { address } = await connectWallet();
      setAddress(address);
    } catch (err: any) {
      console.error('Connection error:', err);
      if (err.message.includes('Wrong Network') || err.message.includes('Chain ID')) {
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
      setTimeout(() => handleConnect(), 1000);
    } catch (err: any) {
      console.error('Network switch error:', err);
      setStatus(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Professional Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-600 to-cyan-600 flex items-center justify-center text-white font-bold text-xl">
                BD
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">BlockDAG Direct Debit</h1>
                <p className="text-xs text-gray-500">Professional Crypto Payment Automation</p>
              </div>
            </div>

            {address ? (
              <div className="flex items-center gap-3">
                <div className="px-3 py-2 bg-green-50 border border-green-200 rounded-lg text-sm">
                  <span className="text-green-700">{NETWORK_NAME}</span>
                </div>
                <div className="px-3 py-2 bg-gray-100 border border-gray-300 rounded-lg text-sm font-mono">
                  {address.slice(0, 6)}...{address.slice(-4)}
                </div>
              </div>
            ) : (
              <button
                onClick={handleConnect}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
              >
                Connect Wallet
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <h2 className="text-4xl font-bold text-gray-900 mb-4">
            Automate Your Crypto Payments
          </h2>
          <p className="text-xl text-gray-600">
            Set up recurring or one-time crypto debit orders with trusted payees. Secure, transparent, and fully on-chain.
          </p>
        </div>

        {/* Value Propositions */}
        <div className="grid md:grid-cols-3 gap-8 mb-16">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Secure & Transparent</h3>
            <p className="text-gray-600">All mandates and payments are recorded on-chain with full transparency and immutability.</p>
          </div>

          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mb-4">
              <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Multi-Currency</h3>
            <p className="text-gray-600">Pay with USDT, USDC, DAI or any supported stablecoin. Automatic exchange rate conversion.</p>
          </div>

          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mb-4">
              <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Full Control</h3>
            <p className="text-gray-600">You control your mandates. Pause, cancel, or modify at any time directly from your wallet.</p>
          </div>
        </div>

        {/* Call-to-Action Cards */}
        <div className="grid md:grid-cols-2 gap-8">
          {/* Payer Card */}
          <Link href="/payer/register" className="block group">
            <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-200 hover:border-blue-300 hover:shadow-md transition-all">
              <div className="flex items-start justify-between mb-4">
                <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-xl flex items-center justify-center text-white font-bold text-2xl">
                  P
                </div>
                <svg className="w-6 h-6 text-gray-400 group-hover:text-blue-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-2">I'm a Payer</h3>
              <p className="text-gray-600 mb-4">
                Register to set up recurring payments for subscriptions, loans, utilities, and more.
              </p>
              <div className="flex items-center text-blue-600 font-medium group-hover:gap-2 transition-all">
                <span>Register as Payer</span>
                <svg className="w-5 h-5 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </div>
          </Link>

          {/* Payee Card */}
          <Link href="/payee/register" className="block group">
            <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-200 hover:border-purple-300 hover:shadow-md transition-all">
              <div className="flex items-start justify-between mb-4">
                <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl flex items-center justify-center text-white font-bold text-2xl">
                  B
                </div>
                <svg className="w-6 h-6 text-gray-400 group-hover:text-purple-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-2">I'm a Business</h3>
              <p className="text-gray-600 mb-4">
                Register as a payee to collect recurring payments from customers automatically.
              </p>
              <div className="flex items-center text-purple-600 font-medium group-hover:gap-2 transition-all">
                <span>Register as Payee</span>
                <svg className="w-5 h-5 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </div>
          </Link>
        </div>

        {status && (
          <div className="mt-8 max-w-2xl mx-auto">
            <div className={`p-4 rounded-lg border ${
              status.includes('Error') || status.includes('Wrong')
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-blue-50 border-blue-200 text-blue-700'
            }`}>
              <div className="flex items-start gap-3">
                <svg className="w-5 h-5 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                </svg>
                <div className="flex-1">
                  <p className="font-medium">{status}</p>
                  {status.includes('Wrong Network') && (
                    <button
                      onClick={handleSwitchNetwork}
                      className="mt-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700"
                    >
                      Switch to {NETWORK_NAME}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Features Section */}
      <section className="bg-white border-t border-gray-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h3 className="text-3xl font-bold text-gray-900 mb-4">How It Works</h3>
            <p className="text-lg text-gray-600">Simple, secure, and automated crypto payments</p>
          </div>

          <div className="grid md:grid-cols-4 gap-6">
            <div className="text-center">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl font-bold text-blue-600">
                1
              </div>
              <h4 className="font-semibold text-gray-900 mb-2">Register</h4>
              <p className="text-sm text-gray-600">Connect your wallet and register as a payer or payee</p>
            </div>

            <div className="text-center">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl font-bold text-blue-600">
                2
              </div>
              <h4 className="font-semibold text-gray-900 mb-2">Create Mandate</h4>
              <p className="text-sm text-gray-600">Set up recurring or one-time payment authorization</p>
            </div>

            <div className="text-center">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl font-bold text-blue-600">
                3
              </div>
              <h4 className="font-semibold text-gray-900 mb-2">Authorize</h4>
              <p className="text-sm text-gray-600">Approve the mandate with your wallet signature</p>
            </div>

            <div className="text-center">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl font-bold text-blue-600">
                4
              </div>
              <h4 className="font-semibold text-gray-900 mb-2">Automate</h4>
              <p className="text-sm text-gray-600">Payments execute automatically on schedule</p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-gray-400 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-8 mb-8">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-cyan-600 flex items-center justify-center text-white font-bold">
                  BD
                </div>
                <span className="font-bold text-white">BlockDAG Debit</span>
              </div>
              <p className="text-sm">Professional crypto payment automation on BlockDAG network.</p>
            </div>

            <div>
              <h5 className="font-semibold text-white mb-4">For Payers</h5>
              <ul className="space-y-2 text-sm">
                <li><Link href="/payer/dashboard" className="hover:text-white transition-colors">Dashboard</Link></li>
                <li><Link href="/payer/register" className="hover:text-white transition-colors">Register</Link></li>
                <li><Link href="/mandates" className="hover:text-white transition-colors">My Mandates</Link></li>
                <li><Link href="/payments" className="hover:text-white transition-colors">Payment History</Link></li>
              </ul>
            </div>

            <div>
              <h5 className="font-semibold text-white mb-4">For Businesses</h5>
              <ul className="space-y-2 text-sm">
                <li><Link href="/payee/dashboard" className="hover:text-white transition-colors">Dashboard</Link></li>
                <li><Link href="/payee/register" className="hover:text-white transition-colors">Register</Link></li>
                <li><Link href="/mandates" className="hover:text-white transition-colors">Collections</Link></li>
                <li><Link href="/payments/queue" className="hover:text-white transition-colors">Payment Queue</Link></li>
              </ul>
            </div>

            <div>
              <h5 className="font-semibold text-white mb-4">Network</h5>
              <ul className="space-y-2 text-sm">
                <li>
                  <a href="https://blockdag.network/" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
                    BlockDAG.network
                  </a>
                </li>
                <li>
                  <a href="https://awakening.bdagscan.com/" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
                    Explorer
                  </a>
                </li>
                <li className="text-xs pt-2">Chain ID: 1043</li>
              </ul>
            </div>
          </div>

          <div className="border-t border-gray-800 pt-8 text-center text-sm">
            <p>&copy; 2025 BlockDAG Direct Debit. Built on BlockDAG Network.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
