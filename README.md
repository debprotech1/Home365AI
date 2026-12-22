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
- **Membership Plans (Free & Paid)** — Home365 Free, Home365 Plus, and Home365 Family Pro plans with monthly/annual billing options.

### Family, Guides & Community
- **Kids Points, Home, Travel & Events** — Children's points engine rewarding Tasks, Activities, Homework, and Good School Results with a redeemable rewards catalog, curated UK Family Travel Ideas with budget tips, home chores, and local events with RSVPs.
- **SEO & GEO Indexable Guides Hub** — Categorised UK guides served at indexable `/guides/:slug` URLs with dynamic canonical tags, OpenGraph metadata, `Article`/`BreadcrumbList`/`FAQPage` JSON-LD structured data, `/sitemap.xml`, and `/robots.txt`.
- **WhatsApp Communication Hub** — Contacts, groups, templates, live preview bubble, `wa.me` launcher, dispatch log, and optional Meta WhatsApp Business Cloud API support.
- **Discussion Board** — Categorised community threads, upvotes, search, and live replies.
- **Register & Login** — Salted `scrypt` password authentication with signed HttpOnly session cookies (demo account: `priya@home365.uk` / `home365demo`).

## Quick Start

```bash
npm install
npm run build
npm start
```

Server runs at `http://localhost:8080` (or `$PORT`) and persists state to `data/home365.json`.
