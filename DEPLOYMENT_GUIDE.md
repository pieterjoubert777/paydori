# Vercel Deployment Guide

## Quick Deploy - Both Applications

### Option A: Deploy via Vercel CLI (Manual)

#### 1. Login to Vercel
```bash
cd C:\Users\piete\bdagxchange
vercel login
# Follow the browser prompts to authenticate
```

#### 2. Deploy BlockDAG Debit App
```bash
cd apps/blockdag-debit
vercel --prod
# Follow prompts:
# - Set up and deploy? Yes
# - Which scope? (select your account)
# - Link to existing project? No
# - Project name? blockdag-debit (or your choice)
# - Directory? ./
# - Override settings? No
```

#### 3. Deploy BlockDAG Swap App
```bash
cd ../blockdag-swap
vercel --prod
# Follow prompts:
# - Set up and deploy? Yes
# - Which scope? (select your account)
# - Link to existing project? No
# - Project name? blockdag-swap (or your choice)
# - Directory? ./
# - Override settings? No
```

---

### Option B: Deploy via GitHub + Vercel Dashboard (Recommended)

#### 1. Push to GitHub
```bash
# Create a GitHub repository first at https://github.com/new
# Then run:
cd C:\Users\piete\bdagxchange
git remote add origin https://github.com/YOUR_USERNAME/bdagxchange.git
git push -u origin master
```

#### 2. Import to Vercel

**For BlockDAG Debit:**
1. Go to https://vercel.com/new
2. Import your GitHub repository
3. Configure:
   - **Root Directory:** `apps/blockdag-debit`
   - **Framework Preset:** Next.js
   - **Build Command:** `npm run build`
   - **Output Directory:** `.next`
   - **Install Command:** `npm install`
4. Click "Deploy"

**For BlockDAG Swap:**
1. Go to https://vercel.com/new
2. Import the same GitHub repository
3. Configure:
   - **Root Directory:** `apps/blockdag-swap`
   - **Framework Preset:** Next.js
   - **Build Command:** `npm run build`
   - **Output Directory:** `.next`
   - **Install Command:** `npm install`
4. Click "Deploy"

---

### Option C: Use Vercel Token

If you have a Vercel API token:

```bash
# Set token as environment variable
$env:VERCEL_TOKEN="your-token-here"

# Deploy Debit app
cd apps/blockdag-debit
vercel --prod --token=$env:VERCEL_TOKEN

# Deploy Swap app
cd ../blockdag-swap
vercel --prod --token=$env:VERCEL_TOKEN
```

---

## After Deployment

### Update Cross-App Links

Once deployed, you'll get URLs like:
- BlockDAG Debit: `https://blockdag-debit.vercel.app`
- BlockDAG Swap: `https://blockdag-swap.vercel.app`

**Update footer links:**

1. In `apps/blockdag-debit/app/page.tsx`:
   - No changes needed (link in footer is relative)

2. In `apps/blockdag-swap/app/page.tsx`:
   - Update: `http://localhost:3002` → `https://blockdag-debit.vercel.app`

3. Redeploy both apps after updating links

---

## Environment Variables (If Needed)

If you need to add environment variables:

1. Go to Vercel Dashboard
2. Select your project
3. Go to Settings → Environment Variables
4. Add variables:
   - `NEXT_PUBLIC_CHAIN_ID=1043`
   - `NEXT_PUBLIC_RPC_URL=https://rpc.awakening.bdagscan.com`
   - etc.

---

## Troubleshooting

### Build Fails
- Check that `package.json` has all dependencies
- Verify `next.config.ts` is valid
- Check build logs in Vercel dashboard

### App Doesn't Load
- Check browser console for errors
- Verify environment variables are set
- Check that Web3 providers are loading

### Wrong Network
- Make sure users switch to Awakening Testnet (Chain ID: 1043)
- Add network detection and prompts in the UI

---

## Custom Domains (Optional)

To use custom domains:

1. Go to Vercel Dashboard → Your Project → Settings → Domains
2. Add your domain (e.g., `debit.blockdag.network`)
3. Update DNS records as instructed
4. Vercel will automatically provision SSL

---

## Monitoring

- **Analytics:** Available in Vercel Dashboard
- **Logs:** Real-time logs in Deployments tab
- **Performance:** Speed Insights and Web Vitals

---

**Created:** December 31, 2025
**Apps:** blockdag-debit, blockdag-swap
**Framework:** Next.js 16
**Network:** BlockDAG Awakening Testnet (1043)
