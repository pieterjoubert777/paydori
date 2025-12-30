# Phase 2: Mandate Management (Weeks 3-4)

## Overview

Phase 2 implements the mandate lifecycle: creation by payees, authorization by payers, amendments, suspension, and cancellation. Includes version tracking for audit purposes.

---

## Goals

- Deploy MandateRegistry contract
- Build mandate creation UI for payees
- Build mandate authorization flow for payers
- Implement amendment functionality with re-auth rules
- Create mandate dashboards for both payers and payees

---

## Mandate Lifecycle

```
                    ┌─────────────┐
                    │   CREATED   │
                    └──────┬──────┘
                           │ (payee creates)
                           ▼
                    ┌─────────────┐
                    │   PENDING   │ ◄──────────────────┐
                    └──────┬──────┘                    │
                           │ (payer authorizes)        │
                           ▼                           │
                    ┌─────────────┐                    │
              ┌────►│   ACTIVE    │◄────┐              │
              │     └──────┬──────┘     │              │
              │            │            │              │
              │  (suspend) │            │ (reactivate) │
              │            ▼            │              │
              │     ┌─────────────┐     │              │
              │     │  SUSPENDED  │─────┘              │
              │     └──────┬──────┘                    │
              │            │                           │
              │            │ (amendment requires       │
              │            │  re-auth → PENDING)       │
              │            └───────────────────────────┘
              │
              │  (cancel from any state)
              ▼
       ┌─────────────┐
       │  CANCELLED  │
       └─────────────┘
```

---

## Re-Authorization Rules

| Amendment | Requires Re-auth | Reason |
|-----------|------------------|--------|
| maxAmount increase | ✅ Yes | Higher risk for payer |
| Adding currencies | ✅ Yes | New payment methods |
| maxAmount decrease | ❌ No | Lower risk |
| collectionAmount change | ❌ No | Within existing max |
| endDate change | ❌ No | Administrative |
| paymentDay change | ❌ No | Schedule adjustment |
| periodUnit/Type change | ❌ No | Schedule adjustment |

---

## Task 2.1: Deploy MandateRegistry Contract

### Description
Deploy the MandateRegistry contract with full lifecycle support.

### Contract: MandateRegistry.sol

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "./interfaces/IPayerRegistry.sol";
import "./interfaces/IPayeeRegistry.sol";

contract MandateRegistry is ReentrancyGuard {
    
    // Dependencies
    IPayerRegistry public payerRegistry;
    IPayeeRegistry public payeeRegistry;
    
    // Enums
    enum MandateType { RECURRING, ONCE_OFF }
    enum MandateStatus { PENDING, ACTIVE, SUSPENDED, CANCELLED }
    enum PeriodType { DAY, WEEK, MONTH, YEAR }
    
    // Structs
    struct Mandate {
        bytes32 mandateId;
        address payer;
        address payee;
        
        uint256 startDate;
        uint256 endDate;
        
        MandateType mandateType;
        
        uint256 collectionAmount;      // In base currency (8 decimals)
        uint256 maxAmount;             // In base currency (8 decimals)
        string baseCurrency;           // e.g., "USD", "ZAR"
        
        address[] allowedCurrencies;
        
        // Recurring params
        uint8 paymentDay;
        uint8 periodUnit;
        PeriodType periodType;
        uint256 firstPaymentDate;
        uint256 firstPaymentAmount;
        
        // Once-off params
        uint256 onceOffPaymentDate;
        
        MandateStatus status;
        
        uint256 version;
        uint256 createdAt;
        uint256 updatedAt;
        address authorizedBy;
        uint256 authorizedAt;
    }
    
    struct MandateVersion {
        uint256 version;
        uint256 effectiveFrom;
        uint256 maxAmount;
        uint256 collectionAmount;
        address[] allowedCurrencies;
        uint8 paymentDay;
        uint8 periodUnit;
        PeriodType periodType;
        uint256 endDate;
        string amendmentReason;
        address amendedBy;
    }
    
    // Storage
    mapping(bytes32 => Mandate) public mandates;
    mapping(bytes32 => MandateVersion[]) public mandateHistory;
    mapping(address => bytes32[]) public payerMandates;
    mapping(address => bytes32[]) public payeeMandates;
    mapping(bytes32 => mapping(address => bool)) public mandateAllowsCurrency;
    
    bytes32[] public allMandates;
    
    // Events
    event MandateCreated(
        bytes32 indexed mandateId,
        address indexed payer,
        address indexed payee,
        MandateType mandateType
    );
    event MandateAuthorized(bytes32 indexed mandateId, address indexed payer);
    event MandateAmended(
        bytes32 indexed mandateId,
        uint256 newVersion,
        bool requiresReauth,
        string reason
    );
    event MandateSuspended(bytes32 indexed mandateId, address suspendedBy);
    event MandateReactivated(bytes32 indexed mandateId, address reactivatedBy);
    event MandateCancelled(bytes32 indexed mandateId, address cancelledBy);
    
    constructor(address _payerRegistry, address _payeeRegistry) {
        payerRegistry = IPayerRegistry(_payerRegistry);
        payeeRegistry = IPayeeRegistry(_payeeRegistry);
    }
    
    // Create mandate (called by payee)
    function createMandate(
        address payer,
        MandateType mandateType,
        uint256 collectionAmount,
        uint256 maxAmount,
        string calldata baseCurrency,
        address[] calldata allowedCurrencies,
        uint256 startDate,
        uint256 endDate,
        uint8 paymentDay,
        uint8 periodUnit,
        PeriodType periodType,
        uint256 firstPaymentDate,
        uint256 firstPaymentAmount,
        uint256 onceOffPaymentDate
    ) external returns (bytes32 mandateId) {
        // Validations
        require(payeeRegistry.isRegisteredPayee(msg.sender), "Payee not registered");
        require(payerRegistry.isRegisteredPayer(payer), "Payer not registered");
        require(maxAmount >= collectionAmount, "Max < collection amount");
        require(allowedCurrencies.length > 0, "No currencies specified");
        require(startDate > block.timestamp, "Start date must be future");
        require(endDate > startDate, "End date must be after start");
        
        // Validate currencies
        for (uint i = 0; i < allowedCurrencies.length; i++) {
            require(
                payeeRegistry.acceptsCurrency(msg.sender, allowedCurrencies[i]),
                "Currency not accepted by payee"
            );
        }
        
        // Validate type-specific params
        if (mandateType == MandateType.RECURRING) {
            require(paymentDay >= 1 && paymentDay <= 31, "Invalid payment day");
            require(periodUnit >= 1, "Period unit must be >= 1");
        } else {
            require(onceOffPaymentDate >= startDate, "Payment date before start");
            require(onceOffPaymentDate <= endDate, "Payment date after end");
        }
        
        // Generate ID
        mandateId = keccak256(abi.encodePacked(
            payer,
            msg.sender,
            block.timestamp,
            block.number
        ));
        
        // Create mandate
        Mandate storage m = mandates[mandateId];
        m.mandateId = mandateId;
        m.payer = payer;
        m.payee = msg.sender;
        m.startDate = startDate;
        m.endDate = endDate;
        m.mandateType = mandateType;
        m.collectionAmount = collectionAmount;
        m.maxAmount = maxAmount;
        m.baseCurrency = baseCurrency;
        m.allowedCurrencies = allowedCurrencies;
        m.paymentDay = paymentDay;
        m.periodUnit = periodUnit;
        m.periodType = periodType;
        m.firstPaymentDate = firstPaymentDate;
        m.firstPaymentAmount = firstPaymentAmount;
        m.onceOffPaymentDate = onceOffPaymentDate;
        m.status = MandateStatus.PENDING;
        m.version = 1;
        m.createdAt = block.timestamp;
        m.updatedAt = block.timestamp;
        
        // Update currency lookup
        for (uint i = 0; i < allowedCurrencies.length; i++) {
            mandateAllowsCurrency[mandateId][allowedCurrencies[i]] = true;
        }
        
        // Track
        payerMandates[payer].push(mandateId);
        payeeMandates[msg.sender].push(mandateId);
        allMandates.push(mandateId);
        
        // Store version
        _storeVersion(mandateId, "Initial creation");
        
        emit MandateCreated(mandateId, payer, msg.sender, mandateType);
    }
    
    // Authorize mandate (called by payer)
    function authorizeMandate(bytes32 mandateId) external {
        Mandate storage m = mandates[mandateId];
        
        require(m.payer == msg.sender, "Not the payer");
        require(m.status == MandateStatus.PENDING, "Not pending");
        
        m.status = MandateStatus.ACTIVE;
        m.authorizedBy = msg.sender;
        m.authorizedAt = block.timestamp;
        m.updatedAt = block.timestamp;
        
        emit MandateAuthorized(mandateId, msg.sender);
    }
    
    // Amend mandate (called by payee)
    function amendMandate(
        bytes32 mandateId,
        uint256 newCollectionAmount,
        uint256 newMaxAmount,
        address[] calldata newAllowedCurrencies,
        uint256 newEndDate,
        uint8 newPaymentDay,
        uint8 newPeriodUnit,
        PeriodType newPeriodType,
        string calldata amendmentReason
    ) external {
        Mandate storage m = mandates[mandateId];
        
        require(m.payee == msg.sender, "Not the payee");
        require(
            m.status == MandateStatus.ACTIVE || m.status == MandateStatus.PENDING,
            "Cannot amend"
        );
        require(newMaxAmount >= newCollectionAmount, "Max < collection");
        
        // Check if re-auth required
        bool requiresReauth = false;
        
        // Max amount increase → re-auth
        if (newMaxAmount > m.maxAmount) {
            requiresReauth = true;
        }
        
        // New currency added → re-auth
        for (uint i = 0; i < newAllowedCurrencies.length; i++) {
            if (!mandateAllowsCurrency[mandateId][newAllowedCurrencies[i]]) {
                requiresReauth = true;
                break;
            }
        }
        
        // Store old version
        _storeVersion(mandateId, amendmentReason);
        
        // Update currency lookup
        for (uint i = 0; i < m.allowedCurrencies.length; i++) {
            mandateAllowsCurrency[mandateId][m.allowedCurrencies[i]] = false;
        }
        for (uint i = 0; i < newAllowedCurrencies.length; i++) {
            mandateAllowsCurrency[mandateId][newAllowedCurrencies[i]] = true;
        }
        
        // Apply changes
        m.collectionAmount = newCollectionAmount;
        m.maxAmount = newMaxAmount;
        m.allowedCurrencies = newAllowedCurrencies;
        m.endDate = newEndDate;
        m.paymentDay = newPaymentDay;
        m.periodUnit = newPeriodUnit;
        m.periodType = newPeriodType;
        m.version++;
        m.updatedAt = block.timestamp;
        
        // If re-auth needed, set to pending
        if (requiresReauth && m.status == MandateStatus.ACTIVE) {
            m.status = MandateStatus.PENDING;
            m.authorizedBy = address(0);
            m.authorizedAt = 0;
        }
        
        emit MandateAmended(mandateId, m.version, requiresReauth, amendmentReason);
    }
    
    // Suspend mandate
    function suspendMandate(bytes32 mandateId) external {
        Mandate storage m = mandates[mandateId];
        
        require(m.payer == msg.sender || m.payee == msg.sender, "Not authorized");
        require(m.status == MandateStatus.ACTIVE, "Not active");
        
        m.status = MandateStatus.SUSPENDED;
        m.updatedAt = block.timestamp;
        
        emit MandateSuspended(mandateId, msg.sender);
    }
    
    // Reactivate mandate (payer only)
    function reactivateMandate(bytes32 mandateId) external {
        Mandate storage m = mandates[mandateId];
        
        require(m.payer == msg.sender, "Not the payer");
        require(m.status == MandateStatus.SUSPENDED, "Not suspended");
        
        m.status = MandateStatus.ACTIVE;
        m.updatedAt = block.timestamp;
        
        emit MandateReactivated(mandateId, msg.sender);
    }
    
    // Cancel mandate
    function cancelMandate(bytes32 mandateId) external {
        Mandate storage m = mandates[mandateId];
        
        require(m.payer == msg.sender || m.payee == msg.sender, "Not authorized");
        require(m.status != MandateStatus.CANCELLED, "Already cancelled");
        
        m.status = MandateStatus.CANCELLED;
        m.updatedAt = block.timestamp;
        
        emit MandateCancelled(mandateId, msg.sender);
    }
    
    // Internal: Store version
    function _storeVersion(bytes32 mandateId, string memory reason) internal {
        Mandate storage m = mandates[mandateId];
        
        mandateHistory[mandateId].push(MandateVersion({
            version: m.version,
            effectiveFrom: block.timestamp,
            maxAmount: m.maxAmount,
            collectionAmount: m.collectionAmount,
            allowedCurrencies: m.allowedCurrencies,
            paymentDay: m.paymentDay,
            periodUnit: m.periodUnit,
            periodType: m.periodType,
            endDate: m.endDate,
            amendmentReason: reason,
            amendedBy: msg.sender
        }));
    }
    
    // View functions
    function getMandate(bytes32 mandateId) external view returns (Mandate memory) {
        return mandates[mandateId];
    }
    
    function getMandateHistory(bytes32 mandateId) 
        external view returns (MandateVersion[] memory) 
    {
        return mandateHistory[mandateId];
    }
    
    function getPayerMandates(address payer) 
        external view returns (bytes32[] memory) 
    {
        return payerMandates[payer];
    }
    
    function getPayeeMandates(address payee) 
        external view returns (bytes32[] memory) 
    {
        return payeeMandates[payee];
    }
    
    function isValidActionDate(
        bytes32 mandateId,
        uint256 actionDate
    ) external view returns (bool) {
        Mandate storage m = mandates[mandateId];
        
        // Check basic date range
        if (actionDate < m.startDate || actionDate > m.endDate) {
            return false;
        }
        
        if (m.mandateType == MandateType.ONCE_OFF) {
            return _isSameDay(actionDate, m.onceOffPaymentDate);
        }
        
        // For recurring, check if it's a valid collection day
        return _isValidRecurringDate(m, actionDate);
    }
    
    function allowsCurrency(
        bytes32 mandateId,
        address currency
    ) external view returns (bool) {
        return mandateAllowsCurrency[mandateId][currency];
    }
    
    // Internal date helpers
    function _isSameDay(uint256 a, uint256 b) internal pure returns (bool) {
        return a / 1 days == b / 1 days;
    }
    
    function _isValidRecurringDate(
        Mandate storage m,
        uint256 actionDate
    ) internal view returns (bool) {
        // Check first payment date
        if (m.firstPaymentDate > 0 && _isSameDay(actionDate, m.firstPaymentDate)) {
            return true;
        }
        
        // For monthly, check day of month
        // Simplified - production would use proper date library
        return true;
    }
}
```

### Files
- `contracts/core/MandateRegistry.sol`
- `contracts/interfaces/IMandateRegistry.sol`
- `scripts/deploy-mandate-registry.ts`

---

## Task 2.2: Create Mandate Form (Payee UI)

### Description
Build the mandate creation form for payees.

### Component

```tsx
// app/payee/mandates/create/page.tsx

'use client';

import { useState } from 'react';
import { useAccount, useWriteContract, useReadContract } from 'wagmi';
import { parseUnits } from 'viem';

type MandateType = 'RECURRING' | 'ONCE_OFF';
type PeriodType = 'DAY' | 'WEEK' | 'MONTH' | 'YEAR';

interface MandateForm {
    payerAddress: string;
    mandateType: MandateType;
    collectionAmount: string;
    maxAmount: string;
    baseCurrency: string;
    allowedCurrencies: string[];
    startDate: string;
    endDate: string;
    // Recurring
    paymentDay: number;
    periodUnit: number;
    periodType: PeriodType;
    firstPaymentDate: string;
    firstPaymentAmount: string;
    // Once-off
    onceOffPaymentDate: string;
}

export default function CreateMandatePage() {
    const { address } = useAccount();
    const { writeContract, isPending, isSuccess } = useWriteContract();
    
    const [form, setForm] = useState<MandateForm>({
        payerAddress: '',
        mandateType: 'RECURRING',
        collectionAmount: '',
        maxAmount: '',
        baseCurrency: 'USD',
        allowedCurrencies: [],
        startDate: '',
        endDate: '',
        paymentDay: 1,
        periodUnit: 1,
        periodType: 'MONTH',
        firstPaymentDate: '',
        firstPaymentAmount: '',
        onceOffPaymentDate: ''
    });
    
    // Supported currencies
    const currencies = [
        { address: '0x...', symbol: 'USDT' },
        { address: '0x...', symbol: 'USDC' },
        { address: '0x...', symbol: 'DAI' },
        { address: '0x...', symbol: 'WETH' }
    ];
    
    const handleSubmit = async () => {
        // Convert amounts to 8 decimals (base currency standard)
        const collectionAmount = parseUnits(form.collectionAmount, 8);
        const maxAmount = parseUnits(form.maxAmount, 8);
        const firstPaymentAmount = form.firstPaymentAmount 
            ? parseUnits(form.firstPaymentAmount, 8) 
            : 0n;
        
        // Convert dates to timestamps
        const startDate = BigInt(new Date(form.startDate).getTime() / 1000);
        const endDate = BigInt(new Date(form.endDate).getTime() / 1000);
        const firstPaymentDate = form.firstPaymentDate
            ? BigInt(new Date(form.firstPaymentDate).getTime() / 1000)
            : 0n;
        const onceOffPaymentDate = form.onceOffPaymentDate
            ? BigInt(new Date(form.onceOffPaymentDate).getTime() / 1000)
            : 0n;
        
        writeContract({
            address: MANDATE_REGISTRY_ADDRESS,
            abi: MANDATE_REGISTRY_ABI,
            functionName: 'createMandate',
            args: [
                form.payerAddress,
                form.mandateType === 'RECURRING' ? 0 : 1,
                collectionAmount,
                maxAmount,
                form.baseCurrency,
                form.allowedCurrencies,
                startDate,
                endDate,
                form.paymentDay,
                form.periodUnit,
                ['DAY', 'WEEK', 'MONTH', 'YEAR'].indexOf(form.periodType),
                firstPaymentDate,
                firstPaymentAmount,
                onceOffPaymentDate
            ]
        });
    };
    
    return (
        <div className="max-w-2xl mx-auto p-6">
            <h1 className="text-2xl font-bold mb-6">Create Mandate</h1>
            
            {isSuccess ? (
                <SuccessMessage />
            ) : (
                <div className="space-y-6">
                    {/* Payer Address */}
                    <div>
                        <label className="block text-sm font-medium mb-1">
                            Payer Wallet Address *
                        </label>
                        <input
                            type="text"
                            value={form.payerAddress}
                            onChange={(e) => setForm({...form, payerAddress: e.target.value})}
                            className="w-full p-3 border rounded-lg font-mono"
                            placeholder="0x..."
                        />
                    </div>
                    
                    {/* Mandate Type */}
                    <div>
                        <label className="block text-sm font-medium mb-1">
                            Mandate Type *
                        </label>
                        <div className="flex gap-4">
                            <label className="flex items-center">
                                <input
                                    type="radio"
                                    value="RECURRING"
                                    checked={form.mandateType === 'RECURRING'}
                                    onChange={() => setForm({...form, mandateType: 'RECURRING'})}
                                    className="mr-2"
                                />
                                Recurring
                            </label>
                            <label className="flex items-center">
                                <input
                                    type="radio"
                                    value="ONCE_OFF"
                                    checked={form.mandateType === 'ONCE_OFF'}
                                    onChange={() => setForm({...form, mandateType: 'ONCE_OFF'})}
                                    className="mr-2"
                                />
                                Once-Off
                            </label>
                        </div>
                    </div>
                    
                    {/* Amounts */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium mb-1">
                                Collection Amount *
                            </label>
                            <div className="flex">
                                <input
                                    type="number"
                                    value={form.collectionAmount}
                                    onChange={(e) => setForm({...form, collectionAmount: e.target.value})}
                                    className="flex-1 p-3 border rounded-l-lg"
                                    placeholder="100.00"
                                />
                                <select
                                    value={form.baseCurrency}
                                    onChange={(e) => setForm({...form, baseCurrency: e.target.value})}
                                    className="p-3 border-t border-r border-b rounded-r-lg bg-gray-50"
                                >
                                    <option value="USD">USD</option>
                                    <option value="ZAR">ZAR</option>
                                    <option value="EUR">EUR</option>
                                    <option value="GBP">GBP</option>
                                </select>
                            </div>
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-1">
                                Maximum Amount *
                            </label>
                            <input
                                type="number"
                                value={form.maxAmount}
                                onChange={(e) => setForm({...form, maxAmount: e.target.value})}
                                className="w-full p-3 border rounded-lg"
                                placeholder="150.00"
                            />
                        </div>
                    </div>
                    
                    {/* Allowed Currencies */}
                    <div>
                        <label className="block text-sm font-medium mb-2">
                            Allowed Payment Currencies *
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                            {currencies.map((c) => (
                                <label key={c.address} className="flex items-center p-3 border rounded-lg">
                                    <input
                                        type="checkbox"
                                        checked={form.allowedCurrencies.includes(c.address)}
                                        onChange={(e) => {
                                            if (e.target.checked) {
                                                setForm({...form, allowedCurrencies: [...form.allowedCurrencies, c.address]});
                                            } else {
                                                setForm({...form, allowedCurrencies: form.allowedCurrencies.filter(x => x !== c.address)});
                                            }
                                        }}
                                        className="mr-2"
                                    />
                                    {c.symbol}
                                </label>
                            ))}
                        </div>
                    </div>
                    
                    {/* Dates */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium mb-1">
                                Start Date *
                            </label>
                            <input
                                type="date"
                                value={form.startDate}
                                onChange={(e) => setForm({...form, startDate: e.target.value})}
                                className="w-full p-3 border rounded-lg"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-1">
                                End Date *
                            </label>
                            <input
                                type="date"
                                value={form.endDate}
                                onChange={(e) => setForm({...form, endDate: e.target.value})}
                                className="w-full p-3 border rounded-lg"
                            />
                        </div>
                    </div>
                    
                    {/* Recurring Options */}
                    {form.mandateType === 'RECURRING' && (
                        <div className="p-4 bg-gray-50 rounded-lg space-y-4">
                            <h3 className="font-medium">Recurring Schedule</h3>
                            
                            <div className="grid grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-sm font-medium mb-1">
                                        Every
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        value={form.periodUnit}
                                        onChange={(e) => setForm({...form, periodUnit: parseInt(e.target.value)})}
                                        className="w-full p-3 border rounded-lg"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium mb-1">
                                        Period
                                    </label>
                                    <select
                                        value={form.periodType}
                                        onChange={(e) => setForm({...form, periodType: e.target.value as PeriodType})}
                                        className="w-full p-3 border rounded-lg"
                                    >
                                        <option value="DAY">Day(s)</option>
                                        <option value="WEEK">Week(s)</option>
                                        <option value="MONTH">Month(s)</option>
                                        <option value="YEAR">Year(s)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium mb-1">
                                        On Day
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        max="31"
                                        value={form.paymentDay}
                                        onChange={(e) => setForm({...form, paymentDay: parseInt(e.target.value)})}
                                        className="w-full p-3 border rounded-lg"
                                    />
                                </div>
                            </div>
                            
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium mb-1">
                                        First Payment Date (Optional)
                                    </label>
                                    <input
                                        type="date"
                                        value={form.firstPaymentDate}
                                        onChange={(e) => setForm({...form, firstPaymentDate: e.target.value})}
                                        className="w-full p-3 border rounded-lg"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium mb-1">
                                        First Payment Amount (Optional)
                                    </label>
                                    <input
                                        type="number"
                                        value={form.firstPaymentAmount}
                                        onChange={(e) => setForm({...form, firstPaymentAmount: e.target.value})}
                                        className="w-full p-3 border rounded-lg"
                                        placeholder="Same as collection amount"
                                    />
                                </div>
                            </div>
                        </div>
                    )}
                    
                    {/* Once-Off Options */}
                    {form.mandateType === 'ONCE_OFF' && (
                        <div className="p-4 bg-gray-50 rounded-lg">
                            <label className="block text-sm font-medium mb-1">
                                Payment Date *
                            </label>
                            <input
                                type="date"
                                value={form.onceOffPaymentDate}
                                onChange={(e) => setForm({...form, onceOffPaymentDate: e.target.value})}
                                className="w-full p-3 border rounded-lg"
                            />
                        </div>
                    )}
                    
                    {/* Submit */}
                    <button
                        onClick={handleSubmit}
                        disabled={isPending}
                        className="w-full p-3 bg-blue-600 text-white rounded-lg disabled:opacity-50"
                    >
                        {isPending ? 'Creating...' : 'Create Mandate'}
                    </button>
                </div>
            )}
        </div>
    );
}
```

### Files
- `app/payee/mandates/create/page.tsx`
- `components/mandates/MandateForm.tsx`
- `components/mandates/RecurringSchedule.tsx`
- `components/mandates/CurrencySelection.tsx`

---

## Task 2.3: Payer Authorization Flow

### Description
Build the UI for payers to view and authorize pending mandates.

### Component

```tsx
// app/payer/mandates/pending/page.tsx

'use client';

import { useAccount, useReadContract, useWriteContract } from 'wagmi';

export default function PendingMandatesPage() {
    const { address } = useAccount();
    const { writeContract, isPending: isAuthorizing } = useWriteContract();
    
    // Fetch payer's pending mandates
    const { data: mandateIds } = useReadContract({
        address: MANDATE_REGISTRY_ADDRESS,
        abi: MANDATE_REGISTRY_ABI,
        functionName: 'getPayerMandates',
        args: [address]
    });
    
    const handleAuthorize = (mandateId: string) => {
        writeContract({
            address: MANDATE_REGISTRY_ADDRESS,
            abi: MANDATE_REGISTRY_ABI,
            functionName: 'authorizeMandate',
            args: [mandateId]
        });
    };
    
    const handleReject = (mandateId: string) => {
        writeContract({
            address: MANDATE_REGISTRY_ADDRESS,
            abi: MANDATE_REGISTRY_ABI,
            functionName: 'cancelMandate',
            args: [mandateId]
        });
    };
    
    return (
        <div className="max-w-4xl mx-auto p-6">
            <h1 className="text-2xl font-bold mb-6">Pending Authorizations</h1>
            
            {/* Mandate Cards */}
            <div className="space-y-4">
                {/* Map through pending mandates */}
                <MandateAuthorizationCard
                    mandate={mandate}
                    onAuthorize={handleAuthorize}
                    onReject={handleReject}
                    isLoading={isAuthorizing}
                />
            </div>
        </div>
    );
}

// Authorization Card Component
function MandateAuthorizationCard({ mandate, onAuthorize, onReject, isLoading }) {
    return (
        <div className="border rounded-lg p-6">
            <div className="flex justify-between items-start mb-4">
                <div>
                    <h3 className="font-semibold">{mandate.payeeName}</h3>
                    <p className="text-sm text-gray-500">
                        {mandate.mandateType === 'RECURRING' ? 'Recurring' : 'Once-Off'}
                    </p>
                </div>
                <span className="px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full text-sm">
                    Pending
                </span>
            </div>
            
            <div className="grid grid-cols-2 gap-4 mb-6">
                <div>
                    <div className="text-sm text-gray-500">Collection Amount</div>
                    <div className="font-medium">
                        {formatCurrency(mandate.collectionAmount, mandate.baseCurrency)}
                    </div>
                </div>
                <div>
                    <div className="text-sm text-gray-500">Maximum Amount</div>
                    <div className="font-medium">
                        {formatCurrency(mandate.maxAmount, mandate.baseCurrency)}
                    </div>
                </div>
                <div>
                    <div className="text-sm text-gray-500">Start Date</div>
                    <div className="font-medium">{formatDate(mandate.startDate)}</div>
                </div>
                <div>
                    <div className="text-sm text-gray-500">End Date</div>
                    <div className="font-medium">{formatDate(mandate.endDate)}</div>
                </div>
            </div>
            
            {mandate.mandateType === 'RECURRING' && (
                <div className="mb-6 p-3 bg-gray-50 rounded-lg">
                    <div className="text-sm text-gray-500">Schedule</div>
                    <div className="font-medium">
                        Every {mandate.periodUnit} {mandate.periodType.toLowerCase()}(s) 
                        on day {mandate.paymentDay}
                    </div>
                </div>
            )}
            
            <div className="mb-6">
                <div className="text-sm text-gray-500 mb-2">Allowed Payment Currencies</div>
                <div className="flex gap-2">
                    {mandate.allowedCurrencies.map(c => (
                        <span key={c} className="px-2 py-1 bg-gray-100 rounded text-sm">
                            {c.symbol}
                        </span>
                    ))}
                </div>
            </div>
            
            <div className="flex gap-4">
                <button
                    onClick={() => onAuthorize(mandate.mandateId)}
                    disabled={isLoading}
                    className="flex-1 p-3 bg-green-600 text-white rounded-lg"
                >
                    Authorize
                </button>
                <button
                    onClick={() => onReject(mandate.mandateId)}
                    disabled={isLoading}
                    className="flex-1 p-3 border border-red-600 text-red-600 rounded-lg"
                >
                    Reject
                </button>
            </div>
        </div>
    );
}
```

### Files
- `app/payer/mandates/pending/page.tsx`
- `components/mandates/MandateAuthorizationCard.tsx`

---

## Task 2.4: Mandate Dashboards

### Payer Dashboard

```tsx
// app/payer/dashboard/page.tsx

export default function PayerDashboard() {
    return (
        <div className="max-w-6xl mx-auto p-6">
            <h1 className="text-2xl font-bold mb-6">My Mandates</h1>
            
            {/* Stats */}
            <div className="grid grid-cols-4 gap-4 mb-6">
                <StatCard title="Active" value={5} color="green" />
                <StatCard title="Pending" value={2} color="yellow" />
                <StatCard title="Suspended" value={1} color="orange" />
                <StatCard title="Total Paid" value="$1,234.56" color="blue" />
            </div>
            
            {/* Mandate List */}
            <MandateList
                mandates={mandates}
                actions={['suspend', 'reactivate', 'cancel']}
            />
        </div>
    );
}
```

### Payee Dashboard

```tsx
// app/payee/dashboard/page.tsx

export default function PayeeDashboard() {
    return (
        <div className="max-w-6xl mx-auto p-6">
            <h1 className="text-2xl font-bold mb-6">Mandate Management</h1>
            
            {/* Stats */}
            <div className="grid grid-cols-4 gap-4 mb-6">
                <StatCard title="Active Mandates" value={15} color="green" />
                <StatCard title="Pending Auth" value={3} color="yellow" />
                <StatCard title="This Month" value="$5,678.90" color="blue" />
                <StatCard title="Success Rate" value="98%" color="green" />
            </div>
            
            {/* Actions */}
            <div className="flex gap-4 mb-6">
                <a href="/payee/mandates/create" className="btn-primary">
                    Create Mandate
                </a>
                <a href="/payee/payments/submit" className="btn-secondary">
                    Submit Payment Request
                </a>
            </div>
            
            {/* Mandate List */}
            <MandateList
                mandates={mandates}
                actions={['amend', 'suspend', 'cancel']}
            />
        </div>
    );
}
```

### Files
- `app/payer/dashboard/page.tsx`
- `app/payee/dashboard/page.tsx`
- `components/dashboard/StatCard.tsx`
- `components/mandates/MandateList.tsx`

---

## Task 2.5: Amendment UI

### Component

```tsx
// app/payee/mandates/[id]/amend/page.tsx

export default function AmendMandatePage({ params }: { params: { id: string } }) {
    // Fetch current mandate
    const { data: mandate } = useReadContract({...});
    
    // Form state initialized from current mandate
    const [form, setForm] = useState({...mandate});
    
    // Track which fields require re-auth
    const requiresReauth = useMemo(() => {
        if (!mandate) return false;
        
        // Max amount increase
        if (parseFloat(form.maxAmount) > parseFloat(mandate.maxAmount)) {
            return true;
        }
        
        // New currency added
        const newCurrencies = form.allowedCurrencies.filter(
            c => !mandate.allowedCurrencies.includes(c)
        );
        if (newCurrencies.length > 0) {
            return true;
        }
        
        return false;
    }, [form, mandate]);
    
    return (
        <div className="max-w-2xl mx-auto p-6">
            <h1 className="text-2xl font-bold mb-6">Amend Mandate</h1>
            
            {requiresReauth && (
                <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <p className="text-yellow-800">
                        ⚠️ These changes require payer re-authorization
                    </p>
                </div>
            )}
            
            {/* Amendment form fields */}
            
            <button onClick={handleSubmit} className="btn-primary">
                {requiresReauth ? 'Submit for Re-Authorization' : 'Apply Changes'}
            </button>
        </div>
    );
}
```

### Files
- `app/payee/mandates/[id]/amend/page.tsx`
- `components/mandates/AmendmentForm.tsx`

---

## Deployment Checklist

### Contracts
- [ ] MandateRegistry deployed
- [ ] MandateRegistry verified
- [ ] MandateRegistry linked to PayerRegistry
- [ ] MandateRegistry linked to PayeeRegistry

### Frontend
- [ ] Create mandate form working
- [ ] Payer authorization flow working
- [ ] Amendment form working
- [ ] Suspend/Reactivate/Cancel working
- [ ] Payer dashboard showing mandates
- [ ] Payee dashboard showing mandates

### Testing
- [ ] Payee can create mandate
- [ ] Payer receives pending mandate
- [ ] Payer can authorize
- [ ] Payer can reject (cancel)
- [ ] Payee can amend (no re-auth fields)
- [ ] Payee can amend (re-auth fields) → status goes to PENDING
- [ ] Payer can suspend active mandate
- [ ] Payer can reactivate suspended mandate
- [ ] Both can cancel mandate
- [ ] Version history stored correctly

---

## Files Summary

| File | Purpose |
|------|---------|
| `contracts/core/MandateRegistry.sol` | Mandate management contract |
| `app/payee/mandates/create/page.tsx` | Create mandate form |
| `app/payer/mandates/pending/page.tsx` | Authorization flow |
| `app/payee/mandates/[id]/amend/page.tsx` | Amendment form |
| `app/payer/dashboard/page.tsx` | Payer dashboard |
| `app/payee/dashboard/page.tsx` | Payee dashboard |
| `components/mandates/*` | Shared mandate components |

---

## Next Phase

After Phase 2 completion:
- Phase 3: Payment Execution (queue, oracle, multi-currency execution)
