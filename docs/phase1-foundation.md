# Phase 1: Foundation (Weeks 1-2)

## Overview

Phase 1 establishes the core infrastructure for the Crypto Debit Order system. This includes deploying registry contracts, setting up wallet connections, and building the basic registration UI.

---

## Goals

- Deploy PayerRegistry and PayeeRegistry contracts
- Build registration UI for both payers and payees
- Implement wallet connection (MetaMask, WalletConnect)
- Set up multi-currency configuration for payees
- Deploy to BlockDAG Awakening testnet

---

## Task 1.1: Deploy PayerRegistry Contract

### Description
Deploy the PayerRegistry contract that allows individuals to register as payers.

### Contract: PayerRegistry.sol

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract PayerRegistry {
    
    struct Payer {
        address walletAddress;
        string name;
        bool isRegistered;
        uint256 registeredAt;
        uint256 updatedAt;
    }
    
    mapping(address => Payer) public payers;
    address[] public payerList;
    
    event PayerRegistered(address indexed payer, string name, uint256 timestamp);
    event PayerUpdated(address indexed payer, string name, uint256 timestamp);
    
    function register(string calldata name) external {
        require(!payers[msg.sender].isRegistered, "Already registered");
        
        payers[msg.sender] = Payer({
            walletAddress: msg.sender,
            name: name,
            isRegistered: true,
            registeredAt: block.timestamp,
            updatedAt: block.timestamp
        });
        
        payerList.push(msg.sender);
        
        emit PayerRegistered(msg.sender, name, block.timestamp);
    }
    
    function updateName(string calldata name) external {
        require(payers[msg.sender].isRegistered, "Not registered");
        
        payers[msg.sender].name = name;
        payers[msg.sender].updatedAt = block.timestamp;
        
        emit PayerUpdated(msg.sender, name, block.timestamp);
    }
    
    function getPayer(address payer) external view returns (Payer memory) {
        return payers[payer];
    }
    
    function isRegisteredPayer(address payer) external view returns (bool) {
        return payers[payer].isRegistered;
    }
    
    function getPayerCount() external view returns (uint256) {
        return payerList.length;
    }
}
```

### Deployment Steps
1. Compile with Solidity 0.8.20+
2. Deploy to BlockDAG Awakening (Chain ID: 1043)
3. Verify on explorer
4. Store contract address in config

### Files
- `contracts/core/PayerRegistry.sol`
- `scripts/deploy-payer-registry.ts`

---

## Task 1.2: Deploy PayeeRegistry Contract

### Description
Deploy the PayeeRegistry contract for institutions/merchants to register with their accepted currencies.

### Contract: PayeeRegistry.sol

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";

contract PayeeRegistry is Ownable {
    
    struct Payee {
        address walletAddress;
        string businessName;
        string businessId;
        string contactEmail;
        address[] acceptedCurrencies;
        bool isVerified;
        bool isActive;
        uint256 registeredAt;
        uint256 updatedAt;
    }
    
    mapping(address => Payee) public payees;
    mapping(address => mapping(address => bool)) public payeeAcceptsCurrency;
    address[] public payeeList;
    
    // Supported currencies registry
    mapping(address => bool) public supportedCurrencies;
    address[] public currencyList;
    
    event PayeeRegistered(address indexed payee, string businessName, uint256 timestamp);
    event PayeeUpdated(address indexed payee, uint256 timestamp);
    event CurrencyAdded(address indexed payee, address indexed currency);
    event CurrencyRemoved(address indexed payee, address indexed currency);
    event PayeeVerified(address indexed payee, address indexed verifier);
    event SupportedCurrencyAdded(address indexed currency, string symbol);
    
    constructor() Ownable(msg.sender) {}
    
    // Admin: Add supported currency
    function addSupportedCurrency(address currency) external onlyOwner {
        require(!supportedCurrencies[currency], "Already supported");
        supportedCurrencies[currency] = true;
        currencyList.push(currency);
        emit SupportedCurrencyAdded(currency, ""); // Could fetch symbol from ERC20
    }
    
    // Register as a payee
    function register(
        string calldata businessName,
        string calldata businessId,
        string calldata contactEmail,
        address[] calldata acceptedCurrencies
    ) external {
        require(!payees[msg.sender].isActive, "Already registered");
        require(bytes(businessName).length > 0, "Business name required");
        require(acceptedCurrencies.length > 0, "Need at least one currency");
        
        // Validate all currencies are supported
        for (uint i = 0; i < acceptedCurrencies.length; i++) {
            require(
                supportedCurrencies[acceptedCurrencies[i]],
                "Currency not supported"
            );
        }
        
        payees[msg.sender] = Payee({
            walletAddress: msg.sender,
            businessName: businessName,
            businessId: businessId,
            contactEmail: contactEmail,
            acceptedCurrencies: acceptedCurrencies,
            isVerified: false,
            isActive: true,
            registeredAt: block.timestamp,
            updatedAt: block.timestamp
        });
        
        // Update quick lookup
        for (uint i = 0; i < acceptedCurrencies.length; i++) {
            payeeAcceptsCurrency[msg.sender][acceptedCurrencies[i]] = true;
        }
        
        payeeList.push(msg.sender);
        
        emit PayeeRegistered(msg.sender, businessName, block.timestamp);
    }
    
    // Update business details
    function updateDetails(
        string calldata businessName,
        string calldata businessId,
        string calldata contactEmail
    ) external {
        require(payees[msg.sender].isActive, "Not registered");
        
        payees[msg.sender].businessName = businessName;
        payees[msg.sender].businessId = businessId;
        payees[msg.sender].contactEmail = contactEmail;
        payees[msg.sender].updatedAt = block.timestamp;
        
        emit PayeeUpdated(msg.sender, block.timestamp);
    }
    
    // Add accepted currency
    function addAcceptedCurrency(address currency) external {
        require(payees[msg.sender].isActive, "Not registered");
        require(supportedCurrencies[currency], "Currency not supported");
        require(!payeeAcceptsCurrency[msg.sender][currency], "Already accepted");
        
        payees[msg.sender].acceptedCurrencies.push(currency);
        payeeAcceptsCurrency[msg.sender][currency] = true;
        payees[msg.sender].updatedAt = block.timestamp;
        
        emit CurrencyAdded(msg.sender, currency);
    }
    
    // Remove accepted currency
    function removeAcceptedCurrency(address currency) external {
        require(payees[msg.sender].isActive, "Not registered");
        require(payeeAcceptsCurrency[msg.sender][currency], "Not accepted");
        require(
            payees[msg.sender].acceptedCurrencies.length > 1,
            "Need at least one currency"
        );
        
        payeeAcceptsCurrency[msg.sender][currency] = false;
        _removeFromArray(payees[msg.sender].acceptedCurrencies, currency);
        payees[msg.sender].updatedAt = block.timestamp;
        
        emit CurrencyRemoved(msg.sender, currency);
    }
    
    // Admin: Verify payee
    function verifyPayee(address payee) external onlyOwner {
        require(payees[payee].isActive, "Payee not registered");
        payees[payee].isVerified = true;
        emit PayeeVerified(payee, msg.sender);
    }
    
    // View functions
    function getPayee(address payee) external view returns (Payee memory) {
        return payees[payee];
    }
    
    function isRegisteredPayee(address payee) external view returns (bool) {
        return payees[payee].isActive;
    }
    
    function acceptsCurrency(
        address payee,
        address currency
    ) external view returns (bool) {
        return payeeAcceptsCurrency[payee][currency];
    }
    
    function getAcceptedCurrencies(
        address payee
    ) external view returns (address[] memory) {
        return payees[payee].acceptedCurrencies;
    }
    
    function getSupportedCurrencies() external view returns (address[] memory) {
        return currencyList;
    }
    
    function getPayeeCount() external view returns (uint256) {
        return payeeList.length;
    }
    
    // Internal helper
    function _removeFromArray(address[] storage arr, address value) internal {
        for (uint i = 0; i < arr.length; i++) {
            if (arr[i] == value) {
                arr[i] = arr[arr.length - 1];
                arr.pop();
                break;
            }
        }
    }
}
```

### Deployment Steps
1. Compile contract
2. Deploy to BlockDAG Awakening
3. Add initial supported currencies (stablecoins, major tokens)
4. Verify on explorer

### Initial Supported Currencies
| Currency | Type | Notes |
|----------|------|-------|
| USDT | Stablecoin | Widely used |
| USDC | Stablecoin | Circle-backed |
| DAI | Stablecoin | Decentralized |
| WETH | Wrapped ETH | Major crypto |
| WBTC | Wrapped BTC | Bitcoin exposure |
| Native | Chain token | BlockDAG native |

### Files
- `contracts/core/PayeeRegistry.sol`
- `scripts/deploy-payee-registry.ts`
- `scripts/add-supported-currencies.ts`

---

## Task 1.3: Create Payer Registration UI

### Description
Build the registration page for payers to connect wallet and register.

### UI Flow
```
1. Landing page → "Register as Payer" button
2. Connect wallet (MetaMask/WalletConnect)
3. Enter display name (optional)
4. Sign transaction to register
5. Success confirmation
```

### Component: PayerRegistration

```tsx
// app/payer/register/page.tsx

'use client';

import { useState } from 'react';
import { useAccount, useConnect, useWriteContract } from 'wagmi';
import { PAYER_REGISTRY_ABI, PAYER_REGISTRY_ADDRESS } from '@/lib/contracts';

export default function PayerRegistrationPage() {
    const { address, isConnected } = useAccount();
    const { connect, connectors } = useConnect();
    const { writeContract, isPending, isSuccess } = useWriteContract();
    
    const [name, setName] = useState('');
    
    const handleRegister = async () => {
        writeContract({
            address: PAYER_REGISTRY_ADDRESS,
            abi: PAYER_REGISTRY_ABI,
            functionName: 'register',
            args: [name || 'Anonymous Payer']
        });
    };
    
    return (
        <div className="max-w-md mx-auto p-6">
            <h1 className="text-2xl font-bold mb-6">Register as Payer</h1>
            
            {!isConnected ? (
                <div className="space-y-4">
                    <p className="text-gray-600">
                        Connect your wallet to register as a payer
                    </p>
                    {connectors.map((connector) => (
                        <button
                            key={connector.id}
                            onClick={() => connect({ connector })}
                            className="w-full p-3 border rounded-lg hover:bg-gray-50"
                        >
                            Connect {connector.name}
                        </button>
                    ))}
                </div>
            ) : isSuccess ? (
                <div className="text-center">
                    <div className="text-green-600 text-xl mb-4">✓</div>
                    <h2 className="text-xl font-semibold mb-2">
                        Registration Successful!
                    </h2>
                    <p className="text-gray-600 mb-4">
                        Your wallet is now registered as a payer.
                    </p>
                    <a href="/payer/dashboard" className="text-blue-600">
                        Go to Dashboard →
                    </a>
                </div>
            ) : (
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium mb-1">
                            Connected Wallet
                        </label>
                        <div className="p-3 bg-gray-100 rounded-lg font-mono text-sm">
                            {address}
                        </div>
                    </div>
                    
                    <div>
                        <label className="block text-sm font-medium mb-1">
                            Display Name (Optional)
                        </label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Your name"
                            className="w-full p-3 border rounded-lg"
                        />
                    </div>
                    
                    <button
                        onClick={handleRegister}
                        disabled={isPending}
                        className="w-full p-3 bg-blue-600 text-white rounded-lg 
                                   disabled:opacity-50"
                    >
                        {isPending ? 'Registering...' : 'Register'}
                    </button>
                    
                    <p className="text-sm text-gray-500 text-center">
                        This will create a transaction on the blockchain
                    </p>
                </div>
            )}
        </div>
    );
}
```

### Files
- `app/payer/register/page.tsx`
- `components/payer/RegistrationForm.tsx`
- `components/common/WalletConnect.tsx`

---

## Task 1.4: Create Payee Registration UI

### Description
Build the registration page for payees (institutions) with currency selection.

### UI Flow
```
1. Landing page → "Register as Payee" button
2. Connect wallet
3. Enter business details:
   - Business Name (required)
   - Business ID (registration number)
   - Contact Email
4. Select accepted currencies (at least one)
5. Sign transaction
6. Success confirmation
```

### Component: PayeeRegistration

```tsx
// app/payee/register/page.tsx

'use client';

import { useState, useEffect } from 'react';
import { useAccount, useConnect, useWriteContract, useReadContract } from 'wagmi';
import { PAYEE_REGISTRY_ABI, PAYEE_REGISTRY_ADDRESS } from '@/lib/contracts';

interface Currency {
    address: string;
    symbol: string;
    name: string;
}

export default function PayeeRegistrationPage() {
    const { address, isConnected } = useAccount();
    const { connect, connectors } = useConnect();
    const { writeContract, isPending, isSuccess } = useWriteContract();
    
    const [businessName, setBusinessName] = useState('');
    const [businessId, setBusinessId] = useState('');
    const [contactEmail, setContactEmail] = useState('');
    const [selectedCurrencies, setSelectedCurrencies] = useState<string[]>([]);
    
    // Fetch supported currencies
    const { data: supportedCurrencies } = useReadContract({
        address: PAYEE_REGISTRY_ADDRESS,
        abi: PAYEE_REGISTRY_ABI,
        functionName: 'getSupportedCurrencies'
    });
    
    // Available currencies with metadata
    const currencies: Currency[] = [
        { address: '0x...', symbol: 'USDT', name: 'Tether USD' },
        { address: '0x...', symbol: 'USDC', name: 'USD Coin' },
        { address: '0x...', symbol: 'DAI', name: 'Dai Stablecoin' },
        { address: '0x...', symbol: 'WETH', name: 'Wrapped Ether' },
        { address: '0x...', symbol: 'WBTC', name: 'Wrapped Bitcoin' }
    ];
    
    const toggleCurrency = (currencyAddress: string) => {
        setSelectedCurrencies(prev =>
            prev.includes(currencyAddress)
                ? prev.filter(c => c !== currencyAddress)
                : [...prev, currencyAddress]
        );
    };
    
    const handleRegister = async () => {
        if (!businessName || selectedCurrencies.length === 0) {
            alert('Please fill required fields');
            return;
        }
        
        writeContract({
            address: PAYEE_REGISTRY_ADDRESS,
            abi: PAYEE_REGISTRY_ABI,
            functionName: 'register',
            args: [businessName, businessId, contactEmail, selectedCurrencies]
        });
    };
    
    return (
        <div className="max-w-lg mx-auto p-6">
            <h1 className="text-2xl font-bold mb-6">Register as Payee</h1>
            
            {!isConnected ? (
                <div className="space-y-4">
                    <p className="text-gray-600">
                        Connect your business wallet to register
                    </p>
                    {connectors.map((connector) => (
                        <button
                            key={connector.id}
                            onClick={() => connect({ connector })}
                            className="w-full p-3 border rounded-lg hover:bg-gray-50"
                        >
                            Connect {connector.name}
                        </button>
                    ))}
                </div>
            ) : isSuccess ? (
                <div className="text-center">
                    <div className="text-green-600 text-xl mb-4">✓</div>
                    <h2 className="text-xl font-semibold mb-2">
                        Registration Successful!
                    </h2>
                    <p className="text-gray-600 mb-4">
                        Your business is now registered as a payee.
                    </p>
                    <a href="/payee/dashboard" className="text-blue-600">
                        Go to Dashboard →
                    </a>
                </div>
            ) : (
                <div className="space-y-6">
                    {/* Wallet Display */}
                    <div>
                        <label className="block text-sm font-medium mb-1">
                            Receiving Wallet
                        </label>
                        <div className="p-3 bg-gray-100 rounded-lg font-mono text-sm">
                            {address}
                        </div>
                        <p className="text-xs text-gray-500 mt-1">
                            Payments will be sent to this wallet
                        </p>
                    </div>
                    
                    {/* Business Details */}
                    <div>
                        <label className="block text-sm font-medium mb-1">
                            Business Name *
                        </label>
                        <input
                            type="text"
                            value={businessName}
                            onChange={(e) => setBusinessName(e.target.value)}
                            placeholder="Acme Corporation"
                            className="w-full p-3 border rounded-lg"
                            required
                        />
                    </div>
                    
                    <div>
                        <label className="block text-sm font-medium mb-1">
                            Business Registration Number
                        </label>
                        <input
                            type="text"
                            value={businessId}
                            onChange={(e) => setBusinessId(e.target.value)}
                            placeholder="2024/123456/07"
                            className="w-full p-3 border rounded-lg"
                        />
                    </div>
                    
                    <div>
                        <label className="block text-sm font-medium mb-1">
                            Contact Email
                        </label>
                        <input
                            type="email"
                            value={contactEmail}
                            onChange={(e) => setContactEmail(e.target.value)}
                            placeholder="billing@acme.com"
                            className="w-full p-3 border rounded-lg"
                        />
                    </div>
                    
                    {/* Currency Selection */}
                    <div>
                        <label className="block text-sm font-medium mb-2">
                            Accepted Currencies *
                        </label>
                        <p className="text-xs text-gray-500 mb-3">
                            Select which cryptocurrencies you will accept for payments
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                            {currencies.map((currency) => (
                                <button
                                    key={currency.address}
                                    onClick={() => toggleCurrency(currency.address)}
                                    className={`p-3 border rounded-lg text-left ${
                                        selectedCurrencies.includes(currency.address)
                                            ? 'border-blue-500 bg-blue-50'
                                            : 'hover:bg-gray-50'
                                    }`}
                                >
                                    <div className="font-medium">{currency.symbol}</div>
                                    <div className="text-xs text-gray-500">
                                        {currency.name}
                                    </div>
                                </button>
                            ))}
                        </div>
                        {selectedCurrencies.length === 0 && (
                            <p className="text-red-500 text-sm mt-2">
                                Select at least one currency
                            </p>
                        )}
                    </div>
                    
                    {/* Submit */}
                    <button
                        onClick={handleRegister}
                        disabled={isPending || !businessName || selectedCurrencies.length === 0}
                        className="w-full p-3 bg-blue-600 text-white rounded-lg 
                                   disabled:opacity-50"
                    >
                        {isPending ? 'Registering...' : 'Register Business'}
                    </button>
                </div>
            )}
        </div>
    );
}
```

### Files
- `app/payee/register/page.tsx`
- `components/payee/RegistrationForm.tsx`
- `components/payee/CurrencySelector.tsx`

---

## Task 1.5: Set Up Web3 Integration

### Description
Configure Web3 libraries for wallet connection and contract interaction.

### Dependencies
```json
{
  "dependencies": {
    "wagmi": "^2.x",
    "viem": "^2.x",
    "@tanstack/react-query": "^5.x",
    "@rainbow-me/rainbowkit": "^2.x"
  }
}
```

### Configuration

```typescript
// lib/wagmi-config.ts

import { createConfig, http } from 'wagmi';
import { mainnet } from 'wagmi/chains';
import { metaMask, walletConnect } from 'wagmi/connectors';

// BlockDAG Awakening Chain
const blockdagAwakening = {
    id: 1043,
    name: 'BlockDAG Awakening',
    nativeCurrency: {
        name: 'BDAG',
        symbol: 'BDAG',
        decimals: 18
    },
    rpcUrls: {
        default: {
            http: ['https://rpc.awakening.bdagscan.com']
        }
    },
    blockExplorers: {
        default: {
            name: 'BDAGScan',
            url: 'https://awakening.bdagscan.com'
        }
    }
};

export const config = createConfig({
    chains: [blockdagAwakening],
    connectors: [
        metaMask(),
        walletConnect({
            projectId: process.env.NEXT_PUBLIC_WC_PROJECT_ID!
        })
    ],
    transports: {
        [blockdagAwakening.id]: http()
    }
});
```

### Contract Addresses

```typescript
// lib/contracts.ts

export const CONTRACT_ADDRESSES = {
    PayerRegistry: '0x...',    // Deployed address
    PayeeRegistry: '0x...',    // Deployed address
    MandateRegistry: '0x...',  // Phase 2
    PaymentQueue: '0x...',     // Phase 3
    PriceOracle: '0x...'       // Phase 3
};

export const PAYER_REGISTRY_ADDRESS = CONTRACT_ADDRESSES.PayerRegistry;
export const PAYEE_REGISTRY_ADDRESS = CONTRACT_ADDRESSES.PayeeRegistry;

// ABIs
export { default as PAYER_REGISTRY_ABI } from './abis/PayerRegistry.json';
export { default as PAYEE_REGISTRY_ABI } from './abis/PayeeRegistry.json';
```

### Files
- `lib/wagmi-config.ts`
- `lib/contracts.ts`
- `lib/abis/PayerRegistry.json`
- `lib/abis/PayeeRegistry.json`
- `providers/Web3Provider.tsx`

---

## Task 1.6: Create Landing Page

### Description
Build the main landing page with registration options for payers and payees.

### Component

```tsx
// app/page.tsx

export default function LandingPage() {
    return (
        <div className="min-h-screen">
            {/* Hero */}
            <section className="py-20 px-6 text-center">
                <h1 className="text-4xl font-bold mb-4">
                    Crypto Debit Orders
                </h1>
                <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
                    Automated recurring payments on the blockchain. 
                    Set up mandates, authorize once, pay automatically.
                </p>
                
                <div className="flex gap-4 justify-center">
                    <a
                        href="/payer/register"
                        className="px-6 py-3 bg-blue-600 text-white rounded-lg"
                    >
                        Register as Payer
                    </a>
                    <a
                        href="/payee/register"
                        className="px-6 py-3 border border-blue-600 text-blue-600 rounded-lg"
                    >
                        Register as Payee
                    </a>
                </div>
            </section>
            
            {/* How It Works */}
            <section className="py-16 px-6 bg-gray-50">
                <h2 className="text-2xl font-bold text-center mb-12">
                    How It Works
                </h2>
                
                <div className="max-w-4xl mx-auto grid md:grid-cols-3 gap-8">
                    <div className="text-center">
                        <div className="text-3xl mb-4">1️⃣</div>
                        <h3 className="font-semibold mb-2">Register</h3>
                        <p className="text-gray-600">
                            Connect your wallet and register as a payer or payee
                        </p>
                    </div>
                    <div className="text-center">
                        <div className="text-3xl mb-4">2️⃣</div>
                        <h3 className="font-semibold mb-2">Authorize</h3>
                        <p className="text-gray-600">
                            Payers authorize mandates created by payees
                        </p>
                    </div>
                    <div className="text-center">
                        <div className="text-3xl mb-4">3️⃣</div>
                        <h3 className="font-semibold mb-2">Auto-Pay</h3>
                        <p className="text-gray-600">
                            Payments execute automatically on scheduled dates
                        </p>
                    </div>
                </div>
            </section>
            
            {/* Features */}
            <section className="py-16 px-6">
                <h2 className="text-2xl font-bold text-center mb-12">
                    Features
                </h2>
                
                <div className="max-w-4xl mx-auto grid md:grid-cols-2 gap-6">
                    <FeatureCard
                        title="Multi-Currency"
                        description="Pay in any supported cryptocurrency"
                    />
                    <FeatureCard
                        title="On-Chain"
                        description="Fully transparent and auditable"
                    />
                    <FeatureCard
                        title="Flexible Scheduling"
                        description="Daily, weekly, monthly, or custom"
                    />
                    <FeatureCard
                        title="Real-Time Rates"
                        description="Oracle-powered exchange rates"
                    />
                </div>
            </section>
        </div>
    );
}
```

### Files
- `app/page.tsx`
- `components/landing/FeatureCard.tsx`
- `components/landing/HowItWorks.tsx`

---

## Deployment Checklist

### Contracts
- [ ] PayerRegistry deployed to BlockDAG Awakening
- [ ] PayerRegistry verified on explorer
- [ ] PayeeRegistry deployed
- [ ] PayeeRegistry verified
- [ ] Initial currencies added to PayeeRegistry

### Frontend
- [ ] Web3 config set up
- [ ] Contract ABIs imported
- [ ] Contract addresses configured
- [ ] Payer registration page working
- [ ] Payee registration page working
- [ ] Landing page deployed

### Testing
- [ ] Payer can register
- [ ] Payee can register with currencies
- [ ] Payee can add/remove currencies
- [ ] Wallet connection works (MetaMask)
- [ ] Wallet connection works (WalletConnect)

---

## Files Summary

| File | Purpose |
|------|---------|
| `contracts/core/PayerRegistry.sol` | Payer registration contract |
| `contracts/core/PayeeRegistry.sol` | Payee registration contract |
| `app/payer/register/page.tsx` | Payer registration UI |
| `app/payee/register/page.tsx` | Payee registration UI |
| `app/page.tsx` | Landing page |
| `lib/wagmi-config.ts` | Web3 configuration |
| `lib/contracts.ts` | Contract addresses & ABIs |
| `scripts/deploy-payer-registry.ts` | Deployment script |
| `scripts/deploy-payee-registry.ts` | Deployment script |

---

## Next Phase

After Phase 1 completion:
- Phase 2: Mandate Management (create, authorize, amend, cancel)
