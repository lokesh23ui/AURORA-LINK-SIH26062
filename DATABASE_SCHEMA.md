# AURORA-LINK — PostgreSQL Database Schema

Schema migrations live in `netlify/database/migrations/`:
- `20261203095500_init_aurora_link.sql` — DDL for all 19 tables.
- `20261203095600_seed_demo_data.sql` — Idempotent synthetic demonstration seed data (`is_demo = TRUE`).

## Core Tables & Relationships

| Table | Purpose | Key Columns & Concurrency |
|---|---|---|
| `roles` | 7 RBAC roles | `id`, `name` (unique), `display_name` |
| `permissions` | Granular module capabilities | `id`, `code` (unique), `module` |
| `role_permissions` | Many-to-many role/permission map | `(role_id, permission_id)` |
| `stations` | Polar stations & staging hubs | `code` (`MAITRI`, `BHARATI`, `HIMADRI`, `NCPOR-GOA`, `CAPETOWN-FWD`), `lat/lng`, `comms_status`, `temperature_c` |
| `users` | Authenticated operators | `username`, `email`, `password_hash` (bcrypt), `role_id` -> `roles`, `station_id` -> `stations` |
| `expeditions` | Polar expedition campaigns | `code`, `polar_region`, `destination_station_id`, `milestones_json` (JSONB), `version` |
| `expedition_members` | Personnel roster & clearances | `personnel_code`, `expedition_id`, `assigned_station_id`, `emergency_contact_*`, `medical_clearance`, `version` |
| `shipments` | Vessel, airlift & snowcat convoys | `shipment_code`, `transport_mode`, `route_waypoints_json` (JSONB), `delay_reason`, `version` |
| `cargo` | Tracked cargo units & QR history | `cargo_code`, `status` (9 states), `shipment_id`, `history_json` (JSONB), `version` |
| `assets` | Heavy & scientific equipment | `asset_code`, `station_id`, `condition`, `utilization_pct`, `history_json`, `version` |
| `maintenance_records` | Preventive & corrective repairs | `asset_id` -> `assets`, `maintenance_type`, `scheduled_date`, `status`, `cost_inr` |
| `inventory` | Station-wise stock ledger | `sku`, `station_id`, `quantity`, `min_stock_level`, `reorder_level`, `expiry_date`, `version` |
| `inventory_transactions` | Immutable stock movements | `inventory_id`, `tx_type`, `quantity_delta`, `balance_after`, `performed_by` |
| `resupply_requests` | Station replenishment orders | `request_code`, `station_id`, `inventory_id`, `urgency`, `status`, `version` |
| `personnel_movements` | Field departures & check-ins | `movement_code`, `status`, `last_reported_location`, `location_source`, `latitude`, `longitude`, `version` |
| `emergency_incidents` | SOS & safety incident command | `incident_code`, `severity`, `status`, `acknowledged_by`, `resolved_at`, `version` |
| `notifications` | Operational alert feed | `title`, `message`, `severity`, `module`, `is_read` |
| `audit_logs` | Immutable security & action log | `username`, `user_role`, `action`, `entity_type`, `details_json` |
| `sync_records` | Offline synchronization ledger | `client_id`, `client_mutation_id` (unique), `status` (`Applied`/`Conflict`/`Failed`), `conflict_resolution` |

## Optimistic Concurrency for Offline Sync
Every mutable operational table carries `version INTEGER NOT NULL DEFAULT 1` and `updated_at TIMESTAMPTZ`. Offline edits record `baseVersion` at capture time so `/api/sync/batch` detects conflicting concurrent updates before writing.
