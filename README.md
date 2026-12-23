# Home365AI

An all-in-one UK household, savings, marketplace, safety, family, and neighbourhood portal.

## Portal Modules

### My Home & Savings
- **Home Hub & Personal Digital Calendar (After Sign-In)** — Unified household snapshot plus a full interactive monthly Digital Home Calendar unlocked after login, merging bills, house works, home & kids tasks, trader visits, warranty expiries, fine deadlines, and key family/local events with inline task/event creation.
- **Bills & Money Savings** — Homeowner vs. Tenant / Renter money-saving playbooks with interactive checklists and approx. yearly savings estimates, bills ledger, quick tariff switches, and savings goals.
- **UK Govt. Benefits, Job Loss Support, Latest Updates & Consumer Rights** — Interactive UK government grants & benefits tracker (`Child Benefit`, `Tax-Free Childcare`, `30 Hours Childcare`, `Council Tax Reduction`, `Boiler Upgrade Scheme £7,500`, `Warm Home Discount / GBIS`, `Marriage Allowance`, `Household Support Fund`), a dedicated **Job Loss & Not Working Support Hub** (`Universal Credit`, non-means-tested `New Style JSA`, `Statutory Redundancy Pay & Insolvency Service`, `New Style ESA`, `Mortgage Charter / SMI / 60-Day Breathing Space`, `£12–£20 Broadband Social Tariffs & Free NHS`, `Free Skills Bootcamps & 50% Rail Discount`) with an interactive **UK Redundancy & JSA Estimator**, persistent **Day-1 to Week-4 Action Plan**, and **Bill Breathing Space notice helper**, plus live UK regulatory updates and a **UK Consumer Rights Statutory Claim Drafter** — all auto-indexed in `/sitemap.xml` under `/benefits/:slug`, `/updates/:slug`, and `/rights/:slug`.
- **Sticky Mobile Emergency Numbers Bar & Completely Mobile-Friendly UX** — One-tap UK emergency strip pinned at the top in mobile view (`999 Emergency`, `111 NHS`, `Gas 0800 111 999`, `105 Power`, plus full UK Emergency Directory modal with `101`, `Water Leak`, and `Citizens Advice 0808 223 1133`), paired with a thumb-friendly fixed mobile bottom navigation bar and responsive zero-overflow layouts across `375px` mobile screens.
- **Master Home Calendar & Warranty Auto-Assign** — Unified chronological schedule plus a **Mobile Warranty Scanner** that auto-assigns vetted local traders before warranty expiry.
- **Local Security, Alerts & Fines** — Verified local neighbourhood safety alerts alongside UK fines & compliance protection (PCN 14-day 50% discount window, ULEZ/Dartford Crossing, MOT, Road Tax VED, Council Tax, Gas Safety).

### Marketplace & Perks
- **Cars & Properties Gallery** — Multi-photo interactive gallery and lightbox for local cars and houses with direct WhatsApp seller inquiries and Stripe Featured Boosts.
- **Home Services by Service Providers** — Accredited local tradespeople (Gas Safe, NICEIC, gardening, eco-cleaning) with Auto-Warranty Partner badges, visit bookings, refundable Stripe deposits, and Local Trader Studio.
- **Deals, Discounts & Vouchers** — Categorised UK household deals and vouchers across Free and Plus member tiers with one-click code copy & claim tracking.
- **Membership Plans & Stripe Billing** — Home365 Free, Home365 Plus, and Home365 Family Pro plans with monthly/annual Stripe Checkout payments, Featured Car/House Gallery Boosts, Local Trader Verified Spotlights, and Refundable Home Service Booking Deposits.

### Family, Guides & Community
- **Kids Points, Home, Travel & Events** — Children's points engine rewarding Tasks, Activities, Homework, and Good School Results with a redeemable rewards catalog, curated UK Family Travel Ideas with budget tips, home chores, and local events with RSVPs.
- **People Next Door & Invite Friends** — Discover nearby verified neighbours, send/accept social networking invitations, and invite friends via personalised WhatsApp or referral links.
- **AI Agentic Command Centre** — Role-aware AI agents with autonomous task plans and audit logs.
- **Dedicated SEO & GEO URLs + Automatic Dynamic XML Sitemap** — Server-rendered canonical URLs, OpenGraph, GEO metadata, and JSON-LD structured data across `/guides/:slug`, `/areas/:slug`, `/benefits/:slug`, `/updates/:slug`, `/rights/:slug`, `/marketplace/:slug`, `/traders/:slug`, `/deals/:slug`, `/events/:slug`, `/travel/:slug`, and `/community/:slug`. Every newly added URL automatically appears in `/sitemap.xml` immediately.
- **WhatsApp Communication Hub** — Contacts, groups, templates, live preview bubble, `wa.me` launcher, dispatch log, and optional Meta WhatsApp Business Cloud API support.
- **Discussion Board** — Categorised community threads, upvotes, search, and live replies.
- **Admin Studio (CMS, AI Content Studio, Stripe Keys & Platform Ops)** — Dedicated Admin login (`admin@home365.uk` / `admin365demo`) protected by server-side `requireAdmin` middleware to:
  - Manage live site branding, colour themes, announcement banner, hero copy, module visibility, membership pricing, user roles, account suspension (`Active` / `Suspended`), Local Trader verification/spotlight toggles, and multi-collection content moderation.
  - **Platform Ops, Multi-Channel Broadcasts, Exports & Audit Log**: View live server health & collection diagnostics, publish multi-channel broadcasts (Latest UK Updates + Top Banner + WhatsApp), download sanitized full JSON backups & Users/Stripe Payments CSV reports, and track every admin action in the Admin Activity & Audit Log.
  - **Create Useful Content with AI**: Generate, edit, and publish SEO/GEO guides, local deals, events, UK family travel ideas, and Q&A threads with instant `/sitemap.xml` indexing (works offline with built-in UK domain AI engine, or enhanced via optional `GEMINI_API_KEY`).
  - **Configure Stripe API Keys Directly in Admin**: Enter Publishable Key (`pk_...`), Secret Key (`sk_...`), and Webhook Signing Secret (`whsec_...`) in Admin Studio -> Stripe Keys & Payments, test live API connectivity, copy `/api/payments/webhook`, and issue refunds.
- **Simplified User Types (Register & Login)** — Salted `scrypt` password authentication with signed HttpOnly session cookies across 3 simple roles (`Home Member` with Homeowner/Tenant savings toggle, `Local Trader`, and `Admin`). Demo accounts:
  - Home Member: `priya@home365.uk` / `home365demo`
  - Local Trader: `callum@thamesideheating.uk` / `traderdemo`
  - Admin: `admin@home365.uk` / `admin365demo`

## Quick Start

```bash
npm install
npm run build
npm start
```

Server runs at `http://localhost:8080` (or `$PORT`) and persists state to `data/home365.json`.

### Stripe Live Checkout Configuration
Configure Stripe directly from **Admin Studio -> Stripe Keys & Payments** (saved locally to gitignored `data/stripe-keys.json` and hot-loaded without restart) or via server environment variables `STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`, and `STRIPE_WEBHOOK_SECRET`. When unset, the portal runs an interactive Stripe Test Sandbox checkout flow.


