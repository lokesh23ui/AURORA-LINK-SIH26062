# AURORA-LINK — API Documentation

All API endpoints are served under `/api/*` by `netlify/functions/api.mts`. Authenticated routes require `Authorization: Bearer <JWT>`.

## Public Endpoints
- `GET /api/health` — Database connectivity & API readiness check.
- `POST /api/auth/login` — Body: `{ identifier, password }`. Returns `{ token, user }`.
- `GET /api/public/track/:trackingToken` — Unauthenticated public QR package tracking endpoint. Strips primary keys (`id`), operator usernames, internal notes, and private damage evidence photos.

## Authenticated Session & Bootstrap
- `GET /api/auth/me` — Verify token and return current `AuthUser`.
- `POST /api/auth/logout` — Record logout audit event.
- `GET /api/bootstrap` — Returns unified operational snapshot (`stations`, `expeditions`, `members`, `cargo`, `shipments`, `assets`, `maintenance`, `inventory`, `transactions`, `resupply`, `movements`, `incidents`, `notifications`, `syncHistory`). Sensitive personnel fields are masked server-side unless `personnel:sensitive` is granted.

## Operational Modules
- **Expeditions:** `GET /api/expeditions`, `POST /api/expeditions`, `PATCH /api/expeditions/:id`
- **Cargo & Traceability:** `GET /api/cargo`, `GET /api/cargo/lookup/:code`, `GET /api/cargo/track/:tokenOrCode`, `POST /api/cargo`, `PATCH /api/cargo/:id`, `POST /api/cargo/:id/checkpoint`, `POST /api/cargo/:id/damage`, `POST /api/cargo/:id/damage/:reportId/resolve`
- **Assets & Maintenance:** `GET/POST/PATCH /api/assets`, `GET/POST/PATCH /api/maintenance`
- **Inventory & Resupply:** `GET/POST /api/inventory`, `PATCH /api/inventory/:id`, `GET /api/inventory/transactions`, `GET/POST/PATCH /api/resupply`
- **Personnel & Movements:** `GET/POST/PATCH /api/personnel`, `GET/POST/PATCH /api/movements`
- **Emergency Incidents:** `GET/POST/PATCH /api/incidents`
- **Shipments:** `GET/POST/PATCH /api/shipments`
- **Notifications:** `GET /api/notifications`, `PATCH /api/notifications/:id/read`

## Offline Sync
- `POST /api/sync/batch` — Body: `{ clientId, mutations: [{ clientMutationId, entityType, entityId, operation, baseVersion, forceOverwrite, payload }] }`. Performs idempotent execution and version-based conflict detection.
- `GET /api/sync/history` — Recent `sync_records`.

## Administration (`super_admin` only)
- `GET /api/users`, `POST /api/users`, `PATCH /api/users/:id`
- `GET /api/audit-logs`
