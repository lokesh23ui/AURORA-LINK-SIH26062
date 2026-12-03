-- AURORA-LINK (SIH26062) PostgreSQL Schema Migration
-- Ministry of Earth Sciences (MoES) / National Centre for Polar and Ocean Research (NCPOR)

CREATE TABLE IF NOT EXISTS roles (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS permissions (
  id SERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  module TEXT NOT NULL,
  description TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id INTEGER NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS stations (
  id SERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  region TEXT NOT NULL,
  country_operator TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  elevation_m INTEGER NOT NULL DEFAULT 0,
  capacity_personnel INTEGER NOT NULL DEFAULT 30,
  status TEXT NOT NULL DEFAULT 'Operational',
  comms_status TEXT NOT NULL DEFAULT 'Satellite Link Active',
  weather_summary TEXT NOT NULL DEFAULT 'Clear Polar Sky',
  temperature_c DOUBLE PRECISION NOT NULL DEFAULT -18.5,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role_id INTEGER NOT NULL REFERENCES roles(id),
  station_id INTEGER REFERENCES stations(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  phone TEXT,
  emergency_contact TEXT,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS expeditions (
  id SERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  polar_region TEXT NOT NULL,
  destination_station_id INTEGER REFERENCES stations(id) ON DELETE SET NULL,
  manager_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  vessel_name TEXT NOT NULL,
  departure_date DATE NOT NULL,
  arrival_date DATE NOT NULL,
  return_date DATE,
  status TEXT NOT NULL DEFAULT 'Planning',
  objectives TEXT NOT NULL DEFAULT '',
  milestones_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS expedition_members (
  id SERIAL PRIMARY KEY,
  expedition_id INTEGER REFERENCES expeditions(id) ON DELETE SET NULL,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  personnel_code TEXT NOT NULL UNIQUE,
  personnel_name TEXT NOT NULL,
  role_in_expedition TEXT NOT NULL,
  specialization TEXT NOT NULL,
  assigned_station_id INTEGER REFERENCES stations(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'Assigned',
  emergency_contact_name TEXT NOT NULL DEFAULT '',
  emergency_contact_phone TEXT NOT NULL DEFAULT '',
  medical_clearance TEXT NOT NULL DEFAULT 'Cleared - Polar Cat I',
  checkin_at TIMESTAMPTZ,
  checkout_at TIMESTAMPTZ,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS shipments (
  id SERIAL PRIMARY KEY,
  shipment_code TEXT NOT NULL UNIQUE,
  expedition_id INTEGER REFERENCES expeditions(id) ON DELETE SET NULL,
  vessel_or_vehicle TEXT NOT NULL,
  transport_mode TEXT NOT NULL,
  origin_station_id INTEGER REFERENCES stations(id) ON DELETE SET NULL,
  destination_station_id INTEGER REFERENCES stations(id) ON DELETE SET NULL,
  scheduled_departure TIMESTAMPTZ NOT NULL,
  actual_departure TIMESTAMPTZ,
  estimated_arrival TIMESTAMPTZ NOT NULL,
  actual_arrival TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'Planned',
  route_waypoints_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  delay_reason TEXT,
  commander_name TEXT NOT NULL DEFAULT '',
  delivery_confirmed_by TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cargo (
  id SERIAL PRIMARY KEY,
  cargo_code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  expedition_id INTEGER REFERENCES expeditions(id) ON DELETE SET NULL,
  origin_station_id INTEGER REFERENCES stations(id) ON DELETE SET NULL,
  destination_station_id INTEGER REFERENCES stations(id) ON DELETE SET NULL,
  shipment_id INTEGER REFERENCES shipments(id) ON DELETE SET NULL,
  weight_kg DOUBLE PRECISION NOT NULL DEFAULT 0,
  volume_m3 DOUBLE PRECISION NOT NULL DEFAULT 0,
  priority TEXT NOT NULL DEFAULT 'Standard',
  status TEXT NOT NULL DEFAULT 'Registered',
  temperature_req TEXT NOT NULL DEFAULT 'Ambient Polar',
  hazmat_class TEXT NOT NULL DEFAULT 'None',
  registered_by TEXT NOT NULL DEFAULT '',
  dispatched_at TIMESTAMPTZ,
  arrived_at TIMESTAMPTZ,
  received_at TIMESTAMPTZ,
  notes TEXT NOT NULL DEFAULT '',
  history_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS assets (
  id SERIAL PRIMARY KEY,
  asset_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  station_id INTEGER REFERENCES stations(id) ON DELETE SET NULL,
  owner_department TEXT NOT NULL,
  custodian_name TEXT NOT NULL,
  serial_number TEXT NOT NULL DEFAULT '',
  condition TEXT NOT NULL DEFAULT 'Operational',
  location_detail TEXT NOT NULL DEFAULT '',
  purchase_date DATE,
  last_maintenance_at DATE,
  next_maintenance_at DATE,
  utilization_pct INTEGER NOT NULL DEFAULT 75,
  history_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS maintenance_records (
  id SERIAL PRIMARY KEY,
  asset_id INTEGER NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  maintenance_type TEXT NOT NULL,
  description TEXT NOT NULL,
  technician_name TEXT NOT NULL,
  scheduled_date DATE NOT NULL,
  completed_date DATE,
  status TEXT NOT NULL DEFAULT 'Scheduled',
  parts_used TEXT NOT NULL DEFAULT '',
  cost_inr INTEGER NOT NULL DEFAULT 0,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS inventory (
  id SERIAL PRIMARY KEY,
  sku TEXT NOT NULL UNIQUE,
  item_name TEXT NOT NULL,
  category TEXT NOT NULL,
  station_id INTEGER NOT NULL REFERENCES stations(id) ON DELETE CASCADE,
  unit TEXT NOT NULL,
  quantity DOUBLE PRECISION NOT NULL DEFAULT 0,
  min_stock_level DOUBLE PRECISION NOT NULL DEFAULT 10,
  reorder_level DOUBLE PRECISION NOT NULL DEFAULT 25,
  expiry_date DATE,
  batch_number TEXT NOT NULL DEFAULT '',
  storage_location TEXT NOT NULL DEFAULT '',
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS inventory_transactions (
  id SERIAL PRIMARY KEY,
  inventory_id INTEGER NOT NULL REFERENCES inventory(id) ON DELETE CASCADE,
  station_id INTEGER NOT NULL REFERENCES stations(id) ON DELETE CASCADE,
  tx_type TEXT NOT NULL,
  quantity_delta DOUBLE PRECISION NOT NULL,
  balance_after DOUBLE PRECISION NOT NULL,
  performed_by TEXT NOT NULL,
  reference_code TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS resupply_requests (
  id SERIAL PRIMARY KEY,
  request_code TEXT NOT NULL UNIQUE,
  station_id INTEGER NOT NULL REFERENCES stations(id) ON DELETE CASCADE,
  inventory_id INTEGER REFERENCES inventory(id) ON DELETE SET NULL,
  item_name TEXT NOT NULL,
  category TEXT NOT NULL,
  requested_qty DOUBLE PRECISION NOT NULL,
  unit TEXT NOT NULL,
  urgency TEXT NOT NULL DEFAULT 'High',
  status TEXT NOT NULL DEFAULT 'Pending',
  requested_by TEXT NOT NULL,
  approved_by TEXT,
  shipment_id INTEGER REFERENCES shipments(id) ON DELETE SET NULL,
  notes TEXT NOT NULL DEFAULT '',
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS personnel_movements (
  id SERIAL PRIMARY KEY,
  movement_code TEXT NOT NULL UNIQUE,
  expedition_member_id INTEGER REFERENCES expedition_members(id) ON DELETE SET NULL,
  personnel_name TEXT NOT NULL,
  from_location TEXT NOT NULL,
  to_location TEXT NOT NULL,
  station_id INTEGER REFERENCES stations(id) ON DELETE SET NULL,
  purpose TEXT NOT NULL,
  departure_time TIMESTAMPTZ NOT NULL,
  expected_return TIMESTAMPTZ NOT NULL,
  actual_return TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'Planned',
  last_reported_location TEXT NOT NULL DEFAULT '',
  location_source TEXT NOT NULL DEFAULT 'Manual Check-in',
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  last_checkin_at TIMESTAMPTZ,
  notes TEXT NOT NULL DEFAULT '',
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS emergency_incidents (
  id SERIAL PRIMARY KEY,
  incident_code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  severity TEXT NOT NULL,
  incident_type TEXT NOT NULL,
  station_id INTEGER REFERENCES stations(id) ON DELETE SET NULL,
  location_detail TEXT NOT NULL,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  personnel_involved TEXT NOT NULL DEFAULT '',
  reported_by TEXT NOT NULL,
  assigned_responder TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Open',
  acknowledged_at TIMESTAMPTZ,
  acknowledged_by TEXT,
  resolved_at TIMESTAMPTZ,
  resolution_notes TEXT NOT NULL DEFAULT '',
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info',
  module TEXT NOT NULL,
  target_role TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  entity_type TEXT,
  entity_id INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  username TEXT NOT NULL,
  user_role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sync_records (
  id SERIAL PRIMARY KEY,
  client_id TEXT NOT NULL,
  client_mutation_id TEXT NOT NULL UNIQUE,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  operation TEXT NOT NULL,
  status TEXT NOT NULL,
  conflict_resolution TEXT,
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  synced_by TEXT NOT NULL,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
