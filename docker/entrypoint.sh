#!/bin/sh
set -e

cd /var/www/html

if [ "${DB_CONNECTION:-sqlite}" = "sqlite" ] && [ ! -f /var/www/html/database/database.sqlite ]; then
  touch /var/www/html/database/database.sqlite
  chown www-data:www-data /var/www/html/database/database.sqlite
fi

php artisan package:discover --ansi || true
php artisan migrate --force --no-interaction

# Idempotently seed initial UK dataset on fresh database
USER_COUNT=$(php -r 'require "vendor/autoload.php"; $app = require "bootstrap/app.php"; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap(); echo App\Models\User::count();' 2>/dev/null || echo "0")
if [ "$USER_COUNT" = "0" ]; then
  php artisan db:seed --force --no-interaction
fi

php artisan config:cache
php artisan route:cache
php artisan view:cache

exec "$@"
