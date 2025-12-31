
'use client';

import { useState } from 'react';
import {
  connectWallet,
  getTokenBalance,
  getQuote,
  approveToken,
  executeSwap,
  switchToAwakeningNetwork,
  CONTRACTS,
  NETWORK_NAME,
  REQUIRED_CHAIN_ID
} from '@/lib/web3-universal';

export default function Home() {
  const [address, setAddress] = useState<string | null>(null);
  const [signer, setSigner] = useState<any>(null);
  const [provider, setProvider] = useState<any>(null);
  const [tokenABalance, setTokenABalance] = useState('0');
  const [tokenBBalance, setTokenBBalance] = useState('0');
  const [amountIn, setAmountIn] = useState('');
  const [amountOut, setAmountOut] = useState('0');
  const [fee, setFee] = useState('0');
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [showNetworkError, setShowNetworkError] = useState(false);
  const [slippage, setSlippage] = useState(1);
  const [showSettings, setShowSettings] = useState(false);
  const [swapDirection, setSwapDirection] = useState<'AtoB' | 'BtoA'>('AtoB');

  const handleConnect = async () => {
    setStatus('');
    setShowNetworkError(false);

    try {
      const { provider, signer, address } = await connectWallet();
      setProvider(provider);
      setSigner(signer);
      setAddress(address);
      setStatus('Loading balances...');

      const balA = await getTokenBalance(provider, CONTRACTS.TokenA, address);
      const balB = await getTokenBalance(provider, CONTRACTS.TokenB, address);
      setTokenABalance(balA);
      setTokenBBalance(balB);
      setStatus('');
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

  const handleAmountChange = async (value: string) => {
    setAmountIn(value);
    if (value && parseFloat(value) > 0 && provider) {
      try {
        const tokenIn = swapDirection === 'AtoB' ? CONTRACTS.TokenA : CONTRACTS.TokenB;
        const tokenOut = swapDirection === 'AtoB' ? CONTRACTS.TokenB : CONTRACTS.TokenA;
        
        const quote = await getQuote(provider, tokenIn, tokenOut, value);
        setAmountOut(quote.amountOut);
        setFee(quote.fee);
      } catch (err: any) {
        console.error('Quote error:', err);
        setAmountOut('0');
        setFee('0');
      }
    } else {
      setAmountOut('0');
      setFee('0');
    }
  };

  const handleMaxClick = () => {
    const balance = swapDirection === 'AtoB' ? tokenABalance : tokenBBalance;
    handleAmountChange(balance);
  };

  const handleReverseSwap = () => {
    setSwapDirection(prev => prev === 'AtoB' ? 'BtoA' : 'AtoB');
    setAmountIn('');
    setAmountOut('0');
    setFee('0');
  };

  const handleSwap = async () => {
  if (!signer || !address || !amountIn) return;

  setIsLoading(true);

  const tokenIn = swapDirection === 'AtoB' ? CONTRACTS.TokenA : CONTRACTS.TokenB;
  const tokenOut = swapDirection === 'AtoB' ? CONTRACTS.TokenB : CONTRACTS.TokenA;

  setStatus(`Approving ${swapDirection === 'AtoB' ? 'TokenA' : 'TokenB'}...`);

  try {
    // NEW: Simpler approve (no need to pass router address)
    await approveToken(signer, tokenIn, amountIn);
    setStatus('Executing swap...');

    const minOut = (parseFloat(amountOut) * (1 - slippage / 100)).toString();

    // NEW: Pass both token addresses
    await executeSwap(signer, tokenIn, tokenOut, amountIn, minOut, address);

    setStatus('Swap successful! 🎉');

    // Refresh balances
    const balA = await getTokenBalance(provider, CONTRACTS.TokenA, address);
    const balB = await getTokenBalance(provider, CONTRACTS.TokenB, address);
    setTokenABalance(balA);
    setTokenBBalance(balB);
    setAmountIn('');
    setAmountOut('0');
    setFee('0');

    setTimeout(() => setStatus(''), 5000);
  } catch (err: any) {
    console.error('Swap error:', err);
    setStatus(`❌ ${err.message}`);
  } finally {
    setIsLoading(false);
  }
};

  const getExchangeRate = () => {
    if (parseFloat(amountIn) > 0 && parseFloat(amountOut) > 0) {
      return (parseFloat(amountIn) / parseFloat(amountOut)).toFixed(6);
    }
    return '0';
  };

  const fromToken = swapDirection === 'AtoB' ? 'TokenA' : 'TokenB';
  const toToken = swapDirection === 'AtoB' ? 'TokenB' : 'TokenA';
  const fromBalance = swapDirection === 'AtoB' ? tokenABalance : tokenBBalance;
  const toBalance = swapDirection === 'AtoB' ? tokenBBalance : tokenABalance;
  const fromIcon = swapDirection === 'AtoB' ? 'A' : 'B';
  const toIcon = swapDirection === 'AtoB' ? 'B' : 'A';

  const fromUsdValue = amountIn && !isNaN(parseFloat(amountIn)) ? (parseFloat(amountIn) * 1).toFixed(2) : '0.00';
  const toUsdValue = amountOut && !isNaN(parseFloat(amountOut)) ? (parseFloat(amountOut) * 1).toFixed(2) : '0.00';

  return (
    <div style={{ minHeight: '100vh', position: 'relative', overflow: 'hidden' }}>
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
        <nav style={{
          maxWidth: '1280px',
          margin: '0 auto',
          padding: '24px 16px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '8px',
              background: 'linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 'bold',
              fontSize: '18px'
            }}>
              B
            </div>
            <h1 style={{
              fontSize: '28px',
              fontWeight: 'bold',
              background: 'linear-gradient(90deg, #06b6d4 0%, #3b82f6 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text'
            }}>
              BlockDAG Network Swap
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
                <span style={{ color: '#9ca3af' }}>{NETWORK_NAME}</span>
              </div>
              <div className="glass-card" style={{
                padding: '8px 16px',
                borderRadius: '8px',
                fontFamily: 'monospace',
                fontSize: '14px'
              }}>
                {address.slice(0, 6)}...{address.slice(-4)}
              </div>
            </div>
          ) : (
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
          )}
        </nav>

        <main style={{ maxWidth: '512px', margin: '0 auto', padding: '32px 16px' }}>
          {showNetworkError && (
            <div className="glass-card slide-in" style={{
              marginBottom: '24px',
              padding: '16px',
              borderRadius: '16px',
              borderColor: 'rgba(239, 68, 68, 0.5)'
            }}>
              <div style={{ display: 'flex', gap: '12px' }}>
                <div style={{ fontSize: '24px' }}>⚠️</div>
                <div style={{ flex: 1 }}>
                  <h3 style={{ color: '#fca5a5', fontWeight: '600', marginBottom: '4px' }}>
                    Wrong Network
                  </h3>
                  <p style={{ color: 'rgba(252, 165, 165, 0.8)', fontSize: '14px', marginBottom: '12px' }}>
                    Please switch to {NETWORK_NAME} (Chain ID: {REQUIRED_CHAIN_ID})
                  </p>
                  <button
                    onClick={handleSwitchNetwork}
                    style={{
                      width: '100%',
                      padding: '8px 16px',
                      background: 'rgba(239, 68, 68, 0.2)',
                      border: '1px solid rgba(239, 68, 68, 0.5)',
                      color: '#fca5a5',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontWeight: '500'
                    }}
                  >
                    Switch Network
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="glass-card" style={{
            borderRadius: '24px',
            padding: '24px',
            boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)'
          }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '24px'
            }}>
              <h2 style={{ fontSize: '20px', fontWeight: 'bold' }}>Swap Tokens</h2>
              <button
                onClick={() => setShowSettings(!showSettings)}
                style={{
                  padding: '8px',
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  borderRadius: '8px',
                  color: 'white',
                  fontSize: '20px'
                }}
                title="Settings"
              >
                ⚙️
              </button>
            </div>

            {showSettings && (
              <div className="slide-in" style={{
                marginBottom: '24px',
                padding: '16px',
                background: 'rgba(255, 255, 255, 0.05)',
                borderRadius: '12px'
              }}>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginBottom: '8px'
                }}>
                  <label style={{ fontSize: '14px', color: '#9ca3af' }}>
                    Slippage Tolerance
                  </label>
                  <span style={{ fontSize: '14px', color: '#06b6d4', fontWeight: '600' }}>
                    {slippage}%
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {[0.5, 1, 2, 5].map((value) => (
                    <button
                      key={value}
                      onClick={() => setSlippage(value)}
                      style={{
                        flex: 1,
                        padding: '8px',
                        borderRadius: '8px',
                        fontWeight: '500',
                        cursor: 'pointer',
                        background: slippage === value ? 'rgba(6, 182, 212, 0.2)' : 'rgba(255, 255, 255, 0.05)',
                        border: slippage === value ? '1px solid rgba(6, 182, 212, 0.5)' : '1px solid transparent',
                        color: slippage === value ? '#06b6d4' : '#9ca3af'
                      }}
                    >
                      {value}%
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div style={{ marginBottom: '4px' }}>
              <label style={{
                display: 'block',
                fontSize: '14px',
                color: '#9ca3af',
                marginBottom: '8px'
              }}>
                From
              </label>
              <div className="input-field" style={{
                borderRadius: '12px',
                padding: '16px'
              }}>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '8px'
                }}>
                  <input
                    type="number"
                    value={amountIn}
                    onChange={(e) => handleAmountChange(e.target.value)}
                    placeholder="0.0"
                    disabled={!address}
                    style={{
                      background: 'transparent',
                      fontSize: '24px',
                      fontWeight: '600',
                      border: 'none',
                      outline: 'none',
                      width: '100%',
                      color: 'white'
                    }}
                    step="any"
                  />
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    marginLeft: '16px'
                  }}>
                    <div className="token-icon">{fromIcon}</div>
                    <span style={{ fontWeight: '600', whiteSpace: 'nowrap' }}>{fromToken}</span>
                  </div>
                </div>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '14px'
                }}>
                  <span style={{ color: '#6b7280' }}>
                    ${fromUsdValue}
                  </span>
                  <button
                    onClick={handleMaxClick}
                    disabled={!address}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#06b6d4',
                      cursor: 'pointer',
                      fontWeight: '500',
                      opacity: !address ? 0.5 : 1
                    }}
                  >
                    Balance: {parseFloat(fromBalance).toFixed(2)} MAX
                  </button>
                </div>
              </div>
            </div>

            <div style={{
              display: 'flex',
              justifyContent: 'center',
              margin: '-12px 0',
              position: 'relative',
              zIndex: 10
            }}>
              <button
                onClick={handleReverseSwap}
                className="swap-arrow"
                style={{
                  padding: '8px 12px',
                  background: '#131823',
                  border: '4px solid #0a0e1a',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  color: '#06b6d4',
                  fontSize: '18px',
                  fontWeight: 'bold',
                  transition: 'all 0.3s ease'
                }}
                title="Reverse swap direction"
              >
                ⇅
              </button>
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={{
                display: 'block',
                fontSize: '14px',
                color: '#9ca3af',
                marginBottom: '8px'
              }}>
                To
              </label>
              <div className="input-field" style={{
                borderRadius: '12px',
                padding: '16px',
                borderColor: 'rgba(6, 182, 212, 0.3)'
              }}>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '8px'
                }}>
                  <input
                    type="text"
                    value={amountOut}
                    readOnly
                    placeholder="0.0"
                    style={{
                      background: 'transparent',
                      fontSize: '24px',
                      fontWeight: '600',
                      border: 'none',
                      outline: 'none',
                      width: '100%',
                      color: '#d1d5db'
                    }}
                  />
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    marginLeft: '16px'
                  }}>
                    <div className="token-icon">{toIcon}</div>
                    <span style={{ fontWeight: '600', whiteSpace: 'nowrap' }}>{toToken}</span>
                  </div>
                </div>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '14px'
                }}>
                  <span style={{ color: '#6b7280' }}>
                    ${toUsdValue}
                  </span>
                  <span style={{ color: '#6b7280' }}>
                    Balance: {parseFloat(toBalance).toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            {parseFloat(amountIn) > 0 && parseFloat(amountOut) > 0 && (
              <div style={{
                marginBottom: '16px',
                padding: '12px',
                background: 'rgba(255, 255, 255, 0.05)',
                borderRadius: '8px',
                fontSize: '14px'
              }}>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  color: '#9ca3af',
                  marginBottom: '4px'
                }}>
                  <span>Rate</span>
                  <span style={{ color: 'white' }}>
                    1 {toToken} = {getExchangeRate()} {fromToken}
                  </span>
                </div>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  color: '#9ca3af',
                  marginBottom: '4px'
                }}>
                  <span>Fee (0.3%)</span>
                  <span style={{ color: 'white' }}>
                    {parseFloat(fee).toFixed(4)} {fromToken}
                  </span>
                </div>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  color: '#9ca3af'
                }}>
                  <span>Minimum Received</span>
                  <span style={{ color: 'white' }}>
                    {(parseFloat(amountOut) * (1 - slippage / 100)).toFixed(4)} {toToken}
                  </span>
                </div>
              </div>
            )}

            <button
              onClick={handleSwap}
              disabled={!address || !amountIn || parseFloat(amountIn) <= 0 || isLoading}
              className="btn-primary"
              style={{
                width: '100%',
                padding: '16px',
                borderRadius: '12px',
                fontWeight: 'bold',
                fontSize: '18px',
                border: 'none',
                cursor: 'pointer',
                opacity: (!address || !amountIn || parseFloat(amountIn) <= 0 || isLoading) ? 0.5 : 1
              }}
            >
              {isLoading ? 'Processing...' : !address ? 'Connect Wallet' : !amountIn || parseFloat(amountIn) <= 0 ? 'Enter Amount' : parseFloat(amountIn) > parseFloat(fromBalance) ? 'Insufficient Balance' : 'Swap'}
            </button>

            {status && (
              <div className="slide-in" style={{
                marginTop: '16px',
                padding: '12px',
                borderRadius: '8px',
                fontSize: '14px',
                background: status.includes('Error') || status.includes('❌') || status.includes('Wrong')
                  ? 'rgba(239, 68, 68, 0.1)'
                  : status.includes('successful') || status.includes('🎉')
                  ? 'rgba(34, 197, 94, 0.1)'
                  : 'rgba(6, 182, 212, 0.1)',
                border: status.includes('Error') || status.includes('❌') || status.includes('Wrong')
                  ? '1px solid rgba(239, 68, 68, 0.3)'
                  : status.includes('successful') || status.includes('🎉')
                  ? '1px solid rgba(34, 197, 94, 0.3)'
                  : '1px solid rgba(6, 182, 212, 0.3)',
                color: status.includes('Error') || status.includes('❌') || status.includes('Wrong')
                  ? '#fca5a5'
                  : status.includes('successful') || status.includes('🎉')
                  ? '#86efac'
                  : '#67e8f9'
              }}>
                {status}
              </div>
            )}
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '16px',
            marginTop: '24px'
          }}>
            <div className="glass-card" style={{ borderRadius: '12px', padding: '16px' }}>
              <div style={{ color: '#9ca3af', fontSize: '14px', marginBottom: '4px' }}>
                Network
              </div>
              <div style={{ fontWeight: '600', color: '#06b6d4' }}>
                {NETWORK_NAME}
              </div>
            </div>
            <div className="glass-card" style={{ borderRadius: '12px', padding: '16px' }}>
              <div style={{ color: '#9ca3af', fontSize: '14px', marginBottom: '4px' }}>
                Chain ID
              </div>
              <div style={{ fontWeight: '600', color: '#06b6d4' }}>
                {REQUIRED_CHAIN_ID}
              </div>
            </div>
          </div>

          <div style={{ marginTop: '32px', textAlign: 'center' }}>
            <div style={{
              display: 'flex',
              justifyContent: 'center',
              gap: '24px',
              fontSize: '14px',
              color: '#9ca3af',
              marginBottom: '16px'
            }}>
              <a
                href="https://blockdag.network/"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: '#06b6d4', textDecoration: 'none', fontWeight: '500' }}
              >
                BlockDAG.network
              </a>
              <span>|</span>
              <a
                href="https://awakening.bdagscan.com/"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: '#06b6d4', textDecoration: 'none', fontWeight: '500' }}
              >
                Explorer
              </a>
              <span>|</span>
              <a
                href="https://blockdag-debit-qnnqx0l61-pieterjoubert777s-projects.vercel.app"
                style={{ color: '#06b6d4', textDecoration: 'none', fontWeight: '500' }}
              >
                Direct Debit App
              </a>
            </div>
            <div style={{
              fontSize: '12px',
              color: '#6b7280'
            }}>
              <p>&copy; 2025 BlockDAG Swap. Fast token swapping on BlockDAG Network.</p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}