'use client';

import { useState } from 'react';
import { Contract } from 'ethers';

interface CurrencyManagerProps {
  userType: 'payee' | 'payer';
  currentCurrencies: string[]; // Array of token addresses
  registryAddress: string;
  registryABI: any[];
  provider: any;
  onUpdate: () => void; // Callback to refresh parent data
}

// Supported currencies: widely-used, widely-understood, low-fee tokens on Base
// Note: wETH is displayed as "ETH" for user simplicity (it's wrapped ETH under the hood)
const SUPPORTED_CURRENCIES = [
  {
    name: 'Ethereum',
    symbol: 'WETH',
    address: '0x4200000000000000000000000000000000000006', // Canonical wETH on Base
    icon: '⟠',
    displayName: 'ETH'  // Display as ETH for simplicity
  },
  {
    name: 'USD Coin',
    symbol: 'USDC',
    address: '0x6F74A75dffc02BaafbDcEDeF4508F2931d0608BE',
    icon: '💵',
    displayName: 'USDC'
  },
  {
    name: 'Dai Stablecoin',
    symbol: 'DAI',
    address: '0x4BBe9439A8Bb3D2E4762e4163885e2506113A407',
    icon: '💰',
    displayName: 'DAI'
  },
  {
    name: 'Tether',
    symbol: 'USDT',
    address: '0xF19f4490A7fCCfEf2DaB8199ACDB2Dc1B9027C18',
    icon: '💲',
    displayName: 'USDT'
  },
];

export default function CurrencyManager({
  userType,
  currentCurrencies,
  registryAddress,
  registryABI,
  provider,
  onUpdate
}: CurrencyManagerProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [status, setStatus] = useState('');

  console.log('[CurrencyManager] Current currencies:', currentCurrencies);

  const title = userType === 'payee' ? 'Accepted Currencies' : 'Preferred Currencies';

  const handleAddCurrency = async (currencyAddress: string, currencyName: string) => {
    setIsLoading(true);
    setStatus(`⏳ Adding ${currencyName}...`);

    try {
      const signer = await provider.getSigner();
      const registry = new Contract(registryAddress, registryABI, signer);

      console.log(`[CurrencyManager] Adding currency for ${userType}:`, currencyAddress);
      console.log('[CurrencyManager] Registry address:', registryAddress);
      console.log('[CurrencyManager] Current currencies before add:', currentCurrencies);

      let tx;

      if (userType === 'payee') {
        // Payee: Use addAcceptedCurrency (individual function exists)
        tx = await registry.addAcceptedCurrency(currencyAddress);
      } else {
        // Payer: Use updatePreferredCurrencies (no individual add function)
        // Add the new currency to the existing array
        const newCurrencies = [...currentCurrencies, currencyAddress];
        console.log('[CurrencyManager] New currencies array:', newCurrencies);
        console.log('[CurrencyManager] Calling updatePreferredCurrencies with:', newCurrencies);
        tx = await registry.updatePreferredCurrencies(newCurrencies);
      }

      console.log('[CurrencyManager] Transaction sent:', tx.hash);

      setStatus(`⏳ Waiting for confirmation...`);
      const receipt = await tx.wait();

      console.log('[CurrencyManager] Transaction receipt:', receipt);
      console.log('[CurrencyManager] Transaction status:', receipt.status);
      console.log('[CurrencyManager] Transaction hash:', receipt.hash);

      // Check if transaction actually succeeded
      if (receipt.status === 0) {
        throw new Error('Transaction failed on-chain (status = 0)');
      }

      setStatus(`✅ ${currencyName} added successfully! Refreshing...`);

      // Wait a moment for blockchain state to update, then refresh
      setIsRefreshing(true);
      setTimeout(async () => {
        console.log('[CurrencyManager] Refreshing data after ADD (2s delay)...');
        try {
          await onUpdate();
          console.log('[CurrencyManager] Data refresh complete after ADD');
        } catch (err) {
          console.error('[CurrencyManager] Error during refresh:', err);
        }
        setIsRefreshing(false);
      }, 2000);

      setTimeout(() => setStatus(''), 5000);
    } catch (error: any) {
      console.error('Error adding currency:', error);

      if (error.message?.includes('user rejected') || error.code === 'ACTION_REJECTED') {
        setStatus('❌ Transaction cancelled');
      } else if (error.message?.includes('Already accepted') || error.message?.includes('Already preferred')) {
        setStatus(`ℹ️ ${currencyName} is already in your list`);
      } else if (error.message?.includes('Not registered')) {
        setStatus(`❌ You must be registered as a ${userType} before managing currencies.`);
      } else if (error.message?.includes('Not active')) {
        setStatus(`❌ Your ${userType} account is not active. Please contact support.`);
      } else {
        setStatus(`❌ Failed to add ${currencyName}: ${error.shortMessage || error.message}`);
      }

      setTimeout(() => setStatus(''), 8000);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemoveCurrency = async (currencyAddress: string, currencyName: string) => {
    if (!confirm(`Remove ${currencyName} from your ${title.toLowerCase()}?`)) {
      return;
    }

    setIsLoading(true);
    setStatus(`⏳ Removing ${currencyName}...`);

    try {
      const signer = await provider.getSigner();
      const registry = new Contract(registryAddress, registryABI, signer);

      let tx;

      if (userType === 'payee') {
        // Payee: Use removeAcceptedCurrency (individual function exists)
        tx = await registry.removeAcceptedCurrency(currencyAddress);
      } else {
        // Payer: Use updatePreferredCurrencies (no individual remove function)
        // Remove the currency from the existing array
        const newCurrencies = currentCurrencies.filter(
          curr => curr.toLowerCase() !== currencyAddress.toLowerCase()
        );
        tx = await registry.updatePreferredCurrencies(newCurrencies);
      }

      setStatus(`⏳ Waiting for confirmation...`);
      const receipt = await tx.wait();

      console.log('[CurrencyManager] Remove transaction confirmed:', receipt.hash);
      setStatus(`✅ ${currencyName} removed successfully! Refreshing...`);

      // Wait a moment for blockchain state to update, then refresh
      setIsRefreshing(true);
      setTimeout(async () => {
        console.log('[CurrencyManager] Refreshing data after REMOVE (2s delay)...');
        try {
          await onUpdate();
          console.log('[CurrencyManager] Data refresh complete after REMOVE');
        } catch (err) {
          console.error('[CurrencyManager] Error during refresh:', err);
        }
        setIsRefreshing(false);
      }, 2000);

      setTimeout(() => setStatus(''), 5000);
    } catch (error: any) {
      console.error('Error removing currency:', error);

      if (error.message?.includes('user rejected') || error.code === 'ACTION_REJECTED') {
        setStatus('❌ Transaction cancelled');
      } else if (error.message?.includes('Need at least one currency')) {
        setStatus(`❌ Cannot remove ${currencyName}: You must have at least one currency`);
      } else {
        setStatus(`❌ Failed to remove ${currencyName}: ${error.shortMessage || error.message}`);
      }

      setTimeout(() => setStatus(''), 5000);
    } finally {
      setIsLoading(false);
    }
  };

  const isCurrencyActive = (address: string) => {
    return currentCurrencies.some(curr => curr.toLowerCase() === address.toLowerCase());
  };

  const activeCurrencies = SUPPORTED_CURRENCIES.filter(c => isCurrencyActive(c.address));
  const availableCurrencies = SUPPORTED_CURRENCIES.filter(c => !isCurrencyActive(c.address));

  return (
    <div className="glass-card" style={{
      padding: '24px',
      borderRadius: '16px',
      position: 'relative',
      opacity: isRefreshing ? 0.6 : 1,
      transition: 'opacity 0.3s ease'
    }}>
      {/* Refreshing Overlay */}
      {isRefreshing && (
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          zIndex: 10,
          background: 'rgba(0, 212, 255, 0.1)',
          padding: '16px 24px',
          borderRadius: '12px',
          border: '2px solid rgba(0, 212, 255, 0.3)',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          color: '#00d4ff',
          fontWeight: '600',
          fontSize: '14px'
        }}>
          <div style={{
            width: '16px',
            height: '16px',
            border: '2px solid #00d4ff',
            borderTopColor: 'transparent',
            borderRadius: '50%',
            animation: 'spin 0.8s linear infinite'
          }} />
          Updating currencies...
        </div>
      )}

      <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '8px' }}>
        {title}
      </h3>
      <p style={{
        fontSize: '13px',
        color: '#9ca3af',
        marginBottom: '20px',
        lineHeight: '1.5'
      }}>
        {userType === 'payee'
          ? 'Select which currencies you accept for payments from customers.'
          : 'Select your preferred payment currencies. Businesses will see these preferences.'}
      </p>

      {/* Status Message */}
      {status && (
        <div className="slide-in" style={{
          marginBottom: '16px',
          padding: '12px',
          borderRadius: '8px',
          fontSize: '13px',
          background: status.includes('✅')
            ? 'rgba(0, 255, 136, 0.1)'
            : status.includes('❌')
            ? 'rgba(255, 68, 68, 0.1)'
            : 'rgba(6, 182, 212, 0.1)',
          border: `1px solid ${status.includes('✅')
            ? 'rgba(0, 255, 136, 0.3)'
            : status.includes('❌')
            ? 'rgba(255, 68, 68, 0.3)'
            : 'rgba(6, 182, 212, 0.3)'}`,
          color: status.includes('✅')
            ? '#00ff88'
            : status.includes('❌')
            ? '#ff4444'
            : '#00d4ff'
        }}>
          {status}
        </div>
      )}

      {/* Empty State - Show First if No Currencies */}
      {currentCurrencies.length === 0 && (
        <div style={{
          textAlign: 'center',
          padding: '24px 16px',
          marginBottom: '24px',
          borderRadius: '12px',
          background: 'rgba(255, 136, 0, 0.05)',
          border: '1px dashed rgba(255, 136, 0, 0.3)'
        }}>
          <div style={{ fontSize: '48px', marginBottom: '12px' }}>⚠️</div>
          <p style={{ color: '#ff8800', fontWeight: '600', marginBottom: '8px', fontSize: '15px' }}>
            No currencies selected
          </p>
          <p style={{ fontSize: '13px', color: '#9ca3af', lineHeight: '1.5' }}>
            You must have at least one currency active.<br />
            Choose from the available currencies below.
          </p>
        </div>
      )}

      {/* Active Currencies Section */}
      {activeCurrencies.length > 0 && (
        <div style={{ marginBottom: '24px' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '12px'
          }}>
            <div style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: '#00ff88'
            }} />
            <h4 style={{
              fontSize: '14px',
              fontWeight: '600',
              color: '#00ff88',
              textTransform: 'uppercase',
              letterSpacing: '0.5px'
            }}>
              Active ({activeCurrencies.length})
            </h4>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
            {activeCurrencies.map((currency) => (
              <div
                key={currency.address}
                className="glass-card"
                style={{
                  padding: '16px',
                  borderRadius: '12px',
                  border: '2px solid #00ff88',
                  background: 'rgba(0, 255, 136, 0.08)',
                  transition: 'all 0.3s ease'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                  <div style={{ fontSize: '24px' }}>
                    {currency.icon}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{
                      fontSize: '16px',
                      fontWeight: 'bold',
                      color: '#00ff88',
                      marginBottom: '2px'
                    }}>
                      {currency.displayName}
                    </div>
                    <div style={{
                      fontSize: '10px',
                      color: '#9ca3af',
                      fontWeight: '500'
                    }}>
                      {currency.name}
                    </div>
                  </div>
                  <div style={{
                    fontSize: '20px',
                    color: '#00ff88'
                  }}>
                    ✓
                  </div>
                </div>

                <button
                  onClick={() => handleRemoveCurrency(currency.address, currency.displayName)}
                  disabled={isLoading}
                  style={{
                    width: '100%',
                    padding: '8px',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontWeight: '500',
                    background: 'rgba(255, 68, 68, 0.1)',
                    border: '1px solid rgba(255, 68, 68, 0.3)',
                    color: '#ff4444',
                    cursor: isLoading ? 'not-allowed' : 'pointer',
                    opacity: isLoading ? 0.5 : 1,
                    transition: 'all 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    if (!isLoading) {
                      e.currentTarget.style.background = 'rgba(255, 68, 68, 0.2)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(255, 68, 68, 0.1)';
                  }}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Available Currencies Section */}
      {availableCurrencies.length > 0 && (
        <div>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '12px'
          }}>
            <div style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: '#9ca3af'
            }} />
            <h4 style={{
              fontSize: '14px',
              fontWeight: '600',
              color: '#9ca3af',
              textTransform: 'uppercase',
              letterSpacing: '0.5px'
            }}>
              Available to Add ({availableCurrencies.length})
            </h4>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
            {availableCurrencies.map((currency) => (
              <div
                key={currency.address}
                className="glass-card"
                style={{
                  padding: '16px',
                  borderRadius: '12px',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  background: 'rgba(19, 24, 35, 0.6)',
                  transition: 'all 0.3s ease',
                  opacity: isLoading ? 0.6 : 1
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                  <div style={{ fontSize: '24px' }}>
                    {currency.icon}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{
                      fontSize: '16px',
                      fontWeight: 'bold',
                      color: 'white',
                      marginBottom: '2px'
                    }}>
                      {currency.displayName}
                    </div>
                    <div style={{
                      fontSize: '10px',
                      color: '#9ca3af',
                      fontWeight: '500'
                    }}>
                      {currency.name}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => handleAddCurrency(currency.address, currency.displayName)}
                  disabled={isLoading}
                  style={{
                    width: '100%',
                    padding: '8px',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontWeight: '500',
                    background: 'rgba(0, 212, 255, 0.1)',
                    border: '1px solid rgba(0, 212, 255, 0.3)',
                    color: '#00d4ff',
                    cursor: isLoading ? 'not-allowed' : 'pointer',
                    opacity: isLoading ? 0.5 : 1,
                    transition: 'all 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    if (!isLoading) {
                      e.currentTarget.style.background = 'rgba(0, 212, 255, 0.2)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(0, 212, 255, 0.1)';
                  }}
                >
                  ➕ Add Currency
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
