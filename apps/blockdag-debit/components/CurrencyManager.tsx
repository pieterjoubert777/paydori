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

const SUPPORTED_CURRENCIES = [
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
  {
    name: 'USD Base Coin',
    symbol: 'USDbC',
    address: '0xfDd62342b004AfA5456e8f08CB704238ecaa8d69',
    icon: '🔵',
    displayName: 'USDbC'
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
  const [status, setStatus] = useState('');

  const title = userType === 'payee' ? 'Accepted Currencies' : 'Preferred Currencies';

  const handleAddCurrency = async (currencyAddress: string, currencyName: string) => {
    setIsLoading(true);
    setStatus(`⏳ Adding ${currencyName}...`);

    try {
      const signer = await provider.getSigner();
      const registry = new Contract(registryAddress, registryABI, signer);

      console.log(`[CurrencyManager] Adding currency for ${userType}:`, currencyAddress);
      console.log('[CurrencyManager] Registry address:', registryAddress);

      let tx;

      if (userType === 'payee') {
        // Payee: Use addAcceptedCurrency (individual function exists)
        tx = await registry.addAcceptedCurrency(currencyAddress);
      } else {
        // Payer: Use updatePreferredCurrencies (no individual add function)
        // Add the new currency to the existing array
        const newCurrencies = [...currentCurrencies, currencyAddress];
        tx = await registry.updatePreferredCurrencies(newCurrencies);
      }

      setStatus(`⏳ Waiting for confirmation...`);
      await tx.wait();

      setStatus(`✅ ${currencyName} added successfully!`);
      onUpdate(); // Refresh parent data

      setTimeout(() => setStatus(''), 3000);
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
      await tx.wait();

      setStatus(`✅ ${currencyName} removed successfully!`);
      onUpdate(); // Refresh parent data

      setTimeout(() => setStatus(''), 3000);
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

  return (
    <div className="glass-card" style={{
      padding: '24px',
      borderRadius: '16px'
    }}>
      <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>
        {title}
      </h3>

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

      {/* Currency Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
        {SUPPORTED_CURRENCIES.map((currency) => {
          const isActive = isCurrencyActive(currency.address);

          return (
            <div
              key={currency.address}
              className="glass-card"
              style={{
                padding: '16px',
                borderRadius: '12px',
                border: isActive
                  ? '2px solid #00d4ff'
                  : '1px solid rgba(255, 255, 255, 0.1)',
                background: isActive
                  ? 'rgba(0, 212, 255, 0.1)'
                  : 'rgba(19, 24, 35, 0.6)',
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
                    color: isActive ? '#00d4ff' : 'white',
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

              {isActive ? (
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
                  ✅ Active - Click to Remove
                </button>
              ) : (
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
              )}
            </div>
          );
        })}
      </div>

      {currentCurrencies.length === 0 && (
        <div style={{
          textAlign: 'center',
          padding: '32px 16px',
          color: '#9ca3af',
          fontSize: '14px'
        }}>
          <div style={{ fontSize: '48px', marginBottom: '12px' }}>💱</div>
          <p>No currencies selected yet</p>
          <p style={{ fontSize: '12px', marginTop: '8px' }}>
            Click "Add Currency" on any currency above to get started
          </p>
        </div>
      )}
    </div>
  );
}
