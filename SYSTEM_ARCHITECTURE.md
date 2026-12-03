# AURORA-LINK — System Architecture

## 1. Overview
**AURORA-LINK** (*Integrated Polar Expedition Logistics and Asset Management System*, SIH26062) is an offline-first Progressive Web Application (PWA) and serverless PostgreSQL platform built for the Ministry of Earth Sciences (MoES) and the National Centre for Polar and Ocean Research (NCPOR).

## 2. High-Level Architecture

```text
+-------------------------------------------------------------------+
|                     Field & Command Clients                       |
|  React 19 + TypeScript + Vite PWA + Tailwind CSS + Leaflet/Recharts|
|  +---------------------------+  +-------------------------------+ |
|  | Workbox Service Worker    |  | IndexedDB (idb)               | |
|  | - App Shell Precache      |  | - Bootstrap Snapshot Cache    | |
|  | - API NetworkFirst Cache  |  | - Offline Sync Mutation Queue | |
|  +---------------------------+  +-------------------------------+ |
+---------------------------------+---------------------------------+
                                  | HTTPS (/api/*)
                                  v
+-------------------------------------------------------------------+
|                Netlify Functions v2 (Serverless API)              |
|  netlify/functions/api.mts                                        |
|  - JWT Authentication (jose HS256) + bcryptjs password hashing    |
|  - 7-Role RBAC Authorization + PII Masking                        |
|  - Optimistic Concurrency Batch Sync Engine (/api/sync/batch)     |
|  - Immutable Audit Logger                                         |
+---------------------------------+---------------------------------+
                                  | @netlify/database (Pooled SQL)
                                  v
+-------------------------------------------------------------------+
|                   Netlify Database (PostgreSQL)                   |
|  19 Relational Tables + Versioned Operational Entities            |
|  Migrations auto-applied via netlify/database/migrations/         |
+-------------------------------------------------------------------+
```

## 3. Core Architectural Decisions

1. **Unified Netlify Edge + Serverless + Managed Postgres Stack:**
   - Avoids cross-origin fragility by serving the SPA and `/api/*` from the same origin.
   - Uses `@netlify/database` (`NETLIFY_DB_URL`) for branch-aware managed PostgreSQL with declarative SQL migrations in `netlify/database/migrations/`.
2. **Offline-First Persistence (`IndexedDB` + Workbox):**
   - Upon sign-in, `/api/bootstrap` delivers a unified operational snapshot stored in IndexedDB (`aurora-link-offline-db`).
   - All offline mutations (cargo scan/status, cargo registration, inventory adjustment, resupply request, personnel movement check-in, emergency SOS/incident) are written locally to `syncQueue` with `baseVersion` and reflected optimistically in the UI.
   - Upon reconnection, `POST /api/sync/batch` processes queued mutations idempotently (`client_mutation_id`) and detects version conflicts.
3. **Security & Role-Based Access Control:**
   - Passwords hashed using `bcryptjs` (cost 10).
   - Sessions signed with HS256 JWT (`AURORA_JWT_SECRET` environment secret).
   - Sensitive fields (`emergency_contact_name`, `emergency_contact_phone`, `medical_clearance`) are masked server-side for roles lacking `personnel:sensitive`.
