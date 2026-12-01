#!/usr/bin/env bash
set -euo pipefail

# Hostinger SSH Deployment Script for Sunny Taxi Services
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "1. Building React frontend..."
cd "$ROOT_DIR/frontend"
npm ci
npm run build

echo "2. Syncing built React SPA into backend/public..."
cp -rf "$ROOT_DIR/frontend/dist/." "$ROOT_DIR/backend/public/"

echo "3. Installing Laravel production dependencies..."
cd "$ROOT_DIR/backend"
composer install --no-dev --optimize-autoloader --no-interaction

if [ ! -f ".env" ]; then
  cp .env.example .env
  php artisan key:generate --force
  echo "Created backend/.env from .env.example — configure DB_* and secrets before migrating!"
fi

echo "4. Optimizing caches and running database migrations..."
php artisan storage:link || true
php artisan migrate --force
php artisan config:cache
php artisan route:cache
php artisan view:cache

echo "Deployment complete!"
