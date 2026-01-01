'use client';

import Link from 'next/link';
import { useWallet, NETWORK_NAME } from '@/contexts/WalletContext';

export default function Home() {
  const { address, error, connect, switchNetwork } = useWallet();

  const handleConnect = async () => {
    try {
      await connect();
    } catch (err) {
      // Error is handled in context
    }
  };

  const handleSwitchNetwork = async () => {
    try {
      await switchNetwork();
    } catch (err) {
      // Error is handled in context
    }
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Simple, clean navigation */}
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

      {/* Hero section */}
      <section className="max-w-6xl mx-auto px-6 py-24">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-gray-100 rounded-full text-sm text-gray-700 mb-6">
            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
            Live on Awakening Testnet
          </div>

          <h1 className="text-5xl font-bold text-gray-900 mb-6 leading-tight">
            Crypto Direct Debit<br />for Recurring Payments
          </h1>

          <p className="text-xl text-gray-600 mb-8 leading-relaxed">
            Automate recurring crypto payments with secure, on-chain mandates.
            Built on BlockDAG for enterprise-grade payment infrastructure.
          </p>

          <div className="flex gap-3">
            <Link
              href="/payer/register"
              className="px-5 py-2.5 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors"
            >
              Register as Payer
            </Link>
            <Link
              href="/payee/register"
              className="px-5 py-2.5 bg-white text-gray-700 font-medium rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors"
            >
              Register as Business
            </Link>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="bg-gray-50 border-y border-gray-200">
        <div className="max-w-6xl mx-auto px-6 py-20">
          <h2 className="text-2xl font-bold text-gray-900 mb-12">Key Features</h2>

          <div className="grid md:grid-cols-3 gap-8">
            <div>
              <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">Secure Payment Mandates</h3>
              <p className="text-gray-600 text-sm leading-relaxed">
                Cryptographically signed authorizations with granular spending controls and real-time monitoring.
              </p>
            </div>

            <div>
              <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">Multi-Currency Support</h3>
              <p className="text-gray-600 text-sm leading-relaxed">
                Accept USDT, USDC, or DAI with automatic conversion and standardized processing.
              </p>
            </div>

            <div>
              <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">Non-Custodial Control</h3>
              <p className="text-gray-600 text-sm leading-relaxed">
                You always control your funds. Pause or cancel payment mandates at any time.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <h2 className="text-2xl font-bold text-gray-900 mb-12">How It Works</h2>

        <div className="grid md:grid-cols-4 gap-8">
          {[
            { step: '1', title: 'Connect Wallet', desc: 'Link your Web3 wallet to get started' },
            { step: '2', title: 'Register', desc: 'Complete registration as payer or business' },
            { step: '3', title: 'Create Mandate', desc: 'Set up payment authorization with limits' },
            { step: '4', title: 'Automate', desc: 'Payments execute automatically on schedule' },
          ].map((item) => (
            <div key={item.step} className="relative">
              <div className="text-4xl font-bold text-gray-200 mb-3">{item.step}</div>
              <h3 className="font-semibold text-gray-900 mb-2">{item.title}</h3>
              <p className="text-sm text-gray-600 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-200 mt-20">
        <div className="max-w-6xl mx-auto px-6 py-12">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 bg-blue-600 rounded flex items-center justify-center">
                <span className="text-white font-bold text-xs">BD</span>
              </div>
              <span className="text-sm text-gray-500">BlockDAG Direct Debit</span>
            </div>
            <div className="text-sm text-gray-500">
              © 2026 All rights reserved
            </div>
          </div>
        </div>
      </footer>

      {/* Error notification */}
      {error && (
        <div className="fixed bottom-6 right-6 max-w-sm">
          <div className="bg-white border border-gray-200 rounded-lg shadow-lg p-4">
            <p className="text-sm text-gray-900 mb-2">{error}</p>
            {error.includes('Wrong Network') && (
              <button
                onClick={handleSwitchNetwork}
                className="px-3 py-1.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
              >
                Switch to {NETWORK_NAME}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
