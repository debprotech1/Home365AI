#!/usr/bin/env bash
set -euo pipefail

echo "Deploying Home365AI (Laravel + Relational DB + React Vite)..."

composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader
npm ci --no-audit --no-fund
npm run build

php artisan migrate --force
php artisan optimize:clear
php artisan config:cache
php artisan route:cache
php artisan view:cache
php artisan event:cache
php artisan queue:restart || true

echo "Deployment complete. Verify health at /api/health"
