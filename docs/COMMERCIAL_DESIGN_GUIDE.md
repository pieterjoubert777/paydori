# Commercial Design Guide - Direct Debit Applications

**Date:** December 28, 2025
**Version:** 1.0
**Purpose:** Professional commercial banking aesthetic for institutional users

---

## Design Philosophy

### Key Principle: **Traditional Finance, Blockchain Backend**

The direct debit applications should look and feel like **commercial banking software** or **enterprise SaaS platforms**, NOT like cryptocurrency wallets. Users should feel like they're using a trusted financial institution's platform.

---

## Target Audience

### Primary Users
- **Corporate Finance Departments** - Used to SAP, Oracle, traditional banking portals
- **Small Business Owners** - Familiar with QuickBooks, Stripe, Square
- **Payment Processors** - Expect enterprise-grade interfaces
- **Institutional Clients** - Banks, credit unions, payment providers

### What They're Familiar With
- Traditional banking portals (Chase, Bank of America, HSBC)
- Enterprise SaaS (Salesforce, ServiceNow, SAP)
- Payment platforms (Stripe Dashboard, PayPal Business)
- Accounting software (QuickBooks, Xero, FreshBooks)

### What They're NOT Familiar With
- Crypto wallets (MetaMask, Ledger)
- DEX interfaces (Uniswap, SushiSwap)
- Web3 terminology and aesthetics

---

## Visual Language

### Colors: Professional & Trust-Focused

```css
/* Primary Palette - Corporate Blues */
--primary-navy: #1E3A8A;        /* Primary actions, headers */
--primary-blue: #2563EB;        /* Links, accents */
--primary-light: #DBEAFE;       /* Backgrounds, highlights */

/* Neutrals - Clean & Professional */
--white: #FFFFFF;
--gray-50: #F9FAFB;             /* Page backgrounds */
--gray-100: #F3F4F6;            /* Card backgrounds */
--gray-200: #E5E7EB;            /* Borders */
--gray-300: #D1D5DB;            /* Disabled states */
--gray-600: #4B5563;            /* Secondary text */
--gray-900: #111827;            /* Primary text */

/* Semantic Colors - Banking Standard */
--success-green: #059669;       /* Completed, approved */
--warning-amber: #D97706;       /* Pending, warnings */
--error-red: #DC2626;           /* Failed, errors */
--info-blue: #0284C7;           /* Information, notes */

/* Trust Indicators */
--verified-green: #10B981;
--secure-blue: #3B82F6;
```

### Typography: Professional & Readable

```css
/* Font Stack - System Fonts for Familiarity */
--font-primary: -apple-system, BlinkMacSystemFont, 'Segoe UI',
                'Roboto', 'Helvetica Neue', Arial, sans-serif;

/* Alternative: Professional Sans-Serif */
--font-alt: 'Inter', 'Open Sans', sans-serif;

/* Numbers & Financial Data */
--font-mono: 'SF Mono', 'Consolas', 'Monaco', monospace;

/* Sizes - Conservative Scale */
--text-xs: 0.75rem;      /* 12px - Fine print */
--text-sm: 0.875rem;     /* 14px - Secondary text */
--text-base: 1rem;       /* 16px - Body text */
--text-lg: 1.125rem;     /* 18px - Subheadings */
--text-xl: 1.25rem;      /* 20px - Card titles */
--text-2xl: 1.5rem;      /* 24px - Section headers */
--text-3xl: 1.875rem;    /* 30px - Page titles */

/* Weights - Professional Hierarchy */
--font-normal: 400;
--font-medium: 500;
--font-semibold: 600;
--font-bold: 700;
```

---

## Layout Principles

### 1. Traditional Dashboard Layout

```
┌────────────────────────────────────────────────────────────────┐
│  [Logo] Direct Debit Portal      [Help] [Settings] [User ▼]   │ ← Top Bar
├────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────┐                                              │
│  │ Dashboard    │  ← Breadcrumb: Dashboard > Payments          │
│  │              │                                               │
│  │ Payments     │  Quick Stats Cards                           │
│  │              │  ┌─────────┐ ┌─────────┐ ┌─────────┐        │
│  │ Mandates     │  │ Active  │ │ This    │ │ Next    │        │
│  │              │  │ Mandates│ │ Month   │ │ Payment │        │
│  │ Settings     │  │   24    │ │ $12,450 │ │ Jan 5   │        │
│  │              │  └─────────┘ └─────────┘ └─────────┘        │
│  │ Reports      │                                               │
│  │              │  Recent Activity                             │
│  └──────────────┘  ┌──────────────────────────────────────┐   │
│                     │ Table with clean rows and columns   │   │
│  ← Sidebar          │ Professional data presentation      │   │
│                     └──────────────────────────────────────┘   │
└────────────────────────────────────────────────────────────────┘
```

### 2. Light Color Scheme (Primary)

**Unlike crypto apps, use LIGHT backgrounds:**
- Page background: White or very light gray (#F9FAFB)
- Cards: Pure white (#FFFFFF) with subtle shadows
- Borders: Light gray (#E5E7EB)
- Text: Dark gray (#111827) on light backgrounds

### 3. Data-First Design

Focus on **tables, lists, and structured data** rather than flashy graphics:

```
Recent Payments
┌────────────────────────────────────────────────────────────┐
│ Date       │ Payee           │ Amount    │ Currency │ Status│
├────────────┼─────────────────┼───────────┼──────────┼───────┤
│ Jan 1, 2025│ Netflix Inc.    │ $15.99    │ USDT     │ ✓ Paid│
│ Jan 1, 2025│ Spotify AB      │ $9.99     │ USDC     │ ✓ Paid│
│ Jan 5, 2025│ Amazon Web Svc  │ $125.00   │ USDT     │ ⏱ Due │
│ Jan 7, 2025│ Adobe Systems   │ $52.99    │ DAI      │ ⏱ Due │
└────────────────────────────────────────────────────────────┘

[Export CSV] [Filter] [Search]
```

---

## Component Design

### 1. Navigation - Enterprise Sidebar

```tsx
<aside className="
  fixed left-0 top-0 bottom-0
  w-64
  bg-white
  border-r border-gray-200
  overflow-y-auto
">
  {/* Logo & Company Name */}
  <div className="p-6 border-b border-gray-200">
    <div className="flex items-center gap-3">
      <div className="w-10 h-10 bg-blue-600 rounded flex items-center justify-center">
        <span className="text-white font-bold text-xl">DD</span>
      </div>
      <div>
        <h2 className="text-sm font-semibold text-gray-900">Direct Debit</h2>
        <p className="text-xs text-gray-500">Payment Portal</p>
      </div>
    </div>
  </div>

  {/* Navigation Items */}
  <nav className="p-4">
    <div className="space-y-1">
      {/* Active Item */}
      <a className="
        flex items-center gap-3 px-3 py-2
        bg-blue-50 text-blue-700
        border-l-4 border-blue-600
        font-medium text-sm
      ">
        <svg className="w-5 h-5" />
        Dashboard
      </a>

      {/* Inactive Items */}
      <a className="
        flex items-center gap-3 px-3 py-2
        text-gray-700 hover:bg-gray-50
        border-l-4 border-transparent
        font-normal text-sm
      ">
        <svg className="w-5 h-5" />
        Payments
      </a>

      <a className="
        flex items-center gap-3 px-3 py-2
        text-gray-700 hover:bg-gray-50
        border-l-4 border-transparent
        font-normal text-sm
      ">
        <svg className="w-5 h-5" />
        Mandates
      </a>
    </div>

    {/* Section Divider */}
    <div className="pt-4 mt-4 border-t border-gray-200">
      <p className="px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
        Reports
      </p>
      <a className="
        flex items-center gap-3 px-3 py-2
        text-gray-700 hover:bg-gray-50
        font-normal text-sm
      ">
        <svg className="w-5 h-5" />
        Transaction History
      </a>
    </div>
  </nav>
</aside>
```

### 2. Header - Professional Top Bar

```tsx
<header className="
  fixed top-0 right-0 left-64
  h-16
  bg-white
  border-b border-gray-200
  z-40
">
  <div className="h-full px-6 flex items-center justify-between">
    {/* Breadcrumb */}
    <nav className="flex items-center gap-2 text-sm">
      <a className="text-gray-500 hover:text-gray-700">Dashboard</a>
      <span className="text-gray-400">/</span>
      <span className="text-gray-900 font-medium">Payments</span>
    </nav>

    {/* Right Side Actions */}
    <div className="flex items-center gap-4">
      {/* Notifications */}
      <button className="relative p-2 text-gray-500 hover:text-gray-700">
        <svg className="w-6 h-6" />
        <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
      </button>

      {/* Help */}
      <button className="p-2 text-gray-500 hover:text-gray-700">
        <svg className="w-6 h-6" />
      </button>

      {/* User Menu */}
      <div className="flex items-center gap-3 pl-4 border-l border-gray-200">
        <div className="text-right">
          <p className="text-sm font-medium text-gray-900">John Smith</p>
          <p className="text-xs text-gray-500">Acme Corp</p>
        </div>
        <button className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center">
          <span className="text-sm font-semibold text-gray-700">JS</span>
        </button>
      </div>
    </div>
  </div>
</header>
```

### 3. Cards - Clean & Professional

```tsx
{/* Stat Card */}
<div className="
  bg-white
  border border-gray-200
  rounded-lg
  p-6
  shadow-sm
">
  <div className="flex items-center justify-between mb-2">
    <p className="text-sm font-medium text-gray-600">Active Mandates</p>
    <svg className="w-5 h-5 text-gray-400" />
  </div>
  <p className="text-3xl font-semibold text-gray-900">24</p>
  <p className="text-sm text-gray-500 mt-1">
    ↑ 12% from last month
  </p>
</div>

{/* Detail Card */}
<div className="
  bg-white
  border border-gray-200
  rounded-lg
  overflow-hidden
">
  {/* Card Header */}
  <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
    <h3 className="text-lg font-semibold text-gray-900">Payment Details</h3>
  </div>

  {/* Card Body */}
  <div className="p-6">
    <dl className="space-y-3">
      <div className="flex justify-between">
        <dt className="text-sm text-gray-600">Amount</dt>
        <dd className="text-sm font-medium text-gray-900">$125.00</dd>
      </div>
      <div className="flex justify-between">
        <dt className="text-sm text-gray-600">Currency</dt>
        <dd className="text-sm font-medium text-gray-900">USDT</dd>
      </div>
      <div className="flex justify-between">
        <dt className="text-sm text-gray-600">Status</dt>
        <dd>
          <span className="
            inline-flex items-center gap-1.5
            px-2.5 py-0.5
            bg-green-100 text-green-800
            rounded-full text-xs font-medium
          ">
            <svg className="w-3 h-3" />
            Completed
          </span>
        </dd>
      </div>
    </dl>
  </div>

  {/* Card Footer */}
  <div className="px-6 py-4 bg-gray-50 border-t border-gray-200">
    <button className="text-sm text-blue-600 hover:text-blue-700 font-medium">
      View Details →
    </button>
  </div>
</div>
```

### 4. Tables - Banking Style

```tsx
<div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
  {/* Table Header */}
  <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
    <h3 className="text-lg font-semibold text-gray-900">Recent Payments</h3>
  </div>

  {/* Table */}
  <div className="overflow-x-auto">
    <table className="w-full">
      <thead className="bg-gray-50 border-b border-gray-200">
        <tr>
          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
            Date
          </th>
          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
            Payee
          </th>
          <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
            Amount
          </th>
          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
            Status
          </th>
        </tr>
      </thead>
      <tbody className="bg-white divide-y divide-gray-200">
        <tr className="hover:bg-gray-50">
          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
            Jan 1, 2025
          </td>
          <td className="px-6 py-4 whitespace-nowrap">
            <div className="text-sm font-medium text-gray-900">Netflix Inc.</div>
            <div className="text-sm text-gray-500">Subscription</div>
          </td>
          <td className="px-6 py-4 whitespace-nowrap text-right">
            <div className="text-sm font-medium text-gray-900">$15.99</div>
            <div className="text-sm text-gray-500">USDT</div>
          </td>
          <td className="px-6 py-4 whitespace-nowrap">
            <span className="
              inline-flex items-center px-2.5 py-0.5
              rounded-full text-xs font-medium
              bg-green-100 text-green-800
            ">
              Completed
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>

  {/* Pagination */}
  <div className="px-6 py-4 border-t border-gray-200 bg-gray-50">
    <div className="flex items-center justify-between">
      <p className="text-sm text-gray-700">
        Showing <span className="font-medium">1</span> to <span className="font-medium">10</span> of{' '}
        <span className="font-medium">97</span> results
      </p>
      <div className="flex gap-2">
        <button className="px-3 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50">
          Previous
        </button>
        <button className="px-3 py-1 bg-blue-600 text-white rounded text-sm">
          1
        </button>
        <button className="px-3 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50">
          2
        </button>
        <button className="px-3 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50">
          Next
        </button>
      </div>
    </div>
  </div>
</div>
```

### 5. Buttons - Professional Style

```tsx
{/* Primary Button */}
<button className="
  px-4 py-2
  bg-blue-600 hover:bg-blue-700
  text-white
  text-sm font-medium
  rounded-md
  shadow-sm
  transition-colors
  focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500
">
  Create Payment
</button>

{/* Secondary Button */}
<button className="
  px-4 py-2
  bg-white
  border border-gray-300
  text-gray-700
  text-sm font-medium
  rounded-md
  shadow-sm
  hover:bg-gray-50
  transition-colors
">
  Cancel
</button>

{/* Danger Button */}
<button className="
  px-4 py-2
  bg-red-600 hover:bg-red-700
  text-white
  text-sm font-medium
  rounded-md
  shadow-sm
  transition-colors
">
  Delete Mandate
</button>

{/* Text Button */}
<button className="
  text-sm font-medium
  text-blue-600 hover:text-blue-700
  transition-colors
">
  View Details →
</button>
```

### 6. Forms - Enterprise Style

```tsx
<form className="bg-white border border-gray-200 rounded-lg p-6 space-y-6">
  {/* Form Header */}
  <div className="border-b border-gray-200 pb-4">
    <h2 className="text-xl font-semibold text-gray-900">Create New Mandate</h2>
    <p className="text-sm text-gray-600 mt-1">
      Set up automatic recurring payments
    </p>
  </div>

  {/* Form Fields */}
  <div className="space-y-4">
    {/* Text Input */}
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">
        Payee Name
      </label>
      <input
        type="text"
        className="
          w-full px-3 py-2
          border border-gray-300 rounded-md
          text-sm
          focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
        "
        placeholder="Enter payee name"
      />
      <p className="mt-1 text-xs text-gray-500">
        Must be a verified payee
      </p>
    </div>

    {/* Amount Input */}
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">
        Payment Amount
      </label>
      <div className="relative">
        <span className="absolute left-3 top-2 text-gray-500">$</span>
        <input
          type="text"
          className="
            w-full pl-8 pr-3 py-2
            border border-gray-300 rounded-md
            text-sm
            focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
          "
          placeholder="0.00"
        />
      </div>
    </div>

    {/* Select */}
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">
        Payment Currency
      </label>
      <select className="
        w-full px-3 py-2
        border border-gray-300 rounded-md
        text-sm
        focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
      ">
        <option>Select currency</option>
        <option>USDT (Tether)</option>
        <option>USDC (USD Coin)</option>
        <option>DAI (Dai Stablecoin)</option>
      </select>
    </div>

    {/* Date Picker */}
    <div className="grid grid-cols-2 gap-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Start Date
        </label>
        <input
          type="date"
          className="
            w-full px-3 py-2
            border border-gray-300 rounded-md
            text-sm
          "
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          End Date
        </label>
        <input
          type="date"
          className="
            w-full px-3 py-2
            border border-gray-300 rounded-md
            text-sm
          "
        />
      </div>
    </div>
  </div>

  {/* Form Actions */}
  <div className="border-t border-gray-200 pt-4 flex gap-3">
    <button type="submit" className="
      flex-1 px-4 py-2
      bg-blue-600 hover:bg-blue-700
      text-white text-sm font-medium
      rounded-md shadow-sm
    ">
      Create Mandate
    </button>
    <button type="button" className="
      px-4 py-2
      bg-white border border-gray-300
      text-gray-700 text-sm font-medium
      rounded-md hover:bg-gray-50
    ">
      Cancel
    </button>
  </div>
</form>
```

### 7. Status Badges - Banking Standard

```tsx
{/* Success - Completed */}
<span className="
  inline-flex items-center gap-1.5
  px-2.5 py-0.5
  bg-green-100 text-green-800
  border border-green-200
  rounded-md text-xs font-medium
">
  <svg className="w-3 h-3" />
  Completed
</span>

{/* Warning - Pending */}
<span className="
  inline-flex items-center gap-1.5
  px-2.5 py-0.5
  bg-amber-100 text-amber-800
  border border-amber-200
  rounded-md text-xs font-medium
">
  <svg className="w-3 h-3" />
  Pending
</span>

{/* Error - Failed */}
<span className="
  inline-flex items-center gap-1.5
  px-2.5 py-0.5
  bg-red-100 text-red-800
  border border-red-200
  rounded-md text-xs font-medium
">
  <svg className="w-3 h-3" />
  Failed
</span>

{/* Info - Processing */}
<span className="
  inline-flex items-center gap-1.5
  px-2.5 py-0.5
  bg-blue-100 text-blue-800
  border border-blue-200
  rounded-md text-xs font-medium
">
  <svg className="w-3 h-3" />
  Processing
</span>
```

---

## Wallet Connection - Subtle Integration

### Hide Crypto Complexity

```tsx
{/* Instead of "Connect Wallet" with MetaMask logo... */}
<button className="
  px-4 py-2
  bg-blue-600 hover:bg-blue-700
  text-white text-sm font-medium
  rounded-md shadow-sm
">
  Sign In Securely
</button>

{/* Once connected, show professional account info */}
<div className="flex items-center gap-3">
  <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center">
    <span className="text-sm font-semibold text-gray-700">JS</span>
  </div>
  <div>
    <p className="text-sm font-medium text-gray-900">John Smith</p>
    <p className="text-xs text-gray-500">Account verified ✓</p>
  </div>
</div>

{/* Blockchain address shown subtly, if needed */}
<div className="text-xs text-gray-500 font-mono">
  Account: •••• 5678
</div>
```

---

## Trust & Security Elements

### 1. Security Badges

```tsx
<div className="flex items-center gap-6 py-4 border-t border-gray-200">
  <div className="flex items-center gap-2">
    <svg className="w-5 h-5 text-green-600" />
    <span className="text-xs text-gray-600">Bank-Grade Encryption</span>
  </div>
  <div className="flex items-center gap-2">
    <svg className="w-5 h-5 text-green-600" />
    <span className="text-xs text-gray-600">ISO 20022 Compliant</span>
  </div>
  <div className="flex items-center gap-2">
    <svg className="w-5 h-5 text-green-600" />
    <span className="text-xs text-gray-600">Audited Smart Contracts</span>
  </div>
</div>
```

### 2. Verification Indicators

```tsx
<div className="flex items-center gap-2">
  <div className="w-5 h-5 bg-green-100 rounded-full flex items-center justify-center">
    <svg className="w-3 h-3 text-green-600" />
  </div>
  <span className="text-sm text-gray-700">Verified Payee</span>
</div>
```

---

## Landing/Login Page

```
┌────────────────────────────────────────────────────────────┐
│                                                             │
│  [Logo] Direct Debit Portal                     [Sign In] │
│                                                             │
│                                                             │
│           Enterprise Payment Automation                     │
│           Made Simple                                       │
│                                                             │
│           Automate recurring payments with                  │
│           blockchain-powered security and                   │
│           traditional banking familiarity                   │
│                                                             │
│           [Get Started]  [Learn More]                      │
│                                                             │
│                                                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐    │
│  │   Secure     │  │   Compliant  │  │   Reliable   │    │
│  │              │  │              │  │              │    │
│  │ Bank-grade   │  │ ISO 20022    │  │ 99.9%        │    │
│  │ encryption   │  │ standard     │  │ uptime       │    │
│  └──────────────┘  └──────────────┘  └──────────────┘    │
│                                                             │
│  Trusted by 500+ businesses                                │
│  [Customer Logo] [Customer Logo] [Customer Logo]           │
│                                                             │
└────────────────────────────────────────────────────────────┘
```

---

## Mobile Design - App-Like Experience

```
┌─────────────────────┐
│ ☰  Direct Debit  🔔 │
├─────────────────────┤
│                     │
│ Active Mandates     │
│ ┌─────────────────┐│
│ │       24        ││
│ └─────────────────┘│
│                     │
│ This Month          │
│ ┌─────────────────┐│
│ │   $12,450.00    ││
│ └─────────────────┘│
│                     │
│ Upcoming Payments   │
│ ┌─────────────────┐│
│ │ Jan 5           ││
│ │ Netflix  $15.99 ││
│ │ USDT         ✓  ││
│ └─────────────────┘│
│ ┌─────────────────┐│
│ │ Jan 7           ││
│ │ Spotify   $9.99 ││
│ │ USDC         ⏱  ││
│ └─────────────────┘│
│                     │
│ [Create Payment]    │
└─────────────────────┘
```

---

## Comparison: Crypto vs Commercial

### ❌ Avoid (Crypto Wallet Style)
- Dark mode by default
- Neon colors and gradients
- Glassmorphism effects
- "Connect Wallet" prominent
- Cryptocurrency terminology
- Token symbols and logos prominent
- Flashy animations

### ✅ Use (Commercial Banking Style)
- Light mode by default
- Professional blue/gray palette
- Clean white cards with shadows
- "Sign In" or "Account"
- Traditional finance terms
- Currency displayed as USD amounts
- Subtle, professional transitions

---

## Implementation Checklist

### Design System
- [ ] Use light backgrounds (white, #F9FAFB)
- [ ] Professional color palette (blues, grays)
- [ ] System fonts for familiarity
- [ ] Clean, spacious layouts
- [ ] Traditional dashboard structure

### Components
- [ ] Enterprise sidebar navigation
- [ ] Professional top bar
- [ ] Banking-style tables
- [ ] Clean white cards
- [ ] Professional forms
- [ ] Status badges (not flashy)

### Content & Copy
- [ ] Use banking terminology
- [ ] Avoid crypto jargon
- [ ] Show USD amounts prominently
- [ ] Downplay blockchain details
- [ ] Emphasize security & compliance

### Trust Elements
- [ ] Security badges
- [ ] Compliance indicators
- [ ] Customer logos/testimonials
- [ ] Professional help documentation
- [ ] Clear privacy policy

---

## Conclusion

The direct debit applications must look and feel like **trusted commercial banking software**, not cryptocurrency wallets. By using traditional design patterns, professional color schemes, and familiar layouts, we make blockchain technology accessible to institutions and businesses who expect enterprise-grade interfaces.

**Key Takeaway:** The blockchain is the backend technology that enables the features, but the frontend should look like any other professional payment platform (Stripe, PayPal Business, traditional banking portals).

---

**Document Version:** 1.0
**Last Updated:** December 28, 2025
**Applies To:** BlockDAG Direct Debit & Universal Direct Debit applications
