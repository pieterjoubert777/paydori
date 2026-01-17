'use client';

import { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import {
  MandateDetails,
  MandateStatus,
  MandateType,
  PeriodType,
  TransactionType,
  formatPeriodType,
  DIRECT_DEBIT_CONTRACTS,
} from '@/lib/web3-directdebit';
import { getPayeeByAddress, DbPayee } from '@/lib/database';

interface MandateApprovalModalProps {
  isOpen: boolean;
  onClose: () => void;
  mandate: (MandateDetails & { address: string }) | null;
  onApprove: (mandateAddress: string) => Promise<void>;
  onReject: (mandateAddress: string) => Promise<void>;
  isProcessing: boolean;
}

// Token name mapping
const TOKEN_NAMES: Record<string, string> = {
  [DIRECT_DEBIT_CONTRACTS.USDC.toLowerCase()]: 'USDC',
  [DIRECT_DEBIT_CONTRACTS.USDT.toLowerCase()]: 'USDT',
  [DIRECT_DEBIT_CONTRACTS.DAI.toLowerCase()]: 'DAI',
  [DIRECT_DEBIT_CONTRACTS.WETH.toLowerCase()]: 'ETH',
};

export default function MandateApprovalModal({
  isOpen,
  onClose,
  mandate,
  onApprove,
  onReject,
  isProcessing,
}: MandateApprovalModalProps) {
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [showRejectConfirm, setShowRejectConfirm] = useState(false);
  const [payeeInfo, setPayeeInfo] = useState<DbPayee | null>(null);

  // Load payee info when mandate changes
  useEffect(() => {
    const loadPayeeInfo = async () => {
      if (mandate?.payee) {
        const info = await getPayeeByAddress(mandate.payee);
        setPayeeInfo(info);
      }
    };
    loadPayeeInfo();
  }, [mandate?.payee]);

  if (!isOpen || !mandate) return null;

  // Helpers
  const formatFiatAmount = (amount: bigint): string => {
    return parseFloat(ethers.formatUnits(amount, 8)).toFixed(2);
  };

  const formatDate = (timestamp: bigint): string => {
    if (timestamp === 0n) return 'No end date';
    return new Date(Number(timestamp) * 1000).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const getTokenName = (address: string): string => {
    return TOKEN_NAMES[address.toLowerCase()] || `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  const getMandateTypeName = (type: MandateType): string => {
    return type === MandateType.RECURRING ? 'Recurring' : 'One-time';
  };

  const getTxTypeName = (type: TransactionType): string => {
    const names: Record<TransactionType, string> = {
      [TransactionType.TT1]: 'Standard Recurring',
      [TransactionType.TT2]: 'Recurring with Max',
      [TransactionType.TT3]: 'Variable Amount',
      [TransactionType.TT4]: 'Authenticated',
    };
    return names[type] || 'Unknown';
  };

  const handleApprove = async () => {
    if (!confirmChecked) return;
    await onApprove(mandate.address);
    setConfirmChecked(false);
  };

  const handleReject = async () => {
    await onReject(mandate.address);
    setShowRejectConfirm(false);
  };

  const handleClose = () => {
    if (isProcessing) return;
    setConfirmChecked(false);
    setShowRejectConfirm(false);
    onClose();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      {/* Backdrop */}
      <div
        onClick={handleClose}
        style={{
          position: 'absolute',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.8)',
          backdropFilter: 'blur(4px)',
        }}
      />

      {/* Modal */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: '560px',
          maxHeight: '90vh',
          overflow: 'auto',
          background: 'linear-gradient(180deg, rgba(20, 25, 40, 0.98) 0%, rgba(10, 14, 26, 0.98) 100%)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: '20px',
          boxShadow: '0 24px 48px rgba(0, 0, 0, 0.4)',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '24px 24px 20px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
          }}
        >
          <div>
            <h2 style={{ fontSize: '20px', fontWeight: '700', marginBottom: '4px' }}>
              Review Mandate Request
            </h2>
            <p style={{ fontSize: '13px', color: '#9ca3af' }}>
              Please review the details before authorizing
            </p>
          </div>
          <button
            onClick={handleClose}
            disabled={isProcessing}
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              color: '#9ca3af',
              fontSize: '18px',
              cursor: isProcessing ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            x
          </button>
        </div>

        {/* Content */}
        <div style={{ padding: '24px' }}>
          {/* Payee Info */}
          <div
            style={{
              padding: '16px',
              borderRadius: '12px',
              background: 'rgba(139, 92, 246, 0.1)',
              border: '1px solid rgba(139, 92, 246, 0.3)',
              marginBottom: '20px',
            }}
          >
            <div style={{ fontSize: '11px', color: '#9ca3af', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Payment To
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, #8b5cf6 0%, #06b6d4 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 'bold',
                  fontSize: '18px',
                }}
              >
                {payeeInfo?.payee_id ? payeeInfo?.payee_id.charAt(4) : 'B'}
              </div>
              <div>
                {payeeInfo && (
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      padding: '4px 10px',
                      background: 'rgba(0, 212, 255, 0.15)',
                      border: '1px solid rgba(0, 212, 255, 0.4)',
                      borderRadius: '8px',
                      fontSize: '13px',
                      fontWeight: '600',
                      color: '#00d4ff',
                      fontFamily: 'monospace',
                      marginBottom: '4px',
                    }}
                  >
                    {payeeInfo?.payee_id}
                  </div>
                )}
                <div style={{ fontSize: '13px', color: '#9ca3af', fontFamily: 'monospace' }}>
                  {mandate.payee.slice(0, 10)}...{mandate.payee.slice(-8)}
                </div>
              </div>
            </div>
          </div>

          {/* Amount Highlight */}
          <div
            style={{
              padding: '20px',
              borderRadius: '12px',
              background: 'rgba(0, 255, 136, 0.05)',
              border: '1px solid rgba(0, 255, 136, 0.2)',
              marginBottom: '20px',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '11px', color: '#9ca3af', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              {mandate.mandateType === MandateType.RECURRING ? 'Amount per Payment' : 'One-time Amount'}
            </div>
            <div
              style={{
                fontSize: '36px',
                fontWeight: '700',
                color: '#00ff88',
                marginBottom: '4px',
              }}
            >
              ${formatFiatAmount(mandate.collectionAmount)}
            </div>
            <div style={{ fontSize: '14px', color: '#9ca3af' }}>
              {mandate.baseCurrency} / {formatPeriodType(mandate.periodType)}
            </div>
            {mandate.maxAmount > 0n && mandate.maxAmount !== mandate.collectionAmount && (
              <div style={{ fontSize: '12px', color: '#facc15', marginTop: '8px' }}>
                Max per payment: ${formatFiatAmount(mandate.maxAmount)} {mandate.baseCurrency}
              </div>
            )}
          </div>

          {/* Details Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, 1fr)',
              gap: '12px',
              marginBottom: '20px',
            }}
          >
            <DetailCard label="Mandate Type" value={getMandateTypeName(mandate.mandateType)} />
            <DetailCard label="Transaction Type" value={getTxTypeName(mandate.txType)} />
            <DetailCard label="Start Date" value={formatDate(mandate.startDate)} />
            <DetailCard label="End Date" value={formatDate(mandate.endDate)} />
            <DetailCard label="Payment Day" value={mandate.paymentDay > 0 ? `Day ${mandate.paymentDay}` : 'Variable'} />
            <DetailCard label="Frequency" value={`Every ${mandate.periodUnit} ${formatPeriodType(mandate.periodType).toLowerCase()}`} />
          </div>

          {/* Payment Currencies */}
          <div
            style={{
              padding: '16px',
              borderRadius: '12px',
              background: 'rgba(255, 255, 255, 0.02)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              marginBottom: '20px',
            }}
          >
            <div style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '10px' }}>
              Accepted Payment Tokens
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {mandate.allowedCurrencies.map((currency) => (
                <span
                  key={currency}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '8px',
                    background: 'rgba(6, 182, 212, 0.1)',
                    border: '1px solid rgba(6, 182, 212, 0.3)',
                    fontSize: '13px',
                    fontWeight: '500',
                    color: '#06b6d4',
                  }}
                >
                  {getTokenName(currency)}
                </span>
              ))}
            </div>
          </div>

          {/* Reference & Contract */}
          <div
            style={{
              padding: '16px',
              borderRadius: '12px',
              background: 'rgba(255, 255, 255, 0.02)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              marginBottom: '24px',
            }}
          >
            <div style={{ marginBottom: '12px' }}>
              <div style={{ fontSize: '11px', color: '#6b7280', marginBottom: '4px' }}>Mandate Reference</div>
              <div style={{ fontSize: '13px', fontFamily: 'monospace', color: '#9ca3af', wordBreak: 'break-all' }}>
                {mandate.mandateReference}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '11px', color: '#6b7280', marginBottom: '4px' }}>Smart Contract</div>
              <div style={{ fontSize: '12px', fontFamily: 'monospace', color: '#6b7280', wordBreak: 'break-all' }}>
                {mandate.address}
              </div>
            </div>
          </div>

          {/* Warning Box */}
          <div
            style={{
              padding: '16px',
              borderRadius: '12px',
              background: 'rgba(250, 204, 21, 0.1)',
              border: '1px solid rgba(250, 204, 21, 0.3)',
              marginBottom: '20px',
            }}
          >
            <div style={{ display: 'flex', gap: '12px' }}>
              <span style={{ fontSize: '20px' }}>!</span>
              <div>
                <div style={{ fontSize: '13px', fontWeight: '600', color: '#facc15', marginBottom: '6px' }}>
                  What approving means
                </div>
                <ul style={{ fontSize: '12px', color: '#d4d4d4', margin: 0, paddingLeft: '16px', lineHeight: '1.6' }}>
                  <li>You authorize {payeeInfo?.payee_id || 'this business'} to debit your wallet</li>
                  <li>Payments will be automatically collected on schedule</li>
                  <li>You can suspend or cancel this mandate at any time</li>
                  <li>You must have sufficient token balance for payments</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Confirmation Checkbox */}
          {!showRejectConfirm && (
            <label
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '12px',
                padding: '16px',
                borderRadius: '12px',
                background: confirmChecked ? 'rgba(0, 255, 136, 0.05)' : 'rgba(255, 255, 255, 0.02)',
                border: confirmChecked ? '1px solid rgba(0, 255, 136, 0.3)' : '1px solid rgba(255, 255, 255, 0.1)',
                cursor: 'pointer',
                marginBottom: '20px',
                transition: 'all 0.2s ease',
              }}
            >
              <input
                type="checkbox"
                checked={confirmChecked}
                onChange={(e) => setConfirmChecked(e.target.checked)}
                style={{
                  width: '20px',
                  height: '20px',
                  marginTop: '2px',
                  accentColor: '#00ff88',
                }}
              />
              <span style={{ fontSize: '13px', color: '#d4d4d4', lineHeight: '1.5' }}>
                I understand that by approving this mandate, I authorize the payee to automatically
                debit my wallet according to the schedule above. I can cancel at any time.
              </span>
            </label>
          )}

          {/* Reject Confirmation */}
          {showRejectConfirm && (
            <div
              style={{
                padding: '16px',
                borderRadius: '12px',
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                marginBottom: '20px',
              }}
            >
              <div style={{ fontSize: '14px', fontWeight: '600', color: '#ff4444', marginBottom: '8px' }}>
                Confirm Rejection
              </div>
              <p style={{ fontSize: '13px', color: '#fca5a5', marginBottom: '16px' }}>
                Are you sure you want to reject this mandate? This action cannot be undone.
                The payee will need to create a new mandate request.
              </p>
              <div style={{ display: 'flex', gap: '12px' }}>
                <button
                  onClick={handleReject}
                  disabled={isProcessing}
                  style={{
                    flex: 1,
                    padding: '12px',
                    borderRadius: '10px',
                    fontSize: '14px',
                    fontWeight: '600',
                    background: '#ff4444',
                    border: 'none',
                    color: 'white',
                    cursor: isProcessing ? 'wait' : 'pointer',
                    opacity: isProcessing ? 0.7 : 1,
                  }}
                >
                  {isProcessing ? 'Rejecting...' : 'Yes, Reject Mandate'}
                </button>
                <button
                  onClick={() => setShowRejectConfirm(false)}
                  disabled={isProcessing}
                  style={{
                    padding: '12px 24px',
                    borderRadius: '10px',
                    fontSize: '14px',
                    fontWeight: '500',
                    background: 'transparent',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    color: '#9ca3af',
                    cursor: isProcessing ? 'not-allowed' : 'pointer',
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          {!showRejectConfirm && (
            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                onClick={handleApprove}
                disabled={!confirmChecked || isProcessing}
                style={{
                  flex: 1,
                  padding: '14px 24px',
                  borderRadius: '12px',
                  fontSize: '15px',
                  fontWeight: '600',
                  background: !confirmChecked || isProcessing
                    ? 'rgba(0, 255, 136, 0.2)'
                    : 'linear-gradient(135deg, #00ff88 0%, #00cc6a 100%)',
                  border: 'none',
                  color: !confirmChecked || isProcessing ? '#00ff88' : '#000',
                  cursor: !confirmChecked || isProcessing ? 'not-allowed' : 'pointer',
                  transition: 'all 0.2s ease',
                }}
              >
                {isProcessing ? 'Approving...' : 'Approve Mandate'}
              </button>
              <button
                onClick={() => setShowRejectConfirm(true)}
                disabled={isProcessing}
                style={{
                  padding: '14px 24px',
                  borderRadius: '12px',
                  fontSize: '15px',
                  fontWeight: '600',
                  background: 'transparent',
                  border: '1px solid rgba(239, 68, 68, 0.5)',
                  color: '#ef4444',
                  cursor: isProcessing ? 'not-allowed' : 'pointer',
                  opacity: isProcessing ? 0.5 : 1,
                  transition: 'all 0.2s ease',
                }}
              >
                Reject
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Helper component for detail cards
function DetailCard({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        padding: '12px',
        borderRadius: '10px',
        background: 'rgba(255, 255, 255, 0.02)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
      }}
    >
      <div style={{ fontSize: '11px', color: '#6b7280', marginBottom: '4px' }}>{label}</div>
      <div style={{ fontSize: '13px', color: '#d4d4d4', fontWeight: '500' }}>{value}</div>
    </div>
  );
}
