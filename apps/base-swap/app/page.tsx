'use client';

import { useState, useEffect } from 'react';
import {
  connectWallet,
  getTokenBalance,
  getQuote,
  approveToken,
  executeSwap,
  switchToBaseNetwork,
  getTokenInfo,
  NETWORK_CONFIG,
  STABLECOINS,
  FRONTEND_FEE_BPS,
} from '@/lib/web3-base';

interface Token {
  address: string;
  symbol: string;
  name: string;
  decimals: number;
}

const SUPPORTED_TOKENS: Token[] = [
  {
    address: STABLECOINS.USDC,
    symbol: 'USDC',
    name: 'USD Coin',
    decimals: 6,
  },
  {
    address: STABLECOINS.USDbC,
    symbol: 'USDbC',
    name: 'Bridged USDC',
    decimals: 6,
  },
  {
    address: STABLECOINS.DAI,
    symbol: 'DAI',
    name: 'Dai Stablecoin',
    decimals: 18,
  },
];

export default function Home() {
  const [address, setAddress] = useState<string | null>(null);
  const [signer, setSigner] = useState<any>(null);
  const [provider, setProvider] = useState<any>(null);

  const [tokenIn, setTokenIn] = useState<Token>(SUPPORTED_TOKENS[0]);
  const [tokenOut, setTokenOut] = useState<Token>(SUPPORTED_TOKENS[1]);
  const [balanceIn, setBalanceIn] = useState('0');
  const [balanceOut, setBalanceOut] = useState('0');

  const [amountIn, setAmountIn] = useState('');
  const [amountOut, setAmountOut] = useState('0');
  const [frontendFee, setFrontendFee] = useState('0');

  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [showNetworkError, setShowNetworkError] = useState(false);
  const [slippage, setSlippage] = useState(0.5);

  const handleConnect = async () => {
    setStatus('');
    setShowNetworkError(false);

    try {
      const { provider, signer, address } = await connectWallet();
      setProvider(provider);
      setSigner(signer);
      setAddress(address);
      setStatus('Loading balances...');

      await loadBalances(provider, address);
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

  const loadBalances = async (prov: any, addr: string) => {
    try {
      const [balIn, balOut] = await Promise.all([
        getTokenBalance(prov, tokenIn.address, addr),
        getTokenBalance(prov, tokenOut.address, addr),
      ]);
      setBalanceIn(balIn);
      setBalanceOut(balOut);
    } catch (err) {
      console.error('Error loading balances:', err);
    }
  };

  const handleSwitchNetwork = async () => {
    try {
      setStatus('Switching network...');
      await switchToBaseNetwork();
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
        const quote = await getQuote(
          provider,
          tokenIn.address,
          tokenOut.address,
          value,
          tokenIn.decimals
        );
        setAmountOut(quote.amountOut);
        setFrontendFee(quote.frontendFee);
      } catch (err: any) {
        console.error('Quote error:', err);
        setAmountOut('0');
        setFrontendFee('0');
      }
    } else {
      setAmountOut('0');
      setFrontendFee('0');
    }
  };

  const handleMaxClick = () => {
    handleAmountChange(balanceIn);
  };

  const handleSwapTokens = () => {
    const temp = tokenIn;
    setTokenIn(tokenOut);
    setTokenOut(temp);
    setAmountIn('');
    setAmountOut('0');
    setFrontendFee('0');

    if (provider && address) {
      loadBalances(provider, address);
    }
  };

  const handleSwap = async () => {
    if (!signer || !address || !amountIn) return;

    setIsLoading(true);
    setStatus(`Approving ${tokenIn.symbol}...`);

    try {
      await approveToken(signer, tokenIn.address, amountIn, tokenIn.decimals);
      setStatus('Executing swap...');

      const minOut = (parseFloat(amountOut) * (1 - slippage / 100)).toString();

      await executeSwap(
        signer,
        tokenIn.address,
        tokenOut.address,
        amountIn,
        minOut,
        address,
        tokenIn.decimals,
        tokenOut.decimals
      );

      setStatus('Swap successful! 🎉');

      // Refresh balances
      await loadBalances(provider, address);
      setAmountIn('');
      setAmountOut('0');
      setFrontendFee('0');

      setTimeout(() => setStatus(''), 5000);
    } catch (err: any) {
      console.error('Swap error:', err);
      setStatus(`❌ ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const feePercentage = (FRONTEND_FEE_BPS / 10000) * 100;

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
              fontSize: '18px',
              color: 'white'
            }}>
              B
            </div>
            <div>
              <h1 style={{
                fontSize: '24px',
                fontWeight: 'bold',
                background: 'linear-gradient(90deg, #06b6d4 0%, #3b82f6 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text'
              }}>
                Base Swap
              </h1>
              <p style={{ fontSize: '12px', color: '#6b7280' }}>Lowest fees · Best rates</p>
            </div>
          </div>

          {address ? (
            <div className="glass-card" style={{
              padding: '8px 16px',
              borderRadius: '8px',
              fontFamily: 'monospace',
              fontSize: '14px'
            }}>
              {address.slice(0, 6)}...{address.slice(-4)}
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
                    Please switch to {NETWORK_CONFIG.chainName} (Chain ID: {NETWORK_CONFIG.chainId})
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
                    Switch to Base
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Swap Card */}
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
              <h2 style={{ fontSize: '20px', fontWeight: 'bold' }}>Swap Stablecoins</h2>
              <div style={{
                padding: '4px 12px',
                background: 'rgba(34, 197, 94, 0.1)',
                border: '1px solid rgba(34, 197, 94, 0.3)',
                borderRadius: '12px',
                fontSize: '12px',
                color: '#86efac',
                fontWeight: '600'
              }}>
                {feePercentage}% fee
              </div>
            </div>

            {/* Token In */}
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
                    placeholder="0.00"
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
                    padding: '8px 16px',
                    background: 'rgba(6, 182, 212, 0.1)',
                    border: '1px solid rgba(6, 182, 212, 0.3)',
                    borderRadius: '8px',
                    fontWeight: '600',
                    fontSize: '16px',
                    whiteSpace: 'nowrap',
                    marginLeft: '16px'
                  }}>
                    {tokenIn.symbol}
                  </div>
                </div>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '14px'
                }}>
                  <span style={{ color: '#6b7280' }}>
                    ${amountIn || '0.00'}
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
                    Balance: {parseFloat(balanceIn).toFixed(2)} MAX
                  </button>
                </div>
              </div>
            </div>

            {/* Swap Arrow */}
            <div style={{
              display: 'flex',
              justifyContent: 'center',
              margin: '-12px 0',
              position: 'relative',
              zIndex: 10
            }}>
              <button
                onClick={handleSwapTokens}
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

            {/* Token Out */}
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
                    placeholder="0.00"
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
                    padding: '8px 16px',
                    background: 'rgba(6, 182, 212, 0.1)',
                    border: '1px solid rgba(6, 182, 212, 0.3)',
                    borderRadius: '8px',
                    fontWeight: '600',
                    fontSize: '16px',
                    whiteSpace: 'nowrap',
                    marginLeft: '16px'
                  }}>
                    {tokenOut.symbol}
                  </div>
                </div>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '14px'
                }}>
                  <span style={{ color: '#6b7280' }}>
                    ${amountOut}
                  </span>
                  <span style={{ color: '#6b7280' }}>
                    Balance: {parseFloat(balanceOut).toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            {/* Fee Info */}
            {parseFloat(amountIn) > 0 && (
              <div style={{
                marginBottom: '16px',
                padding: '12px',
                background: 'rgba(6, 182, 212, 0.05)',
                border: '1px solid rgba(6, 182, 212, 0.2)',
                borderRadius: '8px',
                fontSize: '14px'
              }}>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  color: '#9ca3af',
                  marginBottom: '4px'
                }}>
                  <span>Frontend Fee ({feePercentage}%)</span>
                  <span style={{ color: '#06b6d4', fontWeight: '600' }}>
                    {parseFloat(frontendFee).toFixed(6)} {tokenIn.symbol}
                  </span>
                </div>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  color: '#9ca3af',
                  fontSize: '12px'
                }}>
                  <span>You save vs 0.3% DEXs</span>
                  <span style={{ color: '#86efac' }}>
                    {((parseFloat(amountIn) * 0.003) - parseFloat(frontendFee)).toFixed(6)} {tokenIn.symbol}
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
              {isLoading ? 'Processing...' : !address ? 'Connect Wallet' : !amountIn || parseFloat(amountIn) <= 0 ? 'Enter Amount' : parseFloat(amountIn) > parseFloat(balanceIn) ? 'Insufficient Balance' : 'Swap'}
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

          {/* Info Cards */}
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
                {NETWORK_CONFIG.chainName}
              </div>
            </div>
            <div className="glass-card" style={{ borderRadius: '12px', padding: '16px' }}>
              <div style={{ color: '#9ca3af', fontSize: '14px', marginBottom: '4px' }}>
                Powered By
              </div>
              <div style={{ fontWeight: '600', color: '#06b6d4' }}>
                Uniswap V2
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
