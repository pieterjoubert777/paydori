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
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white">
      {/* Enhanced Professional Header */}
      <header className="bg-white/80 backdrop-blur-md border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-600 via-blue-700 to-cyan-600 flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-blue-500/30">
                BD
              </div>
              <div>
                <h1 className="text-xl font-bold bg-gradient-to-r from-blue-700 to-cyan-600 bg-clip-text text-transparent">
                  BlockDAG Direct Debit
                </h1>
                <p className="text-xs text-gray-600 font-medium">Enterprise Payment Automation</p>
              </div>
            </div>

            <nav className="hidden md:flex items-center gap-6">
              <Link href="/payer/dashboard" className="text-sm font-medium text-gray-700 hover:text-blue-600 transition-colors">
                Payer Dashboard
              </Link>
              <Link href="/payee/dashboard" className="text-sm font-medium text-gray-700 hover:text-blue-600 transition-colors">
                Business Dashboard
              </Link>
              <Link href="/mandates" className="text-sm font-medium text-gray-700 hover:text-blue-600 transition-colors">
                Mandates
              </Link>
            </nav>

            {address ? (
              <div className="flex items-center gap-3">
                <div className="px-3 py-1.5 bg-green-50 border border-green-300 rounded-lg text-xs font-medium">
                  <span className="text-green-700">{NETWORK_NAME}</span>
                </div>
                <div className="px-3 py-1.5 bg-gradient-to-r from-gray-100 to-gray-50 border border-gray-300 rounded-lg text-xs font-mono font-semibold text-gray-700">
                  {address.slice(0, 6)}...{address.slice(-4)}
                </div>
              </div>
            ) : (
              <button
                onClick={handleConnect}
                className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-lg font-semibold hover:from-blue-700 hover:to-cyan-700 transition-all shadow-lg shadow-blue-500/30 hover:shadow-xl hover:shadow-blue-500/40"
              >
                Connect Wallet
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Enhanced Hero Section */}
      <section className="relative overflow-hidden">
        {/* Background Pattern */}
        <div className="absolute inset-0 opacity-5">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-500 rounded-full blur-3xl"></div>
          <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-cyan-500 rounded-full blur-3xl"></div>
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28">
          <div className="text-center max-w-4xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-blue-50 border border-blue-200 rounded-full text-sm font-medium text-blue-700 mb-6">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
              </span>
              Now Live on BlockDAG Awakening Testnet
            </div>

            <h2 className="text-5xl sm:text-6xl font-extrabold text-gray-900 mb-6 leading-tight">
              Automate Your<br/>
              <span className="bg-gradient-to-r from-blue-600 via-cyan-600 to-blue-700 bg-clip-text text-transparent">
                Crypto Payments
              </span>
            </h2>
            <p className="text-xl sm:text-2xl text-gray-600 leading-relaxed mb-8">
              Enterprise-grade recurring payment infrastructure for the blockchain era.
              <span className="font-semibold text-gray-700"> Secure, transparent, and fully on-chain.</span>
            </p>

            {/* Trust Indicators */}
            <div className="flex flex-wrap justify-center items-center gap-8 mb-12">
              <div className="flex items-center gap-2">
                <svg className="w-5 h-5 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 5.225-3.34 9.67-8 11.317C5.34 16.67 2 12.225 2 7c0-.682.057-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <span className="text-sm font-medium text-gray-700">Bank-Grade Security</span>
              </div>
              <div className="flex items-center gap-2">
                <svg className="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <span className="text-sm font-medium text-gray-700">ISO 20022 Compatible</span>
              </div>
              <div className="flex items-center gap-2">
                <svg className="w-5 h-5 text-purple-600" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M13 7H7v6h6V7z" />
                  <path fillRule="evenodd" d="M7 2a1 1 0 012 0v1h2V2a1 1 0 112 0v1h2a2 2 0 012 2v2h1a1 1 0 110 2h-1v2h1a1 1 0 110 2h-1v2a2 2 0 01-2 2h-2v1a1 1 0 11-2 0v-1H9v1a1 1 0 11-2 0v-1H5a2 2 0 01-2-2v-2H2a1 1 0 110-2h1V9H2a1 1 0 010-2h1V5a2 2 0 012-2h2V2zM5 5h10v10H5V5z" clipRule="evenodd" />
                </svg>
                <span className="text-sm font-medium text-gray-700">Smart Contract Verified</span>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-6 max-w-2xl mx-auto mb-8">
              <div className="bg-white/60 backdrop-blur-sm rounded-2xl p-4 border border-gray-200 shadow-sm">
                <div className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-cyan-600 bg-clip-text text-transparent">V2</div>
                <div className="text-xs text-gray-600 font-medium mt-1">Smart Contracts</div>
              </div>
              <div className="bg-white/60 backdrop-blur-sm rounded-2xl p-4 border border-gray-200 shadow-sm">
                <div className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-cyan-600 bg-clip-text text-transparent">3</div>
                <div className="text-xs text-gray-600 font-medium mt-1">Stablecoins</div>
              </div>
              <div className="bg-white/60 backdrop-blur-sm rounded-2xl p-4 border border-gray-200 shadow-sm">
                <div className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-cyan-600 bg-clip-text text-transparent">24/7</div>
                <div className="text-xs text-gray-600 font-medium mt-1">Automated</div>
              </div>
            </div>
          </div>

          {/* Enhanced Value Propositions */}
          <div className="grid md:grid-cols-3 gap-6 mb-16">
            <div className="group bg-white/80 backdrop-blur-sm p-8 rounded-2xl shadow-lg border border-gray-200 hover:border-blue-300 hover:shadow-xl transition-all duration-300">
              <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center mb-5 shadow-lg shadow-blue-500/30 group-hover:scale-110 transition-transform">
                <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">Bank-Grade Security</h3>
              <p className="text-gray-600 leading-relaxed">All mandates and payments are recorded on-chain with cryptographic verification, full transparency, and immutable audit trails.</p>
            </div>

            <div className="group bg-white/80 backdrop-blur-sm p-8 rounded-2xl shadow-lg border border-gray-200 hover:border-green-300 hover:shadow-xl transition-all duration-300">
              <div className="w-14 h-14 bg-gradient-to-br from-green-500 to-green-600 rounded-xl flex items-center justify-center mb-5 shadow-lg shadow-green-500/30 group-hover:scale-110 transition-transform">
                <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">Multi-Currency Support</h3>
              <p className="text-gray-600 leading-relaxed">Seamlessly pay with USDT, USDC, DAI or any supported stablecoin with automatic real-time exchange rate conversion.</p>
            </div>

            <div className="group bg-white/80 backdrop-blur-sm p-8 rounded-2xl shadow-lg border border-gray-200 hover:border-purple-300 hover:shadow-xl transition-all duration-300">
              <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center mb-5 shadow-lg shadow-purple-500/30 group-hover:scale-110 transition-transform">
                <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">Complete Control</h3>
              <p className="text-gray-600 leading-relaxed">You maintain full custody. Authorize, pause, resume, or cancel mandates at any time directly from your non-custodial wallet.</p>
            </div>
          </div>

          {/* Enhanced Call-to-Action Cards */}
          <div className="grid md:grid-cols-2 gap-8">
            {/* Enhanced Payer Card */}
            <Link href="/payer/register" className="block group">
              <div className="relative bg-gradient-to-br from-blue-50 to-cyan-50 p-10 rounded-3xl shadow-xl border-2 border-blue-200 hover:border-blue-400 hover:shadow-2xl transition-all duration-300 overflow-hidden">
                {/* Background Accent */}
                <div className="absolute top-0 right-0 w-40 h-40 bg-gradient-to-br from-blue-400/20 to-cyan-400/20 rounded-full blur-3xl group-hover:scale-150 transition-transform duration-500"></div>

                <div className="relative">
                  <div className="flex items-start justify-between mb-6">
                    <div className="w-16 h-16 bg-gradient-to-br from-blue-600 via-blue-700 to-cyan-600 rounded-2xl flex items-center justify-center text-white font-bold text-3xl shadow-xl shadow-blue-500/40 group-hover:scale-110 transition-transform duration-300">
                      P
                    </div>
                    <svg className="w-7 h-7 text-blue-400 group-hover:text-blue-600 group-hover:translate-x-1 transition-all duration-300" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                    </svg>
                  </div>
                  <h3 className="text-3xl font-extrabold text-gray-900 mb-3">I'm a Payer</h3>
                  <p className="text-gray-700 leading-relaxed mb-6 text-base">
                    Set up automated recurring payments for subscriptions, loans, rent, utilities, and more. Take control of your payment schedule.
                  </p>
                  <div className="flex items-center text-blue-700 font-bold text-lg group-hover:gap-2 transition-all">
                    <span>Get Started Now</span>
                    <svg className="w-6 h-6 ml-1 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </div>
              </div>
            </Link>

            {/* Enhanced Payee Card */}
            <Link href="/payee/register" className="block group">
              <div className="relative bg-gradient-to-br from-purple-50 to-pink-50 p-10 rounded-3xl shadow-xl border-2 border-purple-200 hover:border-purple-400 hover:shadow-2xl transition-all duration-300 overflow-hidden">
                {/* Background Accent */}
                <div className="absolute top-0 right-0 w-40 h-40 bg-gradient-to-br from-purple-400/20 to-pink-400/20 rounded-full blur-3xl group-hover:scale-150 transition-transform duration-500"></div>

                <div className="relative">
                  <div className="flex items-start justify-between mb-6">
                    <div className="w-16 h-16 bg-gradient-to-br from-purple-600 via-purple-700 to-pink-600 rounded-2xl flex items-center justify-center text-white font-bold text-3xl shadow-xl shadow-purple-500/40 group-hover:scale-110 transition-transform duration-300">
                      B
                    </div>
                    <svg className="w-7 h-7 text-purple-400 group-hover:text-purple-600 group-hover:translate-x-1 transition-all duration-300" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                    </svg>
                  </div>
                  <h3 className="text-3xl font-extrabold text-gray-900 mb-3">I'm a Business</h3>
                  <p className="text-gray-700 leading-relaxed mb-6 text-base">
                    Accept recurring crypto payments from customers automatically. Streamline your revenue collection with smart contract automation.
                  </p>
                  <div className="flex items-center text-purple-700 font-bold text-lg group-hover:gap-2 transition-all">
                    <span>Register Your Business</span>
                    <svg className="w-6 h-6 ml-1 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </div>
              </div>
            </Link>
          </div>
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

      {/* Enhanced Features Section */}
      <section className="relative bg-gradient-to-b from-white via-blue-50/30 to-white py-24 border-t border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <div className="inline-block px-4 py-2 bg-blue-100 text-blue-700 rounded-full text-sm font-semibold mb-4">
              Simple 4-Step Process
            </div>
            <h3 className="text-4xl sm:text-5xl font-extrabold text-gray-900 mb-4">How It Works</h3>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Get started with automated crypto payments in minutes, not hours
            </p>
          </div>

          <div className="grid md:grid-cols-4 gap-8">
            <div className="text-center group">
              <div className="relative inline-block mb-6">
                <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center mx-auto text-3xl font-extrabold text-white shadow-xl shadow-blue-500/40 group-hover:scale-110 transition-transform duration-300">
                  1
                </div>
                <div className="absolute -top-1 -right-1 w-6 h-6 bg-green-500 rounded-full border-4 border-white flex items-center justify-center">
                  <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                </div>
              </div>
              <h4 className="font-bold text-xl text-gray-900 mb-3">Register</h4>
              <p className="text-gray-600 leading-relaxed">
                Connect your Web3 wallet and complete a simple registration as a payer or payee
              </p>
            </div>

            <div className="text-center group">
              <div className="relative inline-block mb-6">
                <div className="w-20 h-20 bg-gradient-to-br from-cyan-500 to-cyan-600 rounded-2xl flex items-center justify-center mx-auto text-3xl font-extrabold text-white shadow-xl shadow-cyan-500/40 group-hover:scale-110 transition-transform duration-300">
                  2
                </div>
              </div>
              <h4 className="font-bold text-xl text-gray-900 mb-3">Create Mandate</h4>
              <p className="text-gray-600 leading-relaxed">
                Set up recurring or one-time payment mandates with customizable amounts and schedules
              </p>
            </div>

            <div className="text-center group">
              <div className="relative inline-block mb-6">
                <div className="w-20 h-20 bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl flex items-center justify-center mx-auto text-3xl font-extrabold text-white shadow-xl shadow-purple-500/40 group-hover:scale-110 transition-transform duration-300">
                  3
                </div>
              </div>
              <h4 className="font-bold text-xl text-gray-900 mb-3">Authorize</h4>
              <p className="text-gray-600 leading-relaxed">
                Approve the mandate with a secure cryptographic signature from your wallet
              </p>
            </div>

            <div className="text-center group">
              <div className="relative inline-block mb-6">
                <div className="w-20 h-20 bg-gradient-to-br from-green-500 to-green-600 rounded-2xl flex items-center justify-center mx-auto text-3xl font-extrabold text-white shadow-xl shadow-green-500/40 group-hover:scale-110 transition-transform duration-300">
                  4
                </div>
              </div>
              <h4 className="font-bold text-xl text-gray-900 mb-3">Automate</h4>
              <p className="text-gray-600 leading-relaxed">
                Sit back while payments execute automatically on your defined schedule
              </p>
            </div>
          </div>

          {/* Additional Features */}
          <div className="mt-20 grid md:grid-cols-2 gap-8">
            <div className="bg-white rounded-2xl p-8 shadow-lg border border-gray-200">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg shadow-orange-500/30">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </div>
                <div>
                  <h4 className="font-bold text-lg text-gray-900 mb-2">Instant Setup</h4>
                  <p className="text-gray-600">
                    No lengthy approvals or paperwork. Connect your wallet and start automating payments within minutes.
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-8 shadow-lg border border-gray-200">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-gradient-to-br from-teal-500 to-teal-600 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg shadow-teal-500/30">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                </div>
                <div>
                  <h4 className="font-bold text-lg text-gray-900 mb-2">Enterprise Security</h4>
                  <p className="text-gray-600">
                    Smart contracts audited and deployed on BlockDAG Network with institutional-grade security standards.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Enhanced Footer */}
      <footer className="relative bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 text-gray-400 py-16">
        {/* Decorative Elements */}
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-600 via-cyan-500 to-purple-600"></div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-12 mb-12">
            <div>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 via-blue-700 to-cyan-600 flex items-center justify-center text-white font-bold shadow-lg shadow-blue-500/30">
                  BD
                </div>
                <span className="font-bold text-xl text-white">BlockDAG Debit</span>
              </div>
              <p className="text-sm leading-relaxed mb-4">
                Enterprise-grade payment automation infrastructure for the blockchain era.
              </p>
              <div className="flex items-center gap-2 text-xs">
                <div className="flex items-center gap-1">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                  </span>
                  <span className="text-green-400 font-medium">Mainnet Ready</span>
                </div>
              </div>
            </div>

            <div>
              <h5 className="font-bold text-white mb-5 text-sm uppercase tracking-wider">For Payers</h5>
              <ul className="space-y-3 text-sm">
                <li>
                  <Link href="/payer/dashboard" className="hover:text-cyan-400 transition-colors flex items-center gap-2 group">
                    <span className="w-1 h-1 bg-cyan-500 rounded-full group-hover:w-2 transition-all"></span>
                    Dashboard
                  </Link>
                </li>
                <li>
                  <Link href="/payer/register" className="hover:text-cyan-400 transition-colors flex items-center gap-2 group">
                    <span className="w-1 h-1 bg-cyan-500 rounded-full group-hover:w-2 transition-all"></span>
                    Register
                  </Link>
                </li>
                <li>
                  <Link href="/mandates" className="hover:text-cyan-400 transition-colors flex items-center gap-2 group">
                    <span className="w-1 h-1 bg-cyan-500 rounded-full group-hover:w-2 transition-all"></span>
                    My Mandates
                  </Link>
                </li>
                <li>
                  <Link href="/payments" className="hover:text-cyan-400 transition-colors flex items-center gap-2 group">
                    <span className="w-1 h-1 bg-cyan-500 rounded-full group-hover:w-2 transition-all"></span>
                    Payment History
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h5 className="font-bold text-white mb-5 text-sm uppercase tracking-wider">For Businesses</h5>
              <ul className="space-y-3 text-sm">
                <li>
                  <Link href="/payee/dashboard" className="hover:text-purple-400 transition-colors flex items-center gap-2 group">
                    <span className="w-1 h-1 bg-purple-500 rounded-full group-hover:w-2 transition-all"></span>
                    Dashboard
                  </Link>
                </li>
                <li>
                  <Link href="/payee/register" className="hover:text-purple-400 transition-colors flex items-center gap-2 group">
                    <span className="w-1 h-1 bg-purple-500 rounded-full group-hover:w-2 transition-all"></span>
                    Register
                  </Link>
                </li>
                <li>
                  <Link href="/mandates" className="hover:text-purple-400 transition-colors flex items-center gap-2 group">
                    <span className="w-1 h-1 bg-purple-500 rounded-full group-hover:w-2 transition-all"></span>
                    Collections
                  </Link>
                </li>
                <li>
                  <Link href="/payments/queue" className="hover:text-purple-400 transition-colors flex items-center gap-2 group">
                    <span className="w-1 h-1 bg-purple-500 rounded-full group-hover:w-2 transition-all"></span>
                    Payment Queue
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h5 className="font-bold text-white mb-5 text-sm uppercase tracking-wider">Network</h5>
              <ul className="space-y-3 text-sm mb-6">
                <li>
                  <a href="https://blockdag.network/" target="_blank" rel="noopener noreferrer" className="hover:text-blue-400 transition-colors flex items-center gap-2 group">
                    <svg className="w-4 h-4 group-hover:text-blue-400" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M11 3a1 1 0 100 2h2.586l-6.293 6.293a1 1 0 101.414 1.414L15 6.414V9a1 1 0 102 0V4a1 1 0 00-1-1h-5z" />
                      <path d="M5 5a2 2 0 00-2 2v8a2 2 0 002 2h8a2 2 0 002-2v-3a1 1 0 10-2 0v3H5V7h3a1 1 0 000-2H5z" />
                    </svg>
                    BlockDAG.network
                  </a>
                </li>
                <li>
                  <a href="https://awakening.bdagscan.com/" target="_blank" rel="noopener noreferrer" className="hover:text-blue-400 transition-colors flex items-center gap-2 group">
                    <svg className="w-4 h-4 group-hover:text-blue-400" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M11 3a1 1 0 100 2h2.586l-6.293 6.293a1 1 0 101.414 1.414L15 6.414V9a1 1 0 102 0V4a1 1 0 00-1-1h-5z" />
                      <path d="M5 5a2 2 0 00-2 2v8a2 2 0 002 2h8a2 2 0 002-2v-3a1 1 0 10-2 0v3H5V7h3a1 1 0 000-2H5z" />
                    </svg>
                    Block Explorer
                  </a>
                </li>
              </ul>
              <div className="bg-gray-800/50 rounded-lg p-3 border border-gray-700">
                <div className="text-xs text-gray-500 mb-1">Network</div>
                <div className="text-sm font-semibold text-white">Awakening Testnet</div>
                <div className="text-xs text-gray-400 mt-1">Chain ID: 1043</div>
              </div>
            </div>
          </div>

          <div className="border-t border-gray-700 pt-8">
            <div className="flex flex-col md:flex-row justify-between items-center gap-4">
              <p className="text-sm text-gray-500">
                &copy; 2026 BlockDAG Direct Debit. Built on BlockDAG Network.
              </p>
              <div className="flex items-center gap-6 text-xs text-gray-500">
                <span className="flex items-center gap-2">
                  <svg className="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 5.225-3.34 9.67-8 11.317C5.34 16.67 2 12.225 2 7c0-.682.057-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  Smart Contracts Verified
                </span>
                <span className="flex items-center gap-2">
                  <svg className="w-4 h-4 text-blue-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  ISO 20022 Compatible
                </span>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
