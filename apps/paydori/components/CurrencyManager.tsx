'use client';

import { useState, useEffect, useRef } from 'react';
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
const SUPPORTED_CURRENCIES = [
  {
    name: 'Ethereum',
    symbol: 'WETH',
    address: '0x4200000000000000000000000000000000000006',
    icon: '⟠',
    displayName: 'ETH'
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

  // For payer ordering
  const [orderedCurrencies, setOrderedCurrencies] = useState<string[]>([]);
  const [hasOrderChanges, setHasOrderChanges] = useState(false);

  // Drag and drop state
  const [draggedItem, setDraggedItem] = useState<string | null>(null);
  const [draggedFromAvailable, setDraggedFromAvailable] = useState(false);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);

  const title = userType === 'payee' ? 'Accepted Currencies' : 'Payment Currencies & Priority';

  // Initialize ordered currencies from blockchain data
  useEffect(() => {
    if (userType === 'payer') {
      setOrderedCurrencies([...currentCurrencies]);
      setHasOrderChanges(false);
    }
  }, [currentCurrencies, userType]);

  const getCurrencyInfo = (address: string) => {
    return SUPPORTED_CURRENCIES.find(c => c.address.toLowerCase() === address.toLowerCase()) || {
      name: 'Unknown',
      symbol: '???',
      address,
      icon: '?',
      displayName: address.slice(0, 8)
    };
  };

  const arraysEqual = (a: string[], b: string[]) => {
    if (a.length !== b.length) return false;
    return a.every((val, i) => val.toLowerCase() === b[i].toLowerCase());
  };

  // Drag handlers for reordering
  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, address: string, fromAvailable: boolean = false) => {
    setDraggedItem(address);
    setDraggedFromAvailable(fromAvailable);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', address);
    if (e.currentTarget) {
      e.dataTransfer.setDragImage(e.currentTarget, 50, 25);
    }
  };

  const handleDragEnd = () => {
    setDraggedItem(null);
    setDraggedFromAvailable(false);
    setDropTargetIndex(null);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    setDropTargetIndex(index);
  };

  const handleDragLeave = () => {
    setDropTargetIndex(null);
  };

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    e.stopPropagation();
    const draggedAddress = e.dataTransfer.getData('text/plain');

    if (!draggedAddress) return;

    if (draggedFromAvailable) {
      // Adding new currency at specific position
      const newOrder = [...orderedCurrencies];
      newOrder.splice(targetIndex, 0, draggedAddress);
      setOrderedCurrencies(newOrder);
      setHasOrderChanges(true);
    } else {
      // Reordering existing currency
      const currentIndex = orderedCurrencies.findIndex(
        addr => addr.toLowerCase() === draggedAddress.toLowerCase()
      );

      if (currentIndex === -1 || currentIndex === targetIndex) return;

      const newOrder = [...orderedCurrencies];
      newOrder.splice(currentIndex, 1);
      newOrder.splice(targetIndex > currentIndex ? targetIndex - 1 : targetIndex, 0, draggedAddress);
      setOrderedCurrencies(newOrder);
      setHasOrderChanges(!arraysEqual(newOrder, currentCurrencies));
    }

    setDraggedItem(null);
    setDraggedFromAvailable(false);
    setDropTargetIndex(null);
  };

  // Handle drop at the end of the list
  const handleDropAtEnd = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const draggedAddress = e.dataTransfer.getData('text/plain');

    if (!draggedAddress) return;

    if (draggedFromAvailable) {
      const newOrder = [...orderedCurrencies, draggedAddress];
      setOrderedCurrencies(newOrder);
      setHasOrderChanges(true);
    } else {
      const currentIndex = orderedCurrencies.findIndex(
        addr => addr.toLowerCase() === draggedAddress.toLowerCase()
      );

      if (currentIndex === -1 || currentIndex === orderedCurrencies.length - 1) return;

      const newOrder = [...orderedCurrencies];
      newOrder.splice(currentIndex, 1);
      newOrder.push(draggedAddress);
      setOrderedCurrencies(newOrder);
      setHasOrderChanges(!arraysEqual(newOrder, currentCurrencies));
    }

    setDraggedItem(null);
    setDraggedFromAvailable(false);
    setDropTargetIndex(null);
  };

  const moveUp = (index: number) => {
    if (index === 0 || isLoading) return;
    const newOrder = [...orderedCurrencies];
    [newOrder[index - 1], newOrder[index]] = [newOrder[index], newOrder[index - 1]];
    setOrderedCurrencies(newOrder);
    setHasOrderChanges(!arraysEqual(newOrder, currentCurrencies));
  };

  const moveDown = (index: number) => {
    if (index === orderedCurrencies.length - 1 || isLoading) return;
    const newOrder = [...orderedCurrencies];
    [newOrder[index], newOrder[index + 1]] = [newOrder[index + 1], newOrder[index]];
    setOrderedCurrencies(newOrder);
    setHasOrderChanges(!arraysEqual(newOrder, currentCurrencies));
  };

  const saveOrder = async () => {
    if (!hasOrderChanges || isLoading) return;

    setIsLoading(true);
    setStatus('⏳ Saving changes...');

    try {
      const signer = await provider.getSigner();
      const registry = new Contract(registryAddress, registryABI, signer);

      const tx = await registry.updatePreferredCurrencies(orderedCurrencies);

      setStatus('⏳ Waiting for confirmation...');
      await tx.wait();

      setStatus('✅ Changes saved!');
      setHasOrderChanges(false);

      setIsRefreshing(true);
      setTimeout(async () => {
        try { await onUpdate(); } catch (err) { console.error(err); }
        setIsRefreshing(false);
        setStatus('');
      }, 3000);
    } catch (error: any) {
      console.error('Error saving:', error);
      if (error.message?.includes('user rejected') || error.code === 'ACTION_REJECTED') {
        setStatus('❌ Transaction cancelled');
      } else {
        setStatus(`❌ Failed: ${error.shortMessage || error.message}`);
      }
      setTimeout(() => setStatus(''), 5000);
    } finally {
      setIsLoading(false);
    }
  };

  const resetOrder = () => {
    setOrderedCurrencies([...currentCurrencies]);
    setHasOrderChanges(false);
  };

  const handleAddCurrency = async (currencyAddress: string, currencyName: string) => {
    setIsLoading(true);
    setStatus(`⏳ Adding ${currencyName}...`);

    try {
      const signer = await provider.getSigner();
      const registry = new Contract(registryAddress, registryABI, signer);

      let tx;
      if (userType === 'payee') {
        tx = await registry.addAcceptedCurrency(currencyAddress);
      } else {
        const newCurrencies = [...orderedCurrencies, currencyAddress];
        tx = await registry.updatePreferredCurrencies(newCurrencies);
      }

      setStatus(`⏳ Waiting for confirmation...`);
      const receipt = await tx.wait();

      if (receipt.status === 0) {
        throw new Error('Transaction failed on-chain');
      }

      setStatus(`✅ ${currencyName} added!`);

      setIsRefreshing(true);
      setTimeout(async () => {
        try { await onUpdate(); } catch (err) { console.error(err); }
      }, 2000);
      setTimeout(async () => {
        try { await onUpdate(); } catch (err) { console.error(err); }
        setIsRefreshing(false);
        setStatus('');
      }, 4000);
    } catch (error: any) {
      console.error('Error adding currency:', error);
      if (error.message?.includes('user rejected') || error.code === 'ACTION_REJECTED') {
        setStatus('❌ Transaction cancelled');
      } else if (error.message?.includes('Already accepted') || error.message?.includes('Already preferred')) {
        setStatus(`ℹ️ ${currencyName} is already added`);
      } else {
        setStatus(`❌ Failed to add: ${error.shortMessage || error.message}`);
      }
      setTimeout(() => setStatus(''), 8000);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemoveCurrency = async (currencyAddress: string, currencyName: string) => {
    if (!confirm(`Remove ${currencyName}?`)) return;

    setIsLoading(true);
    setStatus(`⏳ Removing ${currencyName}...`);

    try {
      const signer = await provider.getSigner();
      const registry = new Contract(registryAddress, registryABI, signer);

      let tx;
      if (userType === 'payee') {
        tx = await registry.removeAcceptedCurrency(currencyAddress);
      } else {
        const newCurrencies = orderedCurrencies.filter(
          curr => curr.toLowerCase() !== currencyAddress.toLowerCase()
        );
        tx = await registry.updatePreferredCurrencies(newCurrencies);
      }

      setStatus(`⏳ Waiting for confirmation...`);
      await tx.wait();

      setStatus(`✅ ${currencyName} removed!`);

      setIsRefreshing(true);
      setTimeout(async () => {
        try { await onUpdate(); } catch (err) { console.error(err); }
      }, 2000);
      setTimeout(async () => {
        try { await onUpdate(); } catch (err) { console.error(err); }
        setIsRefreshing(false);
        setStatus('');
      }, 4000);
    } catch (error: any) {
      console.error('Error removing:', error);
      if (error.message?.includes('user rejected') || error.code === 'ACTION_REJECTED') {
        setStatus('❌ Transaction cancelled');
      } else {
        setStatus(`❌ Failed to remove: ${error.shortMessage || error.message}`);
      }
      setTimeout(() => setStatus(''), 5000);
    } finally {
      setIsLoading(false);
    }
  };

  const isCurrencyActive = (address: string) => {
    return currentCurrencies.some(curr => curr.toLowerCase() === address.toLowerCase());
  };

  // For payer, check against orderedCurrencies (which may have unsaved additions)
  const isCurrencyInOrder = (address: string) => {
    return orderedCurrencies.some(curr => curr.toLowerCase() === address.toLowerCase());
  };

  const activeCurrencies = SUPPORTED_CURRENCIES.filter(c => isCurrencyActive(c.address));
  const availableCurrencies = userType === 'payer'
    ? SUPPORTED_CURRENCIES.filter(c => !isCurrencyInOrder(c.address))
    : SUPPORTED_CURRENCIES.filter(c => !isCurrencyActive(c.address));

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
          Updating...
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
        <h3 style={{ fontSize: '18px', fontWeight: '600' }}>{title}</h3>
        {userType === 'payer' && hasOrderChanges && (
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
      <p style={{ fontSize: '13px', color: '#9ca3af', marginBottom: '20px', lineHeight: '1.5' }}>
        {userType === 'payee'
          ? 'Select which currencies you accept for payments from customers.'
          : 'Drag currencies to reorder priority. Drag from "Available" to add at a specific position.'}
      </p>

      {/* Status Message */}
      {status && (
        <div style={{
          marginBottom: '16px',
          padding: '12px',
          borderRadius: '8px',
          fontSize: '13px',
          background: status.includes('✅') ? 'rgba(0, 255, 136, 0.1)'
            : status.includes('❌') ? 'rgba(255, 68, 68, 0.1)'
            : 'rgba(6, 182, 212, 0.1)',
          border: `1px solid ${status.includes('✅') ? 'rgba(0, 255, 136, 0.3)'
            : status.includes('❌') ? 'rgba(255, 68, 68, 0.3)'
            : 'rgba(6, 182, 212, 0.3)'}`,
          color: status.includes('✅') ? '#00ff88' : status.includes('❌') ? '#ff4444' : '#00d4ff'
        }}>
          {status}
        </div>
      )}

      {/* Empty State */}
      {currentCurrencies.length === 0 && orderedCurrencies.length === 0 && (
        <div style={{
          textAlign: 'center',
          padding: '24px 16px',
          marginBottom: '24px',
          borderRadius: '12px',
          background: 'rgba(255, 136, 0, 0.05)',
          border: '1px dashed rgba(255, 136, 0, 0.3)'
        }}>
          <div style={{ fontSize: '48px', marginBottom: '12px' }}>⚠️</div>
          <p style={{ color: '#ff8800', fontWeight: '600', marginBottom: '8px' }}>No currencies selected</p>
          <p style={{ fontSize: '13px', color: '#9ca3af' }}>
            {userType === 'payer' ? 'Drag a currency from below or click to add.' : 'Add at least one currency below.'}
          </p>
        </div>
      )}

      {/* PAYER VIEW: Vertical list with drag-and-drop */}
      {userType === 'payer' && (
        <div style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#00ff88' }} />
            <h4 style={{ fontSize: '14px', fontWeight: '600', color: '#00ff88', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Active ({orderedCurrencies.length})
            </h4>
          </div>

          {/* Drop zone for empty list */}
          {orderedCurrencies.length === 0 && (
            <div
              onDragOver={(e) => { e.preventDefault(); setDropTargetIndex(0); }}
              onDragLeave={() => setDropTargetIndex(null)}
              onDrop={(e) => handleDrop(e, 0)}
              style={{
                padding: '32px',
                borderRadius: '10px',
                border: `2px dashed ${dropTargetIndex === 0 ? '#00ff88' : 'rgba(255, 255, 255, 0.2)'}`,
                background: dropTargetIndex === 0 ? 'rgba(0, 255, 136, 0.1)' : 'transparent',
                textAlign: 'center',
                color: '#6b7280',
                fontSize: '13px',
                transition: 'all 0.2s ease'
              }}
            >
              Drag a currency here to add it
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {orderedCurrencies.map((address, index) => {
              const info = getCurrencyInfo(address);
              const isFirst = index === 0;
              const isLast = index === orderedCurrencies.length - 1;
              const isDragging = draggedItem?.toLowerCase() === address.toLowerCase();
              const isDropTarget = dropTargetIndex === index;

              return (
                <div key={address}>
                  {/* Drop indicator above */}
                  {isDropTarget && !isDragging && (
                    <div style={{
                      height: '4px',
                      background: 'linear-gradient(90deg, #00ff88, #00d4ff)',
                      borderRadius: '2px',
                      marginBottom: '4px',
                      animation: 'pulse 1s infinite'
                    }} />
                  )}

                  <div
                    draggable={!isLoading}
                    onDragStart={(e) => handleDragStart(e, address, false)}
                    onDragEnd={handleDragEnd}
                    onDragOver={(e) => handleDragOver(e, index)}
                    onDragLeave={handleDragLeave}
                    onDrop={(e) => handleDrop(e, index)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      padding: '12px 16px',
                      borderRadius: '10px',
                      background: isFirst ? 'rgba(0, 255, 136, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                      border: isFirst ? '2px solid rgba(0, 255, 136, 0.4)' : '1px solid rgba(255, 255, 255, 0.1)',
                      cursor: isLoading ? 'not-allowed' : 'grab',
                      opacity: isDragging ? 0.5 : 1,
                      transition: 'all 0.2s ease'
                    }}
                  >
                    {/* Drag Handle */}
                    <div style={{ color: '#6b7280', fontSize: '14px', cursor: 'grab' }}>⋮⋮</div>

                    {/* Priority Number */}
                    <div style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '8px',
                      background: isFirst ? 'linear-gradient(135deg, #00ff88 0%, #00cc6a 100%)' : 'rgba(255, 255, 255, 0.1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 'bold',
                      fontSize: '14px',
                      color: isFirst ? '#000' : '#9ca3af',
                      flexShrink: 0
                    }}>
                      {index + 1}
                    </div>

                    {/* Currency Icon */}
                    <div style={{ fontSize: '24px', flexShrink: 0 }}>{info.icon}</div>

                    {/* Currency Info */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '15px', fontWeight: '600', color: isFirst ? '#00ff88' : 'white' }}>
                        {info.displayName}
                      </div>
                      <div style={{ fontSize: '11px', color: '#6b7280' }}>{info.name}</div>
                    </div>

                    {/* Primary Label */}
                    {isFirst && (
                      <span style={{
                        padding: '4px 10px',
                        background: 'rgba(0, 255, 136, 0.2)',
                        borderRadius: '6px',
                        fontSize: '10px',
                        fontWeight: '600',
                        color: '#00ff88',
                        textTransform: 'uppercase',
                        flexShrink: 0
                      }}>
                        Primary
                      </span>
                    )}

                    {/* Up/Down Buttons */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', flexShrink: 0 }}>
                      <button
                        onClick={() => moveUp(index)}
                        disabled={isFirst || isLoading}
                        style={{
                          width: '24px',
                          height: '18px',
                          borderRadius: '4px',
                          border: 'none',
                          background: isFirst || isLoading ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 212, 255, 0.15)',
                          color: isFirst || isLoading ? '#4b5563' : '#00d4ff',
                          cursor: isFirst || isLoading ? 'not-allowed' : 'pointer',
                          fontSize: '10px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        ▲
                      </button>
                      <button
                        onClick={() => moveDown(index)}
                        disabled={isLast || isLoading}
                        style={{
                          width: '24px',
                          height: '18px',
                          borderRadius: '4px',
                          border: 'none',
                          background: isLast || isLoading ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 212, 255, 0.15)',
                          color: isLast || isLoading ? '#4b5563' : '#00d4ff',
                          cursor: isLast || isLoading ? 'not-allowed' : 'pointer',
                          fontSize: '10px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        ▼
                      </button>
                    </div>

                    {/* Remove Button */}
                    <button
                      onClick={() => handleRemoveCurrency(address, info.displayName)}
                      disabled={isLoading}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: '500',
                        background: 'rgba(255, 68, 68, 0.1)',
                        border: '1px solid rgba(255, 68, 68, 0.3)',
                        color: '#ff4444',
                        cursor: isLoading ? 'not-allowed' : 'pointer',
                        opacity: isLoading ? 0.5 : 1,
                        flexShrink: 0
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}

            {/* Drop zone at the end */}
            {orderedCurrencies.length > 0 && draggedItem && (
              <div
                onDragOver={(e) => { e.preventDefault(); setDropTargetIndex(orderedCurrencies.length); }}
                onDragLeave={() => setDropTargetIndex(null)}
                onDrop={handleDropAtEnd}
                style={{
                  padding: '16px',
                  borderRadius: '10px',
                  border: `2px dashed ${dropTargetIndex === orderedCurrencies.length ? '#00ff88' : 'rgba(255, 255, 255, 0.2)'}`,
                  background: dropTargetIndex === orderedCurrencies.length ? 'rgba(0, 255, 136, 0.1)' : 'transparent',
                  textAlign: 'center',
                  color: '#6b7280',
                  fontSize: '12px',
                  marginTop: '4px',
                  transition: 'all 0.2s ease'
                }}
              >
                Drop here to add at end
              </div>
            )}
          </div>

          {/* Save/Reset Buttons */}
          {hasOrderChanges && (
            <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
              <button
                onClick={saveOrder}
                disabled={isLoading}
                style={{
                  flex: 1,
                  padding: '12px 20px',
                  borderRadius: '10px',
                  fontSize: '14px',
                  fontWeight: '600',
                  background: isLoading ? 'rgba(0, 255, 136, 0.2)' : 'linear-gradient(135deg, #00ff88 0%, #00cc6a 100%)',
                  border: 'none',
                  color: isLoading ? '#00ff88' : '#000',
                  cursor: isLoading ? 'wait' : 'pointer'
                }}
              >
                {isLoading ? 'Saving...' : 'Save Changes'}
              </button>
              <button
                onClick={resetOrder}
                disabled={isLoading}
                style={{
                  padding: '12px 20px',
                  borderRadius: '10px',
                  fontSize: '14px',
                  fontWeight: '500',
                  background: 'transparent',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  color: '#9ca3af',
                  cursor: isLoading ? 'not-allowed' : 'pointer',
                  opacity: isLoading ? 0.5 : 1
                }}
              >
                Reset
              </button>
            </div>
          )}

          {/* Info box */}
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
            <strong style={{ color: '#00d4ff' }}>How priority works:</strong> Payments are attempted using your primary currency first, then fallback to the next in order.
          </div>
        </div>
      )}

      {/* PAYEE VIEW: Grid layout */}
      {userType === 'payee' && activeCurrencies.length > 0 && (
        <div style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#00ff88' }} />
            <h4 style={{ fontSize: '14px', fontWeight: '600', color: '#00ff88', textTransform: 'uppercase' }}>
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
                  background: 'rgba(0, 255, 136, 0.08)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                  <div style={{ fontSize: '24px' }}>{currency.icon}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#00ff88' }}>{currency.displayName}</div>
                    <div style={{ fontSize: '10px', color: '#9ca3af' }}>{currency.name}</div>
                  </div>
                  <div style={{ fontSize: '20px', color: '#00ff88' }}>✓</div>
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
                    opacity: isLoading ? 0.5 : 1
                  }}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Available Currencies */}
      {availableCurrencies.length > 0 && (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#9ca3af' }} />
            <h4 style={{ fontSize: '14px', fontWeight: '600', color: '#9ca3af', textTransform: 'uppercase' }}>
              Available ({availableCurrencies.length})
            </h4>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
            {availableCurrencies.map((currency) => {
              const isDragging = draggedItem?.toLowerCase() === currency.address.toLowerCase();
              const canDrag = userType === 'payer' && !isLoading;

              return (
                <div
                  key={currency.address}
                  draggable={canDrag ? "true" : "false"}
                  onDragStart={(e) => {
                    if (canDrag) {
                      handleDragStart(e, currency.address, true);
                    }
                  }}
                  onDragEnd={handleDragEnd}
                  onClick={() => {
                    if (userType === 'payee' || !canDrag) {
                      handleAddCurrency(currency.address, currency.displayName);
                    }
                  }}
                  className="glass-card"
                  style={{
                    padding: '16px',
                    borderRadius: '12px',
                    border: canDrag ? '2px dashed rgba(0, 212, 255, 0.4)' : '1px solid rgba(255, 255, 255, 0.1)',
                    background: 'rgba(19, 24, 35, 0.6)',
                    opacity: isLoading ? 0.6 : isDragging ? 0.5 : 1,
                    cursor: canDrag ? 'grab' : isLoading ? 'not-allowed' : 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseEnter={(e) => {
                    if (canDrag) {
                      e.currentTarget.style.borderColor = 'rgba(0, 212, 255, 0.7)';
                      e.currentTarget.style.background = 'rgba(0, 212, 255, 0.05)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (canDrag) {
                      e.currentTarget.style.borderColor = 'rgba(0, 212, 255, 0.4)';
                      e.currentTarget.style.background = 'rgba(19, 24, 35, 0.6)';
                    }
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', pointerEvents: 'none' }}>
                    {userType === 'payer' && (
                      <div style={{
                        color: '#00d4ff',
                        fontSize: '18px',
                        opacity: 0.7
                      }}>⋮⋮</div>
                    )}
                    <div style={{ fontSize: '28px' }}>{currency.icon}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '16px', fontWeight: 'bold', color: 'white' }}>{currency.displayName}</div>
                      <div style={{ fontSize: '11px', color: '#9ca3af' }}>{currency.name}</div>
                    </div>
                    {userType === 'payer' && (
                      <div style={{
                        padding: '4px 8px',
                        background: 'rgba(0, 212, 255, 0.15)',
                        borderRadius: '6px',
                        fontSize: '10px',
                        color: '#00d4ff',
                        fontWeight: '500'
                      }}>
                        DRAG
                      </div>
                    )}
                  </div>
                  {userType === 'payee' && (
                    <button
                      onClick={() => handleAddCurrency(currency.address, currency.displayName)}
                      disabled={isLoading}
                      style={{
                        width: '100%',
                        padding: '8px',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontWeight: '500',
                        marginTop: '12px',
                        background: 'rgba(0, 212, 255, 0.1)',
                        border: '1px solid rgba(0, 212, 255, 0.3)',
                        color: '#00d4ff',
                        cursor: isLoading ? 'not-allowed' : 'pointer',
                        opacity: isLoading ? 0.5 : 1
                      }}
                    >
                      + Add Currency
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
