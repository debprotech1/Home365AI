# Home365AI

An all-in-one UK household, savings, marketplace, safety, family, and neighbourhood portal.

## Portal Modules

### My Home & Savings
- **Home Hub** — Unified household snapshot covering monthly bills, homeowner/tenant annual savings, warranties, fines, deals, events, and community threads.
- **Bills & Money Savings** — Homeowner vs. Tenant / Renter money-saving playbooks with interactive checklists and approx. yearly savings estimates, bills ledger, quick tariff switches, and savings goals.
- **Master Home Calendar & Warranty Auto-Assign** — Unified chronological schedule merging bills, house works, home service dues, fine deadlines, warranty expiries, and family events, plus a **Mobile Warranty Scanner** that auto-assigns vetted local traders before warranty expiry.
- **Local Security, Alerts & Fines** — Verified local neighbourhood safety alerts alongside UK fines & compliance protection (PCN 14-day 50% discount window, ULEZ/Dartford Crossing, MOT, Road Tax VED, Council Tax, Gas Safety).

### Marketplace & Perks
- **Cars & Properties Gallery** — Multi-photo interactive gallery and lightbox for local cars and houses with direct WhatsApp seller inquiries.
- **Home Services by Service Providers** — Accredited local tradespeople (Gas Safe, NICEIC, gardening, eco-cleaning) with Auto-Warranty Partner badges, visit bookings, and reviews.
- **Deals, Discounts & Vouchers** — Categorised UK household deals and vouchers across Free and Plus member tiers with one-click code copy & claim tracking.
- **Membership Plans & Stripe Billing** — Home365 Free, Home365 Plus, and Home365 Family Pro plans with monthly/annual Stripe Checkout payments, Featured Car/House Gallery Boosts, Local Trader Verified Spotlights, and Refundable Home Service Booking Deposits.

### Family, Guides & Community
- **Kids Points, Home, Travel & Events** — Children's points engine rewarding Tasks, Activities, Homework, and Good School Results with a redeemable rewards catalog, curated UK Family Travel Ideas with budget tips, home chores, and local events with RSVPs.
- **People Next Door & Invite Friends** — Discover nearby verified neighbours, send/accept social networking invitations, and invite friends via personalised WhatsApp or referral links.
- **AI Agentic Command Centre** — Role-aware AI agents tailored to Homeowners, Tenants, Local Traders, Community Hosts, and Admins with autonomous task plans, approval queue, and full audit log.
- **SEO & GEO Indexable Guides Hub** — Categorised UK guides served at indexable `/guides/:slug` URLs with dynamic canonical tags, OpenGraph metadata, `Article`/`BreadcrumbList`/`FAQPage` JSON-LD structured data, `/sitemap.xml`, and `/robots.txt`.
- **WhatsApp Communication Hub** — Contacts, groups, templates, live preview bubble, `wa.me` launcher, dispatch log, and optional Meta WhatsApp Business Cloud API support.
- **Discussion Board** — Categorised community threads, upvotes, search, and live replies.
- **Admin Studio & Frontend CMS** — Dedicated Admin login (`admin@home365.uk` / `admin365demo`) protected by server-side `requireAdmin` middleware to manage live site branding, colour themes, announcement banner, hero copy, module visibility, membership pricing, user roles, content moderation, and Stripe revenue/refunds.
- **Register & Login** — Salted `scrypt` password authentication with signed HttpOnly session cookies across 5 user types (`Homeowner`, `Tenant`, `Local Trader`, `Community Host`, `Admin`). Demo accounts:
  - Homeowner: `priya@home365.uk` / `home365demo`
  - Local Trader: `trader@home365.uk` / `trader365demo`
  - Admin: `admin@home365.uk` / `admin365demo`

## Quick Start

```bash
npm install
npm run build
npm start
```

Server runs at `http://localhost:8080` (or `$PORT`) and persists state to `data/home365.json`.

### Optional Stripe Live Checkout Environment Variables
- `STRIPE_SECRET_KEY` — When set, `/api/payments/create-checkout-session` redirects users to live Stripe Hosted Checkout and `/api/admin/payments/:id/refund` triggers real Stripe refunds. When unset, the portal runs an interactive Stripe Test Sandbox checkout flow.
- `STRIPE_WEBHOOK_SECRET` — Verifies incoming `POST /api/payments/webhook` (`checkout.session.completed`) signatures from Stripe.

