'use client';

import { useState, useEffect } from 'react';
import { Contract } from 'ethers';

interface CurrencyPriorityManagerProps {
  currentCurrencies: string[]; // Array of token addresses (from blockchain)
  walletAddress: string;
  registryAddress: string;
  registryABI: any[];
  provider: any;
  onOrderChange?: (newOrder: string[]) => void;
  onUpdate?: () => void; // Callback to refresh parent data after blockchain update
}

// Supported currencies mapping for display
const CURRENCY_INFO: Record<string, { name: string; symbol: string; icon: string; displayName: string }> = {
  '0x4200000000000000000000000000000000000006': { name: 'Ethereum', symbol: 'WETH', icon: '⟠', displayName: 'ETH' },
  '0x6f74a75dffc02baafbdcedef4508f2931d0608be': { name: 'USD Coin', symbol: 'USDC', icon: '💵', displayName: 'USDC' },
  '0x4bbe9439a8bb3d2e4762e4163885e2506113a407': { name: 'Dai Stablecoin', symbol: 'DAI', icon: '💰', displayName: 'DAI' },
  '0xf19f4490a7fccfef2dab8199acdb2dc1b9027c18': { name: 'Tether', symbol: 'USDT', icon: '💲', displayName: 'USDT' },
};

const getStorageKey = (address: string) => `payer_currency_order_${address.toLowerCase()}`;

// Helper to check if arrays have same elements in same order
const arraysEqual = (a: string[], b: string[]) => {
  if (a.length !== b.length) return false;
  return a.every((val, i) => val.toLowerCase() === b[i].toLowerCase());
};

export default function CurrencyPriorityManager({
  currentCurrencies,
  walletAddress,
  registryAddress,
  registryABI,
  provider,
  onOrderChange,
  onUpdate
}: CurrencyPriorityManagerProps) {
  const [orderedCurrencies, setOrderedCurrencies] = useState<string[]>([]);
  const [hasChanges, setHasChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [status, setStatus] = useState('');

  // Initialize order from blockchain data (respects current blockchain order)
  useEffect(() => {
    if (!walletAddress || currentCurrencies.length === 0) {
      setOrderedCurrencies([]);
      return;
    }

    // Use the blockchain order directly
    setOrderedCurrencies([...currentCurrencies]);
    setHasChanges(false);
  }, [walletAddress, currentCurrencies]);

  const moveUp = (index: number) => {
    if (index === 0) return;
    const newOrder = [...orderedCurrencies];
    [newOrder[index - 1], newOrder[index]] = [newOrder[index], newOrder[index - 1]];
    setOrderedCurrencies(newOrder);
    setHasChanges(!arraysEqual(newOrder, currentCurrencies));
    saveToLocalStorage(newOrder);
    onOrderChange?.(newOrder);
  };

  const moveDown = (index: number) => {
    if (index === orderedCurrencies.length - 1) return;
    const newOrder = [...orderedCurrencies];
    [newOrder[index], newOrder[index + 1]] = [newOrder[index + 1], newOrder[index]];
    setOrderedCurrencies(newOrder);
    setHasChanges(!arraysEqual(newOrder, currentCurrencies));
    saveToLocalStorage(newOrder);
    onOrderChange?.(newOrder);
  };

  const saveToLocalStorage = (order: string[]) => {
    const storageKey = getStorageKey(walletAddress);
    localStorage.setItem(storageKey, JSON.stringify(order));
  };

  const saveToBlockchain = async () => {
    if (!provider || !hasChanges) return;

    setIsSaving(true);
    setStatus('Saving order to blockchain...');

    try {
      const signer = await provider.getSigner();
      const registry = new Contract(registryAddress, registryABI, signer);

      console.log('[CurrencyPriorityManager] Updating order to:', orderedCurrencies);
      const tx = await registry.updatePreferredCurrencies(orderedCurrencies);

      setStatus('Waiting for confirmation...');
      await tx.wait();

      setStatus('Order saved successfully!');
      setHasChanges(false);

      // Refresh parent data
      setTimeout(() => {
        onUpdate?.();
        setStatus('');
      }, 2000);
    } catch (error: any) {
      console.error('[CurrencyPriorityManager] Error saving order:', error);
      if (error.message?.includes('user rejected') || error.code === 'ACTION_REJECTED') {
        setStatus('Transaction cancelled');
      } else {
        setStatus(`Error: ${error.shortMessage || error.message}`);
      }
      setTimeout(() => setStatus(''), 5000);
    } finally {
      setIsSaving(false);
    }
  };

  const resetOrder = () => {
    setOrderedCurrencies([...currentCurrencies]);
    setHasChanges(false);
    saveToLocalStorage(currentCurrencies);
  };

  const getCurrencyInfo = (address: string) => {
    return CURRENCY_INFO[address.toLowerCase()] || {
      name: 'Unknown',
      symbol: '???',
      icon: '?',
      displayName: address.slice(0, 8)
    };
  };

  if (currentCurrencies.length === 0) {
    return null;
  }

  return (
    <div className="glass-card" style={{
      padding: '24px',
      borderRadius: '16px',
      marginTop: '24px'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
        <h3 style={{ fontSize: '18px', fontWeight: '600' }}>
          Payment Priority Order
        </h3>
        {hasChanges && (
          <span style={{
            padding: '4px 12px',
            background: 'rgba(250, 204, 21, 0.1)',
            border: '1px solid rgba(250, 204, 21, 0.3)',
            borderRadius: '8px',
            fontSize: '12px',
            color: '#facc15'
          }}>
            Unsaved changes
          </span>
        )}
      </div>
      <p style={{
        fontSize: '13px',
        color: '#9ca3af',
        marginBottom: '20px',
        lineHeight: '1.5'
      }}>
        Set the order in which your currencies will be used for payments.
        The system will try the first currency, then fall back to the next if needed.
      </p>

      {/* Status Message */}
      {status && (
        <div style={{
          marginBottom: '16px',
          padding: '12px',
          borderRadius: '8px',
          fontSize: '13px',
          background: status.includes('successfully')
            ? 'rgba(0, 255, 136, 0.1)'
            : status.includes('Error') || status.includes('cancelled')
            ? 'rgba(255, 68, 68, 0.1)'
            : 'rgba(6, 182, 212, 0.1)',
          border: `1px solid ${status.includes('successfully')
            ? 'rgba(0, 255, 136, 0.3)'
            : status.includes('Error') || status.includes('cancelled')
            ? 'rgba(255, 68, 68, 0.3)'
            : 'rgba(6, 182, 212, 0.3)'}`,
          color: status.includes('successfully')
            ? '#00ff88'
            : status.includes('Error') || status.includes('cancelled')
            ? '#ff4444'
            : '#00d4ff'
        }}>
          {status}
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {orderedCurrencies.map((address, index) => {
          const info = getCurrencyInfo(address);
          const isFirst = index === 0;
          const isLast = index === orderedCurrencies.length - 1;

          return (
            <div
              key={address}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '12px 16px',
                borderRadius: '10px',
                background: isFirst ? 'rgba(0, 255, 136, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                border: isFirst ? '1px solid rgba(0, 255, 136, 0.3)' : '1px solid rgba(255, 255, 255, 0.1)'
              }}
            >
              {/* Priority Number */}
              <div style={{
                width: '28px',
                height: '28px',
                borderRadius: '8px',
                background: isFirst
                  ? 'linear-gradient(135deg, #00ff88 0%, #00cc6a 100%)'
                  : 'rgba(255, 255, 255, 0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 'bold',
                fontSize: '14px',
                color: isFirst ? '#000' : '#9ca3af'
              }}>
                {index + 1}
              </div>

              {/* Currency Icon */}
              <div style={{ fontSize: '24px' }}>
                {info.icon}
              </div>

              {/* Currency Info */}
              <div style={{ flex: 1 }}>
                <div style={{
                  fontSize: '15px',
                  fontWeight: '600',
                  color: isFirst ? '#00ff88' : 'white',
                  marginBottom: '2px'
                }}>
                  {info.displayName}
                </div>
                <div style={{ fontSize: '11px', color: '#6b7280' }}>
                  {info.name}
                </div>
              </div>

              {/* Priority Label */}
              {isFirst && (
                <span style={{
                  padding: '4px 10px',
                  background: 'rgba(0, 255, 136, 0.2)',
                  borderRadius: '6px',
                  fontSize: '11px',
                  fontWeight: '600',
                  color: '#00ff88',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px'
                }}>
                  Primary
                </span>
              )}

              {/* Up/Down Buttons */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <button
                  onClick={() => moveUp(index)}
                  disabled={isFirst || isSaving}
                  style={{
                    width: '28px',
                    height: '20px',
                    borderRadius: '4px',
                    border: 'none',
                    background: isFirst || isSaving ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 212, 255, 0.1)',
                    color: isFirst || isSaving ? '#4b5563' : '#00d4ff',
                    cursor: isFirst || isSaving ? 'not-allowed' : 'pointer',
                    fontSize: '10px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    if (!isFirst && !isSaving) {
                      e.currentTarget.style.background = 'rgba(0, 212, 255, 0.2)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = isFirst || isSaving ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 212, 255, 0.1)';
                  }}
                >
                  ▲
                </button>
                <button
                  onClick={() => moveDown(index)}
                  disabled={isLast || isSaving}
                  style={{
                    width: '28px',
                    height: '20px',
                    borderRadius: '4px',
                    border: 'none',
                    background: isLast || isSaving ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 212, 255, 0.1)',
                    color: isLast || isSaving ? '#4b5563' : '#00d4ff',
                    cursor: isLast || isSaving ? 'not-allowed' : 'pointer',
                    fontSize: '10px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    if (!isLast && !isSaving) {
                      e.currentTarget.style.background = 'rgba(0, 212, 255, 0.2)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = isLast || isSaving ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 212, 255, 0.1)';
                  }}
                >
                  ▼
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Action Buttons */}
      {hasChanges && (
        <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
          <button
            onClick={saveToBlockchain}
            disabled={isSaving}
            style={{
              flex: 1,
              padding: '12px 20px',
              borderRadius: '10px',
              fontSize: '14px',
              fontWeight: '600',
              background: isSaving ? 'rgba(0, 255, 136, 0.2)' : 'linear-gradient(135deg, #00ff88 0%, #00cc6a 100%)',
              border: 'none',
              color: isSaving ? '#00ff88' : '#000',
              cursor: isSaving ? 'wait' : 'pointer',
              transition: 'all 0.2s ease'
            }}
          >
            {isSaving ? 'Saving...' : 'Save Order'}
          </button>
          <button
            onClick={resetOrder}
            disabled={isSaving}
            style={{
              padding: '12px 20px',
              borderRadius: '10px',
              fontSize: '14px',
              fontWeight: '500',
              background: 'transparent',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              color: '#9ca3af',
              cursor: isSaving ? 'not-allowed' : 'pointer',
              opacity: isSaving ? 0.5 : 1,
              transition: 'all 0.2s ease'
            }}
          >
            Reset
          </button>
        </div>
      )}

      {/* Info */}
      <div style={{
        marginTop: '16px',
        padding: '12px',
        borderRadius: '8px',
        background: 'rgba(6, 182, 212, 0.05)',
        border: '1px solid rgba(6, 182, 212, 0.2)',
        fontSize: '12px',
        color: '#9ca3af',
        lineHeight: '1.5'
      }}>
        <strong style={{ color: '#00d4ff' }}>How it works:</strong> When a payment is processed,
        the system will first attempt to use your primary currency. If you don't have
        sufficient balance, it will automatically try the next currency in your priority order.
        {hasChanges && (
          <span style={{ display: 'block', marginTop: '8px', color: '#facc15' }}>
            Click "Save Order" to update your preference on the blockchain.
          </span>
        )}
      </div>
    </div>
  );
}

// Export helper function to get the user's currency order
export function getPayerCurrencyOrder(walletAddress: string, fallbackCurrencies: string[]): string[] {
  if (typeof window === 'undefined') return fallbackCurrencies;

  const storageKey = getStorageKey(walletAddress);
  const savedOrder = localStorage.getItem(storageKey);

  if (savedOrder) {
    try {
      const parsed = JSON.parse(savedOrder);
      // Filter to only include currencies that are still active
      const validOrder = parsed.filter((addr: string) =>
        fallbackCurrencies.some(c => c.toLowerCase() === addr.toLowerCase())
      );
      // Add any new currencies that aren't in the saved order
      const newCurrencies = fallbackCurrencies.filter(addr =>
        !validOrder.some((o: string) => o.toLowerCase() === addr.toLowerCase())
      );
      return [...validOrder, ...newCurrencies];
    } catch {
      return fallbackCurrencies;
    }
  }

  return fallbackCurrencies;
}
