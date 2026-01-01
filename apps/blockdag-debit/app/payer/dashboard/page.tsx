'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ethers } from 'ethers';
import {
  connectWallet,
  switchToAwakeningNetwork,
  NETWORK_NAME,
} from '@/lib/web3-universal';
import {
  getPayerDetails,
  isVerifiedPayer,
  getSpendingLimit,
  PayerStatus,
  PayerType,
  DIRECT_DEBIT_CONTRACTS,
} from '@/lib/web3-directdebit';

export default function PayerDashboard() {
  const [address, setAddress] = useState<string | null>(null);
  const [provider, setProvider] = useState<any>(null);
  const [signer, setSigner] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [payerDetails, setPayerDetails] = useState<any>(null);
  const [isVerified, setIsVerified] = useState(false);
  const [spendingLimits, setSpendingLimits] = useState<any[]>([]);

  useEffect(() => {
    handleConnect();
  }, []);

  const handleConnect = async () => {
    setIsLoading(true);
    setStatus('');

    try {
      const { provider, signer, address } = await connectWallet();
      setProvider(provider);
      setSigner(signer);
      setAddress(address);
      await loadPayerData(provider, address);
    } catch (err: any) {
      console.error('Connection error:', err);
      setStatus(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const loadPayerData = async (provider: any, address: string) => {
    try {
      const details = await getPayerDetails(provider, address);
      setPayerDetails(details);

      const verified = await isVerifiedPayer(provider, address);
      setIsVerified(verified);

      const currencies = [
        { address: '0xFc0836ed63e7Fd7418EE622B172B62B827953e57', symbol: 'USDT', decimals: 6 },
        { address: '0x3F6c2b02Dc848EB4E19a7eb24b8e43F6c3d9246D', symbol: 'USDC', decimals: 6 },
        { address: '0x3c8A02ffbB9eF23c5D1b41e553E9E773834b9E4d', symbol: 'DAI', decimals: 18 },
      ];

      const limits = await Promise.all(
        currencies.map(async (currency) => {
          try {
            const limit = await getSpendingLimit(provider, address, currency.address);
            return { ...currency, ...limit };
          } catch {
            return { ...currency, dailyLimit: 0n, monthlyLimit: 0n, totalLimit: 0n, dailySpent: 0n, monthlySpent: 0n, totalSpent: 0n };
          }
        })
      );

      setSpendingLimits(limits);
    } catch (err) {
      console.error('Error loading payer data:', err);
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

  const getStatusBadge = (stat: PayerStatus) => {
    const badges: Record<PayerStatus, { text: string; color: string }> = {
      [PayerStatus.UNVERIFIED]: { text: 'Unverified', color: '#6b7280' },
      [PayerStatus.PENDING]: { text: 'Pending', color: '#ffaa00' },
      [PayerStatus.VERIFIED]: { text: 'Verified', color: '#00ff88' },
      [PayerStatus.REJECTED]: { text: 'Rejected', color: '#ff4444' },
      [PayerStatus.SUSPENDED]: { text: 'Suspended', color: '#ff8800' },
    };
    const badge = badges[stat];

    return (
      <span style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '4px 12px',
        background: `${badge.color}20`,
        border: `1px solid ${badge.color}40`,
        borderRadius: '12px',
        fontSize: '13px',
        fontWeight: '500',
        color: badge.color
      }}>
        <span className="status-dot" style={{ background: badge.color, boxShadow: `0 0 10px ${badge.color}` }}></span>
        {badge.text}
      </span>
    );
  };

  const formatCurrency = (amount: bigint, decimals: number) => {
    return parseFloat(ethers.formatUnits(amount, decimals)).toFixed(2);
  };

  if (isLoading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a0e1a' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="animate-pulse-slow" style={{ fontSize: '48px', marginBottom: '16px' }}>⏳</div>
          <p style={{ color: '#9ca3af' }}>Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (!address) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a0e1a' }}>
        <div className="glass-card" style={{ padding: '48px', borderRadius: '24px', textAlign: 'center', maxWidth: '400px' }}>
          <div style={{ fontSize: '64px', marginBottom: '24px' }}>🔐</div>
          <h2 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '12px' }}>Connect Your Wallet</h2>
          <p style={{ color: '#9ca3af', marginBottom: '24px', fontSize: '14px' }}>
            Please connect your wallet to view your payer dashboard
          </p>
          <button
            onClick={handleConnect}
            className="btn-primary"
            style={{
              width: '100%',
              padding: '12px',
              borderRadius: '12px',
              fontWeight: '600',
              border: 'none',
              cursor: 'pointer',
              color: 'white'
            }}
          >
            Connect Wallet
          </button>
          {status && (
            <div className="slide-in" style={{
              marginTop: '16px',
              padding: '12px',
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: '8px',
              color: '#fca5a5',
              fontSize: '14px'
            }}>
              {status}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!payerDetails || payerDetails.status === PayerStatus.UNVERIFIED) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a0e1a', padding: '24px' }}>
        <div className="glass-card" style={{ padding: '48px', borderRadius: '24px', textAlign: 'center', maxWidth: '500px' }}>
          <div style={{ fontSize: '64px', marginBottom: '24px' }}>⚠️</div>
          <h2 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '12px' }}>Not Registered</h2>
          <p style={{ color: '#9ca3af', marginBottom: '24px', fontSize: '14px' }}>
            You haven't registered as a payer yet. Register to start creating mandates and making automated payments.
          </p>
          <Link
            href="/payer/register"
            className="btn-primary"
            style={{
              display: 'inline-block',
              padding: '12px 32px',
              borderRadius: '12px',
              fontWeight: '600',
              textDecoration: 'none',
              border: 'none',
              color: 'white'
            }}
          >
            Register as Payer
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', position: 'relative', overflow: 'hidden' }}>
      {/* Background */}
      <div style={{
        position: 'fixed',
        inset: 0,
        background: '#0a0e1a',
        zIndex: 0
      }}>
        <div style={{
          position: 'absolute',
          top: 0,
          left: '25%',
          width: '384px',
          height: '384px',
          background: 'rgba(6, 182, 212, 0.1)',
          borderRadius: '50%',
          filter: 'blur(80px)'
        }}></div>
        <div style={{
          position: 'absolute',
          bottom: 0,
          right: '25%',
          width: '384px',
          height: '384px',
          background: 'rgba(59, 130, 246, 0.1)',
          borderRadius: '50%',
          filter: 'blur(80px)'
        }}></div>
      </div>

      <div style={{ position: 'relative', zIndex: 10 }}>
        {/* Navigation */}
        <nav style={{
          maxWidth: '1280px',
          margin: '0 auto',
          padding: '24px 16px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: '12px', textDecoration: 'none' }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '8px',
              background: 'linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 'bold',
              fontSize: '18px',
              color: 'white'
            }}>
              DD
            </div>
            <h1 style={{
              fontSize: '24px',
              fontWeight: 'bold',
              background: 'linear-gradient(90deg, #06b6d4 0%, #3b82f6 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text'
            }}>
              Payer Dashboard
            </h1>
          </Link>

          <div className="glass-card" style={{
            padding: '8px 16px',
            borderRadius: '8px',
            fontFamily: 'monospace',
            fontSize: '14px'
          }}>
            {address.slice(0, 6)}...{address.slice(-4)}
          </div>
        </nav>

        {/* Main Content */}
        <main style={{ maxWidth: '1280px', margin: '0 auto', padding: '24px 16px' }}>
          {/* Profile Card */}
          <div className="glass-card" style={{
            padding: '24px',
            borderRadius: '16px',
            marginBottom: '24px'
          }}>
            <div style={{ display: 'flex', alignItems: 'start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <div className="token-icon" style={{
                  width: '48px',
                  height: '48px',
                  fontSize: '20px',
                  fontWeight: 'bold'
                }}>
                  {payerDetails.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h2 style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '4px' }}>{payerDetails.name}</h2>
                  <p style={{ color: '#9ca3af', fontSize: '14px', marginBottom: '8px' }}>{payerDetails.email}</p>
                  {getStatusBadge(payerDetails.status)}
                </div>
              </div>
              <Link
                href="/payer/register"
                style={{ color: '#06b6d4', textDecoration: 'none', fontSize: '14px', fontWeight: '500' }}
              >
                Edit Profile
              </Link>
            </div>
          </div>

          {/* Stats Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '16px',
            marginBottom: '24px'
          }}>
            {[
              { label: 'Active Mandates', value: '0', icon: '📄', color: '#06b6d4' },
              { label: 'Upcoming Payments', value: '0', icon: '📅', color: '#00ff88' },
              { label: 'This Month', value: '$0.00', icon: '💰', color: '#3b82f6' },
              { label: 'Success Rate', value: '--', icon: '📊', color: '#8b5cf6' }
            ].map((stat, idx) => (
              <div key={idx} className="glass-card" style={{
                padding: '20px',
                borderRadius: '12px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ color: '#9ca3af', fontSize: '13px' }}>{stat.label}</span>
                  <span style={{ fontSize: '24px' }}>{stat.icon}</span>
                </div>
                <div style={{
                  fontSize: '28px',
                  fontWeight: 'bold',
                  background: `linear-gradient(135deg, ${stat.color} 0%, ${stat.color}99 100%)`,
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  backgroundClip: 'text'
                }}>
                  {stat.value}
                </div>
              </div>
            ))}
          </div>

          {/* Main Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '24px'
          }}>
            {/* Mandates */}
            <div className="glass-card" style={{
              padding: '24px',
              borderRadius: '16px'
            }}>
              <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>Active Mandates</h3>
              <div style={{ textAlign: 'center', padding: '32px 16px' }}>
                <div style={{ fontSize: '48px', marginBottom: '12px' }}>📋</div>
                <p style={{ color: '#9ca3af', fontSize: '14px', marginBottom: '16px' }}>
                  No active mandates yet
                </p>
                <Link
                  href="/mandates/create"
                  className="btn-primary"
                  style={{
                    display: 'inline-block',
                    padding: '10px 24px',
                    borderRadius: '8px',
                    fontSize: '14px',
                    fontWeight: '600',
                    textDecoration: 'none',
                    border: 'none',
                    color: 'white'
                  }}
                >
                  Create Mandate
                </Link>
              </div>
            </div>

            {/* Spending Limits */}
            <div className="glass-card" style={{
              padding: '24px',
              borderRadius: '16px'
            }}>
              <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>Spending Limits</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {spendingLimits.map((limit) => (
                  <div key={limit.address}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <span style={{ fontWeight: '600' }}>{limit.symbol}</span>
                      <span style={{ color: '#9ca3af', fontSize: '13px' }}>
                        {formatCurrency(limit.dailySpent, limit.decimals)} / {formatCurrency(limit.dailyLimit, limit.decimals)}
                      </span>
                    </div>
                    <div style={{
                      width: '100%',
                      height: '6px',
                      background: 'rgba(156, 163, 175, 0.2)',
                      borderRadius: '3px',
                      overflow: 'hidden'
                    }}>
                      <div style={{
                        height: '100%',
                        background: 'linear-gradient(90deg, #00d4ff 0%, #0066ff 100%)',
                        width: limit.dailyLimit > 0n
                          ? `${Math.min((Number(limit.dailySpent) / Number(limit.dailyLimit)) * 100, 100)}%`
                          : '0%',
                        transition: 'width 0.3s ease'
                      }}></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="glass-card" style={{
            padding: '24px',
            borderRadius: '16px',
            marginTop: '24px'
          }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>Quick Actions</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
              <Link
                href="/mandates/create"
                className="glass-card"
                style={{
                  padding: '16px',
                  borderRadius: '12px',
                  textDecoration: 'none',
                  display: 'block',
                  textAlign: 'center',
                  border: '1px solid rgba(6, 182, 212, 0.3)',
                  color: '#06b6d4',
                  fontWeight: '500',
                  fontSize: '14px'
                }}
              >
                Create New Mandate
              </Link>
              <Link
                href="/mandates"
                className="glass-card"
                style={{
                  padding: '16px',
                  borderRadius: '12px',
                  textDecoration: 'none',
                  display: 'block',
                  textAlign: 'center',
                  color: 'white',
                  fontWeight: '500',
                  fontSize: '14px'
                }}
              >
                View All Mandates
              </Link>
              <Link
                href="/payments"
                className="glass-card"
                style={{
                  padding: '16px',
                  borderRadius: '12px',
                  textDecoration: 'none',
                  display: 'block',
                  textAlign: 'center',
                  color: 'white',
                  fontWeight: '500',
                  fontSize: '14px'
                }}
              >
                Payment History
              </Link>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
