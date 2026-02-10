'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { parseUnits } from 'ethers';
import { useWallet, NETWORK_NAME } from '@/contexts/WalletContext';
import { registerPayer as registerPayerOnChain, isRegisteredPayer, getPayerDetails, updatePayerEmail, updatePayerPhone, updatePreferredCurrencies } from '@/lib/web3-directdebit';
import WalletSelectorModal from '@/components/WalletSelectorModal';
import { registerPayer as registerPayerInDb, getPayerByAddress, logConsent } from '@/lib/database';
import Logo from '@/components/Logo';

// Supported currencies: widely-used, widely-understood, low-fee tokens on Base
// Note: wETH is displayed as "ETH" for user simplicity (it's wrapped ETH under the hood)
const SUPPORTED_CURRENCIES = [
  {
    name: 'Ethereum',
    symbol: 'WETH',
    displayName: 'ETH',  // Display as ETH for simplicity
    address: '0x4200000000000000000000000000000000000006', // Canonical wETH on Base
    decimals: 18,
    icon: '⟠',
    description: 'Native ETH (auto-wrapped for payments)',
  },
  {
    name: 'USD Coin',
    symbol: 'USDC',
    displayName: 'USDC',
    address: '0x6F74A75dffc02BaafbDcEDeF4508F2931d0608BE',
    decimals: 6,
    icon: '💵',
    description: 'Recommended for stable recurring payments',
    recommended: true,
  },
  {
    name: 'Dai Stablecoin',
    symbol: 'DAI',
    displayName: 'DAI',
    address: '0x4BBe9439A8Bb3D2E4762e4163885e2506113A407',
    decimals: 18,
    icon: '💰',
    description: 'Decentralized stablecoin',
  },
  {
    name: 'Tether',
    symbol: 'USDT',
    displayName: 'USDT',
    address: '0xF19f4490A7fCCfEf2DaB8199ACDB2Dc1B9027C18',
    decimals: 6,
    icon: '💲',
    description: 'Widely used stablecoin',
  },
];

export default function RegisterPayer() {
  const router = useRouter();
  const { address, provider, connect, connectSpecific, disconnect, connectedWalletType, switchNetwork, showWalletSelector, setShowWalletSelector, error: walletError } = useWallet();
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [showNetworkError, setShowNetworkError] = useState(false);
  const [registrationSuccess, setRegistrationSuccess] = useState(false);
  const [showDisconnectMenu, setShowDisconnectMenu] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredCurrencies, setPreferredCurrencies] = useState<string[]>([]);
  const [generatedPayerId, setGeneratedPayerId] = useState<string | null>(null);

  // Existing user state (for updating instead of registering)
  const [isExistingUser, setIsExistingUser] = useState(false);
  const [existingDetails, setExistingDetails] = useState<any>(null);
  const [isCheckingRegistration, setIsCheckingRegistration] = useState(false);

  // Drag and drop state for currency ordering
  const [draggedCurrency, setDraggedCurrency] = useState<string | null>(null);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDisconnectMenu(false);
      }
    };

    if (showDisconnectMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showDisconnectMenu]);

  // Check if wallet is already registered (both localStorage and blockchain)
  useEffect(() => {
    const checkRegistration = async () => {
      if (!address || !provider) {
        setIsCheckingRegistration(false);
        return;
      }

      // Reset states and show loading
      setIsCheckingRegistration(true);
      setIsExistingUser(false);
      setExistingDetails(null);

      // Check blockchain for existing registration
      try {
        const isRegistered = await isRegisteredPayer(provider, address);
        if (isRegistered) {
          // Fetch details from blockchain
          const details = await getPayerDetails(provider, address);
          if (details && details.name) {
            // Pre-fill the form with existing data
            setName(details.name);
            setEmail(details.email || '');
            setPhone(details.phone || '');

            // Set currencies
            if (details.preferredCurrencies && details.preferredCurrencies.length > 0) {
              setPreferredCurrencies(details.preferredCurrencies);
            }

            // Mark as existing user so we update instead of register
            setIsExistingUser(true);
            setExistingDetails(details);

            // Check if we have a PAY-ID in database
            const existingPayer = await getPayerByAddress(address);
            if (existingPayer) {
              setGeneratedPayerId(existingPayer.payer_id);
            }

            setStatus('ℹ️ You are already registered. Update your details below and click "Update Profile".');
          }
        }
      } catch (err) {
        console.error('Error checking blockchain registration:', err);
      } finally {
        setIsCheckingRegistration(false);
      }
    };

    checkRegistration();
  }, [address, provider]);

  const handleConnect = async () => {
    setStatus('');
    setShowNetworkError(false);
    try {
      await connect();
    } catch (err) {
      // Error is handled in context
    }
  };

  const handleSwitchNetwork = async () => {
    try {
      setShowNetworkError(false);
      await switchNetwork();
    } catch (err) {
      // Error is handled in context
    }
  };

  const handleRevokeAccess = async () => {
    const walletName = connectedWalletType === 'metamask' ? 'MetaMask'
      : connectedWalletType === 'trust' ? 'Trust Wallet'
      : connectedWalletType === 'coinbase' ? 'Coinbase Wallet'
      : 'your wallet';

    const confirmMessage = `This will:\n\n1. Disconnect from this app\n2. Revoke this app's permissions in ${walletName}\n\nYou'll need to reconnect and re-approve to use this app again.\n\nContinue?`;

    if (!confirm(confirmMessage)) {
      setShowDisconnectMenu(false);
      return;
    }

    try {
      // Disconnect from app
      disconnect();
      setShowDisconnectMenu(false);

      // Instructions for wallet-specific disconnection
      alert(`To complete the disconnection:\n\n1. Open ${walletName}\n2. Go to Connected Sites/Apps\n3. Find and remove this app\n\nYou have been disconnected from the app.`);

      // Redirect to home page
      router.push('/');
    } catch (err) {
      console.error('Error during hard disconnect:', err);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!provider || !address) {
      setStatus('Please connect your wallet first');
      return;
    }

    if (!name.trim() || !email.trim() || !phone.trim()) {
      setStatus('Please fill in all required fields');
      return;
    }

    if (preferredCurrencies.length === 0) {
      setStatus('Please select at least one preferred currency');
      return;
    }

    setIsLoading(true);

    try {
      const signer = await provider.getSigner();

      // Check if already registered on blockchain (or use cached state)
      let alreadyRegistered = isExistingUser || await isRegisteredPayer(provider, address);

      // If supposedly registered, verify the registration is valid by checking details
      if (alreadyRegistered) {
        try {
          const details = await getPayerDetails(provider, address);
          // Check if registration is valid (has name)
          if (!details.name || details.name.trim() === '') {
            console.log('[Register] Registration exists but is invalid (no name), will re-register');
            alreadyRegistered = false;
          }
        } catch (err) {
          console.log('[Register] Failed to get payer details, will re-register:', err);
          alreadyRegistered = false;
        }
      }

      if (alreadyRegistered) {
        // SYNC existing profile (blockchain updates require admin, so we only sync locally)
        setStatus('⏳ Syncing your profile...');

        // Register in database (creates new PAY-ID if not exists)
        const payerRecord = await registerPayerInDb({
          address: address,
          name: name.trim(),
          email: email.trim(),
        });

        // Log consent for terms and privacy
        await logConsent({
          userAddress: address,
          userType: 'payer',
          consentType: 'terms_of_service',
          consentVersion: '1.0',
          consentGiven: true,
        });

        // Save currency priority order to localStorage (can migrate later)
        localStorage.setItem(
          `payer_currency_order_${address.toLowerCase()}`,
          JSON.stringify(preferredCurrencies)
        );

        setGeneratedPayerId(payerRecord.payer_id);
        setRegistrationSuccess(true);
        setStatus(`✅ Profile synced! Your Payer ID: ${payerRecord.payer_id}`);
      } else {
        // NEW registration
        setStatus('⏳ Submitting registration to blockchain...');

        // Set a high default limit - actual limits are enforced at mandate level
        const maxLimit = parseUnits('1000000', 8); // $1M default cap

        await registerPayerOnChain(signer, {
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          preferredCurrencies,
          maxSpendingLimit: maxLimit,
        });

        // Register in database
        const payerRecord = await registerPayerInDb({
          address: address,
          name: name.trim(),
          email: email.trim(),
        });

        // Log consent for terms and privacy
        await logConsent({
          userAddress: address,
          userType: 'payer',
          consentType: 'terms_of_service',
          consentVersion: '1.0',
          consentGiven: true,
        });

        // Save currency priority order to localStorage
        localStorage.setItem(
          `payer_currency_order_${address.toLowerCase()}`,
          JSON.stringify(preferredCurrencies)
        );

        setGeneratedPayerId(payerRecord.payer_id);
        setStatus(`✅ Registration successful! Your Payer ID: ${payerRecord.payer_id}`);
        setRegistrationSuccess(true);
      }
    } catch (err: any) {
      console.error('Registration error:', err);
      if (err.message?.includes('user rejected') || err.code === 'ACTION_REJECTED') {
        setStatus('❌ Transaction cancelled by user');
      } else if (err.message?.includes('already registered')) {
        setStatus('⚠️ This wallet is already registered as a payer');
      } else {
        setStatus(`❌ Registration failed: ${err.message || 'Unknown error'}`);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const toggleCurrency = (currencyAddress: string) => {
    setPreferredCurrencies(prev =>
      prev.includes(currencyAddress)
        ? prev.filter(addr => addr !== currencyAddress)
        : [...prev, currencyAddress]
    );
  };

  // Drag and drop handlers for currency priority ordering
  const handleDragStart = (e: React.DragEvent, currencyAddress: string) => {
    e.stopPropagation();
    setDraggedCurrency(currencyAddress);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', currencyAddress);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    setDropTargetIndex(index);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.stopPropagation();
    setDropTargetIndex(null);
  };

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    e.stopPropagation();

    if (!draggedCurrency) return;

    const currentIndex = preferredCurrencies.indexOf(draggedCurrency);
    if (currentIndex === -1 || currentIndex === targetIndex) {
      setDraggedCurrency(null);
      setDropTargetIndex(null);
      return;
    }

    // Reorder currencies
    const newOrder = [...preferredCurrencies];
    newOrder.splice(currentIndex, 1);
    newOrder.splice(targetIndex, 0, draggedCurrency);
    setPreferredCurrencies(newOrder);

    setDraggedCurrency(null);
    setDropTargetIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedCurrency(null);
    setDropTargetIndex(null);
  };

  const moveCurrency = (index: number, direction: 'up' | 'down') => {
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= preferredCurrencies.length) return;

    const newOrder = [...preferredCurrencies];
    [newOrder[index], newOrder[newIndex]] = [newOrder[newIndex], newOrder[index]];
    setPreferredCurrencies(newOrder);
  };

  // Show loading while checking registration status
  if (address && isCheckingRegistration) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1a2634' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="animate-pulse-slow" style={{ fontSize: '48px', marginBottom: '16px' }}>🔍</div>
          <p style={{ color: 'rgba(232, 228, 217, 0.7)', fontSize: '16px' }}>Checking registration status...</p>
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
        background: '#1a2634',
        zIndex: 0
      }}>
        <div style={{
          position: 'absolute',
          top: 0,
          left: '25%',
          width: '384px',
          height: '384px',
          background: 'rgba(232, 228, 217, 0.1)',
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <Link href="/" style={{ textDecoration: 'none' }}>
              <Logo size="sm" />
            </Link>
            <h1 style={{
              fontSize: '20px',
              fontWeight: 'bold',
              color: '#e8e4d9',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text'
            }}>
              Payer Registration
            </h1>
          </div>

          {address ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div className="glass-card" style={{
                padding: '8px 16px',
                borderRadius: '8px',
                fontSize: '14px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                <span className="status-dot status-connected"></span>
                <span style={{ color: 'rgba(232, 228, 217, 0.7)' }}>{NETWORK_NAME}</span>
              </div>

              {/* Dropdown Disconnect Menu */}
              <div ref={dropdownRef} style={{ position: 'relative' }}>
                <button
                  onClick={() => setShowDisconnectMenu(!showDisconnectMenu)}
                  className="glass-card"
                  style={{
                    padding: '8px 16px',
                    borderRadius: '8px',
                    fontFamily: 'monospace',
                    fontSize: '14px',
                    cursor: 'pointer',
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    color: 'white',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                >
                  {address.slice(0, 6)}...{address.slice(-4)}
                  <span style={{ fontSize: '10px', opacity: 0.7 }}>▼</span>
                </button>

                {/* Dropdown Menu */}
                {showDisconnectMenu && (
                  <div
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 8px)',
                      right: 0,
                      minWidth: '200px',
                      background: 'rgba(10, 14, 26, 0.98)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      borderRadius: '12px',
                      padding: '8px',
                      zIndex: 1000,
                      boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)'
                    }}
                  >
                    {/* Disconnect Option */}
                    <button
                      onClick={() => {
                        disconnect();
                        setShowDisconnectMenu(false);
                        router.push('/');
                      }}
                      style={{
                        width: '100%',
                        padding: '12px 16px',
                        background: 'transparent',
                        border: 'none',
                        borderRadius: '8px',
                        color: 'white',
                        fontSize: '14px',
                        textAlign: 'left',
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'transparent';
                      }}
                    >
                      <div style={{ fontWeight: '500' }}>Disconnect</div>
                      <div style={{ fontSize: '12px', color: 'rgba(232, 228, 217, 0.7)' }}>
                        Disconnect from app only
                      </div>
                    </button>

                    {/* Hard Disconnect / Revoke Access */}
                    <button
                      onClick={handleRevokeAccess}
                      style={{
                        width: '100%',
                        padding: '12px 16px',
                        background: 'transparent',
                        border: 'none',
                        borderRadius: '8px',
                        color: '#ff4444',
                        fontSize: '14px',
                        textAlign: 'left',
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                        marginTop: '4px'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(255, 68, 68, 0.1)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'transparent';
                      }}
                    >
                      <div style={{ fontWeight: '500' }}>Revoke Access</div>
                      <div style={{ fontSize: '12px', color: 'rgba(232, 228, 217, 0.7)' }}>
                        Fully disconnect from wallet
                      </div>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <Link
                href="/"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 16px',
                  borderRadius: '8px',
                  fontSize: '14px',
                  fontWeight: '500',
                  color: 'rgba(232, 228, 217, 0.7)',
                  textDecoration: 'none',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = '#e8e4d9';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = 'rgba(232, 228, 217, 0.7)';
                }}
              >
                ← Back to Home
              </Link>
              <button
                onClick={handleConnect}
                className="btn-primary"
                style={{
                  padding: '10px 24px',
                  borderRadius: '8px',
                  fontWeight: '600',
                  color: 'white',
                  border: 'none',
                  cursor: 'pointer'
                }}
              >
                Connect Wallet
              </button>
            </div>
          )}
        </nav>

        {/* Main Content */}
        <main style={{ maxWidth: '800px', margin: '0 auto', padding: '24px 16px 48px' }}>
          {/* Header */}
          <div style={{ textAlign: 'center', marginBottom: '32px' }}>
            <div className="glass-card" style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 16px',
              borderRadius: '12px',
              marginBottom: '16px'
            }}>
              <span style={{ fontSize: '20px' }}>👤</span>
              <span style={{ color: 'rgba(232, 228, 217, 0.7)', fontSize: '14px', fontWeight: '500' }}>
                Payer Account
              </span>
            </div>

            <h1 style={{ fontSize: '36px', fontWeight: 'bold', marginBottom: '12px' }}>
              {isExistingUser ? 'Update Your Profile' : 'Register as a Payer'}
            </h1>
            <p style={{ color: 'rgba(232, 228, 217, 0.7)', fontSize: '16px' }}>
              {isExistingUser
                ? 'Update your contact details and payment preferences'
                : 'Set up your account to authorize recurring crypto payments'}
            </p>
          </div>

          {/* Existing User Info Banner */}
          {isExistingUser && !registrationSuccess && (
            <div className="glass-card slide-in" style={{
              padding: '16px 20px',
              borderRadius: '12px',
              marginBottom: '24px',
              border: '1px solid rgba(232, 228, 217, 0.3)',
              background: 'rgba(6, 182, 212, 0.05)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span style={{ fontSize: '24px' }}>ℹ️</span>
                <div>
                  <div style={{ fontSize: '14px', fontWeight: '600', color: '#e8e4d9', marginBottom: '4px' }}>
                    Welcome Back!
                  </div>
                  <div style={{ fontSize: '13px', color: 'rgba(232, 228, 217, 0.7)' }}>
                    You're already registered on the blockchain. Update your details below and click "Update Profile" to save changes.
                    {generatedPayerId && (
                      <span style={{ marginLeft: '8px', color: '#e8e4d9', fontWeight: '500' }}>
                        Your ID: {generatedPayerId}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Success Message */}
          {registrationSuccess && (
            <div className="glass-card slide-in" style={{
              padding: '32px',
              borderRadius: '16px',
              marginBottom: '24px',
              border: '1px solid rgba(0, 255, 136, 0.3)',
              background: 'rgba(0, 255, 136, 0.05)'
            }}>
              <div style={{ display: 'flex', alignItems: 'start', gap: '16px' }}>
                <div style={{ fontSize: '48px' }}>✅</div>
                <div style={{ flex: 1 }}>
                  <h3 style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '12px', color: '#00ff88' }}>
                    Registration Successful!
                  </h3>

                  {/* Payer ID Badge */}
                  {generatedPayerId && (
                    <div style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '12px 20px',
                      background: 'rgba(6, 182, 212, 0.15)',
                      border: '1px solid rgba(232, 228, 217, 0.3)',
                      borderRadius: '8px',
                      marginBottom: '16px'
                    }}>
                      <span style={{ fontSize: '14px', color: 'rgba(232, 228, 217, 0.7)' }}>Your Payer ID:</span>
                      <span style={{
                        fontFamily: 'monospace',
                        fontSize: '18px',
                        fontWeight: 'bold',
                        color: '#e8e4d9',
                        letterSpacing: '1px'
                      }}>
                        {generatedPayerId}
                      </span>
                    </div>
                  )}

                  <p style={{ color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px', fontSize: '14px' }}>
                    Your registration has been submitted to the blockchain and is pending admin verification.
                  </p>
                  <p style={{ color: '#6b7280', marginBottom: '16px', fontSize: '13px' }}>
                    💡 Save your Payer ID for reference when creating mandates or contacting support.
                  </p>

                  <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                    <Link
                      href="/payer/dashboard"
                      className="btn-primary"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '12px 24px',
                        borderRadius: '8px',
                        fontWeight: '600',
                        textDecoration: 'none',
                        border: 'none',
                        color: 'white'
                      }}
                    >
                      Go to Dashboard →
                    </Link>
                    <button
                      onClick={() => {
                        const data = `Payer ID: ${generatedPayerId}\nWallet: ${address}\nName: ${name}\nEmail: ${email}`;
                        navigator.clipboard.writeText(data);
                        alert('Registration details copied to clipboard!');
                      }}
                      className="glass-card"
                      style={{
                        padding: '12px 24px',
                        borderRadius: '8px',
                        fontWeight: '600',
                        border: '1px solid rgba(232, 228, 217, 0.3)',
                        color: '#e8e4d9',
                        cursor: 'pointer',
                        background: 'transparent'
                      }}
                    >
                      📋 Copy Details
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Registration Form */}
          {!registrationSuccess && (
            <form onSubmit={handleRegister} className="glass-card" style={{
              padding: '32px',
              borderRadius: '16px'
            }}>
              {/* Wallet Connection Required */}
              {!address && (
                <div style={{ textAlign: 'center', padding: '48px 16px' }}>
                  <div style={{ fontSize: '64px', marginBottom: '24px' }}>🔐</div>
                  <h3 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '12px' }}>
                    Connect Your Wallet
                  </h3>
                  <p style={{ color: 'rgba(232, 228, 217, 0.7)', marginBottom: '24px', fontSize: '14px' }}>
                    Connect your Web3 wallet to begin registration
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'center' }}>
                    <button
                      type="button"
                      onClick={handleConnect}
                      className="btn-primary"
                      style={{
                        padding: '12px 32px',
                        borderRadius: '12px',
                        fontWeight: '600',
                        border: 'none',
                        cursor: 'pointer',
                        color: '#1a2634'
                      }}
                    >
                      Connect Wallet
                    </button>
                    <Link
                      href="/"
                      style={{
                        color: 'rgba(232, 228, 217, 0.7)',
                        fontSize: '14px',
                        textDecoration: 'none',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        transition: 'color 0.2s'
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.color = '#e8e4d9'}
                      onMouseLeave={(e) => e.currentTarget.style.color = 'rgba(232, 228, 217, 0.7)'}
                    >
                      ← Back to Home
                    </Link>
                  </div>
                </div>
              )}

              {/* Form Fields */}
              {address && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
                  {/* Personal Information */}
                  <div>
                    <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="token-icon" style={{ width: '28px', height: '28px', fontSize: '14px' }}>1</span>
                      Personal Information
                    </h3>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px' }}>
                          Full Name {!isExistingUser && '*'}
                        </label>
                        <input
                          type="text"
                          value={name}
                          onChange={(e) => !isExistingUser && setName(e.target.value)}
                          className="input-field"
                          style={{
                            width: '100%',
                            padding: '12px 16px',
                            borderRadius: '8px',
                            fontSize: '14px',
                            background: isExistingUser ? 'rgba(10, 14, 26, 0.5)' : 'rgba(10, 14, 26, 0.8)',
                            color: isExistingUser ? '#6b7280' : 'white',
                            cursor: isExistingUser ? 'not-allowed' : 'text'
                          }}
                          placeholder="John Doe"
                          required={!isExistingUser}
                          readOnly={isExistingUser}
                        />
                        {isExistingUser && (
                          <div style={{ fontSize: '11px', color: '#4b5563', marginTop: '4px' }}>
                            Name cannot be changed after registration
                          </div>
                        )}
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px' }}>
                          Email Address *
                        </label>
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="input-field"
                          style={{
                            width: '100%',
                            padding: '12px 16px',
                            borderRadius: '8px',
                            fontSize: '14px',
                            background: 'rgba(10, 14, 26, 0.8)',
                            color: 'white'
                          }}
                          placeholder="john@example.com"
                          required
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px' }}>
                          Phone Number *
                        </label>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="input-field"
                          style={{
                            width: '100%',
                            padding: '12px 16px',
                            borderRadius: '8px',
                            fontSize: '14px',
                            background: 'rgba(10, 14, 26, 0.8)',
                            color: 'white'
                          }}
                          placeholder="+1 (555) 000-0000"
                          required
                        />
                      </div>
                    </div>
                  </div>

                  {/* Payment Preferences */}
                  <div style={{ paddingTop: '24px', borderTop: '1px solid rgba(156, 163, 175, 0.2)' }}>
                    <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="token-icon" style={{ width: '28px', height: '28px', fontSize: '14px' }}>2</span>
                      Payment Preferences
                    </h3>

                    <div style={{ marginBottom: '20px' }}>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '12px' }}>
                        Select Currencies *
                      </label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
                        {SUPPORTED_CURRENCIES.map((currency) => (
                          <button
                            key={currency.address}
                            type="button"
                            onClick={() => toggleCurrency(currency.address)}
                            className="glass-card"
                            style={{
                              padding: '12px',
                              borderRadius: '12px',
                              border: preferredCurrencies.includes(currency.address)
                                ? '2px solid #e8e4d9'
                                : '1px solid rgba(0, 212, 255, 0.1)',
                              background: preferredCurrencies.includes(currency.address)
                                ? 'rgba(0, 212, 255, 0.1)'
                                : 'rgba(19, 24, 35, 0.6)',
                              cursor: 'pointer',
                              transition: 'all 0.3s ease',
                              textAlign: 'center'
                            }}
                          >
                            <div style={{ fontSize: '24px', marginBottom: '4px' }}>
                              {currency.icon}
                            </div>
                            <div style={{
                              fontSize: '14px',
                              fontWeight: 'bold',
                              color: preferredCurrencies.includes(currency.address) ? '#e8e4d9' : 'white'
                            }}>
                              {currency.displayName}
                            </div>
                          </button>
                        ))}
                      </div>
                      <p style={{ fontSize: '12px', color: '#6b7280', marginTop: '8px' }}>
                        💡 Click to select currencies you're willing to use for payments.
                      </p>
                    </div>

                    {/* Priority Order Section */}
                    {preferredCurrencies.length > 0 && (
                      <div style={{ marginTop: '24px' }}>
                        <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '12px' }}>
                          Priority Order (drag to reorder)
                        </label>
                        <p style={{ fontSize: '12px', color: '#6b7280', marginBottom: '12px' }}>
                          Payments will be attempted in this order. Drag currencies or use arrows to set your preference.
                        </p>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {preferredCurrencies.map((currencyAddress, index) => {
                            const currency = SUPPORTED_CURRENCIES.find(c => c.address === currencyAddress);
                            if (!currency) return null;

                            const isDragging = draggedCurrency === currencyAddress;
                            const isDropTarget = dropTargetIndex === index;

                            return (
                              <div
                                key={currencyAddress}
                                draggable="true"
                                onDragStart={(e) => handleDragStart(e, currencyAddress)}
                                onDragOver={(e) => handleDragOver(e, index)}
                                onDragLeave={handleDragLeave}
                                onDrop={(e) => handleDrop(e, index)}
                                onDragEnd={handleDragEnd}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '12px',
                                  padding: '12px 16px',
                                  borderRadius: '12px',
                                  background: isDropTarget
                                    ? 'rgba(0, 212, 255, 0.2)'
                                    : 'rgba(19, 24, 35, 0.8)',
                                  border: isDropTarget
                                    ? '2px dashed #e8e4d9'
                                    : '1px solid rgba(255, 255, 255, 0.1)',
                                  cursor: 'grab',
                                  opacity: isDragging ? 0.5 : 1,
                                  transition: 'all 0.2s ease'
                                }}
                              >
                                {/* Priority Number */}
                                <div style={{
                                  width: '28px',
                                  height: '28px',
                                  borderRadius: '50%',
                                  background: index === 0
                                    ? 'linear-gradient(135deg, #e8e4d9 0%, #c4bfb2 100%)'
                                    : 'rgba(255, 255, 255, 0.1)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontWeight: 'bold',
                                  fontSize: '14px',
                                  color: index === 0 ? 'white' : '#9ca3af',
                                  flexShrink: 0
                                }}>
                                  {index + 1}
                                </div>

                                {/* Currency Info */}
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1 }}>
                                  <span style={{ fontSize: '20px' }}>{currency.icon}</span>
                                  <span style={{ fontWeight: '600', color: 'white' }}>{currency.displayName}</span>
                                  <span style={{ fontSize: '12px', color: '#6b7280' }}>{currency.name}</span>
                                </div>

                                {/* Drag Handle & Arrow Buttons */}
                                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                  <button
                                    type="button"
                                    onClick={() => moveCurrency(index, 'up')}
                                    disabled={index === 0}
                                    style={{
                                      padding: '4px 8px',
                                      background: 'rgba(255, 255, 255, 0.05)',
                                      border: '1px solid rgba(255, 255, 255, 0.1)',
                                      borderRadius: '4px',
                                      color: index === 0 ? '#4b5563' : '#9ca3af',
                                      cursor: index === 0 ? 'not-allowed' : 'pointer',
                                      fontSize: '12px'
                                    }}
                                  >
                                    ▲
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => moveCurrency(index, 'down')}
                                    disabled={index === preferredCurrencies.length - 1}
                                    style={{
                                      padding: '4px 8px',
                                      background: 'rgba(255, 255, 255, 0.05)',
                                      border: '1px solid rgba(255, 255, 255, 0.1)',
                                      borderRadius: '4px',
                                      color: index === preferredCurrencies.length - 1 ? '#4b5563' : '#9ca3af',
                                      cursor: index === preferredCurrencies.length - 1 ? 'not-allowed' : 'pointer',
                                      fontSize: '12px'
                                    }}
                                  >
                                    ▼
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => toggleCurrency(currencyAddress)}
                                    style={{
                                      padding: '4px 8px',
                                      background: 'rgba(255, 68, 68, 0.1)',
                                      border: '1px solid rgba(255, 68, 68, 0.3)',
                                      borderRadius: '4px',
                                      color: '#ff4444',
                                      cursor: 'pointer',
                                      fontSize: '12px',
                                      marginLeft: '4px'
                                    }}
                                  >
                                    ✕
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        <p style={{ fontSize: '11px', color: '#6b7280', marginTop: '8px' }}>
                          🥇 Priority 1 will be tried first when processing payments.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Submit Button */}
                  <div style={{ paddingTop: '24px', borderTop: '1px solid rgba(156, 163, 175, 0.2)' }}>
                    <button
                      type="submit"
                      disabled={isLoading || preferredCurrencies.length === 0}
                      className="btn-primary"
                      style={{
                        width: '100%',
                        padding: '16px',
                        borderRadius: '12px',
                        fontWeight: 'bold',
                        fontSize: '16px',
                        border: 'none',
                        cursor: 'pointer',
                        opacity: (isLoading || preferredCurrencies.length === 0) ? 0.5 : 1,
                        color: 'white'
                      }}
                    >
                      {isLoading ? (
                        <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px' }}>
                          <span className="animate-pulse-slow">⏳</span>
                          {isExistingUser ? 'Completing Registration...' : 'Processing Registration...'}
                        </span>
                      ) : (
                        isExistingUser ? 'Complete Registration' : 'Register as Payer'
                      )}
                    </button>
                  </div>
                </div>
              )}
            </form>
          )}

          {/* Status Message */}
          {status && !registrationSuccess && (
            <div className="glass-card slide-in" style={{
              marginTop: '16px',
              padding: '16px',
              borderRadius: '12px',
              border: status.includes('✅') || status.includes('successful')
                ? '1px solid rgba(0, 255, 136, 0.3)'
                : status.includes('❌') || status.includes('failed')
                ? '1px solid rgba(255, 68, 68, 0.3)'
                : '1px solid rgba(232, 228, 217, 0.3)',
              background: status.includes('✅') || status.includes('successful')
                ? 'rgba(0, 255, 136, 0.05)'
                : status.includes('❌') || status.includes('failed')
                ? 'rgba(255, 68, 68, 0.05)'
                : 'rgba(6, 182, 212, 0.05)'
            }}>
              <p style={{
                fontSize: '14px',
                color: status.includes('✅') || status.includes('successful')
                  ? '#00ff88'
                  : status.includes('❌') || status.includes('failed')
                  ? '#ff4444'
                  : '#e8e4d9'
              }}>
                {status}
              </p>
              {showNetworkError && walletError?.includes('Wrong Network') && (
                <button
                  onClick={handleSwitchNetwork}
                  className="btn-primary"
                  style={{
                    marginTop: '12px',
                    padding: '8px 16px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: '500',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'white'
                  }}
                >
                  Switch to {NETWORK_NAME}
                </button>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Wallet Selector Modal */}
      <WalletSelectorModal
        isOpen={showWalletSelector}
        onClose={() => setShowWalletSelector(false)}
        onSelectWallet={connectSpecific}
      />
    </div>
  );
}
