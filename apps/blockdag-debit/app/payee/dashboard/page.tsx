'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  connectWallet,
  switchToAwakeningNetwork,
  NETWORK_NAME,
} from '@/lib/web3-universal';
import {
  getPayeeDetails,
  isVerifiedPayee,
  PayerStatus,
} from '@/lib/web3-directdebit';

export default function PayeeDashboard() {
  const [address, setAddress] = useState<string | null>(null);
  const [provider, setProvider] = useState<any>(null);
  const [signer, setSigner] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [payeeDetails, setPayeeDetails] = useState<any>(null);
  const [isVerified, setIsVerified] = useState(false);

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
      await loadPayeeData(provider, address);
    } catch (err: any) {
      console.error('Connection error:', err);
      setStatus(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const loadPayeeData = async (provider: any, address: string) => {
    try {
      const details = await getPayeeDetails(provider, address);
      setPayeeDetails(details);

      const verified = await isVerifiedPayee(provider, address);
      setIsVerified(verified);
    } catch (err) {
      console.error('Error loading payee data:', err);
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
            Please connect your wallet to view your business dashboard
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

  if (!payeeDetails || payeeDetails.status === PayerStatus.UNVERIFIED) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a0e1a', padding: '24px' }}>
        <div className="glass-card" style={{ padding: '48px', borderRadius: '24px', textAlign: 'center', maxWidth: '500px' }}>
          <div style={{ fontSize: '64px', marginBottom: '24px' }}>⚠️</div>
          <h2 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '12px' }}>Not Registered</h2>
          <p style={{ color: '#9ca3af', marginBottom: '24px', fontSize: '14px' }}>
            You haven't registered as a business yet. Register to start receiving recurring payments.
          </p>
          <Link
            href="/payee/register"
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
            Register as Business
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
              Business Dashboard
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
                  {payeeDetails.businessName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h2 style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '4px' }}>{payeeDetails.businessName}</h2>
                  <p style={{ color: '#9ca3af', fontSize: '14px', marginBottom: '8px' }}>{payeeDetails.email}</p>
                  {getStatusBadge(payeeDetails.status)}
                </div>
              </div>
              <Link
                href="/payee/register"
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
              { label: 'Active Customers', value: '0', icon: '👥', color: '#06b6d4' },
              { label: 'Monthly Revenue', value: '$0.00', icon: '💵', color: '#00ff88' },
              { label: 'Total Mandates', value: '0', icon: '📝', color: '#3b82f6' },
              { label: 'Success Rate', value: '--', icon: '✅', color: '#8b5cf6' }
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

          {/* Main Content */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '24px',
            marginBottom: '24px'
          }}>
            {/* Active Mandates */}
            <div className="glass-card" style={{
              padding: '24px',
              borderRadius: '16px'
            }}>
              <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>Active Mandates</h3>
              <div style={{ textAlign: 'center', padding: '32px 16px' }}>
                <div style={{ fontSize: '48px', marginBottom: '12px' }}>📋</div>
                <p style={{ color: '#9ca3af', fontSize: '14px' }}>
                  No active mandates yet
                </p>
              </div>
            </div>

            {/* Recent Payments */}
            <div className="glass-card" style={{
              padding: '24px',
              borderRadius: '16px'
            }}>
              <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>Recent Payments</h3>
              <div style={{ textAlign: 'center', padding: '32px 16px' }}>
                <div style={{ fontSize: '48px', marginBottom: '12px' }}>💳</div>
                <p style={{ color: '#9ca3af', fontSize: '14px' }}>
                  No payments received yet
                </p>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="glass-card" style={{
            padding: '24px',
            borderRadius: '16px'
          }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>Quick Actions</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
              <Link
                href="/mandates"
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
              <Link
                href="/payee/register"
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
                Settings
              </Link>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
