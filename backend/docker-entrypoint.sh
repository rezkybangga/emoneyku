#!/usr/bin/env sh
set -e

if [ ! -f /app/.env ] && [ -f /app/.env.example ]; then
    cp /app/.env.example /app/.env
fi

if [ -z "$APP_KEY" ]; then
    echo "APP_KEY belum diatur, membuat APP_KEY sementara..."
    php artisan key:generate --force
fi

php artisan migrate --force
php artisan db:seed --force || true

exec "$@"
