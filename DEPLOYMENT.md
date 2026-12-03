# AURORA-LINK — Deployment Guide

## Production Stack
- **Frontend + Serverless API:** Netlify (`aurora-link-sih26062`)
- **Database:** Netlify Database (Managed PostgreSQL) with migrations in `netlify/database/migrations/`
- **Source Repository:** GitHub (`lokesh23ui/AURORA-LINK-SIH26062`)

## Environment Variables (Configured on Netlify, never committed)
- `AURORA_JWT_SECRET` — Secret key for signing 24h HS256 JWT session tokens (`netlify env:set AURORA_JWT_SECRET <secret> --secret`).
- `NETLIFY_DB_URL` — Automatically provisioned and injected by Netlify Database at build and function runtime.

## Build & Deploy Commands
```bash
# Install dependencies
npm install

# Run unit tests
npm test

# Production build (TypeScript + Vite + PWA Service Worker)
npm run build

# Deploy to Netlify Production
netlify deploy --build --prod
```

## Database Migrations & Seeding
Migrations in `netlify/database/migrations/` are applied automatically during Netlify deploy:
1. `20261203095500_init_aurora_link.sql` — Creates all 19 tables.
2. `20261203095600_seed_demo_data.sql` — Seeds synthetic demonstration data idempotently (`ON CONFLICT DO NOTHING`).
