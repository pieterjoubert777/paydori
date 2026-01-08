# Disconnect Options - User Guide

**Feature:** Dropdown Disconnect Menu
**Status:** ✅ Implemented on Landing Page
**Date:** January 8, 2026

---

## 🎯 Overview

Users now have TWO options when disconnecting their wallet:

1. **Disconnect** - Soft disconnect (app only)
2. **Revoke Access** - Hard disconnect (wallet extension too)

---

## 🎨 User Experience

### How It Looks

**When Connected:**
```
[Base Sepolia] [0xE5d0...e0f2 ▼]
```

**Click Address to Open Dropdown:**
```
┌─────────────────────────────┐
│ Disconnect                   │
│ Disconnect from app only     │
├─────────────────────────────┤
│ Revoke Access                │ (Red text)
│ Remove authorization from... │
└─────────────────────────────┘
```

---

## 📋 Option 1: Disconnect (Soft)

### What It Does
- ✅ Clears wallet connection in the app
- ✅ Removes address from display
- ✅ Shows "Connect Wallet" button again
- ❌ Does NOT revoke wallet extension permission

### When to Use
- **Daily use** - Quick disconnect/reconnect
- **Switching pages** - Navigate without losing permission
- **Testing** - Fast wallet switching for development

### What Happens Next
- Next "Connect Wallet" click → **No wallet popup**
- Wallet **auto-approves** (uses cached permission)
- **Instant connection** ✅

### Industry Standard
This matches how Uniswap, Aave, OpenSea, and 99% of dApps work.

---

## 📋 Option 2: Revoke Access (Hard)

### What It Does
- ✅ Clears wallet connection in the app (same as Disconnect)
- ✅ Shows instructions for manual wallet revocation
- ✅ User can fully remove site authorization
- ✅ Next connection will require approval popup

### When to Use
- **Security concerns** - Fully remove site access
- **Shared computer** - Ensure no auto-connect
- **Testing wallet prompts** - Need popup to appear again
- **Production mode** - When deploying to mainnet

### Instructions Shown

**For MetaMask:**
1. Click the MetaMask extension icon
2. Click the three dots (⋮) menu
3. Select "Connected sites"
4. Find "localhost:3002"
5. Click "Disconnect"

**For Trust Wallet:**
1. Click the Trust Wallet extension icon
2. Click Settings (gear icon in top right)
3. Click "Connected dApps"
4. Find and select "localhost:3002"
5. Click "Revoke access" button

### What Happens Next
- Next "Connect Wallet" click → **Wallet popup appears** ✅
- User must **approve again**
- Full security reset ✅

---

## 🤔 Which Should I Use?

### Use "Disconnect" If...
- ✅ You're testing/developing locally
- ✅ You want quick reconnection
- ✅ You trust the site (it's yours!)
- ✅ You're switching between wallets frequently

### Use "Revoke Access" If...
- ✅ You're on a shared/public computer
- ✅ You want to fully remove site permissions
- ✅ You're deploying to mainnet (production)
- ✅ You need to test wallet approval popups
- ✅ Security is a concern

---

## 🔧 Technical Details

### Soft Disconnect (Code)
```typescript
disconnect() {
  setAddress(null);
  setProvider(null);
  setError(null);
  // App forgets wallet
  // Wallet extension still trusts site
}
```

### Hard Disconnect (Manual)
```
User must manually:
  → Open wallet extension
  → Navigate to "Connected sites"
  → Find site
  → Click "Disconnect"
  → Wallet revokes permission
```

**Why Manual?**
- No standard `disconnect()` method in EIP-1193
- MetaMask doesn't support programmatic disconnect
- Trust Wallet doesn't support programmatic disconnect
- Only WalletConnect has disconnect() (QR code method)

---

## 🎯 User Flow Diagrams

### Soft Disconnect Flow
```
Connected (0xE5d0...e0f2)
    ↓
Click address dropdown
    ↓
Click "Disconnect"
    ↓
App forgets wallet ✅
Wallet still trusts site ✅
    ↓
Click "Connect Wallet"
    ↓
Modal appears → Select MetaMask
    ↓
NO POPUP (auto-approved)
    ↓
Instantly connected ✅
```

### Hard Disconnect Flow
```
Connected (0xE5d0...e0f2)
    ↓
Click address dropdown
    ↓
Click "Revoke Access"
    ↓
Modal shows instructions
    ↓
User clicks "Disconnect App Now"
App forgets wallet ✅
    ↓
User opens MetaMask extension
User navigates to "Connected sites"
User clicks "Disconnect"
Wallet revokes permission ✅
    ↓
Click "Connect Wallet"
    ↓
Modal appears → Select MetaMask
    ↓
POPUP APPEARS ✅
User approves
    ↓
Connected ✅
```

---

## 📊 Comparison Table

| Feature | Disconnect | Revoke Access |
|---------|-----------|---------------|
| **App forgets wallet** | ✅ Yes | ✅ Yes |
| **Wallet revokes permission** | ❌ No | ✅ Yes (manual) |
| **Next connection popup** | ❌ No | ✅ Yes |
| **Speed** | ⚡ Instant | 🐢 Slow (manual steps) |
| **Security** | 🟡 Moderate | 🟢 High |
| **User effort** | 1 click | ~5 clicks |
| **Industry standard** | ✅ Yes | ❌ No (rare) |
| **Use for testing** | ✅ Yes | 🟡 Sometimes |
| **Use for production** | 🟡 Sometimes | ✅ Yes |

---

## 💡 Tips & Best Practices

### For Developers (Testing)
1. **Use "Disconnect"** during development
2. **Use "Revoke Access"** when testing wallet approval flows
3. Keep wallet extension open to manually revoke when needed
4. Clear browser cache if cached approvals cause issues

### For Users (Production)
1. **Use "Disconnect"** for daily use
2. **Use "Revoke Access"** when leaving a public computer
3. Regular disconnect is sufficient 99% of the time
4. Only revoke if you want full permission reset

### For Security
1. **Development (localhost):** Soft disconnect is fine
2. **Testnet:** Soft disconnect is fine
3. **Mainnet (real money):** Consider hard disconnect
4. **Public WiFi:** Always use hard disconnect

---

## 🔍 Troubleshooting

### "I clicked Disconnect but wallet still auto-connects"
**Expected behavior!** That's what soft disconnect does.

**Solution:** Use "Revoke Access" if you want the popup to appear.

### "Revoke Access doesn't work"
**It requires manual steps!** The modal shows instructions you must follow in your wallet extension.

**Steps:**
1. Click "Revoke Access"
2. Read the instructions in the modal
3. Open your wallet extension
4. Follow the step-by-step guide
5. Manually disconnect from within wallet

### "Dropdown doesn't close when I click outside"
**Should close automatically** with click-outside handler.

**Try:** Click anywhere outside the dropdown, or press ESC (future feature).

### "I want popup every time"
**Use "Revoke Access" after each session.**

**Alternative:** Clear browser cache + localStorage between sessions.

---

## 🚀 Future Enhancements

### Planned Features
1. **ESC key support** - Press ESC to close dropdown
2. **Keyboard navigation** - Arrow keys to navigate options
3. **Auto-revoke timer** - Auto-revoke after X hours
4. **Session management** - Remember user's preference
5. **One-click hard disconnect** - Auto-open wallet extension

### Not Possible (Technical Limitations)
- ❌ Programmatic wallet disconnect (no standard API)
- ❌ Auto-revoke without user action (security restriction)
- ❌ Force wallet popup (wallet extensions control this)

---

## ✅ Success Criteria

The disconnect options are successful when:

- [x] Dropdown appears on address click
- [x] Two options clearly labeled
- [x] Soft disconnect clears app state
- [x] Hard disconnect shows instructions modal
- [x] Modal includes wallet-specific steps
- [x] Click-outside closes dropdown
- [x] Hover effects work smoothly
- [x] Visual distinction between options (red for revoke)
- [x] Educational note explains difference
- [x] "Disconnect App Now" button in modal works

---

## 📞 Support

### Common Questions

**Q: Why two options?**
A: Power users want full revocation, but most users prefer quick reconnect.

**Q: Which is safer?**
A: Revoke Access is more secure, but Disconnect is safe for trusted sites.

**Q: Does everyone do this?**
A: No. Most dApps only have soft disconnect. We're providing extra control.

**Q: Can I remove one option?**
A: Yes, but both serve different use cases. We recommend keeping both.

---

**Feature Status:** 🟢 Complete on Landing Page
**Next Step:** Roll out to all pages (dashboard, registration, mandate pages)
**Documentation:** ✅ Complete

---

**Implementation Date:** January 8, 2026
**Designed For:** Power users who need full control + Regular users who want simplicity
