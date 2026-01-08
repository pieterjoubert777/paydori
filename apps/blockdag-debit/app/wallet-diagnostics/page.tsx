'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function WalletDiagnosticsPage() {
  const [diagnostics, setDiagnostics] = useState<any>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const ethereum = (window as any).ethereum;

      const info: any = {
        hasWindowEthereum: !!ethereum,
        ethereumFlags: {},
        providers: [],
        rawEthereum: null,
        currentChainId: null
      };

      if (ethereum) {
        // Check main ethereum object flags
        info.ethereumFlags = {
          isMetaMask: ethereum.isMetaMask,
          isTrust: ethereum.isTrust,
          isCoinbaseWallet: ethereum.isCoinbaseWallet,
          isWalletConnect: ethereum.isWalletConnect,
          isBraveWallet: ethereum.isBraveWallet
        };

        // Get current chain ID
        if (ethereum.chainId) {
          info.currentChainId = ethereum.chainId;
          info.currentChainIdDecimal = parseInt(ethereum.chainId, 16);
        }

        // Check providers array
        if (ethereum.providers && Array.isArray(ethereum.providers)) {
          info.hasProvidersArray = true;
          info.providersCount = ethereum.providers.length;
          info.providers = ethereum.providers.map((p: any, index: number) => ({
            index,
            isMetaMask: p.isMetaMask,
            isTrust: p.isTrust,
            isCoinbaseWallet: p.isCoinbaseWallet,
            isWalletConnect: p.isWalletConnect,
            isBraveWallet: p.isBraveWallet,
            chainId: p.chainId,
            chainIdDecimal: p.chainId ? parseInt(p.chainId, 16) : null
          }));
        } else {
          info.hasProvidersArray = false;
        }

        // Store raw object keys (sanitized)
        info.ethereumKeys = Object.keys(ethereum).filter(k =>
          !k.startsWith('_') && typeof ethereum[k] !== 'function'
        );
      }

      setDiagnostics(info);
    }
  }, []);

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #0a0e1a 0%, #1a1f35 100%)',
      padding: '40px 20px'
    }}>
      <div style={{
        maxWidth: '1000px',
        margin: '0 auto'
      }}>
        {/* Header */}
        <div style={{ marginBottom: '32px' }}>
          <Link
            href="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              color: '#9ca3af',
              textDecoration: 'none',
              fontSize: '14px',
              marginBottom: '16px',
              transition: 'color 0.2s'
            }}
            onMouseEnter={(e) => e.currentTarget.style.color = '#00d4ff'}
            onMouseLeave={(e) => e.currentTarget.style.color = '#9ca3af'}
          >
            ← Back to Home
          </Link>

          <h1 style={{
            fontSize: '32px',
            fontWeight: 'bold',
            color: '#ffffff',
            marginBottom: '8px'
          }}>
            Wallet Diagnostics
          </h1>
          <p style={{
            fontSize: '16px',
            color: '#9ca3af'
          }}>
            Debug information for wallet provider detection
          </p>
        </div>

        {/* Diagnostics Display */}
        {diagnostics ? (
          <div style={{
            background: 'rgba(10, 14, 26, 0.8)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: '16px',
            padding: '32px'
          }}>
            {/* Window.ethereum status */}
            <div style={{ marginBottom: '32px' }}>
              <h2 style={{
                fontSize: '20px',
                fontWeight: 'bold',
                color: '#00d4ff',
                marginBottom: '16px'
              }}>
                Window.ethereum Status
              </h2>
              <div style={{
                background: diagnostics.hasWindowEthereum
                  ? 'rgba(34, 197, 94, 0.1)'
                  : 'rgba(239, 68, 68, 0.1)',
                border: diagnostics.hasWindowEthereum
                  ? '1px solid rgba(34, 197, 94, 0.3)'
                  : '1px solid rgba(239, 68, 68, 0.3)',
                borderRadius: '8px',
                padding: '16px',
                color: diagnostics.hasWindowEthereum ? '#22c55e' : '#ef4444',
                fontWeight: '600'
              }}>
                {diagnostics.hasWindowEthereum ? '✅ window.ethereum EXISTS' : '❌ window.ethereum NOT FOUND'}
              </div>
            </div>

            {diagnostics.hasWindowEthereum && (
              <>
                {/* Ethereum Flags */}
                <div style={{ marginBottom: '32px' }}>
                  <h2 style={{
                    fontSize: '20px',
                    fontWeight: 'bold',
                    color: '#00d4ff',
                    marginBottom: '16px'
                  }}>
                    window.ethereum Flags
                  </h2>
                  <div style={{
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '8px',
                    padding: '16px'
                  }}>
                    <pre style={{
                      margin: 0,
                      color: '#ffffff',
                      fontSize: '14px',
                      fontFamily: 'monospace',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word'
                    }}>
                      {JSON.stringify(diagnostics.ethereumFlags, null, 2)}
                    </pre>
                  </div>
                </div>

                {/* Providers Array */}
                <div style={{ marginBottom: '32px' }}>
                  <h2 style={{
                    fontSize: '20px',
                    fontWeight: 'bold',
                    color: '#00d4ff',
                    marginBottom: '16px'
                  }}>
                    Providers Array
                  </h2>
                  {diagnostics.hasProvidersArray ? (
                    <>
                      <div style={{
                        background: 'rgba(34, 197, 94, 0.1)',
                        border: '1px solid rgba(34, 197, 94, 0.3)',
                        borderRadius: '8px',
                        padding: '12px',
                        marginBottom: '16px',
                        color: '#22c55e',
                        fontWeight: '600'
                      }}>
                        ✅ Found {diagnostics.providersCount} provider(s)
                      </div>
                      <div style={{
                        background: 'rgba(255, 255, 255, 0.05)',
                        border: '1px solid rgba(255, 255, 255, 0.1)',
                        borderRadius: '8px',
                        padding: '16px'
                      }}>
                        <pre style={{
                          margin: 0,
                          color: '#ffffff',
                          fontSize: '14px',
                          fontFamily: 'monospace',
                          whiteSpace: 'pre-wrap',
                          wordBreak: 'break-word'
                        }}>
                          {JSON.stringify(diagnostics.providers, null, 2)}
                        </pre>
                      </div>
                    </>
                  ) : (
                    <div style={{
                      background: 'rgba(239, 68, 68, 0.1)',
                      border: '1px solid rgba(239, 68, 68, 0.3)',
                      borderRadius: '8px',
                      padding: '12px',
                      color: '#ef4444',
                      fontWeight: '600'
                    }}>
                      ⚠️ No providers array found (single wallet mode)
                    </div>
                  )}
                </div>

                {/* Ethereum Keys */}
                <div>
                  <h2 style={{
                    fontSize: '20px',
                    fontWeight: 'bold',
                    color: '#00d4ff',
                    marginBottom: '16px'
                  }}>
                    Available Properties
                  </h2>
                  <div style={{
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '8px',
                    padding: '16px'
                  }}>
                    <div style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '8px'
                    }}>
                      {diagnostics.ethereumKeys.map((key: string) => (
                        <div
                          key={key}
                          style={{
                            background: 'rgba(59, 130, 246, 0.2)',
                            border: '1px solid rgba(59, 130, 246, 0.4)',
                            borderRadius: '6px',
                            padding: '6px 12px',
                            color: '#60a5fa',
                            fontSize: '12px',
                            fontFamily: 'monospace'
                          }}
                        >
                          {key}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        ) : (
          <div style={{
            background: 'rgba(10, 14, 26, 0.8)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: '16px',
            padding: '32px',
            textAlign: 'center',
            color: '#9ca3af'
          }}>
            Loading diagnostics...
          </div>
        )}

        {/* Instructions */}
        <div style={{
          marginTop: '32px',
          background: 'rgba(59, 130, 246, 0.1)',
          border: '1px solid rgba(59, 130, 246, 0.2)',
          borderRadius: '12px',
          padding: '24px'
        }}>
          <h3 style={{
            fontSize: '16px',
            fontWeight: 'bold',
            color: '#60a5fa',
            marginBottom: '12px'
          }}>
            💡 How to use this page
          </h3>
          <ul style={{
            color: '#93c5fd',
            fontSize: '14px',
            lineHeight: '1.8',
            margin: 0,
            paddingLeft: '20px'
          }}>
            <li>This page shows which wallet providers are detected in your browser</li>
            <li>If you have Trust Wallet installed, it should show <code style={{
              background: 'rgba(255, 255, 255, 0.1)',
              padding: '2px 6px',
              borderRadius: '4px'
            }}>isTrust: true</code></li>
            <li>Check the browser console (F12) for detailed connection logs when attempting to connect</li>
            <li>If Trust Wallet is not detected here, it may not be properly installed as a browser extension</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
