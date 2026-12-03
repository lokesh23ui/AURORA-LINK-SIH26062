# AURORA-LINK — Offline-First & Synchronization Guide

## Architecture
Polar research stations (`Maitri`, `Bharati`, `Himadri`) and field traverse teams frequently operate in multi-day satellite blackout zones. AURORA-LINK is built as an installable Progressive Web App (PWA) with real local persistence:

1. **Service Worker & App Shell Caching (`vite-plugin-pwa` / Workbox):**
   - Precaches the React application shell, stylesheets, icons, and scripts (`dist/sw.js`).
   - Uses `NetworkFirst` runtime caching (4s timeout) for GET `/api/*` responses.
2. **IndexedDB Local Ledger (`src/lib/offlineDb.ts`):**
   - `snapshot` store: Caches the latest full `/api/bootstrap` operational dataset for instant offline browsing across all modules.
   - `syncQueue` store: Stores queued `CREATE` and `UPDATE` mutations (`cargo`, `inventory`, `resupply`, `movement`, `incident`, `expedition`, `shipment`, `asset`) with `clientMutationId`, `queuedAt`, and `baseVersion`.
   - `meta` store: Persists `clientId`, `lastSyncedAt`, `lastSyncStatus`, and cached authenticated session for offline boot.

## Offline Workflows Supported
- **Offline Cargo Scanning & Status Updates:** Lookup any cached cargo QR code offline and transition status; queued locally and reflected optimistically.
- **Offline Cargo Registration:** Register new cargo IDs offline; synced upon reconnection.
- **Offline Inventory Consumption & Restock:** Adjust station stock quantities and submit resupply requests offline.
- **Offline Field Check-Ins & Movement Logging:** Record manual or simulated field relay check-ins without connectivity.
- **Offline Emergency SOS / Incident Reporting:** Log emergency incidents offline; auto-broadcasts critical notifications upon sync.

## Synchronization & Conflict Detection
- When browser connectivity returns (`online` event) or **Sync Now** is triggered, `POST /api/sync/batch` transmits queued mutations.
- **Idempotency:** Each mutation has a unique `clientMutationId` checked against PostgreSQL `sync_records`.
- **Conflict Detection:** For `UPDATE` operations, the backend compares `baseVersion` against the current database `version`. If another operator modified the same record while offline, the server returns `status: "Conflict"` alongside `serverSnapshot`.
- **Resolution UI:** In **Offline & Sync Queue**, operators inspect side-by-side differences and choose **Keep Server State** or **Force Apply My Offline Update**.

## Known Offline Limitations
- **Initial Login:** The very first sign-in on a device requires connectivity to verify bcrypt credentials and issue a signed JWT. Once signed in, subsequent offline reloads restore the cached session from IndexedDB.
- **Map Tiles:** Leaflet base map tiles load from OpenStreetMap when online; uncached zoom levels show blank tiles offline, while station/movement markers and coordinates remain functional.
