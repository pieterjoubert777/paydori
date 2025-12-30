# UI/UX Design System - 4 Application Suite

**Date:** December 28, 2025
**Version:** 1.0
**Purpose:** Comprehensive design specifications for professional, user-friendly interfaces

---

## Design Philosophy

### Core Principles

1. **Clarity Over Complexity** - Every element serves a purpose
2. **Trust Through Transparency** - Show what's happening, when, and why
3. **Speed and Efficiency** - Minimize clicks, maximize productivity
4. **Accessibility First** - WCAG 2.1 AA compliance minimum
5. **Brand Consistency** - Each app has distinct identity while maintaining quality

---

## Color Systems

### BlockDAG Applications (Swap & Debit)

#### Primary Palette
```css
/* Brand Colors */
--bdag-purple-900: #4C1D95;
--bdag-purple-600: #7C3AED;
--bdag-purple-500: #8B5CF6;
--bdag-purple-400: #A78BFA;
--bdag-purple-100: #EDE9FE;

--bdag-blue-900: #1E3A8A;
--bdag-blue-600: #2563EB;
--bdag-blue-500: #3B82F6;
--bdag-blue-400: #60A5FA;
--bdag-blue-100: #DBEAFE;

/* Gradients */
--bdag-gradient-primary: linear-gradient(135deg, #8B5CF6 0%, #3B82F6 100%);
--bdag-gradient-hover: linear-gradient(135deg, #7C3AED 0%, #2563EB 100%);
--bdag-gradient-subtle: linear-gradient(180deg, rgba(139, 92, 246, 0.1) 0%, rgba(59, 130, 246, 0.1) 100%);
```

#### Semantic Colors
```css
/* Status Colors */
--bdag-success: #10B981;
--bdag-success-bg: #D1FAE5;
--bdag-warning: #F59E0B;
--bdag-warning-bg: #FEF3C7;
--bdag-error: #EF4444;
--bdag-error-bg: #FEE2E2;
--bdag-info: #3B82F6;
--bdag-info-bg: #DBEAFE;
```

#### Neutrals & Surfaces
```css
/* Light Mode */
--bdag-white: #FFFFFF;
--bdag-gray-50: #F9FAFB;
--bdag-gray-100: #F3F4F6;
--bdag-gray-200: #E5E7EB;
--bdag-gray-300: #D1D5DB;
--bdag-gray-400: #9CA3AF;
--bdag-gray-500: #6B7280;
--bdag-gray-600: #4B5563;
--bdag-gray-700: #374151;
--bdag-gray-800: #1F2937;
--bdag-gray-900: #111827;

/* Dark Mode (Primary) */
--bdag-dark-bg: #0F172A;
--bdag-dark-surface: #1E293B;
--bdag-dark-border: #334155;
--bdag-dark-text: #F1F5F9;
--bdag-dark-text-secondary: #94A3B8;
```

---

### Universal Applications (Swap & Debit)

#### Primary Palette
```css
/* Professional Blues */
--uni-blue-900: #1E3A8A;
--uni-blue-700: #1D4ED8;
--uni-blue-600: #2563EB;
--uni-blue-500: #3B82F6;
--uni-blue-400: #60A5FA;
--uni-blue-200: #BFDBFE;
--uni-blue-100: #DBEAFE;
--uni-blue-50: #EFF6FF;
```

#### Semantic Colors
```css
/* Status & Actions */
--uni-success: #10B981;
--uni-success-light: #D1FAE5;
--uni-warning: #F59E0B;
--uni-warning-light: #FEF3C7;
--uni-error: #EF4444;
--uni-error-light: #FEE2E2;
--uni-info: #0EA5E9;
--uni-info-light: #E0F2FE;
```

#### Neutrals
```css
/* Grays */
--uni-gray-50: #F8FAFC;
--uni-gray-100: #F1F5F9;
--uni-gray-200: #E2E8F0;
--uni-gray-300: #CBD5E1;
--uni-gray-400: #94A3B8;
--uni-gray-500: #64748B;
--uni-gray-600: #475569;
--uni-gray-700: #334155;
--uni-gray-800: #1E293B;
--uni-gray-900: #0F172A;
```

---

## Typography

### Font Families
```css
/* Primary */
--font-primary: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;

/* Display/Headings */
--font-display: 'Inter', sans-serif;

/* Monospace (addresses, numbers) */
--font-mono: 'JetBrains Mono', 'Fira Code', 'Courier New', monospace;

/* Numbers (amounts, balances) */
--font-numbers: 'Inter', 'SF Mono', monospace;
```

### Type Scale
```css
/* Font Sizes */
--text-xs: 0.75rem;      /* 12px */
--text-sm: 0.875rem;     /* 14px */
--text-base: 1rem;       /* 16px */
--text-lg: 1.125rem;     /* 18px */
--text-xl: 1.25rem;      /* 20px */
--text-2xl: 1.5rem;      /* 24px */
--text-3xl: 1.875rem;    /* 30px */
--text-4xl: 2.25rem;     /* 36px */
--text-5xl: 3rem;        /* 48px */

/* Font Weights */
--font-light: 300;
--font-normal: 400;
--font-medium: 500;
--font-semibold: 600;
--font-bold: 700;
--font-extrabold: 800;

/* Line Heights */
--leading-tight: 1.25;
--leading-normal: 1.5;
--leading-relaxed: 1.75;
```

### Typography Usage

```tsx
// Headings
<h1 className="text-4xl font-bold">Main Title</h1>
<h2 className="text-3xl font-semibold">Section Title</h2>
<h3 className="text-2xl font-semibold">Subsection</h3>
<h4 className="text-xl font-medium">Card Title</h4>

// Body Text
<p className="text-base text-gray-700">Regular body text</p>
<p className="text-sm text-gray-600">Secondary text</p>
<p className="text-xs text-gray-500">Caption or helper text</p>

// Special
<code className="font-mono text-sm">0x1234...5678</code>
<span className="font-numbers text-2xl">1,234.56</span>
```

---

## Spacing System

### Scale
```css
--space-0: 0;
--space-1: 0.25rem;   /* 4px */
--space-2: 0.5rem;    /* 8px */
--space-3: 0.75rem;   /* 12px */
--space-4: 1rem;      /* 16px */
--space-5: 1.25rem;   /* 20px */
--space-6: 1.5rem;    /* 24px */
--space-8: 2rem;      /* 32px */
--space-10: 2.5rem;   /* 40px */
--space-12: 3rem;     /* 48px */
--space-16: 4rem;     /* 64px */
--space-20: 5rem;     /* 80px */
--space-24: 6rem;     /* 96px */
```

### Usage Guidelines
- Component padding: `space-4` to `space-6`
- Card spacing: `space-6` to `space-8`
- Section gaps: `space-8` to `space-12`
- Page margins: `space-6` to `space-16`

---

## Component Library

### 1. Buttons

#### Primary Button (BlockDAG)
```tsx
<button className="
  px-6 py-3
  bg-gradient-to-r from-purple-500 to-blue-500
  hover:from-purple-600 hover:to-blue-600
  text-white font-semibold rounded-xl
  shadow-lg shadow-purple-500/50
  transition-all duration-200
  hover:scale-105
  disabled:opacity-50 disabled:cursor-not-allowed
">
  Connect Wallet
</button>
```

#### Primary Button (Universal)
```tsx
<button className="
  px-6 py-3
  bg-blue-600 hover:bg-blue-700
  text-white font-semibold rounded-lg
  shadow-md
  transition-colors duration-200
  disabled:opacity-50 disabled:cursor-not-allowed
">
  Submit Transaction
</button>
```

#### Secondary Button
```tsx
<button className="
  px-6 py-3
  bg-transparent border-2 border-gray-300
  hover:border-gray-400 hover:bg-gray-50
  text-gray-700 font-semibold rounded-lg
  transition-all duration-200
">
  Cancel
</button>
```

#### Icon Button
```tsx
<button className="
  p-3 rounded-lg
  hover:bg-gray-100
  transition-colors duration-200
">
  <svg className="w-5 h-5" />
</button>
```

---

### 2. Input Fields

#### Text Input
```tsx
<div className="space-y-2">
  <label className="block text-sm font-medium text-gray-700">
    Email Address
  </label>
  <input
    type="text"
    className="
      w-full px-4 py-3
      bg-white border border-gray-300 rounded-lg
      focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
      placeholder:text-gray-400
      transition-shadow duration-200
    "
    placeholder="Enter your email"
  />
  <p className="text-xs text-gray-500">
    We'll never share your email with anyone
  </p>
</div>
```

#### Amount Input (BlockDAG)
```tsx
<div className="relative">
  <input
    type="text"
    className="
      w-full px-6 py-4 pr-24
      bg-gradient-to-br from-purple-50 to-blue-50
      border-2 border-purple-200 rounded-xl
      focus:border-purple-500 focus:ring-4 focus:ring-purple-500/20
      text-2xl font-numbers
      placeholder:text-gray-400
    "
    placeholder="0.00"
  />
  <div className="absolute right-4 top-1/2 -translate-y-1/2">
    <span className="text-sm font-medium text-gray-600">USDT</span>
  </div>
</div>
```

#### Select Dropdown
```tsx
<select className="
  w-full px-4 py-3
  bg-white border border-gray-300 rounded-lg
  focus:outline-none focus:ring-2 focus:ring-blue-500
  cursor-pointer
">
  <option>Select currency</option>
  <option>USDT</option>
  <option>USDC</option>
  <option>DAI</option>
</select>
```

---

### 3. Cards

#### Basic Card (BlockDAG)
```tsx
<div className="
  bg-gradient-to-br from-gray-900/95 to-gray-800/95
  backdrop-blur-xl
  border border-purple-500/20
  rounded-2xl
  p-6
  shadow-2xl shadow-purple-500/10
">
  <h3 className="text-xl font-bold text-white mb-4">Card Title</h3>
  <p className="text-gray-300">Card content goes here</p>
</div>
```

#### Basic Card (Universal)
```tsx
<div className="
  bg-white
  border border-gray-200
  rounded-lg
  p-6
  shadow-sm
  hover:shadow-md
  transition-shadow duration-200
">
  <h3 className="text-lg font-semibold text-gray-900 mb-3">Card Title</h3>
  <p className="text-gray-600">Card content goes here</p>
</div>
```

#### Glassmorphism Card (BlockDAG Premium)
```tsx
<div className="
  bg-white/10
  backdrop-blur-md
  border border-white/20
  rounded-2xl
  p-6
  shadow-2xl
">
  <div className="relative z-10">
    {/* Content */}
  </div>
</div>
```

---

### 4. Status Badges

```tsx
// Success
<span className="
  inline-flex items-center gap-1.5
  px-3 py-1
  bg-green-100 text-green-700
  border border-green-300
  rounded-full
  text-xs font-medium
">
  <svg className="w-4 h-4" /> Active
</span>

// Warning
<span className="
  inline-flex items-center gap-1.5
  px-3 py-1
  bg-yellow-100 text-yellow-700
  border border-yellow-300
  rounded-full
  text-xs font-medium
">
  <svg className="w-4 h-4" /> Pending
</span>

// Error
<span className="
  inline-flex items-center gap-1.5
  px-3 py-1
  bg-red-100 text-red-700
  border border-red-300
  rounded-full
  text-xs font-medium
">
  <svg className="w-4 h-4" /> Failed
</span>

// Info (BlockDAG)
<span className="
  inline-flex items-center gap-1.5
  px-3 py-1
  bg-gradient-to-r from-purple-100 to-blue-100
  text-purple-700
  border border-purple-300
  rounded-full
  text-xs font-medium
">
  <svg className="w-4 h-4" /> Processing
</span>
```

---

### 5. Navigation

#### Top Navigation (BlockDAG)
```tsx
<nav className="
  fixed top-0 left-0 right-0 z-50
  bg-gray-900/80 backdrop-blur-lg
  border-b border-purple-500/20
">
  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
    <div className="flex items-center justify-between h-16">
      {/* Logo */}
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-blue-500 rounded-lg" />
        <span className="text-xl font-bold text-white">BlockDAG Swap</span>
      </div>

      {/* Nav Links */}
      <div className="hidden md:flex items-center gap-6">
        <a className="text-gray-300 hover:text-white transition-colors">Swap</a>
        <a className="text-gray-300 hover:text-white transition-colors">Liquidity</a>
        <a className="text-gray-300 hover:text-white transition-colors">Portfolio</a>
      </div>

      {/* Wallet Button */}
      <button className="px-4 py-2 bg-gradient-to-r from-purple-500 to-blue-500 text-white rounded-lg">
        Connect Wallet
      </button>
    </div>
  </div>
</nav>
```

#### Sidebar Navigation (Debit Apps)
```tsx
<aside className="
  fixed left-0 top-0 bottom-0
  w-64
  bg-gray-900
  border-r border-gray-800
  overflow-y-auto
">
  {/* Logo */}
  <div className="p-6 border-b border-gray-800">
    <h2 className="text-xl font-bold text-white">BlockDAG Debit</h2>
  </div>

  {/* Navigation Items */}
  <nav className="p-4 space-y-2">
    <a className="
      flex items-center gap-3 px-4 py-3
      bg-purple-500/10 text-purple-400
      border-l-4 border-purple-500
      rounded-r-lg
      font-medium
    ">
      <svg className="w-5 h-5" />
      Dashboard
    </a>

    <a className="
      flex items-center gap-3 px-4 py-3
      text-gray-400 hover:text-white
      hover:bg-gray-800
      rounded-lg
      transition-colors
    ">
      <svg className="w-5 h-5" />
      Mandates
    </a>

    <a className="
      flex items-center gap-3 px-4 py-3
      text-gray-400 hover:text-white
      hover:bg-gray-800
      rounded-lg
      transition-colors
    ">
      <svg className="w-5 h-5" />
      Payments
    </a>
  </nav>
</aside>
```

---

### 6. Modals

```tsx
<div className="fixed inset-0 z-50 flex items-center justify-center p-4">
  {/* Backdrop */}
  <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

  {/* Modal */}
  <div className="
    relative z-10
    w-full max-w-md
    bg-white rounded-2xl
    shadow-2xl
    p-6
  ">
    {/* Header */}
    <div className="flex items-center justify-between mb-6">
      <h3 className="text-xl font-bold text-gray-900">Confirm Transaction</h3>
      <button className="text-gray-400 hover:text-gray-600">
        <svg className="w-6 h-6" />
      </button>
    </div>

    {/* Content */}
    <div className="space-y-4 mb-6">
      <p className="text-gray-600">Are you sure you want to proceed?</p>
    </div>

    {/* Actions */}
    <div className="flex gap-3">
      <button className="flex-1 px-4 py-2 bg-gray-200 rounded-lg">
        Cancel
      </button>
      <button className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg">
        Confirm
      </button>
    </div>
  </div>
</div>
```

---

### 7. Loading States

#### Spinner
```tsx
<div className="flex items-center justify-center p-8">
  <div className="
    w-12 h-12
    border-4 border-gray-200
    border-t-purple-500
    rounded-full
    animate-spin
  " />
</div>
```

#### Skeleton Card
```tsx
<div className="bg-white border border-gray-200 rounded-lg p-6 animate-pulse">
  <div className="h-4 bg-gray-200 rounded w-3/4 mb-4" />
  <div className="h-3 bg-gray-200 rounded w-full mb-2" />
  <div className="h-3 bg-gray-200 rounded w-5/6" />
</div>
```

#### Progress Bar
```tsx
<div className="w-full bg-gray-200 rounded-full h-2">
  <div className="
    bg-gradient-to-r from-purple-500 to-blue-500
    h-2 rounded-full
    transition-all duration-300
  " style={{ width: '60%' }} />
</div>
```

---

### 8. Alerts & Notifications

```tsx
// Success
<div className="
  flex items-start gap-3
  p-4 rounded-lg
  bg-green-50 border border-green-200
">
  <svg className="w-5 h-5 text-green-600 mt-0.5" />
  <div className="flex-1">
    <h4 className="text-sm font-semibold text-green-900">Success!</h4>
    <p className="text-sm text-green-700 mt-1">Your transaction was completed successfully.</p>
  </div>
  <button className="text-green-600 hover:text-green-800">
    <svg className="w-5 h-5" />
  </button>
</div>

// Error
<div className="
  flex items-start gap-3
  p-4 rounded-lg
  bg-red-50 border border-red-200
">
  <svg className="w-5 h-5 text-red-600 mt-0.5" />
  <div className="flex-1">
    <h4 className="text-sm font-semibold text-red-900">Error</h4>
    <p className="text-sm text-red-700 mt-1">Transaction failed. Please try again.</p>
  </div>
</div>

// Warning
<div className="
  flex items-start gap-3
  p-4 rounded-lg
  bg-yellow-50 border border-yellow-200
">
  <svg className="w-5 h-5 text-yellow-600 mt-0.5" />
  <div className="flex-1">
    <h4 className="text-sm font-semibold text-yellow-900">Warning</h4>
    <p className="text-sm text-yellow-700 mt-1">High gas fees detected.</p>
  </div>
</div>
```

---

## Application-Specific Designs

### BlockDAG Swap - Main Interface

```
┌─────────────────────────────────────────────────────────────┐
│  [≡] BlockDAG Swap                    [Connect Wallet]      │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│         ┌─────────────────────────────────────┐             │
│         │  Swap Tokens                         │             │
│         │                                      │             │
│         │  From                                │             │
│         │  ┌─────────────────────────────┐   │             │
│         │  │ 0.00          [USDT ▼]     │   │             │
│         │  └─────────────────────────────┘   │             │
│         │  Balance: 1,234.56 USDT             │             │
│         │                                      │             │
│         │            [⇅]                       │             │
│         │                                      │             │
│         │  To                                  │             │
│         │  ┌─────────────────────────────┐   │             │
│         │  │ 0.00          [BDAG ▼]     │   │             │
│         │  └─────────────────────────────┘   │             │
│         │  Balance: 5,678.90 BDAG             │             │
│         │                                      │             │
│         │  Rate: 1 USDT = 2.34 BDAG           │             │
│         │  Price Impact: 0.1%                 │             │
│         │  Gas Fee: ~$0.50                    │             │
│         │                                      │             │
│         │  [        Swap Tokens        ]      │             │
│         └─────────────────────────────────────┘             │
│                                                               │
│  Recent Transactions                                          │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ Swapped 100 USDT → 234 BDAG    2 mins ago    ✓     │   │
│  │ Swapped 50 USDC → 117 BDAG     1 hour ago    ✓     │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

---

### BlockDAG Debit - Dual Dashboard

```
┌─────────────────────────────────────────────────────────────┐
│  BlockDAG Direct Debit                [Pieter ▼] [Settings] │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  I am a:  [●Payer]  [○Payee]                                │
│                                                               │
│  ┌────────────────────┐  ┌────────────────────┐            │
│  │ Active Mandates    │  │ Upcoming Payments  │            │
│  │                    │  │                    │            │
│  │       12           │  │       3            │            │
│  └────────────────────┘  └────────────────────┘            │
│                                                               │
│  ┌────────────────────┐  ┌────────────────────┐            │
│  │ This Month Spent   │  │ Available Balance  │            │
│  │                    │  │                    │            │
│  │   $1,234.56        │  │   $5,678.90        │            │
│  └────────────────────┘  └────────────────────┘            │
│                                                               │
│  Recent Payments                                              │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ Netflix            $15.99  USDT   Jan 1  ✓         │   │
│  │ Spotify            $9.99   USDC   Jan 1  ✓         │   │
│  │ AWS                $45.00  DAI    Jan 5  ⏱         │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                               │
│  [+ Create New Mandate]                                       │
└─────────────────────────────────────────────────────────────┘
```

---

### Universal Debit - Enterprise Dashboard

```
┌─────────────────────────────────────────────────────────────┐
│  Universal Direct Debit                    [Admin Panel ▼]   │
├──────────┬──────────────────────────────────────────────────┤
│          │                                                    │
│  🏠 Home  │  Multi-Chain Payment Dashboard                   │
│          │                                                    │
│  📊 Stats │  Networks:  [●Ethereum] [●Polygon] [○BSC]       │
│          │                                                    │
│  💳 Pay   │  ┌────────────┬──────────────┬──────────────┐  │
│          │  │ Ethereum   │ Polygon      │ BSC          │  │
│  👥 Users │  │            │              │              │  │
│          │  │ 1,234      │ 567          │ 89           │  │
│  ⚙️ Settings│  │ mandates   │ mandates     │ mandates     │  │
│          │  │            │              │              │  │
│          │  │ $123,456   │ $45,678      │ $8,901       │  │
│          │  │ volume     │ volume       │ volume       │  │
│          │  └────────────┴──────────────┴──────────────┘  │
│          │                                                    │
│          │  Recent Activity (All Chains)                     │
│          │  ┌──────────────────────────────────────────┐   │
│          │  │ 0x1234...5678  →  Payee   $100  ETH  ✓  │   │
│          │  │ 0xabcd...ef12  →  Payee   $50   MATIC ✓ │   │
│          │  │ 0x9876...5432  →  Payee   $25   BNB   ⏱ │   │
│          │  └──────────────────────────────────────────┘   │
└──────────┴──────────────────────────────────────────────────┘
```

---

## Responsive Design Breakpoints

```css
/* Mobile First Approach */

/* Small phones */
@media (min-width: 320px) { }

/* Large phones */
@media (min-width: 640px) { }

/* Tablets */
@media (min-width: 768px) { }

/* Small desktops */
@media (min-width: 1024px) { }

/* Large desktops */
@media (min-width: 1280px) { }

/* Extra large screens */
@media (min-width: 1536px) { }
```

### Mobile Layout Patterns

#### Stack on Mobile
```tsx
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
  {/* Cards */}
</div>
```

#### Hide on Mobile
```tsx
<div className="hidden md:block">
  {/* Desktop only content */}
</div>
```

#### Mobile Menu
```tsx
<div className="md:hidden">
  <button className="p-2" onClick={toggleMenu}>
    <svg className="w-6 h-6" />
  </button>
</div>
```

---

## Animation & Transitions

### Standard Transitions
```css
/* Quick */
transition: all 0.15s ease;

/* Standard */
transition: all 0.2s ease;

/* Slow */
transition: all 0.3s ease;
```

### Hover Effects
```tsx
// Scale
<div className="hover:scale-105 transition-transform duration-200" />

// Shadow
<div className="hover:shadow-xl transition-shadow duration-200" />

// Color
<div className="hover:bg-blue-600 transition-colors duration-200" />
```

### Loading Animations
```tsx
// Pulse
<div className="animate-pulse" />

// Spin
<div className="animate-spin" />

// Bounce
<div className="animate-bounce" />
```

---

## Accessibility Guidelines

### WCAG 2.1 AA Compliance

1. **Color Contrast**
   - Normal text: 4.5:1 minimum
   - Large text (18pt+): 3:1 minimum
   - UI components: 3:1 minimum

2. **Keyboard Navigation**
   - All interactive elements must be keyboard accessible
   - Visible focus indicators required
   - Logical tab order

3. **Screen Readers**
   - Semantic HTML elements
   - ARIA labels where needed
   - Alt text for images

4. **Form Accessibility**
```tsx
<label htmlFor="email" className="block text-sm font-medium mb-2">
  Email Address
</label>
<input
  id="email"
  type="email"
  aria-describedby="email-help"
  aria-required="true"
  className="..."
/>
<p id="email-help" className="text-xs text-gray-500 mt-1">
  We'll never share your email
</p>
```

5. **Focus States**
```tsx
<button className="
  ...
  focus:outline-none
  focus:ring-4
  focus:ring-blue-500/50
">
  Click Me
</button>
```

---

## Dark Mode Support

### CSS Variables Approach
```css
:root {
  --bg-primary: #FFFFFF;
  --text-primary: #111827;
}

[data-theme="dark"] {
  --bg-primary: #0F172A;
  --text-primary: #F1F5F9;
}
```

### Tailwind Dark Mode
```tsx
<div className="
  bg-white dark:bg-gray-900
  text-gray-900 dark:text-gray-100
  border-gray-200 dark:border-gray-700
">
  Content
</div>
```

---

## Performance Optimization

### Image Optimization
```tsx
import Image from 'next/image';

<Image
  src="/logo.png"
  alt="Logo"
  width={200}
  height={50}
  priority
  className="..."
/>
```

### Lazy Loading
```tsx
import dynamic from 'next/dynamic';

const HeavyComponent = dynamic(() => import('./HeavyComponent'), {
  loading: () => <Spinner />,
  ssr: false,
});
```

### Font Loading
```tsx
import { Inter } from 'next/font/google';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});
```

---

## Brand Guidelines

### BlockDAG Applications

**Voice & Tone:**
- Innovative and forward-thinking
- Confident but approachable
- Technical but clear

**Visual Style:**
- Futuristic gradients
- Glassmorphism effects
- Bold typography
- Vibrant accent colors

**Messaging:**
- "Next-generation DeFi"
- "Built on BlockDAG"
- "Fast, secure, reliable"

---

### Universal Applications

**Voice & Tone:**
- Professional and trustworthy
- Enterprise-focused
- Clear and direct

**Visual Style:**
- Clean and minimal
- Professional color palette
- Data-driven design
- Structured layouts

**Messaging:**
- "Enterprise-grade solutions"
- "Multi-chain flexibility"
- "Secure and compliant"

---

## Icon System

### Recommended Icon Library
- **Heroicons** (primary) - Clean, modern SVG icons
- **Lucide** (secondary) - Consistent icon set

### Usage
```tsx
import { WalletIcon, ArrowPathIcon } from '@heroicons/react/24/outline';

<WalletIcon className="w-5 h-5 text-gray-600" />
<ArrowPathIcon className="w-6 h-6 text-purple-500" />
```

### Custom Icons
- Use 24x24 viewBox
- 2px stroke width
- Round line caps
- Consistent padding

---

## Error States

### Form Validation
```tsx
<div>
  <input
    className={`
      w-full px-4 py-3 rounded-lg border
      ${error
        ? 'border-red-500 focus:ring-red-500'
        : 'border-gray-300 focus:ring-blue-500'
      }
    `}
  />
  {error && (
    <p className="text-sm text-red-600 mt-1 flex items-center gap-1">
      <svg className="w-4 h-4" />
      {error}
    </p>
  )}
</div>
```

### Empty States
```tsx
<div className="text-center py-12">
  <svg className="w-16 h-16 mx-auto text-gray-400 mb-4" />
  <h3 className="text-lg font-semibold text-gray-900 mb-2">
    No mandates yet
  </h3>
  <p className="text-gray-600 mb-6">
    Create your first mandate to get started
  </p>
  <button className="px-6 py-3 bg-blue-600 text-white rounded-lg">
    Create Mandate
  </button>
</div>
```

---

## Next Steps

1. **Component Implementation**
   - Build reusable component library
   - Create Storybook for components
   - Document component APIs

2. **Design Review**
   - User testing with mockups
   - Accessibility audit
   - Performance testing

3. **Iteration**
   - Gather user feedback
   - Refine designs
   - Optimize performance

---

**Document Version:** 1.0
**Last Updated:** December 28, 2025
**Next Review:** After component implementation
