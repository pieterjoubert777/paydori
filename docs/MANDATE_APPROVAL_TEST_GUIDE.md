# Mandate Approval UI - End-to-End Testing Guide

**Last Updated:** January 13, 2026
**Feature:** Mandate Approval UI for Payers
**Commit:** `c37353e` - "Add mandate approval UI with detailed review modal"

---

## Overview

This guide provides step-by-step instructions for testing the complete mandate approval system for payers. The system allows customers (payers) to review, approve, reject, suspend, and cancel direct debit mandates created by businesses (payees).

### Key Features
- Dedicated `/payer/approvals` page with tab navigation
- Detailed review modal with comprehensive mandate information
- Two-step confirmation for rejections
- Suspend/reactivate active mandates
- Cancel mandates permanently
- Integration with customer ID system (PAY-XXXXXX, BUS-XXXXXX)

---

## Prerequisites

### Required Wallets
You'll need two separate wallets for testing:

1. **Wallet A (Payee/Business)**
   - Registered with PayeeRegistry
   - Has Base Sepolia ETH for gas
   - Will create mandates

2. **Wallet B (Payer/Customer)**
   - Registered with PayerRegistry
   - Has Base Sepolia ETH for gas
   - Has test tokens (USDC, USDT, DAI)
   - Will approve/reject mandates

### Network
- **Network:** Base Sepolia Testnet
- **Chain ID:** 84532
- **RPC:** https://sepolia.base.org

### Dev Environment
```bash
cd C:\Users\piete\bdagxchange\apps\blockdag-debit
npm run dev
# Server should start on http://localhost:3002
```

---

## Test Execution

## Phase 1: Environment Setup ✓

**Goal:** Verify test environment is ready

### Steps

1. **Start dev server**
   ```bash
   cd apps/blockdag-debit
   npm run dev
   ```
   - Verify starts on `http://localhost:3002`
   - Check console for any errors

2. **Check wallet registrations**
   - Open `/migrate-ids` page
   - Verify you see registered payers and payees
   - Note the IDs for your test wallets

3. **Verify network**
   - Ensure both wallets are on Base Sepolia
   - Check ETH balances (need gas for transactions)

4. **Check test tokens** (Payer wallet)
   - Navigate to payer dashboard
   - Verify USDC, USDT, DAI contracts are accessible
   - Addresses should be displayed in UI

### Expected Result
✅ Dev server running
✅ Both wallets registered
✅ Correct network (Base Sepolia)
✅ Sufficient ETH for gas
✅ Test tokens available

---

## Phase 2: Create Test Mandates ✓

**Goal:** Create mandates for approval testing

### Steps

1. **Connect as Payee (Wallet A)**
   - Navigate to `http://localhost:3002`
   - Click "Launch as Business"
   - Connect with Wallet A (payee)

2. **Navigate to Create Mandate**
   - Go to `/mandates/create`
   - Verify Business ID (BUS-XXXXXX) displays

3. **Create First Mandate**
   - **Payer Address:** [Wallet B address]
   - **Currency:** USD
   - **Collection Amount:** $10.00
   - **Max Amount:** $10.00
   - **Frequency:** Monthly
   - **Start Date:** Today
   - **End Date:** 1 year from now
   - **Payment Day:** 1
   - **Mandate Type:** Recurring
   - **Transaction Type:** TT1 (Standard Recurring)
   - **Allowed Currencies:** Check USDC and USDT
   - **Reference:** TEST-MANDATE-001

4. **Submit Mandate**
   - Click "Create Mandate"
   - Sign transaction in wallet
   - Wait for confirmation
   - **Note the mandate address from success message**

5. **Create Second Mandate** (for variety)
   - **Payer Address:** [Wallet B address]
   - **Currency:** USD
   - **Collection Amount:** $25.00
   - **Max Amount:** $30.00
   - **Frequency:** Weekly
   - **Start Date:** Today
   - **End Date:** 6 months from now
   - **Payment Day:** 15
   - **Mandate Type:** Recurring
   - **Transaction Type:** TT2 (Recurring with Max)
   - **Allowed Currencies:** Check USDC, USDT, and DAI
   - **Reference:** TEST-MANDATE-002

6. **Verify Creation**
   - Check browser console for success
   - Both mandates should be in PENDING status

### Expected Result
✅ Mandate 1 created (monthly, $10, USDC/USDT)
✅ Mandate 2 created (weekly, $25, USDC/USDT/DAI)
✅ Both show PENDING status
✅ Mandate addresses noted

---

## Phase 3: Access Approvals Page ✓

**Goal:** Verify payer can access the mandate approval dashboard

### Steps

1. **Disconnect Payee Wallet**
   - Click disconnect button
   - Should redirect to home

2. **Connect as Payer (Wallet B)**
   - Click "Connect as Customer"
   - Connect with Wallet B (payer)

3. **Navigate to Approvals Page**
   - Option A: Click from payer dashboard
   - Option B: Direct URL: `http://localhost:3002/payer/approvals`

4. **Verify Page Layout**

   **Header:**
   - Logo and "Mandate Approvals" title
   - "Back to Dashboard" link
   - Payer ID badge (PAY-XXXXXX)
   - Network status (Base Sepolia)
   - Wallet address (abbreviated)

   **Stats Cards:**
   - Pending Approval: [count]
   - Active Mandates: [count]
   - Suspended: [count]
   - Total Mandates: [count]

   **Tab Navigation:**
   - Pending (active by default)
   - Active
   - Suspended
   - All
   - Refresh button

5. **Verify Stats**
   - Pending Approval should show 2
   - Active Mandates should show 0
   - Total Mandates should show 2
   - Pending tab should have badge with "2"

6. **Check Console**
   - No JavaScript errors
   - Should see logs: "[Approvals] Found mandate addresses: [...]"

### Expected Result
✅ Page loads without errors
✅ Payer ID visible in header
✅ Stats show correct counts
✅ Pending tab selected
✅ 2 mandate cards visible
✅ No console errors

---

## Phase 4: Verify Mandate Display ✓

**Goal:** Check that mandate information displays correctly

### For Each Mandate Card, Verify:

**Header Section:**
- ✅ Payee avatar (gradient purple/blue)
- ✅ Business ID badge (BUS-XXXXXX) in cyan
- ✅ Payee wallet address (abbreviated: 0x1234...5678)
- ✅ Mandate reference (e.g., "TEST-MANDATE-001")
- ✅ Status badge (yellow with dot) showing "PENDING"

**Details Section:**
- ✅ **Amount:** $10.00 USD (green text)
- ✅ **Frequency:** Monthly / Weekly
- ✅ **Type:** Recurring
- ✅ **Duration:** [Start date] - [End date]

**Action Buttons:**
- ✅ "Review & Approve" button (green gradient)
- ✅ "Reject" button (red outline)
- ✅ "View Details" link (gray)

**Card Styling:**
- ✅ Yellow border for PENDING status
- ✅ Dark background (rgba(255, 255, 255, 0.02))
- ✅ Proper spacing and layout

### Expected Result
✅ Both mandate cards display correctly
✅ All information is accurate
✅ Status badges show PENDING
✅ Action buttons present

---

## Phase 5: Test Review Modal ✓

**Goal:** Verify the mandate approval modal displays complete information

### Steps

1. **Open Modal**
   - Click "Review & Approve" on first mandate
   - Modal should slide in with backdrop blur

2. **Verify Modal Header**
   - ✅ Title: "Review Mandate Request"
   - ✅ Subtitle: "Please review the details before authorizing"
   - ✅ Close button (X) in top right

3. **Verify Payee Information Section**
   - ✅ Label: "PAYMENT TO"
   - ✅ Payee avatar (purple/blue gradient)
   - ✅ Business ID badge (BUS-XXXXXX)
   - ✅ Payee wallet address (full, monospace font)
   - ✅ Purple background with border

4. **Verify Amount Highlight Section**
   - ✅ Label: "Amount per Payment" (for recurring)
   - ✅ Large amount: "$10.00" (green, 36px font)
   - ✅ Currency and frequency: "USD / Monthly"
   - ✅ Max amount displayed if different
   - ✅ Green background with border

5. **Verify Details Grid (2 columns)**

   **Left Column:**
   - ✅ Mandate Type: "Recurring"
   - ✅ Start Date: [formatted date]
   - ✅ Payment Day: "Day 1"

   **Right Column:**
   - ✅ Transaction Type: "Standard Recurring"
   - ✅ End Date: [formatted date]
   - ✅ Frequency: "Every 1 monthly"

6. **Verify Payment Tokens Section**
   - ✅ Label: "Accepted Payment Tokens"
   - ✅ USDC badge (cyan)
   - ✅ USDT badge (cyan)
   - ✅ Each token in pill-shaped badge

7. **Verify Reference & Contract Section**
   - ✅ Mandate Reference: "TEST-MANDATE-001"
   - ✅ Smart Contract: [mandate address, full]
   - ✅ Monospace font, word-break for long strings

8. **Verify Warning Box**
   - ✅ Yellow background with exclamation icon
   - ✅ Title: "What approving means"
   - ✅ List items:
     - Authorize business to debit wallet
     - Automatic collections on schedule
     - Can suspend/cancel anytime
     - Must maintain sufficient balance

9. **Verify Confirmation Checkbox**
   - ✅ Checkbox unchecked by default
   - ✅ Label text: "I understand that by approving..."
   - ✅ Box changes to green border when checked

10. **Verify Action Buttons**
    - ✅ "Approve Mandate" button (disabled initially)
    - ✅ "Reject" button (red outline, enabled)
    - ✅ Buttons properly styled

11. **Test Checkbox Interaction**
    - Click checkbox
    - ✅ Approve button becomes enabled
    - ✅ Background changes to green gradient
    - ✅ Text changes to black

12. **Test Close Button**
    - Click X button
    - ✅ Modal closes
    - ✅ Returns to mandate list

### Expected Result
✅ Modal displays all sections correctly
✅ All information accurate
✅ Checkbox controls button state
✅ Close button works
✅ No layout issues

---

## Phase 6: Approve Mandate ✓

**Goal:** Successfully approve a mandate and verify state changes

### Steps

1. **Open Modal**
   - Click "Review & Approve" on first mandate

2. **Approve Flow**
   - Check the confirmation checkbox
   - Verify button enables
   - Click "Approve Mandate"

3. **During Transaction**
   - ✅ Button text changes to "Approving..."
   - ✅ Button disabled during processing
   - ✅ Wallet prompts for signature
   - **Sign the transaction**

4. **Wait for Confirmation**
   - Watch for transaction to complete
   - Should take 5-15 seconds on testnet

5. **After Success**
   - ✅ Modal closes automatically
   - ✅ Success message appears (green banner)
   - ✅ Message: "Mandate approved successfully!"
   - ✅ Message auto-dismisses after 4 seconds
   - ✅ Mandate list refreshes

6. **Verify Stats Update**
   - ✅ Pending Approval: 2 → 1
   - ✅ Active Mandates: 0 → 1
   - ✅ Total Mandates: 2 (unchanged)

7. **Check Pending Tab**
   - ✅ Only 1 mandate remains
   - ✅ Approved mandate no longer visible

8. **Switch to Active Tab**
   - Click "Active" tab
   - ✅ Tab highlights in cyan
   - ✅ Badge shows "1"
   - ✅ Approved mandate appears

9. **Verify Active Mandate Card**
   - ✅ Status badge shows "ACTIVE" (green)
   - ✅ Green border on card
   - ✅ Action buttons changed:
     - "Suspend" button (orange)
     - "Cancel" button (red)
     - "View Details" link
   - ✅ No "Review & Approve" button

10. **Check Blockchain State** (optional)
    - Open mandate contract on Base Sepolia explorer
    - ✅ Status = 1 (ACTIVE)
    - ✅ authorizedBy = [your payer address]
    - ✅ authorizedAt = [recent timestamp]
    - ✅ activatedAt = [recent timestamp]

### Expected Result
✅ Approval completes successfully
✅ Modal closes
✅ Success message displays
✅ Stats update correctly
✅ Mandate moves to Active tab
✅ Action buttons change appropriately
✅ Blockchain state updated

---

## Phase 7: Test Rejection Flow ✓

**Goal:** Test two-step rejection with confirmation

### Steps

1. **Return to Pending Tab**
   - Click "Pending" tab
   - Verify second mandate still shows

2. **Open Modal**
   - Click "Review & Approve" on remaining mandate

3. **Initiate Rejection**
   - Click "Reject" button (red outline)

4. **Verify Confirmation Appears**
   - ✅ Checkbox section disappears
   - ✅ Approve button disappears
   - ✅ Red warning box appears
   - ✅ Title: "Confirm Rejection"
   - ✅ Warning text about action being permanent
   - ✅ "Yes, Reject Mandate" button (red, filled)
   - ✅ "Cancel" button (gray outline)

5. **Test Cancel**
   - Click "Cancel" button
   - ✅ Returns to normal modal view
   - ✅ Checkbox and approve button reappear

6. **Re-initiate Rejection**
   - Click "Reject" again
   - Confirmation appears

7. **Confirm Rejection**
   - Click "Yes, Reject Mandate"

8. **During Transaction**
   - ✅ Button text: "Rejecting..."
   - ✅ Button disabled
   - ✅ Wallet prompts for signature
   - **Sign the transaction**

9. **After Success**
   - ✅ Modal closes
   - ✅ Success message: "Mandate rejected successfully!"
   - ✅ Message auto-dismisses

10. **Verify Pending Tab**
    - ✅ No mandates show (empty state)
    - ✅ Empty icon: "!"
    - ✅ Message: "No pending mandates"
    - ✅ Subtext visible

11. **Verify Stats**
    - ✅ Pending Approval: 1 → 0
    - ✅ Active Mandates: 1 (unchanged)
    - ✅ Total Mandates: 2 → 1

12. **Check All Tab**
    - Click "All" tab
    - ✅ Only shows active mandate
    - ✅ Rejected mandate not visible

13. **Check Blockchain** (optional)
    - ✅ Rejected mandate status = 3 (CANCELLED)

### Expected Result
✅ Two-step confirmation works
✅ Cancel button returns to normal view
✅ Rejection completes successfully
✅ Mandate removed from tabs
✅ Stats update correctly
✅ Empty state displays

---

## Phase 8: Test Suspend Feature ✓

**Goal:** Suspend an active mandate temporarily

### Steps

1. **Go to Active Tab**
   - Click "Active" tab
   - Verify approved mandate shows

2. **Initiate Suspend**
   - Click "Suspend" button (orange)

3. **Verify Browser Confirmation**
   - ✅ Native browser dialog appears
   - ✅ Message: "Are you sure you want to suspend this mandate? You can reactivate it later by contacting the payee."
   - ✅ OK and Cancel buttons

4. **Confirm Suspension**
   - Click "OK"

5. **During Transaction**
   - ✅ Button text: "Suspending..."
   - ✅ Button disabled
   - ✅ Wallet prompts for signature
   - **Sign the transaction**

6. **After Success**
   - ✅ Success message: "Mandate suspended successfully!"
   - ✅ Message auto-dismisses
   - ✅ Mandate list refreshes

7. **Verify Active Tab**
   - ✅ Mandate no longer visible
   - ✅ Empty state shows if no other active mandates

8. **Verify Stats**
   - ✅ Active Mandates: 1 → 0
   - ✅ Suspended: 0 → 1
   - ✅ Total: 1 (unchanged)

9. **Switch to Suspended Tab**
   - Click "Suspended" tab
   - ✅ Tab badge shows "1"
   - ✅ Mandate appears

10. **Verify Suspended Mandate Card**
    - ✅ Status badge: "SUSPENDED" (orange)
    - ✅ Orange border on card
    - ✅ Only action button: "Cancel Mandate" (red)
    - ✅ "View Details" link present
    - ✅ No Suspend or Reactivate buttons

11. **Check Blockchain** (optional)
    - ✅ Status = 2 (SUSPENDED)
    - ✅ updatedAt timestamp recent

### Expected Result
✅ Browser confirmation displays
✅ Suspension completes successfully
✅ Mandate moves to Suspended tab
✅ Stats update correctly
✅ Action buttons appropriate
✅ Blockchain state updated

---

## Phase 9: Test Cancel Feature ✓

**Goal:** Permanently cancel a mandate

### Steps

1. **From Suspended Tab**
   - Verify suspended mandate shows
   - Or create another mandate and approve it

2. **Initiate Cancel**
   - Click "Cancel Mandate" button (red)
   - Or "Cancel" from active mandate

3. **Verify Browser Confirmation**
   - ✅ Native dialog appears
   - ✅ Message: "Are you sure you want to cancel this mandate? This action cannot be undone."
   - ✅ OK and Cancel buttons

4. **Confirm Cancellation**
   - Click "OK"

5. **During Transaction**
   - ✅ Button text: "Cancelling..."
   - ✅ Button disabled
   - ✅ Wallet prompts for signature
   - **Sign the transaction**

6. **After Success**
   - ✅ Success message: "Mandate cancelled successfully!"
   - ✅ Message auto-dismisses
   - ✅ Mandate list refreshes

7. **Verify Current Tab**
   - ✅ Mandate no longer visible
   - ✅ Empty state displays

8. **Verify Stats**
   - Appropriate count decreases
   - Total Mandates decreases

9. **Check All Tabs**
   - Pending: ✅ Not present
   - Active: ✅ Not present
   - Suspended: ✅ Not present
   - All: ✅ Not present

10. **Verify Permanence**
    - ✅ Cannot reactivate cancelled mandate
    - ✅ Would need new mandate from payee

11. **Check Blockchain** (optional)
    - ✅ Status = 3 (CANCELLED)
    - ✅ Cannot be changed back

### Expected Result
✅ Cancellation confirmation displays
✅ Cancel completes successfully
✅ Mandate removed from all tabs
✅ Stats update correctly
✅ Action is permanent
✅ Blockchain state updated

---

## Phase 10: Test Tab Navigation ✓

**Goal:** Verify tab filtering works correctly

### Setup
Create multiple mandates with different statuses:
- 2 pending
- 1 approved (active)
- 1 suspended
- 1 cancelled

### Steps

1. **Test Pending Tab**
   - Click "Pending"
   - ✅ Only PENDING mandates show
   - ✅ Tab badge shows correct count
   - ✅ Tab highlighted in cyan
   - ✅ Other status mandates not visible

2. **Test Active Tab**
   - Click "Active"
   - ✅ Only ACTIVE mandates show
   - ✅ Tab badge shows correct count
   - ✅ Tab highlighted
   - ✅ Shows "Suspend" and "Cancel" buttons

3. **Test Suspended Tab**
   - Click "Suspended"
   - ✅ Only SUSPENDED mandates show
   - ✅ Tab badge shows correct count
   - ✅ Tab highlighted
   - ✅ Shows "Cancel Mandate" button

4. **Test All Tab**
   - Click "All"
   - ✅ Shows PENDING + ACTIVE + SUSPENDED
   - ✅ Does NOT show CANCELLED
   - ✅ Tab badge shows correct total
   - ✅ Tab highlighted

5. **Test Refresh Button**
   - Make a change on blockchain (e.g., cancel a mandate)
   - Click "Refresh" button
   - ✅ Button shows "Refreshing..."
   - ✅ Mandates reload from blockchain
   - ✅ Stats update
   - ✅ Current tab filter maintained

6. **Test Tab Badges**
   - ✅ Each tab shows correct count
   - ✅ Badges styled appropriately
   - ✅ Zero counts don't show badge

### Expected Result
✅ Each tab filters correctly
✅ Active tab highlighted
✅ Badges show correct counts
✅ Refresh reloads data
✅ No duplicate mandates

---

## Phase 11: Test Empty States ✓

**Goal:** Verify empty state messages for each tab

### Test Scenarios

**1. Pending Tab - No Pending Mandates**
- Approve or reject all pending mandates
- Go to Pending tab
- **Verify:**
  - ✅ Icon: "!" (large, faded)
  - ✅ Message: "No pending mandates"
  - ✅ Subtext: "Businesses will create mandates which appear here for your approval"
  - ✅ No mandate cards

**2. Active Tab - No Active Mandates**
- Suspend or cancel all active mandates
- Go to Active tab
- **Verify:**
  - ✅ Icon: "Y" (large, faded)
  - ✅ Message: "No active mandates"
  - ✅ Subtext: "Approved mandates will appear here"

**3. Suspended Tab - No Suspended Mandates**
- Cancel all suspended mandates
- Go to Suspended tab
- **Verify:**
  - ✅ Icon: "#" (large, faded)
  - ✅ Message: "No suspended mandates"
  - ✅ Subtext: "Check the pending tab to approve new mandates"

**4. All Tab - No Mandates at All**
- Cancel all mandates
- Go to All tab
- **Verify:**
  - ✅ Icon: "#" (large, faded)
  - ✅ Message: "No  mandates"
  - ✅ Appropriate subtext

### Expected Result
✅ Each empty state displays correctly
✅ Icons appropriate for context
✅ Messages clear and helpful
✅ No layout issues

---

## Phase 12: Test Error Handling ✓

**Goal:** Verify error scenarios are handled gracefully

### Test Cases

**1. User Rejects Wallet Signature**

**Steps:**
- Open modal and try to approve
- When wallet prompts, click "Reject" or "Cancel"

**Verify:**
- ✅ Error message displays (red banner)
- ✅ Message includes "rejected" or "cancelled"
- ✅ Modal stays open
- ✅ Can try again
- ✅ Processing state clears
- ✅ Button re-enables

**2. Network Error During Load**

**Steps:**
- Disconnect internet
- Navigate to `/payer/approvals`
- Or click "Refresh"

**Verify:**
- ✅ Error message: "Failed to load mandates"
- ✅ Error displayed in red banner
- ✅ Page doesn't crash
- ✅ Can retry after reconnecting

**3. Non-Registered Payer**

**Steps:**
- Connect with wallet NOT registered as payer
- Navigate to `/payer/approvals`

**Verify:**
- ✅ "Not Registered" page displays
- ✅ Icon: "!" (large)
- ✅ Message: "Not Registered"
- ✅ Subtext: "You need to register as a payer to manage mandates."
- ✅ Button: "Register as Payer"
- ✅ Button links to `/payer/register`

**4. No Wallet Connected**

**Steps:**
- Disconnect wallet
- Navigate to `/payer/approvals`

**Verify:**
- ✅ "Connect Your Wallet" page displays
- ✅ Icon: "-" (large)
- ✅ Message: "Connect Your Wallet"
- ✅ Subtext: "Connect your wallet to manage mandate approvals"
- ✅ Button: "Connect Wallet"
- ✅ Clicking opens wallet selector modal

**5. Transaction Fails**

**Steps:**
- Try to approve with insufficient gas
- Or interact with mandate in wrong state

**Verify:**
- ✅ Error message displays
- ✅ User-friendly error text
- ✅ Processing state clears
- ✅ Can retry

**6. Modal Close During Processing**

**Steps:**
- Start approve/reject transaction
- Try to close modal

**Verify:**
- ✅ Modal doesn't close during processing
- ✅ Close button disabled
- ✅ Backdrop click disabled
- ✅ Must wait for transaction

### Expected Result
✅ All errors handled gracefully
✅ Clear error messages
✅ No app crashes
✅ User can recover and retry
✅ Processing states clear properly

---

## Phase 13: Test Responsive Design ✓

**Goal:** Verify UI works on different screen sizes

### Test Viewports

**1. Desktop (1920x1080)**
- ✅ Full layout displays properly
- ✅ Stats cards in grid
- ✅ Mandate cards not stretched
- ✅ Modal centered
- ✅ All text readable

**2. Laptop (1366x768)**
- ✅ Layout adapts
- ✅ Stats cards adjust
- ✅ Modal fits screen
- ✅ No horizontal scroll

**3. Tablet (768px width)**
- ✅ Tabs wrap if needed
- ✅ Stats cards stack
- ✅ Mandate cards stack
- ✅ Modal responsive
- ✅ Details grid adapts
- ✅ Buttons stack appropriately

**4. Mobile (375px width)**
- ✅ All content accessible
- ✅ Stats cards single column
- ✅ Tabs wrap or scroll
- ✅ Modal fits screen
- ✅ Buttons stack vertically
- ✅ Text remains readable
- ✅ No elements cut off
- ✅ Touch targets adequate size

### Modal Specific Tests

- ✅ Modal scrollable when content overflows
- ✅ Header stays visible
- ✅ Buttons always accessible
- ✅ No layout breaks at any size
- ✅ Close button always accessible

### Expected Result
✅ UI responsive at all sizes
✅ No horizontal scrolling
✅ All interactions accessible
✅ Text readable
✅ No layout issues

---

## Phase 14: Test ID System Integration ✓

**Goal:** Verify customer reference IDs display and track correctly

### Steps

1. **Verify Registration IDs**
   - Navigate to `/migrate-ids`
   - ✅ Payer shows with PAY-XXXXXX ID
   - ✅ Payee shows with BUS-XXXXXX ID
   - ✅ IDs are sequential (PAY-000001, BUS-000001)

2. **Check Approvals Page Header**
   - Go to `/payer/approvals`
   - ✅ Payer ID badge displays in header
   - ✅ Correct ID format (PAY-XXXXXX)
   - ✅ Cyan background with border
   - ✅ Monospace font

3. **Check Mandate Cards**
   - For each mandate card:
   - ✅ Business ID (BUS-XXXXXX) badge visible
   - ✅ Displayed below payee address
   - ✅ Cyan color scheme
   - ✅ Monospace font

4. **Check Modal Display**
   - Open review modal
   - **Payee section:**
   - ✅ Business ID badge prominent
   - ✅ Located above payee address
   - ✅ Larger font (13px)
   - ✅ Purple/cyan color scheme

5. **Check ID Storage**
   - Open browser DevTools
   - Go to Application → Local Storage
   - Check `dd_payers` key:
   - ✅ Contains payer with payerId
   - Check `dd_payees` key:
   - ✅ Contains payee with payeeId
   - Check `dd_mandates` key:
   - ✅ Contains mandates with both IDs

6. **Verify ID Persistence**
   - Refresh page
   - ✅ IDs still display
   - Create new mandate
   - ✅ IDs assigned and stored
   - Close browser and reopen
   - ✅ IDs persist

7. **Test Unregistered User**
   - Connect wallet without ID
   - ✅ No ID badge shows
   - ✅ Still shows wallet address
   - ✅ System handles gracefully

### Expected Result
✅ Payer ID displays in header
✅ Business ID displays in cards
✅ Both IDs display in modal
✅ IDs stored in localStorage
✅ IDs persist across sessions
✅ System handles missing IDs

---

## Success Criteria

Use this checklist to verify all features work:

### Core Functionality
- ✅ Mandates load from blockchain
- ✅ Tab filtering works (Pending/Active/Suspended/All)
- ✅ Stats cards show accurate counts
- ✅ Modal displays complete mandate details
- ✅ Approve flow completes successfully
- ✅ Reject requires two-step confirmation
- ✅ Suspend function works
- ✅ Cancel function works (permanent)
- ✅ Refresh reloads data

### User Experience
- ✅ Empty states display appropriately
- ✅ Error messages clear and helpful
- ✅ Success messages display and auto-dismiss
- ✅ Loading states show during operations
- ✅ Buttons disable during processing
- ✅ Modal can't be closed during transaction

### Visual & Responsive
- ✅ UI responsive on all screen sizes
- ✅ Colors and styling consistent
- ✅ Status badges colored correctly
- ✅ Icons display properly
- ✅ Text readable at all sizes

### Integration
- ✅ Customer IDs (PAY-XXXXXX) display
- ✅ Business IDs (BUS-XXXXXX) display
- ✅ Smart contract calls succeed
- ✅ Blockchain state updates correctly
- ✅ No console errors

### Security & Validation
- ✅ Only registered payers can access
- ✅ Only mandate payer can approve
- ✅ Confirmation required for destructive actions
- ✅ Wallet signatures required
- ✅ Error handling prevents crashes

---

## Common Issues & Solutions

### Issue: Modal doesn't open
**Solution:**
- Check browser console for errors
- Verify mandate data loaded
- Try refreshing the page

### Issue: Transaction fails
**Possible causes:**
- Insufficient gas (need Base Sepolia ETH)
- Wrong network (switch to Base Sepolia)
- Mandate already processed
- Not the designated payer

**Solution:**
- Check wallet balance
- Verify network (Chain ID: 84532)
- Reload mandates and check status
- Verify connected wallet matches mandate payer

### Issue: Mandates don't load
**Possible causes:**
- Network error
- RPC issue
- Not registered as payer

**Solution:**
- Check internet connection
- Try different RPC endpoint
- Verify payer registration at `/migrate-ids`
- Check browser console for specific error

### Issue: IDs don't display
**Possible causes:**
- localStorage cleared
- Migration not run
- Different browser/device

**Solution:**
- Go to `/migrate-ids` and re-run migration
- Check localStorage in DevTools
- Re-register if necessary

### Issue: UI layout broken
**Possible causes:**
- Browser zoom level
- CSS not loaded
- Dev server not running

**Solution:**
- Reset browser zoom to 100%
- Hard refresh (Ctrl+Shift+R)
- Restart dev server
- Clear browser cache

---

## Test Results Template

Use this template to document your test results:

```markdown
## Test Execution Results

**Date:** [Date]
**Tester:** [Name]
**Environment:** Dev Server / Production
**Wallets Used:**
- Payee: [address] (BUS-XXXXXX)
- Payer: [address] (PAY-XXXXXX)

### Phase Results

| Phase | Status | Notes |
|-------|--------|-------|
| 1. Setup | ✅ / ❌ | |
| 2. Create Mandates | ✅ / ❌ | |
| 3. Access Page | ✅ / ❌ | |
| 4. Display | ✅ / ❌ | |
| 5. Modal | ✅ / ❌ | |
| 6. Approve | ✅ / ❌ | |
| 7. Reject | ✅ / ❌ | |
| 8. Suspend | ✅ / ❌ | |
| 9. Cancel | ✅ / ❌ | |
| 10. Tabs | ✅ / ❌ | |
| 11. Empty States | ✅ / ❌ | |
| 12. Errors | ✅ / ❌ | |
| 13. Responsive | ✅ / ❌ | |
| 14. ID System | ✅ / ❌ | |

### Issues Found
1. [Description]
   - Severity: Critical / Major / Minor
   - Steps to reproduce
   - Expected vs Actual

### Overall Result
✅ All tests passed
❌ [X] tests failed

### Recommendations
- [Any suggestions for improvements]
```

---

## Next Steps After Testing

### If All Tests Pass:
1. Document completion
2. Create summary report
3. Consider production deployment
4. Plan user training/documentation

### If Issues Found:
1. Document each issue with screenshots
2. Prioritize by severity
3. Create bug fix tasks
4. Retest after fixes

### Future Enhancements:
- Reactivate suspended mandates (currently requires payee contact)
- Batch operations (approve multiple mandates)
- Filtering by amount/date
- Search by reference or business ID
- Export mandate history
- Email notifications for new mandates

---

## Resources

### Key Files
- `apps/blockdag-debit/app/payer/approvals/page.tsx` - Main dashboard
- `apps/blockdag-debit/components/MandateApprovalModal.tsx` - Review modal
- `apps/blockdag-debit/lib/web3-directdebit.ts` - Contract functions
- `apps/blockdag-debit/lib/id-system.ts` - ID management

### Documentation
- `docs/ID_SYSTEM_TEST_GUIDE.md` - ID system testing
- `docs/NEXT_SESSION_START_HERE.md` - Current status
- `docs/SESSION_JAN10_CUSTOMER_IDS.md` - Implementation details

### Contract Addresses (Base Sepolia)
- PayeeRegistry: `0x7ff9813dD346c18674ff2CEa421C5Eb14798824e`
- PayerRegistry: `0x4CE92397a4B17A48cd6626012195f5fB10f51836`
- DirectDebitRegistry: `0x460296684EF7b5Bd9b6767eeCc5E39e5BcC410Cc`

---

**End of Testing Guide**

**Questions or issues?** Check the browser console for detailed error messages and refer to the troubleshooting section above.
