# Revoke Modal Update - Context-Aware Instructions

**Date:** January 8, 2026
**Status:** ✅ Complete
**Issue:** Revoke modal showed instructions for all wallets instead of just the connected one

---

## 🎯 Changes Made

### 1. WalletContext Enhancement
**File:** `contexts/WalletContext.tsx`

**Added State:**
```typescript
const [connectedWalletType, setConnectedWalletType] = useState<WalletType | null>(null);
```

**Updated Interface:**
```typescript
interface WalletContextType {
  // ... existing fields
  connectedWalletType: WalletType | null; // NEW
  // ... rest
}
```

**Store Wallet Type on Connect:**
```typescript
const connectSpecific = async (walletType: WalletType) => {
  // ... connection logic
  setConnectedWalletType(walletType); // Store which wallet was used
}
```

**Clear Wallet Type on Disconnect:**
```typescript
const disconnect = () => {
  setAddress(null);
  setProvider(null);
  setConnectedWalletType(null); // Clear wallet type
  setError(null);
};
```

---

### 2. Landing Page Revoke Modal
**File:** `app/page.tsx`

**Import Connected Wallet Type:**
```typescript
const {
  address,
  error,
  connect,
  connectSpecific,
  disconnect,
  connectedWalletType, // NEW
  showWalletSelector,
  setShowWalletSelector,
  switchNetwork
} = useWallet();
```

**Conditional Instructions:**
```typescript
{/* Only show MetaMask instructions if connected via MetaMask */}
{connectedWalletType === 'metamask' && (
  <div>
    <div>🦊 MetaMask</div>
    <ol>
      <li>Click the MetaMask extension icon</li>
      <li>Click the three dots (⋮) menu</li>
      <li>Select "Connected sites"</li>
      <li>Find "localhost:3002"</li>
      <li>Click "Disconnect"</li>
    </ol>
  </div>
)}

{/* Only show Trust Wallet instructions if connected via Trust Wallet */}
{connectedWalletType === 'trust' && (
  <div>
    <div>🛡️ Trust Wallet</div>
    <ol>
      <li>Click the Trust Wallet extension icon</li>
      <li>Click Settings (gear icon in top right)</li>
      <li>Click "Connected dApps"</li>
      <li>Find and select "localhost:3002"</li>
      <li>Click "Revoke access" button</li>
    </ol>
  </div>
)}

{/* Only show Coinbase Wallet instructions if connected via Coinbase */}
{connectedWalletType === 'coinbase' && (
  <div>
    <div>🔵 Coinbase Wallet</div>
    <ol>
      <li>Click the Coinbase Wallet extension icon</li>
      <li>Click Settings (gear icon)</li>
      <li>Select "Connected sites"</li>
      <li>Find "localhost:3002"</li>
      <li>Click "Disconnect"</li>
    </ol>
  </div>
)}
```

**Updated Button Text:**
- Old: "Disconnect App Now" (ambiguous)
- New: "Disconnect from App" (clear it's app-only)

**Updated Secondary Button:**
- Old: "Got It" (unclear what happens next)
- New: "I'll Do It Manually" (acknowledges manual steps required)

**Updated Warning Message:**
```typescript
⚠️ Important: After disconnecting from the app, you must manually follow the steps
above in your wallet extension to fully revoke access. This ensures the wallet will
prompt for approval on your next connection.
```

---

## 🎨 User Experience Flow

### Before
1. User connects with MetaMask
2. Clicks "Revoke Access"
3. Sees instructions for BOTH MetaMask AND Trust Wallet ❌
4. Confusing - which one to follow?
5. Button says "Disconnect App Now" but wallet doesn't open ❌

### After
1. User connects with MetaMask
2. Clicks "Revoke Access"
3. Sees instructions for ONLY MetaMask ✅
4. Clear and focused instructions ✅
5. Button says "Disconnect from App" - clear it's app-only ✅
6. Secondary button "I'll Do It Manually" - acknowledges manual steps ✅
7. Warning message emphasizes manual steps are required ✅

---

## 🔧 Technical Details

### Why Manual Steps Are Required

**Browser Extension Limitations:**
- No standard API to programmatically open wallet extension settings
- No standard API to revoke permissions from the dApp side
- Each wallet has different internal structure for managing connected sites

**EIP-1193 Specification:**
- Defines `eth_requestAccounts` for connecting
- Does NOT define a disconnect or revoke method
- Only WalletConnect (QR code) has programmatic disconnect

**Security by Design:**
- Wallet extensions intentionally don't expose APIs to manipulate their internal state
- Users must manually confirm permission revocation in the extension
- Prevents malicious dApps from forcefully disconnecting users

### What Each Button Does

**"Disconnect from App" Button:**
```typescript
onClick={() => {
  disconnect();          // Clears app state (address, provider, walletType)
  setShowRevokeModal(false);  // Closes modal
}}
```
- Removes wallet connection from the app
- Does NOT revoke permission in wallet extension
- User can still auto-connect on next "Connect Wallet" click

**"I'll Do It Manually" Button:**
```typescript
onClick={() => setShowRevokeModal(false)}
```
- Simply closes the modal
- User keeps the instructions visible to follow
- Acknowledges they'll perform manual steps

---

## 📊 Supported Wallets

### MetaMask
- Icon: 🦊
- Connected via: `connectedWalletType === 'metamask'`
- Revoke Path: Extension → ⋮ Menu → Connected sites → Disconnect

### Trust Wallet
- Icon: 🛡️
- Connected via: `connectedWalletType === 'trust'`
- Revoke Path: Extension → Settings (gear icon) → Connected dApps → Select site → Revoke access

### Coinbase Wallet
- Icon: 🔵
- Connected via: `connectedWalletType === 'coinbase'`
- Revoke Path: Extension → Settings → Connected sites → Disconnect

---

## ✅ Success Criteria

- [x] `connectedWalletType` stored when connecting
- [x] `connectedWalletType` cleared when disconnecting
- [x] Revoke modal shows ONLY connected wallet's instructions
- [x] MetaMask connection shows MetaMask instructions only
- [x] Trust Wallet connection shows Trust Wallet instructions only
- [x] Coinbase Wallet connection shows Coinbase instructions only
- [x] Button text clarified: "Disconnect from App"
- [x] Secondary button text clarified: "I'll Do It Manually"
- [x] Warning message emphasizes manual steps required
- [x] No attempt to programmatically open wallet (not possible)

---

## 🚀 Next Steps

### Recommended: Roll Out to All Pages

**Pages That Need Update:**
1. `app/payee/dashboard/page.tsx` - Payee dashboard
2. `app/payee/register/page.tsx` - Payee registration
3. `app/payer/register/page.tsx` - Payer registration
4. `app/mandates/create/page.tsx` - Mandate creation

**Update Pattern:**
```typescript
// 1. Import connectedWalletType
const { address, disconnect, connectedWalletType } = useWallet();

// 2. Add conditional instructions in revoke modal
{connectedWalletType === 'metamask' && <MetaMaskInstructions />}
{connectedWalletType === 'trust' && <TrustWalletInstructions />}
{connectedWalletType === 'coinbase' && <CoinbaseWalletInstructions />}

// 3. Update button texts
"Disconnect from App" (primary)
"I'll Do It Manually" (secondary)
```

### Future Enhancement: Shared Component

Create reusable `RevokeAccessModal` component to avoid duplicating code across pages:

```typescript
// components/RevokeAccessModal.tsx
export default function RevokeAccessModal({
  isOpen,
  onClose,
  connectedWalletType,
  onDisconnect
}) {
  // ... modal logic
}

// Usage in pages
<RevokeAccessModal
  isOpen={showRevokeModal}
  onClose={() => setShowRevokeModal(false)}
  connectedWalletType={connectedWalletType}
  onDisconnect={disconnect}
/>
```

---

## 📞 Testing Checklist

### Test with MetaMask
- [x] Connect with MetaMask
- [x] Open "Revoke Access" modal
- [x] Verify ONLY MetaMask instructions shown
- [x] Click "Disconnect from App"
- [x] Verify address cleared from UI
- [x] Reconnect - verify auto-approval (still cached)
- [x] Manually revoke in MetaMask extension
- [x] Reconnect - verify approval popup appears

### Test with Trust Wallet
- [ ] Connect with Trust Wallet
- [ ] Open "Revoke Access" modal
- [ ] Verify ONLY Trust Wallet instructions shown
- [ ] Click "Disconnect from App"
- [ ] Verify address cleared from UI
- [ ] Reconnect - verify auto-approval (still cached)
- [ ] Manually revoke in Trust Wallet extension
- [ ] Reconnect - verify approval popup appears

### Test with Coinbase Wallet
- [ ] Connect with Coinbase Wallet
- [ ] Open "Revoke Access" modal
- [ ] Verify ONLY Coinbase Wallet instructions shown
- [ ] Click "Disconnect from App"
- [ ] Verify address cleared from UI

---

## 💡 Key Insights

### Why This Approach?

**1. Honesty Over Convenience**
- We can't programmatically revoke, so we don't pretend we can
- Clear messaging about what each button actually does
- Users know exactly what to expect

**2. Context-Aware Instructions**
- Showing only relevant wallet reduces cognitive load
- Users don't have to figure out which instructions to follow
- Reduces confusion and support requests

**3. Educational Value**
- Users learn how wallet permissions actually work
- Empowers users to manage their wallet security
- Builds trust by being transparent about limitations

---

**Implementation Date:** January 8, 2026
**Tested:** ✅ Landing page
**Pending:** Roll out to other pages
**Documentation:** ✅ Complete

---

## 📝 Related Documentation

- `DISCONNECT_OPTIONS_GUIDE.md` - User guide for disconnect options
- `WALLET_SELECTOR_FINAL_STATE.md` - Wallet detection and connection
- `WALLET_SELECTOR_FEATURE.md` - Original wallet selector implementation
