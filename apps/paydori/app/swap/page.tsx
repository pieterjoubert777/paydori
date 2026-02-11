'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useWallet, NETWORK_NAME } from '@/contexts/WalletContext';
import WalletSelectorModal from '@/components/WalletSelectorModal';
import { getQuote, approveToken, executeSwap } from '@/lib/swap';
import { ACTIVE_CHAIN } from '@/lib/chains';
import Logo from '@/components/Logo';

interface TokenEntry {
  symbol: string;
  address: string;
  decimals: number;
  name: string;
}

// Build token list from active chain config
const TOKEN_LIST: TokenEntry[] = Object.entries(ACTIVE_CHAIN.tokens).map(
  ([symbol, info]) => ({
    symbol,
    address: info.address,
    decimals: info.decimals,
    name: info.name,
  })
);

export default function SwapPage() {
  const {
    address,
    provider,
    error: walletError,
    connect,
    connectSpecific,
    disconnect,
    connectedWalletType,
    showWalletSelector,
    setShowWalletSelector,
    isInitializing,
  } = useWallet();

  const [tokenIn, setTokenIn] = useState<TokenEntry>(TOKEN_LIST[0]);
  const [tokenOut, setTokenOut] = useState<TokenEntry>(TOKEN_LIST[1] || TOKEN_LIST[0]);
  const [amountIn, setAmountIn] = useState('');
  const [quote, setQuote] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [isQuoting, setIsQuoting] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Fetch quote when inputs change
  const fetchQuote = useCallback(async () => {
    if (!amountIn || parseFloat(amountIn) <= 0 || !provider) {
      setQuote(null);
      return;
    }
    if (tokenIn.address === tokenOut.address) {
      setQuote(null);
      return;
    }

    setIsQuoting(true);
    try {
      const result = await getQuote(
        provider,
        tokenIn.address,
        tokenOut.address,
        amountIn,
        tokenIn.decimals
      );
      setQuote(result.amountOut);
    } catch (err: any) {
      console.error('Quote error:', err);
      setQuote(null);
    } finally {
      setIsQuoting(false);
    }
  }, [amountIn, tokenIn, tokenOut, provider]);

  useEffect(() => {
    const timeout = setTimeout(fetchQuote, 400);
    return () => clearTimeout(timeout);
  }, [fetchQuote]);

  // Swap direction
  const handleFlip = () => {
    const prevIn = tokenIn;
    setTokenIn(tokenOut);
    setTokenOut(prevIn);
    setAmountIn('');
    setQuote(null);
  };

  // Token selector change
  const handleTokenInChange = (symbol: string) => {
    const token = TOKEN_LIST.find((t) => t.symbol === symbol);
    if (token) {
      if (token.symbol === tokenOut.symbol) {
        setTokenOut(tokenIn);
      }
      setTokenIn(token);
      setQuote(null);
    }
  };

  const handleTokenOutChange = (symbol: string) => {
    const token = TOKEN_LIST.find((t) => t.symbol === symbol);
    if (token) {
      if (token.symbol === tokenIn.symbol) {
        setTokenIn(tokenOut);
      }
      setTokenOut(token);
      setQuote(null);
    }
  };

  // Execute swap
  const handleSwap = async () => {
    if (!provider || !address || !amountIn || !quote) return;

    setIsLoading(true);
    setError('');
    setStatus(`Approving ${tokenIn.symbol}...`);

    try {
      const signer = await provider.getSigner();
      await approveToken(signer, tokenIn.address, amountIn, tokenIn.decimals);

      setStatus('Executing swap...');
      const minOut = (parseFloat(quote) * 0.995).toString(); // 0.5% slippage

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

      setStatus('Swap successful!');
      setAmountIn('');
      setQuote(null);
      setTimeout(() => setStatus(''), 5000);
    } catch (err: any) {
      console.error('Swap error:', err);
      setError(err.message || 'Swap failed');
      setStatus('');
    } finally {
      setIsLoading(false);
    }
  };

  const canSwap =
    address &&
    amountIn &&
    parseFloat(amountIn) > 0 &&
    quote &&
    !isLoading &&
    tokenIn.address !== tokenOut.address;

  // Show loading screen while wallet is initializing
  if (!mounted || isInitializing) {
    return (
      <div style={{
        minHeight: '100vh',
        background: '#1a2634',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '24px'
      }}>
        <Logo size="lg" showTagline={true} />
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          color: 'rgba(232, 228, 217, 0.7)',
          fontSize: '14px'
        }}>
          <div style={{
            width: '20px',
            height: '20px',
            border: '2px solid rgba(232, 228, 217, 0.2)',
            borderTopColor: '#e8e4d9',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite'
          }} />
          <span>Loading...</span>
        </div>
        <style>{`
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', position: 'relative', overflow: 'hidden' }}>
      {/* Background — matches landing page */}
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
          background: 'rgba(232, 228, 217, 0.03)',
          borderRadius: '50%',
          filter: 'blur(80px)'
        }} />
        <div style={{
          position: 'absolute',
          bottom: 0,
          right: '25%',
          width: '384px',
          height: '384px',
          background: 'rgba(232, 228, 217, 0.03)',
          borderRadius: '50%',
          filter: 'blur(80px)'
        }} />
      </div>

      <div style={{ position: 'relative', zIndex: 10 }}>
        {/* Navigation — matches landing page */}
        <nav style={{
          maxWidth: '1280px',
          margin: '0 auto',
          padding: '24px 16px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <Link href="/" style={{ textDecoration: 'none' }}>
            <Logo size="md" />
          </Link>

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

              <button
                onClick={disconnect}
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
              </button>
            </div>
          ) : (
            <button
              onClick={connect}
              className="btn-primary"
              style={{
                padding: '10px 24px',
                borderRadius: '8px',
                fontWeight: '600',
                color: '#1a2634',
                border: 'none',
                cursor: 'pointer'
              }}
            >
              Connect Wallet
            </button>
          )}
        </nav>

        {/* Main swap card */}
        <main style={{ maxWidth: '480px', margin: '0 auto', padding: '32px 16px' }}>
          <div
            className="glass-card"
            style={{
              borderRadius: '24px',
              padding: '24px',
              boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)',
            }}
          >
            <h2 style={{
              fontSize: '20px',
              fontWeight: 'bold',
              marginBottom: '24px',
              color: '#e8e4d9',
            }}>
              Swap
            </h2>

            {/* Token In */}
            <div style={{ marginBottom: '4px' }}>
              <label style={{ display: 'block', fontSize: '14px', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px' }}>
                From
              </label>
              <div className="input-field" style={{ borderRadius: '12px', padding: '16px' }}>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                }}>
                  <input
                    type="number"
                    value={amountIn}
                    onChange={(e) => setAmountIn(e.target.value)}
                    placeholder="0.00"
                    disabled={!address}
                    style={{
                      background: 'transparent',
                      fontSize: '24px',
                      fontWeight: '600',
                      border: 'none',
                      outline: 'none',
                      width: '100%',
                      color: '#e8e4d9',
                    }}
                    step="any"
                  />
                  <select
                    value={tokenIn.symbol}
                    onChange={(e) => handleTokenInChange(e.target.value)}
                    style={{
                      padding: '8px 12px',
                      background: 'rgba(74, 143, 127, 0.15)',
                      border: '1px solid rgba(74, 143, 127, 0.4)',
                      borderRadius: '8px',
                      fontWeight: '600',
                      fontSize: '14px',
                      color: '#e8e4d9',
                      cursor: 'pointer',
                      minWidth: '90px',
                    }}
                  >
                    {TOKEN_LIST.map((t) => (
                      <option key={t.symbol} value={t.symbol} style={{ background: '#1a2634' }}>
                        {t.symbol}
                      </option>
                    ))}
                  </select>
                </div>
                <div style={{ fontSize: '12px', color: 'rgba(232, 228, 217, 0.7)', marginTop: '6px' }}>
                  {tokenIn.name}
                </div>
              </div>
            </div>

            {/* Flip button */}
            <div style={{
              display: 'flex',
              justifyContent: 'center',
              margin: '-12px 0',
              position: 'relative',
              zIndex: 10,
            }}>
              <button
                onClick={handleFlip}
                className="swap-arrow"
                style={{
                  padding: '8px 12px',
                  background: '#243447',
                  border: '4px solid #1a2634',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  color: '#e8e4d9',
                  fontSize: '18px',
                  fontWeight: 'bold',
                }}
                title="Reverse swap direction"
              >
                &#8645;
              </button>
            </div>

            {/* Token Out */}
            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', fontSize: '14px', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px' }}>
                To
              </label>
              <div className="input-field" style={{ borderRadius: '12px', padding: '16px' }}>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                }}>
                  <input
                    type="text"
                    value={isQuoting ? 'Loading...' : quote || '0.00'}
                    readOnly
                    style={{
                      background: 'transparent',
                      fontSize: '24px',
                      fontWeight: '600',
                      border: 'none',
                      outline: 'none',
                      width: '100%',
                      color: '#c4bfb2',
                    }}
                  />
                  <select
                    value={tokenOut.symbol}
                    onChange={(e) => handleTokenOutChange(e.target.value)}
                    style={{
                      padding: '8px 12px',
                      background: 'rgba(74, 143, 127, 0.15)',
                      border: '1px solid rgba(74, 143, 127, 0.4)',
                      borderRadius: '8px',
                      fontWeight: '600',
                      fontSize: '14px',
                      color: '#e8e4d9',
                      cursor: 'pointer',
                      minWidth: '90px',
                    }}
                  >
                    {TOKEN_LIST.map((t) => (
                      <option key={t.symbol} value={t.symbol} style={{ background: '#1a2634' }}>
                        {t.symbol}
                      </option>
                    ))}
                  </select>
                </div>
                <div style={{ fontSize: '12px', color: 'rgba(232, 228, 217, 0.7)', marginTop: '6px' }}>
                  {tokenOut.name}
                </div>
              </div>
            </div>

            {/* Quote details */}
            {quote && parseFloat(amountIn) > 0 && (
              <div
                className="slide-in"
                style={{
                  marginBottom: '16px',
                  padding: '12px',
                  background: 'rgba(74, 143, 127, 0.08)',
                  border: '1px solid rgba(74, 143, 127, 0.25)',
                  borderRadius: '8px',
                  fontSize: '14px',
                }}
              >
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  color: 'rgba(232, 228, 217, 0.7)',
                  marginBottom: '4px',
                }}>
                  <span>Rate</span>
                  <span style={{ color: '#e8e4d9' }}>
                    1 {tokenIn.symbol} = {(parseFloat(quote) / parseFloat(amountIn)).toFixed(6)}{' '}
                    {tokenOut.symbol}
                  </span>
                </div>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  color: 'rgba(232, 228, 217, 0.7)',
                }}>
                  <span>Slippage tolerance</span>
                  <span style={{ color: '#e8e4d9' }}>0.5%</span>
                </div>
              </div>
            )}

            {/* Swap button */}
            <button
              onClick={address ? handleSwap : connect}
              disabled={address ? !canSwap : false}
              className="btn-primary"
              style={{
                width: '100%',
                padding: '16px',
                borderRadius: '12px',
                fontWeight: 'bold',
                fontSize: '18px',
                border: 'none',
                cursor: 'pointer',
                opacity: address && !canSwap ? 0.5 : 1,
                color: '#1a2634',
              }}
            >
              {isLoading
                ? 'Processing...'
                : !address
                ? 'Connect Wallet'
                : !amountIn || parseFloat(amountIn) <= 0
                ? 'Enter Amount'
                : tokenIn.address === tokenOut.address
                ? 'Select Different Tokens'
                : !quote
                ? 'Fetching Quote...'
                : 'Swap'}
            </button>

            {/* Status message */}
            {status && (
              <div
                className="slide-in"
                style={{
                  marginTop: '16px',
                  padding: '12px',
                  borderRadius: '8px',
                  fontSize: '14px',
                  background: status.includes('successful')
                    ? 'rgba(34, 197, 94, 0.1)'
                    : 'rgba(74, 143, 127, 0.1)',
                  border: status.includes('successful')
                    ? '1px solid rgba(34, 197, 94, 0.3)'
                    : '1px solid rgba(74, 143, 127, 0.3)',
                  color: status.includes('successful') ? '#86efac' : '#b8d4cc',
                }}
              >
                {status}
              </div>
            )}

            {/* Error message */}
            {(error || walletError) && (
              <div
                className="slide-in"
                style={{
                  marginTop: '16px',
                  padding: '12px',
                  borderRadius: '8px',
                  fontSize: '14px',
                  background: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  color: '#fca5a5',
                }}
              >
                {error || walletError}
              </div>
            )}
          </div>

          {/* Info cards */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '16px',
            marginTop: '24px',
          }}>
            <div className="glass-card" style={{ borderRadius: '12px', padding: '16px' }}>
              <div style={{ color: 'rgba(232, 228, 217, 0.7)', fontSize: '14px', marginBottom: '4px' }}>Network</div>
              <div style={{ fontWeight: '600', color: '#e8e4d9' }}>
                {ACTIVE_CHAIN.chainName}
              </div>
            </div>
            <div className="glass-card" style={{ borderRadius: '12px', padding: '16px' }}>
              <div style={{ color: 'rgba(232, 228, 217, 0.7)', fontSize: '14px', marginBottom: '4px' }}>Swap Type</div>
              <div style={{ fontWeight: '600', color: '#e8e4d9' }}>
                {ACTIVE_CHAIN.swapType === 'paydori-amm' ? 'PayDori AMM' : 'Uniswap V2'}
              </div>
            </div>
          </div>

          {/* Footer — matches landing page */}
          <div style={{ textAlign: 'center', marginTop: '48px' }}>
            <div style={{
              display: 'flex',
              justifyContent: 'center',
              gap: '24px',
              fontSize: '14px',
              color: 'rgba(232, 228, 217, 0.7)',
              marginBottom: '16px',
              flexWrap: 'wrap'
            }}>
              <Link
                href="/"
                style={{ color: '#e8e4d9', textDecoration: 'none', fontWeight: '500' }}
              >
                Home
              </Link>
              <span>|</span>
              <Link
                href="/payer/dashboard"
                style={{ color: '#e8e4d9', textDecoration: 'none', fontWeight: '500' }}
              >
                Payer Dashboard
              </Link>
              <span>|</span>
              <Link
                href="/payee/dashboard"
                style={{ color: '#e8e4d9', textDecoration: 'none', fontWeight: '500' }}
              >
                Payee Dashboard
              </Link>
            </div>
            <div style={{ fontSize: '12px', color: '#6b7280' }}>
              <p>&copy; 2026 PayDori. Onchain payments made easy.</p>
            </div>
          </div>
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
