# Home365AI — Production Laravel + SQL + React 19 Portal

All-in-one UK household stewardship platform covering **monthly bills & tailored homeowner/tenant savings**, **UK Government Benefits & Job-Loss Support (with Statutory Redundancy & New Style JSA Estimator)**, **UK Consumer Rights statutory claim drafter**, **Cars & Homes photo gallery**, **Vetted Local Traders & Services**, **Interactive Monthly Digital Home Calendar**, **Warranty Scanner & Auto-Dispatch**, **UK Fines & Local Security Alerts**, **Family, Kids Points & Travel**, **People Next Door**, **WhatsApp Hub**, **Home Concierge**, **Admin Studio (CMS, Encrypted Stripe Keys, AI Content Studio, Platform Ops & Backups)**, and **dynamic SQL-backed SEO/GEO URLs + `/sitemap.xml`**.

---

## Architecture

- **Backend Framework**: **Laravel 13** (PHP 8.3+) with modular MVC Controllers, Eloquent ORM, Services (`StripeGatewayService`, `SitemapService`, `AiContentService`, `ConciergeAgentService`), HTTP security headers middleware, rate-limited authentication, and encrypted credentials at rest via Laravel `Crypt`.
- **Relational Database**: **34 normalized SQL tables** via Laravel Migrations (`MySQL 8.0`, `PostgreSQL 16`, or `SQLite 3`), plus database-backed sessions, cache, and background job queues.
- **Frontend**: **React 19 + TypeScript + Vite 6** compiled directly to `public/build/` and served seamlessly through Laravel Blade (`resources/views/app.blade.php`) with server-rendered SEO/GEO `<head>` metadata & Schema.org JSON-LD.
- **Payments**: Official **`stripe/stripe-php`** SDK supporting Checkout Sessions, Webhooks, Refunds, and encrypted Admin-configurable keys (with Test Sandbox fallback).
- **Production DevOps**: Multi-stage `Dockerfile` (Node 22 Vite builder → Composer production vendor → PHP 8.3 FPM + Nginx + Supervisor + OPcache JIT), `docker-compose.yml` (App + MySQL 8 + Queue Worker), and `deploy.sh`.

---

## Quick Start (Local Development — SQLite)

```bash
cp .env.example .env
composer install
php artisan key:generate
touch database/database.sqlite
php artisan migrate --seed

npm install
npm run build

php artisan serve --host=127.0.0.1 --port=8080
```

## Production Deployment (Docker + MySQL 8 + Nginx + PHP-FPM)

```bash
cp .env.example .env
# Generate APP_KEY and configure DB_PASSWORD / Stripe / WhatsApp keys in .env
php artisan key:generate --show
docker compose up -d --build
```

For bare-metal / VPS deployments (Nginx + PHP-FPM + MySQL/PostgreSQL):

```bash
chmod +x deploy.sh && ./deploy.sh
```

## Running Automated Tests

```bash
php artisan test
```

## Demo Accounts (Seeded by `Home365Seeder`)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Home Member** | `priya@home365.uk` | `home365demo` |
| **Local Trader** | `callum@thamesideheating.uk` | `traderdemo` |
| **Admin** | `admin@home365.uk` | `admin365demo` |
