# Phase 3: Payment Execution (Weeks 5-6)

## Overview

Phase 3 implements the payment processing engine: payment request submission, queuing, oracle integration for exchange rates, and multi-currency execution logic.

---

## Goals

- Deploy PriceOracle contract with Chainlink integration
- Deploy PaymentQueue contract
- Build payment submission UI for payees
- Implement multi-currency execution logic
- Create payment status tracking UI

---

## Payment Flow

```
┌──────────────────────────────────────────────────────────────────────────┐
│                         PAYMENT REQUEST FLOW                              │
└──────────────────────────────────────────────────────────────────────────┘

   PAYEE                          SYSTEM                           PAYER
     │                              │                                │
     │  1. Submit payment request   │                                │
     │  ─────────────────────────►  │                                │
     │                              │                                │
     │                              │  2. Validate:                  │
     │                              │     - Mandate active?          │
     │                              │     - Amount ≤ max?            │
     │                              │     - Action date valid?       │
     │                              │                                │
     │                              │  3. Queue until action date    │
     │                              │  ═══════════════════════════   │
     │                              │                                │
     │                              │  4. On action date:            │
     │                              │     - Fetch oracle rate        │
     │                              │     - Try each currency        │
     │                              │                                │
     │                              │  5. Execute transfer ─────────►│
     │                              │                                │
     │  6. Payment confirmation     │                                │
     │  ◄─────────────────────────  │                                │
     │                              │                                │
```

---

## Validation Rules

### Before Queuing
| Check | Error |
|-------|-------|
| Mandate status = ACTIVE | "Mandate not active" |
| Amount ≤ mandate.maxAmount | "Exceeds max amount" |
| Action date ≥ now | "Action date must be future" |
| Action date ≥ mandate.startDate | "Before mandate start" |
| Action date ≤ mandate.endDate | "After mandate end" |
| Action date = valid collection day | "Invalid action date for schedule" |

### At Execution
| Check | Error |
|-------|-------|
| Mandate still ACTIVE | "Mandate not active" |
| Oracle rate available | "No rate available" |
| Payer balance sufficient | Try next currency |
| Payer allowance sufficient | Try next currency |
| All currencies failed | "Insufficient funds in all currencies" |

### Action Date Validation
For **RECURRING** mandates:
- Action date must fall on the scheduled payment day
- Example: If paymentDay=15 and periodType=MONTH, action date must be the 15th

For **ONCE_OFF** mandates:
- Action date must match onceOffPaymentDate exactly

---

## Task 3.1: Deploy PriceOracle Contract

### Description
Deploy the price oracle contract that fetches exchange rates from Chainlink.

### Contract: PriceOracle.sol

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@chainlink/contracts/src/v0.8/interfaces/AggregatorV3Interface.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

interface IPriceOracle {
    function getRate(
        string calldata fromCurrency,
        address toCurrency
    ) external view returns (uint256);
    
    function isPairSupported(
        string calldata fromCurrency,
        address toCurrency
    ) external view returns (bool);
}

contract PriceOracle is IPriceOracle, Ownable {
    
    // Mapping: baseCurrency => token => Chainlink feed address
    mapping(string => mapping(address => address)) public priceFeeds;
    
    // Mapping: baseCurrency => token => custom rate (for non-Chainlink pairs)
    mapping(string => mapping(address => uint256)) public customRates;
    mapping(string => mapping(address => uint256)) public customRateTimestamps;
    
    // Settings
    uint256 public maxStaleness = 3600; // 1 hour
    
    // Events
    event PriceFeedSet(string baseCurrency, address token, address feed);
    event CustomRateSet(string baseCurrency, address token, uint256 rate);
    event MaxStalenessUpdated(uint256 newValue);
    
    constructor() Ownable(msg.sender) {}
    
    // Admin: Set Chainlink price feed
    function setPriceFeed(
        string calldata baseCurrency,
        address token,
        address feedAddress
    ) external onlyOwner {
        priceFeeds[baseCurrency][token] = feedAddress;
        emit PriceFeedSet(baseCurrency, token, feedAddress);
    }
    
    // Admin: Set custom rate (for pairs without Chainlink feed)
    function setCustomRate(
        string calldata baseCurrency,
        address token,
        uint256 rate
    ) external onlyOwner {
        customRates[baseCurrency][token] = rate;
        customRateTimestamps[baseCurrency][token] = block.timestamp;
        emit CustomRateSet(baseCurrency, token, rate);
    }
    
    // Admin: Update staleness threshold
    function setMaxStaleness(uint256 _maxStaleness) external onlyOwner {
        maxStaleness = _maxStaleness;
        emit MaxStalenessUpdated(_maxStaleness);
    }
    
    // Get exchange rate (fiat → crypto)
    // Returns: how many token units per 1 unit of base currency (18 decimals)
    function getRate(
        string calldata fromCurrency,
        address toCurrency
    ) external view override returns (uint256) {
        // Try Chainlink first
        address feedAddress = priceFeeds[fromCurrency][toCurrency];
        
        if (feedAddress != address(0)) {
            return _getChainlinkRate(feedAddress);
        }
        
        // Fall back to custom rate
        uint256 customRate = customRates[fromCurrency][toCurrency];
        uint256 rateTimestamp = customRateTimestamps[fromCurrency][toCurrency];
        
        require(customRate > 0, "No rate available");
        require(
            block.timestamp - rateTimestamp < maxStaleness,
            "Rate too stale"
        );
        
        return customRate;
    }
    
    // Check if pair is supported
    function isPairSupported(
        string calldata fromCurrency,
        address toCurrency
    ) external view override returns (bool) {
        if (priceFeeds[fromCurrency][toCurrency] != address(0)) {
            return true;
        }
        
        if (customRates[fromCurrency][toCurrency] > 0) {
            uint256 rateTimestamp = customRateTimestamps[fromCurrency][toCurrency];
            return block.timestamp - rateTimestamp < maxStaleness;
        }
        
        return false;
    }
    
    // Internal: Get rate from Chainlink
    function _getChainlinkRate(address feedAddress) internal view returns (uint256) {
        AggregatorV3Interface feed = AggregatorV3Interface(feedAddress);
        
        (
            ,
            int256 price,
            ,
            uint256 updatedAt,
            
        ) = feed.latestRoundData();
        
        // Check freshness
        require(
            block.timestamp - updatedAt < maxStaleness,
            "Stale price"
        );
        require(price > 0, "Invalid price");
        
        // Normalize to 18 decimals
        uint8 decimals = feed.decimals();
        
        if (decimals < 18) {
            return uint256(price) * 10**(18 - decimals);
        } else if (decimals > 18) {
            return uint256(price) / 10**(decimals - 18);
        }
        
        return uint256(price);
    }
    
    // Batch set price feeds
    function batchSetPriceFeeds(
        string[] calldata baseCurrencies,
        address[] calldata tokens,
        address[] calldata feeds
    ) external onlyOwner {
        require(
            baseCurrencies.length == tokens.length &&
            tokens.length == feeds.length,
            "Array length mismatch"
        );
        
        for (uint i = 0; i < baseCurrencies.length; i++) {
            priceFeeds[baseCurrencies[i]][tokens[i]] = feeds[i];
            emit PriceFeedSet(baseCurrencies[i], tokens[i], feeds[i]);
        }
    }
}
```

### Configuration
Initial price feeds to configure:

| Base Currency | Token | Feed Source |
|---------------|-------|-------------|
| USD | USDT | Chainlink USD/USDT |
| USD | USDC | 1:1 (stablecoin) |
| USD | DAI | Chainlink USD/DAI |
| USD | WETH | Chainlink USD/ETH |
| USD | WBTC | Chainlink USD/BTC |
| ZAR | USDT | Custom (ZAR/USD × USD/USDT) |
| ZAR | USDC | Custom (ZAR/USD rate) |

### Files
- `contracts/oracle/PriceOracle.sol`
- `contracts/oracle/IPriceOracle.sol`
- `scripts/deploy-price-oracle.ts`
- `scripts/configure-price-feeds.ts`

---

## Task 3.2: Deploy PaymentQueue Contract

### Description
Deploy the payment queue contract for submitting and executing payments.

### Contract: PaymentQueue.sol

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "./interfaces/IMandateRegistry.sol";
import "./interfaces/IPriceOracle.sol";

contract PaymentQueue is ReentrancyGuard {
    using SafeERC20 for IERC20;
    
    // Dependencies
    IMandateRegistry public mandateRegistry;
    IPriceOracle public priceOracle;
    
    // Enums
    enum PaymentStatus { QUEUED, PROCESSING, COMPLETED, FAILED }
    
    // Structs
    struct PaymentRequest {
        bytes32 requestId;
        bytes32 mandateId;
        uint256 mandateVersion;
        
        uint256 requestedAmount;    // In base fiat currency (8 decimals)
        uint256 actionDate;
        
        address executedCurrency;
        uint256 executedAmount;
        uint256 exchangeRate;
        
        PaymentStatus status;
        string failureReason;
        
        uint256 submittedAt;
        uint256 executedAt;
        
        string reference;           // Payee's reference (invoice #)
    }
    
    // Storage
    mapping(bytes32 => PaymentRequest) public payments;
    mapping(bytes32 => bytes32[]) public mandatePayments;
    bytes32[] public allPayments;
    
    // Queue management
    bytes32[] public pendingQueue;
    mapping(bytes32 => uint256) public queueIndex;
    
    // Events
    event PaymentSubmitted(
        bytes32 indexed requestId,
        bytes32 indexed mandateId,
        uint256 amount,
        uint256 actionDate
    );
    event PaymentQueued(bytes32 indexed requestId, uint256 actionDate);
    event PaymentExecuted(
        bytes32 indexed requestId,
        address indexed currency,
        uint256 amount,
        uint256 rate
    );
    event PaymentFailed(bytes32 indexed requestId, string reason);
    event PaymentCancelled(bytes32 indexed requestId, address cancelledBy);
    
    constructor(address _mandateRegistry, address _priceOracle) {
        mandateRegistry = IMandateRegistry(_mandateRegistry);
        priceOracle = IPriceOracle(_priceOracle);
    }
    
    // Submit payment request (called by payee)
    function submitPaymentRequest(
        bytes32 mandateId,
        uint256 requestedAmount,
        uint256 actionDate,
        string calldata reference
    ) external returns (bytes32 requestId) {
        // Fetch mandate
        IMandateRegistry.Mandate memory mandate = mandateRegistry.getMandate(mandateId);
        
        // Validations
        require(mandate.payee == msg.sender, "Not the payee");
        require(
            mandate.status == IMandateRegistry.MandateStatus.ACTIVE,
            "Mandate not active"
        );
        require(requestedAmount <= mandate.maxAmount, "Exceeds max amount");
        require(actionDate > block.timestamp, "Action date must be future");
        require(actionDate >= mandate.startDate, "Before mandate start");
        require(actionDate <= mandate.endDate, "After mandate end");
        require(
            mandateRegistry.isValidActionDate(mandateId, actionDate),
            "Invalid action date for schedule"
        );
        
        // Generate request ID
        requestId = keccak256(abi.encodePacked(
            mandateId,
            requestedAmount,
            actionDate,
            block.timestamp,
            msg.sender
        ));
        
        require(payments[requestId].submittedAt == 0, "Duplicate request");
        
        // Create payment request
        payments[requestId] = PaymentRequest({
            requestId: requestId,
            mandateId: mandateId,
            mandateVersion: mandate.version,
            requestedAmount: requestedAmount,
            actionDate: actionDate,
            executedCurrency: address(0),
            executedAmount: 0,
            exchangeRate: 0,
            status: PaymentStatus.QUEUED,
            failureReason: "",
            submittedAt: block.timestamp,
            executedAt: 0,
            reference: reference
        });
        
        // Add to queue
        queueIndex[requestId] = pendingQueue.length;
        pendingQueue.push(requestId);
        
        // Track by mandate
        mandatePayments[mandateId].push(requestId);
        allPayments.push(requestId);
        
        emit PaymentSubmitted(requestId, mandateId, requestedAmount, actionDate);
        emit PaymentQueued(requestId, actionDate);
        
        return requestId;
    }
    
    // Batch submit payments
    function batchSubmitPayments(
        bytes32[] calldata mandateIds,
        uint256[] calldata amounts,
        uint256[] calldata actionDates,
        string[] calldata references
    ) external returns (bytes32[] memory requestIds) {
        require(
            mandateIds.length == amounts.length &&
            amounts.length == actionDates.length &&
            actionDates.length == references.length,
            "Array length mismatch"
        );
        require(mandateIds.length <= 100, "Max 100 per batch");
        
        requestIds = new bytes32[](mandateIds.length);
        
        for (uint i = 0; i < mandateIds.length; i++) {
            requestIds[i] = submitPaymentRequest(
                mandateIds[i],
                amounts[i],
                actionDates[i],
                references[i]
            );
        }
    }
    
    // Execute due payments (called by keeper/scheduler)
    function executeDuePayments(uint256 maxPayments) external nonReentrant {
        uint256 executed = 0;
        uint256 i = 0;
        
        while (i < pendingQueue.length && executed < maxPayments) {
            bytes32 requestId = pendingQueue[i];
            PaymentRequest storage request = payments[requestId];
            
            // Skip if not due yet
            if (block.timestamp < request.actionDate) {
                i++;
                continue;
            }
            
            // Execute payment
            _executePayment(requestId);
            
            // Remove from queue
            _removeFromQueue(i);
            
            executed++;
            // Don't increment i since we removed current element
        }
    }
    
    // Execute single payment manually
    function executePayment(bytes32 requestId) external nonReentrant {
        PaymentRequest storage request = payments[requestId];
        
        require(request.status == PaymentStatus.QUEUED, "Not queued");
        require(block.timestamp >= request.actionDate, "Not due yet");
        
        _executePayment(requestId);
        _removeFromQueueById(requestId);
    }
    
    // Internal: Execute payment
    function _executePayment(bytes32 requestId) internal {
        PaymentRequest storage request = payments[requestId];
        
        request.status = PaymentStatus.PROCESSING;
        
        // Fetch mandate
        IMandateRegistry.Mandate memory mandate = mandateRegistry.getMandate(
            request.mandateId
        );
        
        // Validate mandate still active
        if (mandate.status != IMandateRegistry.MandateStatus.ACTIVE) {
            _failPayment(requestId, "Mandate not active");
            return;
        }
        
        // Try each allowed currency
        bool success = false;
        
        for (uint i = 0; i < mandate.allowedCurrencies.length && !success; i++) {
            address currency = mandate.allowedCurrencies[i];
            
            // Get exchange rate
            uint256 rate;
            try priceOracle.getRate(mandate.baseCurrency, currency) returns (uint256 r) {
                rate = r;
            } catch {
                continue; // Skip if no rate available
            }
            
            if (rate == 0) continue;
            
            // Calculate crypto amount needed
            // requestedAmount is in base currency with 8 decimals
            // rate is in 18 decimals
            // Result needs to be in token decimals
            uint256 cryptoAmount = (request.requestedAmount * rate) / 1e8;
            
            // Check payer balance and allowance
            IERC20 token = IERC20(currency);
            uint256 balance = token.balanceOf(mandate.payer);
            uint256 allowance = token.allowance(mandate.payer, address(this));
            
            if (balance >= cryptoAmount && allowance >= cryptoAmount) {
                // Execute transfer
                try token.transferFrom(
                    mandate.payer,
                    mandate.payee,
                    cryptoAmount
                ) {
                    request.executedCurrency = currency;
                    request.executedAmount = cryptoAmount;
                    request.exchangeRate = rate;
                    request.status = PaymentStatus.COMPLETED;
                    request.executedAt = block.timestamp;
                    
                    emit PaymentExecuted(requestId, currency, cryptoAmount, rate);
                    success = true;
                } catch {
                    continue; // Transfer failed, try next currency
                }
            }
        }
        
        // If no currency worked
        if (!success) {
            _failPayment(requestId, "Insufficient funds in all currencies");
        }
    }
    
    // Internal: Fail payment
    function _failPayment(bytes32 requestId, string memory reason) internal {
        PaymentRequest storage request = payments[requestId];
        request.status = PaymentStatus.FAILED;
        request.failureReason = reason;
        emit PaymentFailed(requestId, reason);
    }
    
    // Cancel queued payment (by payee, before execution)
    function cancelPayment(bytes32 requestId) external {
        PaymentRequest storage request = payments[requestId];
        
        // Verify payee
        IMandateRegistry.Mandate memory mandate = mandateRegistry.getMandate(
            request.mandateId
        );
        require(mandate.payee == msg.sender, "Not the payee");
        require(request.status == PaymentStatus.QUEUED, "Not queued");
        
        request.status = PaymentStatus.FAILED;
        request.failureReason = "Cancelled by payee";
        
        _removeFromQueueById(requestId);
        
        emit PaymentCancelled(requestId, msg.sender);
    }
    
    // View functions
    function getPayment(bytes32 requestId) 
        external view returns (PaymentRequest memory) 
    {
        return payments[requestId];
    }
    
    function getMandatePayments(bytes32 mandateId) 
        external view returns (bytes32[] memory) 
    {
        return mandatePayments[mandateId];
    }
    
    function getQueuedPayments() external view returns (bytes32[] memory) {
        return pendingQueue;
    }
    
    function getDuePayments() external view returns (bytes32[] memory) {
        uint256 count = 0;
        
        for (uint i = 0; i < pendingQueue.length; i++) {
            if (block.timestamp >= payments[pendingQueue[i]].actionDate) {
                count++;
            }
        }
        
        bytes32[] memory due = new bytes32[](count);
        uint256 index = 0;
        
        for (uint i = 0; i < pendingQueue.length; i++) {
            if (block.timestamp >= payments[pendingQueue[i]].actionDate) {
                due[index++] = pendingQueue[i];
            }
        }
        
        return due;
    }
    
    function getQueueLength() external view returns (uint256) {
        return pendingQueue.length;
    }
    
    // Internal: Remove from queue by index
    function _removeFromQueue(uint256 index) internal {
        require(index < pendingQueue.length, "Invalid index");
        
        bytes32 requestId = pendingQueue[index];
        bytes32 lastRequestId = pendingQueue[pendingQueue.length - 1];
        
        pendingQueue[index] = lastRequestId;
        queueIndex[lastRequestId] = index;
        
        pendingQueue.pop();
        delete queueIndex[requestId];
    }
    
    // Internal: Remove from queue by ID
    function _removeFromQueueById(bytes32 requestId) internal {
        uint256 index = queueIndex[requestId];
        if (index < pendingQueue.length && pendingQueue[index] == requestId) {
            _removeFromQueue(index);
        }
    }
}
```

### Files
- `contracts/core/PaymentQueue.sol`
- `contracts/interfaces/IPaymentQueue.sol`
- `scripts/deploy-payment-queue.ts`

---

## Task 3.3: Payment Submission UI (Payee)

### Description
Build the UI for payees to submit payment requests.

### Component

```tsx
// app/payee/payments/submit/page.tsx

'use client';

import { useState } from 'react';
import { useAccount, useWriteContract, useReadContract } from 'wagmi';
import { parseUnits } from 'viem';

export default function SubmitPaymentPage() {
    const { address } = useAccount();
    const { writeContract, isPending, isSuccess, data: txHash } = useWriteContract();
    
    const [selectedMandate, setSelectedMandate] = useState<string>('');
    const [amount, setAmount] = useState<string>('');
    const [actionDate, setActionDate] = useState<string>('');
    const [reference, setReference] = useState<string>('');
    
    // Fetch payee's active mandates
    const { data: mandateIds } = useReadContract({
        address: MANDATE_REGISTRY_ADDRESS,
        abi: MANDATE_REGISTRY_ABI,
        functionName: 'getPayeeMandates',
        args: [address]
    });
    
    // Fetch selected mandate details
    const { data: mandate } = useReadContract({
        address: MANDATE_REGISTRY_ADDRESS,
        abi: MANDATE_REGISTRY_ABI,
        functionName: 'getMandate',
        args: [selectedMandate],
        enabled: !!selectedMandate
    });
    
    const handleSubmit = async () => {
        if (!selectedMandate || !amount || !actionDate) {
            alert('Please fill all required fields');
            return;
        }
        
        // Validate amount against mandate max
        const amountBigInt = parseUnits(amount, 8);
        if (mandate && amountBigInt > mandate.maxAmount) {
            alert(`Amount exceeds mandate maximum of ${formatAmount(mandate.maxAmount)}`);
            return;
        }
        
        const actionDateTimestamp = BigInt(new Date(actionDate).getTime() / 1000);
        
        writeContract({
            address: PAYMENT_QUEUE_ADDRESS,
            abi: PAYMENT_QUEUE_ABI,
            functionName: 'submitPaymentRequest',
            args: [
                selectedMandate,
                amountBigInt,
                actionDateTimestamp,
                reference
            ]
        });
    };
    
    return (
        <div className="max-w-2xl mx-auto p-6">
            <h1 className="text-2xl font-bold mb-6">Submit Payment Request</h1>
            
            {isSuccess ? (
                <div className="text-center p-8 bg-green-50 rounded-lg">
                    <div className="text-green-600 text-4xl mb-4">✓</div>
                    <h2 className="text-xl font-semibold mb-2">Payment Submitted!</h2>
                    <p className="text-gray-600 mb-4">
                        Your payment request has been queued for execution on the action date.
                    </p>
                    <p className="text-sm font-mono text-gray-500">
                        Tx: {txHash}
                    </p>
                    <div className="mt-6 flex gap-4 justify-center">
                        <a href="/payee/payments" className="btn-secondary">
                            View Payments
                        </a>
                        <button 
                            onClick={() => window.location.reload()}
                            className="btn-primary"
                        >
                            Submit Another
                        </button>
                    </div>
                </div>
            ) : (
                <div className="space-y-6">
                    {/* Mandate Selection */}
                    <div>
                        <label className="block text-sm font-medium mb-1">
                            Select Mandate *
                        </label>
                        <select
                            value={selectedMandate}
                            onChange={(e) => setSelectedMandate(e.target.value)}
                            className="w-full p-3 border rounded-lg"
                        >
                            <option value="">Choose a mandate...</option>
                            {/* Map active mandates */}
                        </select>
                    </div>
                    
                    {/* Mandate Details */}
                    {mandate && (
                        <div className="p-4 bg-gray-50 rounded-lg">
                            <h3 className="font-medium mb-2">Mandate Details</h3>
                            <div className="grid grid-cols-2 gap-4 text-sm">
                                <div>
                                    <span className="text-gray-500">Payer:</span>
                                    <span className="ml-2 font-mono">
                                        {shortenAddress(mandate.payer)}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-gray-500">Type:</span>
                                    <span className="ml-2">
                                        {mandate.mandateType === 0 ? 'Recurring' : 'Once-Off'}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-gray-500">Collection Amount:</span>
                                    <span className="ml-2">
                                        {formatAmount(mandate.collectionAmount)} {mandate.baseCurrency}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-gray-500">Max Amount:</span>
                                    <span className="ml-2">
                                        {formatAmount(mandate.maxAmount)} {mandate.baseCurrency}
                                    </span>
                                </div>
                            </div>
                        </div>
                    )}
                    
                    {/* Amount */}
                    <div>
                        <label className="block text-sm font-medium mb-1">
                            Amount *
                        </label>
                        <div className="flex">
                            <input
                                type="number"
                                value={amount}
                                onChange={(e) => setAmount(e.target.value)}
                                className="flex-1 p-3 border rounded-l-lg"
                                placeholder="100.00"
                                step="0.01"
                            />
                            <span className="p-3 border-t border-r border-b rounded-r-lg bg-gray-50">
                                {mandate?.baseCurrency || 'USD'}
                            </span>
                        </div>
                        {mandate && (
                            <p className="text-sm text-gray-500 mt-1">
                                Max: {formatAmount(mandate.maxAmount)} {mandate.baseCurrency}
                            </p>
                        )}
                    </div>
                    
                    {/* Action Date */}
                    <div>
                        <label className="block text-sm font-medium mb-1">
                            Action Date (Due Date) *
                        </label>
                        <input
                            type="date"
                            value={actionDate}
                            onChange={(e) => setActionDate(e.target.value)}
                            className="w-full p-3 border rounded-lg"
                            min={new Date().toISOString().split('T')[0]}
                        />
                        <p className="text-sm text-gray-500 mt-1">
                            Payment will be executed on this date
                        </p>
                    </div>
                    
                    {/* Reference */}
                    <div>
                        <label className="block text-sm font-medium mb-1">
                            Reference (Optional)
                        </label>
                        <input
                            type="text"
                            value={reference}
                            onChange={(e) => setReference(e.target.value)}
                            className="w-full p-3 border rounded-lg"
                            placeholder="INV-2024-001"
                        />
                    </div>
                    
                    {/* Submit */}
                    <button
                        onClick={handleSubmit}
                        disabled={isPending || !selectedMandate || !amount || !actionDate}
                        className="w-full p-3 bg-blue-600 text-white rounded-lg disabled:opacity-50"
                    >
                        {isPending ? 'Submitting...' : 'Submit Payment Request'}
                    </button>
                </div>
            )}
        </div>
    );
}
```

### Files
- `app/payee/payments/submit/page.tsx`
- `components/payments/PaymentForm.tsx`
- `components/payments/MandateSelector.tsx`

---

## Task 3.4: Batch Payment Upload

### Description
Build file upload for batch payment submissions (CSV, XML, JSON).

### Component

```tsx
// app/payee/payments/batch/page.tsx

'use client';

import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';

type FileFormat = 'csv' | 'xml' | 'json';

interface PaymentRow {
    mandateId: string;
    amount: string;
    actionDate: string;
    reference: string;
    valid: boolean;
    error?: string;
}

export default function BatchUploadPage() {
    const [format, setFormat] = useState<FileFormat>('csv');
    const [payments, setPayments] = useState<PaymentRow[]>([]);
    const [isUploading, setIsUploading] = useState(false);
    
    const onDrop = useCallback(async (files: File[]) => {
        const file = files[0];
        if (!file) return;
        
        const text = await file.text();
        let parsed: PaymentRow[] = [];
        
        switch (format) {
            case 'csv':
                parsed = parseCSV(text);
                break;
            case 'xml':
                parsed = parseXML(text);
                break;
            case 'json':
                parsed = parseJSON(text);
                break;
        }
        
        // Validate each row
        const validated = await validatePayments(parsed);
        setPayments(validated);
    }, [format]);
    
    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            'text/csv': ['.csv'],
            'application/xml': ['.xml'],
            'application/json': ['.json']
        },
        maxFiles: 1
    });
    
    const validPayments = payments.filter(p => p.valid);
    const invalidPayments = payments.filter(p => !p.valid);
    
    return (
        <div className="max-w-4xl mx-auto p-6">
            <h1 className="text-2xl font-bold mb-6">Batch Payment Upload</h1>
            
            {/* Format Selection */}
            <div className="mb-6">
                <label className="block text-sm font-medium mb-2">
                    File Format
                </label>
                <div className="flex gap-4">
                    {(['csv', 'xml', 'json'] as FileFormat[]).map((f) => (
                        <label key={f} className="flex items-center">
                            <input
                                type="radio"
                                value={f}
                                checked={format === f}
                                onChange={() => setFormat(f)}
                                className="mr-2"
                            />
                            {f.toUpperCase()}
                        </label>
                    ))}
                </div>
            </div>
            
            {/* Dropzone */}
            <div
                {...getRootProps()}
                className={`border-2 border-dashed rounded-lg p-12 text-center cursor-pointer
                    ${isDragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300'}`}
            >
                <input {...getInputProps()} />
                <p className="text-gray-600">
                    {isDragActive
                        ? 'Drop the file here...'
                        : `Drag & drop a ${format.toUpperCase()} file, or click to select`}
                </p>
            </div>
            
            {/* Template Download */}
            <div className="mt-4 text-sm text-gray-500">
                <a href={`/templates/payments.${format}`} className="text-blue-600">
                    Download template
                </a>
            </div>
            
            {/* Preview */}
            {payments.length > 0 && (
                <div className="mt-8">
                    <h2 className="text-lg font-semibold mb-4">
                        Preview ({validPayments.length} valid, {invalidPayments.length} invalid)
                    </h2>
                    
                    <div className="border rounded-lg overflow-hidden">
                        <table className="w-full">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="p-3 text-left">Status</th>
                                    <th className="p-3 text-left">Mandate ID</th>
                                    <th className="p-3 text-left">Amount</th>
                                    <th className="p-3 text-left">Action Date</th>
                                    <th className="p-3 text-left">Reference</th>
                                </tr>
                            </thead>
                            <tbody>
                                {payments.map((p, i) => (
                                    <tr key={i} className={p.valid ? '' : 'bg-red-50'}>
                                        <td className="p-3">
                                            {p.valid ? (
                                                <span className="text-green-600">✓</span>
                                            ) : (
                                                <span className="text-red-600" title={p.error}>✗</span>
                                            )}
                                        </td>
                                        <td className="p-3 font-mono text-sm">
                                            {shortenId(p.mandateId)}
                                        </td>
                                        <td className="p-3">{p.amount}</td>
                                        <td className="p-3">{p.actionDate}</td>
                                        <td className="p-3">{p.reference}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    
                    {/* Submit */}
                    <div className="mt-6 flex gap-4">
                        <button
                            onClick={() => setPayments([])}
                            className="px-6 py-3 border rounded-lg"
                        >
                            Clear
                        </button>
                        <button
                            onClick={handleBatchSubmit}
                            disabled={validPayments.length === 0 || isUploading}
                            className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-lg disabled:opacity-50"
                        >
                            {isUploading 
                                ? 'Submitting...' 
                                : `Submit ${validPayments.length} Payments`}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

// Parsers
function parseCSV(text: string): PaymentRow[] {
    const lines = text.trim().split('\n');
    const headers = lines[0].split(',');
    
    return lines.slice(1).map(line => {
        const values = line.split(',');
        return {
            mandateId: values[0]?.trim() || '',
            amount: values[1]?.trim() || '',
            actionDate: values[2]?.trim() || '',
            reference: values[3]?.trim() || '',
            valid: true
        };
    });
}

function parseXML(text: string): PaymentRow[] {
    const parser = new DOMParser();
    const doc = parser.parseFromString(text, 'text/xml');
    const payments = doc.querySelectorAll('payment');
    
    return Array.from(payments).map(p => ({
        mandateId: p.querySelector('mandateId')?.textContent || '',
        amount: p.querySelector('amount')?.textContent || '',
        actionDate: p.querySelector('actionDate')?.textContent || '',
        reference: p.querySelector('reference')?.textContent || '',
        valid: true
    }));
}

function parseJSON(text: string): PaymentRow[] {
    const data = JSON.parse(text);
    return (data.payments || data).map((p: any) => ({
        mandateId: p.mandateId || p.mandate_id || '',
        amount: String(p.amount || ''),
        actionDate: p.actionDate || p.action_date || '',
        reference: p.reference || '',
        valid: true
    }));
}
```

### Template Files

**CSV Template:**
```csv
mandateId,amount,actionDate,reference
0x1234...,100.00,2024-02-15,INV-001
0x5678...,250.00,2024-02-15,INV-002
```

**XML Template:**
```xml
<?xml version="1.0" encoding="UTF-8"?>
<payments>
    <payment>
        <mandateId>0x1234...</mandateId>
        <amount>100.00</amount>
        <actionDate>2024-02-15</actionDate>
        <reference>INV-001</reference>
    </payment>
</payments>
```

**JSON Template:**
```json
{
    "payments": [
        {
            "mandateId": "0x1234...",
            "amount": 100.00,
            "actionDate": "2024-02-15",
            "reference": "INV-001"
        }
    ]
}
```

### Files
- `app/payee/payments/batch/page.tsx`
- `components/payments/BatchUploader.tsx`
- `lib/parsers/csv.ts`
- `lib/parsers/xml.ts`
- `lib/parsers/json.ts`
- `public/templates/payments.csv`
- `public/templates/payments.xml`
- `public/templates/payments.json`

---

## Task 3.5: Payment Queue Dashboard

### Description
Build UI to view queued and executed payments.

### Component

```tsx
// app/payee/payments/page.tsx

'use client';

import { useState } from 'react';
import { useAccount, useReadContract } from 'wagmi';

type StatusFilter = 'all' | 'queued' | 'completed' | 'failed';

export default function PaymentsPage() {
    const { address } = useAccount();
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
    
    return (
        <div className="max-w-6xl mx-auto p-6">
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-2xl font-bold">Payment Requests</h1>
                <div className="flex gap-4">
                    <a href="/payee/payments/submit" className="btn-primary">
                        New Payment
                    </a>
                    <a href="/payee/payments/batch" className="btn-secondary">
                        Batch Upload
                    </a>
                </div>
            </div>
            
            {/* Stats */}
            <div className="grid grid-cols-4 gap-4 mb-6">
                <StatCard title="Queued" value={12} color="yellow" />
                <StatCard title="Due Today" value={3} color="orange" />
                <StatCard title="Completed" value={156} color="green" />
                <StatCard title="Failed" value={2} color="red" />
            </div>
            
            {/* Filters */}
            <div className="flex gap-2 mb-6">
                {(['all', 'queued', 'completed', 'failed'] as StatusFilter[]).map((s) => (
                    <button
                        key={s}
                        onClick={() => setStatusFilter(s)}
                        className={`px-4 py-2 rounded-lg ${
                            statusFilter === s
                                ? 'bg-blue-600 text-white'
                                : 'bg-gray-100'
                        }`}
                    >
                        {s.charAt(0).toUpperCase() + s.slice(1)}
                    </button>
                ))}
            </div>
            
            {/* Payments Table */}
            <div className="border rounded-lg overflow-hidden">
                <table className="w-full">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="p-3 text-left">Status</th>
                            <th className="p-3 text-left">Mandate</th>
                            <th className="p-3 text-left">Payer</th>
                            <th className="p-3 text-left">Amount</th>
                            <th className="p-3 text-left">Action Date</th>
                            <th className="p-3 text-left">Reference</th>
                            <th className="p-3 text-left">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {/* Map payments */}
                        <PaymentRow payment={payment} />
                    </tbody>
                </table>
            </div>
        </div>
    );
}

function PaymentRow({ payment }) {
    const statusColors = {
        QUEUED: 'bg-yellow-100 text-yellow-800',
        PROCESSING: 'bg-blue-100 text-blue-800',
        COMPLETED: 'bg-green-100 text-green-800',
        FAILED: 'bg-red-100 text-red-800'
    };
    
    return (
        <tr className="border-t">
            <td className="p-3">
                <span className={`px-2 py-1 rounded-full text-xs ${statusColors[payment.status]}`}>
                    {payment.status}
                </span>
            </td>
            <td className="p-3 font-mono text-sm">
                {shortenId(payment.mandateId)}
            </td>
            <td className="p-3 font-mono text-sm">
                {shortenAddress(payment.payer)}
            </td>
            <td className="p-3">
                {payment.status === 'COMPLETED' ? (
                    <div>
                        <div>{formatCrypto(payment.executedAmount, payment.executedCurrency)}</div>
                        <div className="text-xs text-gray-500">
                            ({formatAmount(payment.requestedAmount)} {payment.baseCurrency})
                        </div>
                    </div>
                ) : (
                    <div>{formatAmount(payment.requestedAmount)} {payment.baseCurrency}</div>
                )}
            </td>
            <td className="p-3">{formatDate(payment.actionDate)}</td>
            <td className="p-3">{payment.reference || '-'}</td>
            <td className="p-3">
                {payment.status === 'QUEUED' && (
                    <button className="text-red-600 text-sm">Cancel</button>
                )}
                {payment.status === 'COMPLETED' && (
                    <a href={`/tx/${payment.txHash}`} className="text-blue-600 text-sm">
                        View Tx
                    </a>
                )}
            </td>
        </tr>
    );
}
```

### Files
- `app/payee/payments/page.tsx`
- `components/payments/PaymentRow.tsx`
- `components/payments/PaymentFilters.tsx`

---

## Task 3.6: Payment Execution Keeper

### Description
Create a keeper/scheduler service to execute due payments.

### Keeper Service

```typescript
// services/payment-keeper.ts

import { createPublicClient, createWalletClient, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { blockdagAwakening } from '@/lib/chains';
import { PAYMENT_QUEUE_ADDRESS, PAYMENT_QUEUE_ABI } from '@/lib/contracts';

const BATCH_SIZE = 10;
const INTERVAL_MS = 60000; // 1 minute

class PaymentKeeper {
    private client: ReturnType<typeof createPublicClient>;
    private walletClient: ReturnType<typeof createWalletClient>;
    private isRunning: boolean = false;
    
    constructor() {
        this.client = createPublicClient({
            chain: blockdagAwakening,
            transport: http()
        });
        
        const account = privateKeyToAccount(process.env.KEEPER_PRIVATE_KEY as `0x${string}`);
        
        this.walletClient = createWalletClient({
            account,
            chain: blockdagAwakening,
            transport: http()
        });
    }
    
    async start() {
        console.log('Payment Keeper started');
        this.isRunning = true;
        
        while (this.isRunning) {
            try {
                await this.executeDuePayments();
            } catch (error) {
                console.error('Error executing payments:', error);
            }
            
            await this.sleep(INTERVAL_MS);
        }
    }
    
    async stop() {
        this.isRunning = false;
        console.log('Payment Keeper stopped');
    }
    
    private async executeDuePayments() {
        // Get due payments
        const duePayments = await this.client.readContract({
            address: PAYMENT_QUEUE_ADDRESS,
            abi: PAYMENT_QUEUE_ABI,
            functionName: 'getDuePayments'
        });
        
        if (duePayments.length === 0) {
            console.log('No due payments');
            return;
        }
        
        console.log(`Found ${duePayments.length} due payments`);
        
        // Execute in batches
        const { request } = await this.client.simulateContract({
            address: PAYMENT_QUEUE_ADDRESS,
            abi: PAYMENT_QUEUE_ABI,
            functionName: 'executeDuePayments',
            args: [BigInt(BATCH_SIZE)]
        });
        
        const txHash = await this.walletClient.writeContract(request);
        console.log(`Executed payments, tx: ${txHash}`);
        
        // Wait for confirmation
        await this.client.waitForTransactionReceipt({ hash: txHash });
        console.log('Payments confirmed');
    }
    
    private sleep(ms: number) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Run keeper
const keeper = new PaymentKeeper();
keeper.start();

// Handle shutdown
process.on('SIGINT', () => keeper.stop());
process.on('SIGTERM', () => keeper.stop());
```

### Files
- `services/payment-keeper.ts`
- `scripts/run-keeper.ts`

---

## Deployment Checklist

### Contracts
- [ ] PriceOracle deployed
- [ ] PriceOracle verified
- [ ] Price feeds configured
- [ ] PaymentQueue deployed
- [ ] PaymentQueue verified
- [ ] PaymentQueue linked to MandateRegistry
- [ ] PaymentQueue linked to PriceOracle

### Frontend
- [ ] Payment submission UI working
- [ ] Batch upload UI working (CSV, XML, JSON)
- [ ] Payment queue dashboard working
- [ ] Payment status updates working

### Services
- [ ] Payment keeper deployed
- [ ] Keeper wallet funded
- [ ] Keeper monitoring set up

### Testing
- [ ] Can submit single payment
- [ ] Can batch submit payments
- [ ] Can cancel queued payment
- [ ] Keeper executes due payments
- [ ] Multi-currency fallback works
- [ ] Oracle rates fetched correctly
- [ ] Failed payments logged correctly

---

## Files Summary

| File | Purpose |
|------|---------|
| `contracts/oracle/PriceOracle.sol` | Exchange rate oracle |
| `contracts/core/PaymentQueue.sol` | Payment queue contract |
| `app/payee/payments/submit/page.tsx` | Single payment submission |
| `app/payee/payments/batch/page.tsx` | Batch file upload |
| `app/payee/payments/page.tsx` | Payment dashboard |
| `services/payment-keeper.ts` | Execution service |
| `lib/parsers/*.ts` | File format parsers |

---

## Next Phase

After Phase 3 completion:
- Phase 4: Integration & API (REST API, webhooks, reporting)
