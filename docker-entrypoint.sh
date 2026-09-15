#!/bin/sh
set -e

echo "Running database migrations..."
npx prisma migrate deploy

echo "Ensuring initial admin user..."
node dist/src/scripts/init-admin.js

echo "Starting NestJS application..."
exec node dist/src/main.js
