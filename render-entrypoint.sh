#!/usr/bin/env sh
set -e

if [ ! -f /app/.env ] && [ -f /app/.env.example ]; then
    cp /app/.env.example /app/.env
fi

# Pastikan APP_KEY stabil di Render Free Tier meskipun container sleep/bangun ulang
if [ -z "$APP_KEY" ]; then
    export APP_KEY="base64:$(php -r 'echo base64_encode(hash("sha256", getenv("LEDGER_INTERNAL_SECRET") ?: "emoneyku-render-secret", true));')"
fi

# Bentuk DATABASE_URL untuk Rust Ledger Engine dari variabel DB_* TiDB Cloud
if [ -z "$DATABASE_URL" ]; then
    export DATABASE_URL="$(php -r '
        $user = rawurlencode(getenv("DB_USERNAME") ?: "");
        $pass = rawurlencode(getenv("DB_PASSWORD") ?: "");
        $host = getenv("DB_HOST") ?: "127.0.0.1";
        $port = getenv("DB_PORT") ?: "4000";
        $db   = getenv("DB_DATABASE") ?: "emoneyku";
        echo "mysql://{$user}:{$pass}@{$host}:{$port}/{$db}?ssl-mode=REQUIRED";
    ')"
fi

export LEDGER_ENGINE_URL="${LEDGER_ENGINE_URL:-http://127.0.0.1:8081}"

# Jalankan migrasi & seeder awal ke TiDB Cloud (aman & idempoten)
php artisan migrate --force
php artisan db:seed --force || true
php artisan config:cache
php artisan route:cache
php artisan view:cache

# Jalankan Rust Ledger Engine pada localhost:8081 (terpisah dari PORT Render)
HOST=127.0.0.1 PORT=8081 /usr/local/bin/emoneyku-ledger-engine &
LEDGER_PID=$!

# Tunggu Rust Ledger Engine siap
i=0
while [ $i -lt 20 ]; do
    if curl -sf http://127.0.0.1:8081/health >/dev/null 2>&1; then
        echo "Rust Ledger Engine siap di 127.0.0.1:8081"
        break
    fi
    i=$((i + 1))
    sleep 1
done

# Jalankan queue worker Redis di background
php artisan queue:work redis --sleep=3 --tries=3 --max-time=3600 &

# Jalankan Laravel Octane FrankenPHP pada PORT yang diberikan Render
exec php artisan octane:start \
    --server=frankenphp \
    --host=0.0.0.0 \
    --port="${PORT:-10000}" \
    --workers=2 \
    --max-requests=250
