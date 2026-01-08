# Business Verification Strategy

**Date:** January 7, 2026
**Question:** How to verify businesses systematically vs manually?

---

## 🤔 The Core Question

**Manual Verification:**
- You personally review each business registration
- Time-consuming but thorough
- Doesn't scale beyond 50-100 customers

**Automated Verification:**
- API checks business registration numbers automatically
- Instant verification (good UX)
- Costs $1-5 per verification
- Works great... but only for certain countries

---

## 🌍 The International Challenge

### **Business Registration Systems by Country**

**Countries with Good APIs:**
- 🇺🇸 **USA** - IRS EIN lookup (free), Dun & Bradstreet (paid)
- 🇬🇧 **UK** - Companies House API (free!)
- 🇪🇺 **EU** - VIES VAT validation (free)
- 🇦🇺 **Australia** - ABN Lookup (free)
- 🇨🇦 **Canada** - Business Number lookup
- 🇸🇬 **Singapore** - ACRA BizFile+ (excellent)

**Countries with Limited/No APIs:**
- 🇿🇦 **South Africa** - CIPC (manual lookup)
- 🇮🇳 **India** - GST portal (requires login)
- 🇧🇷 **Brazil** - CNPJ (complex system)
- 🇲🇽 **Mexico** - RFC (manual)
- Most African/Latin American countries

**Crypto-Native Businesses:**
- 🌐 DAOs - No business registration at all
- 🌐 International freelancers - May use personal tax IDs
- 🌐 Web3 startups - Often register in tax havens (Cayman, BVI)

---

## 💡 Recommended Strategy: Hybrid Approach

### **Tier 1: Instant Auto-Verification** ✅
**For:** USA, UK, EU, Australia, Canada, Singapore businesses

**Process:**
1. User enters business number
2. Your backend calls verification API
3. ✅ Valid number → Instant verification
4. ❌ Invalid → Reject with message

**Implementation:**
```javascript
// Example: UK Companies House API (FREE!)
async function verifyUKCompany(companyNumber) {
  const response = await fetch(
    `https://api.company-information.service.gov.uk/company/${companyNumber}`,
    { headers: { Authorization: `Basic ${API_KEY}` } }
  );

  if (response.ok) {
    const data = await response.json();
    return {
      valid: true,
      companyName: data.company_name,
      status: data.company_status, // active, dissolved, etc.
      incorporationDate: data.date_of_creation
    };
  }
  return { valid: false };
}
```

**Cost:** Free to $1/verification
**User Experience:** Instant (< 3 seconds)
**Coverage:** ~60% of Web3 businesses

---

### **Tier 2: Manual Review with Tools** 👨‍💼
**For:** Countries without APIs, DAOs, international freelancers

**Process:**
1. User submits registration
2. They upload supporting documents:
   - Business registration certificate (PDF)
   - Tax registration document
   - Proof of bank account
3. You review within 24 hours
4. Use Google + LinkedIn to verify legitimacy
5. Approve or request more info

**Tools to Help:**
- **Google Business Search** - Does the business exist?
- **LinkedIn Company Page** - Is it real with employees?
- **Website Check** - Do they have a professional website?
- **Social Media** - Twitter, Discord presence?
- **Blockchain Scanner** - Does wallet have transaction history?

**Cost:** Your time (15 mins per review)
**User Experience:** 24-hour wait
**Coverage:** ~40% of Web3 businesses

---

### **Tier 3: KYB Service for High-Value** 🏢
**For:** Businesses processing > $50k/month

**Process:**
1. Use professional KYB (Know Your Business) service
2. Full background check, directors verified
3. Compliance with AML/CTF regulations
4. Generate compliance report

**Providers:**
- **Onfido** ($5-20/check)
- **Persona** ($4-15/check)
- **Stripe Identity** ($1.50/check, limited countries)
- **Sumsub** ($3-10/check)
- **Trulioo** (global coverage, $2-8/check)

**Cost:** $1.50-20 per verification
**User Experience:** 5-30 minutes
**Coverage:** 150+ countries

---

## 📊 Recommended Phased Rollout

### **Phase 1: Launch - Manual Only** (Months 1-3)
**Target:** First 50 customers

**Process:**
```
User registers → You get email → Review manually → Verify within 24 hours
```

**Why start manual?**
- Learn what red flags to look for
- Understand your customer profile
- Build verification checklist
- No upfront API costs

**Your verification checklist:**
```
[ ] Business name sounds legitimate (not "Test123" or "Crypto Scam LLC")
[ ] Email domain matches business (@acmesaas.com not @gmail.com)
[ ] Business number format looks correct for country
[ ] Wallet has transaction history (not brand new)
[ ] Google search shows business exists
[ ] LinkedIn/Twitter presence (optional but good sign)
[ ] Business website exists and looks professional
```

**Time per verification:** 10-15 minutes
**Capacity:** ~5-10 verifications per day = 150-300/month

---

### **Phase 2: Add Free APIs** (Months 4-6)
**Target:** 50-200 customers

**Implement:**
1. UK Companies House API (free)
2. EU VIES VAT validation (free)
3. Australia ABN Lookup (free)

**Result:**
- 60% of registrations verified instantly
- 40% still manual review
- Much better UX for major markets

**Implementation effort:** 1-2 days coding

---

### **Phase 3: Add Paid KYB** (Months 7-12)
**Target:** 200-1000 customers

**Implement:**
- Stripe Identity or Onfido for USA businesses
- Set monthly budget: $500 = 100 verifications
- Still use free APIs where possible
- Manual review as fallback

**Result:**
- 80% instant verification
- 15% same-day manual
- 5% need more info

**Cost:** $500-2000/month at scale

---

### **Phase 4: Full Automation** (Year 2+)
**Target:** 1000+ customers

**Build:**
- Custom verification dashboard
- ML model to detect fraud patterns
- Automatic risk scoring
- Tiered limits based on verification level

---

## 🎯 Practical Solution for You (Right Now)

### **Option A: Start Manual (Recommended for Launch)**

**Why?**
- Zero upfront cost
- You learn your customers
- Builds personal relationships with first customers
- Can pivot strategy based on learnings

**How:**
1. **Setup email alerts:**
```javascript
// Add to your backend
async function onPayeeRegistered(payeeAddress, details) {
  await sendEmail({
    to: "you@yourdomain.com",
    subject: `New Payee Registration: ${details.legalName}`,
    body: `
      Business: ${details.legalName}
      Number: ${details.businessNumber}
      Email: ${details.contactEmail}
      Wallet: ${payeeAddress}

      Review at: https://yourdomain.com/admin/verify

      To verify:
      cd bdagswap
      PAYEE_ADDRESS=${payeeAddress} npx hardhat run scripts/verify-payee.ts --network baseSepolia
    `
  });
}
```

2. **Create simple checklist spreadsheet:**
```
| Date | Business Name | Country | Status | Notes | Verified? |
|------|---------------|---------|--------|-------|-----------|
| 1/7  | Acme SaaS     | USA     | Active | Website looks good | ✅ |
| 1/8  | Fake LLC      | ???     | Suspicious | Gmail email, no web | ❌ |
```

3. **Verify legitimate businesses daily:**
- Check email in morning
- Review 5-10 registrations
- Verify via script
- Send welcome email

---

### **Option B: Quick API Integration (If You Want Instant)**

**Start with UK Companies House** (easiest, free):

```typescript
// backend/services/verifyBusiness.ts

export async function verifyBusinessNumber(country: string, number: string) {
  switch(country) {
    case 'GB': // United Kingdom
      return await verifyUKCompany(number);

    case 'US': // United States
      return await verifyUSEIN(number); // Use paid service

    case 'EU': // European Union
      return await verifyEUVAT(number); // Free VIES API

    default:
      return {
        valid: null, // Can't auto-verify
        requiresManual: true
      };
  }
}

async function verifyUKCompany(companyNumber: string) {
  try {
    const response = await fetch(
      `https://api.company-information.service.gov.uk/company/${companyNumber}`,
      {
        headers: {
          'Authorization': `Basic ${Buffer.from(process.env.COMPANIES_HOUSE_API_KEY + ':').toString('base64')}`
        }
      }
    );

    if (response.ok) {
      const data = await response.json();

      // Check if company is active
      if (data.company_status === 'active') {
        return {
          valid: true,
          companyName: data.company_name,
          registeredOffice: data.registered_office_address,
          autoVerified: true
        };
      }
    }

    return { valid: false, reason: 'Company not active or not found' };
  } catch (error) {
    return { valid: null, requiresManual: true, error };
  }
}
```

**Get UK API key:**
1. Go to: https://developer.company-information.service.gov.uk/
2. Register (free)
3. Create API key (free, unlimited usage!)
4. Add to `.env`: `COMPANIES_HOUSE_API_KEY=your_key_here`

**Update smart contract flow:**
```typescript
// When user registers
async function handlePayeeRegistration(details) {
  // Check if we can auto-verify
  const verification = await verifyBusinessNumber(
    details.country,
    details.businessNumber
  );

  if (verification.autoVerified) {
    // Immediately verify on-chain!
    await verifyPayeeOnChain(details.walletAddress);

    // Send success email
    await sendEmail({
      to: details.contactEmail,
      subject: "Account Verified - Welcome!",
      body: "Your business has been verified. You can now create mandates!"
    });
  } else if (verification.requiresManual) {
    // Send to manual review queue
    await addToReviewQueue(details);

    // Send pending email
    await sendEmail({
      to: details.contactEmail,
      subject: "Registration Received - Verification Pending",
      body: "We're reviewing your application. You'll hear from us within 24 hours."
    });
  } else {
    // Invalid business number
    throw new Error("Business number could not be verified");
  }
}
```

---

## 💰 Cost-Benefit Analysis

### **Manual Verification**
**Costs:**
- Your time: 15 min/verification
- At $100/hour: $25 per verification
- Can't do more than ~20/day

**Benefits:**
- Zero API costs
- Personal touch with early customers
- Deep understanding of customer profile
- Can ask clarifying questions

**Scale limit:** ~500 customers/month max

---

### **Automated Verification (Free APIs)**
**Costs:**
- Development: 2-3 days ($500-1500 if outsourced)
- API costs: $0 (UK, EU, AU are free!)
- Maintenance: Minimal

**Benefits:**
- Instant verification (great UX!)
- Scales to 10,000+ verifications/month
- 24/7 availability
- Consistent criteria

**Scale limit:** Unlimited

---

### **Paid KYB Services**
**Costs:**
- $1.50-20 per verification
- At 1000 customers/month: $1,500-20,000/month
- Can pass cost to customer (e.g., $5 registration fee)

**Benefits:**
- Global coverage (150+ countries)
- AML/sanctions screening included
- Compliance reports for regulators
- Legal protection ("we used industry-standard KYB")

**Scale limit:** Unlimited

---

## 🚀 My Recommendation for You

### **Start Simple, Scale Smart**

**Month 1-3: Manual Only**
```
1. User registers → You get email
2. You Google them (5 mins)
3. You verify on-chain (2 mins)
4. Total time: 7 mins per customer
5. Capacity: ~50-100 customers
6. Cost: Your time only
```

**Month 4-6: Add Free APIs**
```
1. Integrate UK Companies House (free, 1 day work)
2. Integrate EU VIES (free, 1 day work)
3. Covers 60% of crypto businesses
4. Other 40% → manual review
5. Capacity: 500+ customers
6. Cost: 2 days dev time
```

**Month 7+: Add Paid KYB (Only If Needed)**
```
1. If you're getting 100+ registrations/month
2. And 40% need manual review
3. That's 40 manual reviews/month (doable!)
4. WAIT until you hit 200+ registrations/month
5. Then consider paid KYB ($300-600/month)
```

---

## 🎓 Key Insights

### **The 80/20 Rule**
- 80% of crypto businesses are in USA, UK, EU
- These 3 regions have FREE APIs
- Focus here first!

### **Don't Over-Engineer Early**
- Your first 50 customers WANT to talk to you
- Personal verification = customer development
- Learn what questions to ask
- Build checklist from real data

### **Pass Costs to Customers (Later)**
- Stripe charges $5-15/month just to have an account
- You can charge $10 registration fee
- Use it to cover KYB costs
- Only implement when you have volume

### **DAOs Are Different**
- Many Web3 businesses aren't "registered"
- Accept them with manual review
- Check: Website, social media, on-chain history
- Verify the PEOPLE not the entity

---

## 📋 Implementation Checklist

### **Week 1: Manual Process**
- [ ] Setup email notifications on registration
- [ ] Create verification checklist spreadsheet
- [ ] Test: Register with second wallet, verify manually
- [ ] Document your process (what you check)

### **Month 2: Free APIs**
- [ ] Register for UK Companies House API (free)
- [ ] Implement UK verification endpoint
- [ ] Test with real UK company number
- [ ] Add country selector to registration form
- [ ] Auto-verify UK businesses

### **Month 3: Optimize**
- [ ] Add EU VIES API (free)
- [ ] Add Australia ABN Lookup (free)
- [ ] Build simple admin dashboard to see pending verifications
- [ ] Track metrics: % auto-verified vs manual

### **Month 6: Scale Decision**
- [ ] Review metrics: How many manual reviews/month?
- [ ] If > 50/month: Consider paid KYB
- [ ] If < 50/month: Keep manual process
- [ ] Calculate ROI: Your time vs API costs

---

## 🔧 Technical Implementation

### **Add Country Field to Registration**

Update your registration form:
```typescript
// apps/blockdag-debit/app/payee/register/page.tsx

const COUNTRIES_WITH_AUTO_VERIFY = [
  { code: 'GB', name: 'United Kingdom', format: '8 digits', example: '12345678' },
  { code: 'US', name: 'United States', format: 'XX-XXXXXXX', example: '12-3456789' },
  { code: 'EU', name: 'European Union', format: 'Varies', example: 'DE123456789' },
  { code: 'AU', name: 'Australia', format: '11 digits', example: '12345678901' },
];

const OTHER_COUNTRIES = [
  { code: 'ZA', name: 'South Africa', needsManual: true },
  { code: 'OTHER', name: 'Other (Manual Review)', needsManual: true },
];
```

### **Backend Verification Service**

```typescript
// backend/services/businessVerification.ts

import fetch from 'node-fetch';

export class BusinessVerificationService {
  async verify(country: string, businessNumber: string) {
    switch(country) {
      case 'GB':
        return await this.verifyUK(businessNumber);
      case 'EU':
        return await this.verifyEU(businessNumber);
      case 'AU':
        return await this.verifyAU(businessNumber);
      default:
        return { requiresManual: true };
    }
  }

  private async verifyUK(companyNumber: string) {
    // UK Companies House API implementation
    // (See code example above)
  }

  private async verifyEU(vatNumber: string) {
    // EU VIES API implementation
    const response = await fetch(
      `https://ec.europa.eu/taxation_customs/vies/rest-api/check-vat-number`,
      {
        method: 'POST',
        body: JSON.stringify({ vatNumber }),
        headers: { 'Content-Type': 'application/json' }
      }
    );
    // Parse and return
  }
}
```

---

## 🎯 Bottom Line

**For launch (next 3 months):**
→ **MANUAL VERIFICATION**
- Zero cost
- Personal customer relationships
- Learn your customers
- Sustainable up to 50-100 customers

**After traction (months 4-6):**
→ **ADD FREE APIs** (UK, EU, AU)
- 2 days of dev work
- Instant verification for 60% of customers
- Scales to 500+ customers

**At scale (6+ months, if needed):**
→ **ADD PAID KYB** only if you're doing 100+ manual reviews/month
- $1-5 per verification
- Can charge customers $10 registration fee to cover it

---

**Don't overthink this!** Stripe started with manual verification. So did PayPal. You're building a B2B platform, not a consumer app. 50 customers in Year 1 is a HUGE success, and you can manually verify all of them in 10 mins each.

Focus on getting your first 10 paying customers before worrying about automation. 🚀
