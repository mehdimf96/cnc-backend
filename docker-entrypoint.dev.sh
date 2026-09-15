#!/bin/sh
set -e

if [ ! -d node_modules/@nestjs/core ]; then
  echo "Installing backend dependencies..."
  npm install --no-audit --no-fund
fi

echo "Generating Prisma Client..."
npx prisma generate

echo "Running database migrations..."
npx prisma migrate deploy

echo "Ensuring initial admin user..."
npx tsx src/scripts/init-admin.ts

echo "Starting NestJS in development mode..."
exec npm run start:dev
