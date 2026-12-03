-- AURORA-LINK Smart Cargo Identification & End-to-End Traceability Extension

ALTER TABLE cargo
  ADD COLUMN IF NOT EXISTS tracking_token TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS condition TEXT NOT NULL DEFAULT 'Good',
  ADD COLUMN IF NOT EXISTS current_location TEXT NOT NULL DEFAULT 'NCPOR Logistics HQ, Goa',
  ADD COLUMN IF NOT EXISTS current_facility TEXT NOT NULL DEFAULT 'Staging Warehouse',
  ADD COLUMN IF NOT EXISTS last_known_location TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS next_destination TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS expected_arrival_date DATE,
  ADD COLUMN IF NOT EXISTS last_scanned_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_scanned_by TEXT,
  ADD COLUMN IF NOT EXISTS is_fragile BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS product_image_url TEXT;

CREATE TABLE IF NOT EXISTS cargo_locations (
  id SERIAL PRIMARY KEY,
  cargo_id INTEGER NOT NULL REFERENCES cargo(id) ON DELETE CASCADE,
  location_name TEXT NOT NULL,
  facility_name TEXT NOT NULL DEFAULT '',
  location_type TEXT NOT NULL DEFAULT 'Checkpoint',
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  is_simulated BOOLEAN NOT NULL DEFAULT TRUE,
  recorded_by TEXT NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS shipment_checkpoints (
  id SERIAL PRIMARY KEY,
  shipment_id INTEGER NOT NULL REFERENCES shipments(id) ON DELETE CASCADE,
  sequence_order INTEGER NOT NULL,
  checkpoint_name TEXT NOT NULL,
  facility_name TEXT NOT NULL DEFAULT '',
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  status TEXT NOT NULL DEFAULT 'Pending',
  arrived_at TIMESTAMPTZ,
  departed_at TIMESTAMPTZ,
  notes TEXT NOT NULL DEFAULT '',
  is_demo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS cargo_tracking_events (
  id SERIAL PRIMARY KEY,
  cargo_id INTEGER NOT NULL REFERENCES cargo(id) ON DELETE CASCADE,
  event_name TEXT NOT NULL,
  status_after TEXT NOT NULL,
  condition_after TEXT NOT NULL DEFAULT 'Good',
  location_name TEXT NOT NULL,
  facility_name TEXT NOT NULL DEFAULT '',
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  is_simulated_location BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by TEXT NOT NULL,
  updated_by_role TEXT NOT NULL DEFAULT 'operator',
  notes TEXT NOT NULL DEFAULT '',
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  evidence_urls_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  event_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  client_mutation_id TEXT UNIQUE
);

CREATE TABLE IF NOT EXISTS cargo_condition_reports (
  id SERIAL PRIMARY KEY,
  cargo_id INTEGER NOT NULL REFERENCES cargo(id) ON DELETE CASCADE,
  previous_condition TEXT NOT NULL,
  new_condition TEXT NOT NULL,
  location_name TEXT NOT NULL,
  reported_by TEXT NOT NULL,
  reported_by_role TEXT NOT NULL DEFAULT 'operator',
  inspection_notes TEXT NOT NULL DEFAULT '',
  requires_inspection BOOLEAN NOT NULL DEFAULT FALSE,
  reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  client_mutation_id TEXT UNIQUE
);

CREATE TABLE IF NOT EXISTS cargo_damage_reports (
  id SERIAL PRIMARY KEY,
  report_code TEXT NOT NULL UNIQUE,
  cargo_id INTEGER NOT NULL REFERENCES cargo(id) ON DELETE CASCADE,
  damage_category TEXT NOT NULL,
  severity TEXT NOT NULL,
  description TEXT NOT NULL,
  reported_location TEXT NOT NULL,
  reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reported_by TEXT NOT NULL,
  reported_by_role TEXT NOT NULL DEFAULT 'operator',
  previous_condition TEXT NOT NULL DEFAULT 'Good',
  inspection_notes TEXT NOT NULL DEFAULT '',
  resolution_status TEXT NOT NULL DEFAULT 'Open',
  resolved_by TEXT,
  resolved_at TIMESTAMPTZ,
  resolution_notes TEXT NOT NULL DEFAULT '',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  client_mutation_id TEXT UNIQUE
);

CREATE TABLE IF NOT EXISTS cargo_evidence (
  id SERIAL PRIMARY KEY,
  cargo_id INTEGER NOT NULL REFERENCES cargo(id) ON DELETE CASCADE,
  damage_report_id INTEGER REFERENCES cargo_damage_reports(id) ON DELETE CASCADE,
  tracking_event_id INTEGER REFERENCES cargo_tracking_events(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'image/jpeg',
  data_url TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  uploaded_by TEXT NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cargo_scan_records (
  id SERIAL PRIMARY KEY,
  cargo_id INTEGER NOT NULL REFERENCES cargo(id) ON DELETE CASCADE,
  tracking_token TEXT NOT NULL,
  scan_method TEXT NOT NULL,
  scanner_user TEXT,
  scanner_role TEXT,
  checkpoint_location TEXT NOT NULL DEFAULT '',
  action_taken TEXT NOT NULL DEFAULT 'Viewed Tracking Page',
  scanned_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cargo_exceptions (
  id SERIAL PRIMARY KEY,
  exception_code TEXT NOT NULL UNIQUE,
  cargo_id INTEGER NOT NULL REFERENCES cargo(id) ON DELETE CASCADE,
  damage_report_id INTEGER REFERENCES cargo_damage_reports(id) ON DELETE SET NULL,
  exception_type TEXT NOT NULL,
  severity TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  location_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Open',
  created_by TEXT NOT NULL,
  resolved_by TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cargo_tracking_token ON cargo(tracking_token);
CREATE INDEX IF NOT EXISTS idx_cargo_events_cargo_id ON cargo_tracking_events(cargo_id, event_timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_cargo_damage_cargo_id ON cargo_damage_reports(cargo_id, reported_at DESC);
CREATE INDEX IF NOT EXISTS idx_cargo_exceptions_cargo_id ON cargo_exceptions(cargo_id);
