-- Seed Smart Cargo Tracking Tokens, Checkpoints, Journey Events, Conditions & Damage Reports

UPDATE cargo SET
  tracking_token = 'aur-trk-1001-8f2c9a1d',
  condition = 'Good',
  current_location = 'Southern Ocean (58.4S, 14.1E) — MV Polar Vasily Golovnin',
  current_facility = 'Vessel Hold 2 (Shock-Mounted)',
  last_known_location = 'Cape Town Polar Staging Port',
  next_destination = 'Maitri Research Station [DEMO]',
  expected_arrival_date = '2026-12-09',
  last_scanned_at = NOW() - INTERVAL '1 day',
  last_scanned_by = 'log.vikram',
  is_fragile = TRUE
WHERE cargo_code = 'CRG-AUR-1001' AND tracking_token IS NULL;

UPDATE cargo SET
  tracking_token = 'aur-trk-1002-4b7e1c3a',
  condition = 'Good',
  current_location = 'Southern Ocean — MV Polar Vasily Golovnin Deck 2',
  current_facility = 'Hazmat Fuel Containment Bay',
  last_known_location = 'Cape Town Hazmat Yard',
  next_destination = 'Maitri Research Station [DEMO]',
  expected_arrival_date = '2026-12-09',
  last_scanned_at = NOW() - INTERVAL '2 days',
  last_scanned_by = 'log.vikram',
  is_fragile = FALSE
WHERE cargo_code = 'CRG-AUR-1002' AND tracking_token IS NULL;

UPDATE cargo SET
  tracking_token = 'aur-trk-1003-9d1a5e7f',
  condition = 'Good',
  current_location = 'Cape Town Polar Staging Port — Airlift Apron B',
  current_facility = 'Cold-Chain Medical Vault',
  last_known_location = 'Cape Town Medical Cold Room',
  next_destination = 'Maitri Research Station [DEMO]',
  expected_arrival_date = '2026-12-06',
  last_scanned_at = NOW() - INTERVAL '6 hours',
  last_scanned_by = 'log.vikram',
  is_fragile = TRUE
WHERE cargo_code = 'CRG-AUR-1003' AND tracking_token IS NULL;

UPDATE cargo SET
  tracking_token = 'aur-trk-1004-2c6b8d0e',
  condition = 'Good',
  current_location = 'Indian Ocean — RV Sagar Nidhi Polar Wing',
  current_facility = 'Dry Provision Container #12',
  last_known_location = 'NCPOR Goa Wharf',
  next_destination = 'Bharati Research Station [DEMO]',
  expected_arrival_date = '2026-12-14',
  last_scanned_at = NOW() - INTERVAL '3 days',
  last_scanned_by = 'log.vikram',
  is_fragile = FALSE
WHERE cargo_code = 'CRG-AUR-1004' AND tracking_token IS NULL;

UPDATE cargo SET
  tracking_token = 'aur-trk-1005-7e3f9b2c',
  condition = 'Good',
  current_location = 'Himadri Arctic Station [DEMO]',
  current_facility = 'Himadri Wet Lab Bay',
  last_known_location = 'Ny-Alesund Airstrip',
  next_destination = 'Station Deployed (Final)',
  expected_arrival_date = '2026-11-29',
  last_scanned_at = NOW() - INTERVAL '4 days',
  last_scanned_by = 'exp.meera',
  is_fragile = TRUE
WHERE cargo_code = 'CRG-AUR-1005' AND tracking_token IS NULL;

UPDATE cargo SET
  tracking_token = 'aur-trk-1006-5a8d1f4c',
  condition = 'Under Inspection',
  current_location = 'Maitri Research Station [DEMO] — Heliport Gate',
  current_facility = 'Maitri Receiving Shelter',
  last_known_location = 'Novo Airbase Runway',
  next_destination = 'Maitri Comms Tower',
  expected_arrival_date = '2026-12-03',
  last_scanned_at = NOW() - INTERVAL '10 hours',
  last_scanned_by = 'stn.ananya',
  is_fragile = TRUE
WHERE cargo_code = 'CRG-AUR-1006' AND tracking_token IS NULL;

UPDATE cargo SET
  tracking_token = 'aur-trk-1007-6c4e2a9b',
  condition = 'Packaging Compromised',
  current_location = 'MV Polar Vasily Golovnin — Hold 1',
  current_facility = 'Vessel Quarantine Bay',
  last_known_location = 'Cape Town Polar Staging Port',
  next_destination = 'Maitri Research Station [DEMO] (Inspection Required)',
  expected_arrival_date = '2026-12-09',
  last_scanned_at = NOW() - INTERVAL '1 day',
  last_scanned_by = 'log.vikram',
  is_fragile = FALSE
WHERE cargo_code = 'CRG-AUR-1007' AND tracking_token IS NULL;

UPDATE cargo SET
  tracking_token = 'aur-trk-1008-1f9c3d7a',
  condition = 'Damaged',
  status = 'Damaged',
  current_location = 'Cape Town Polar Staging Port [DEMO]',
  current_facility = 'Port Inspection Quarantine Bay 2',
  last_known_location = 'NCPOR Logistics HQ Goa [DEMO]',
  next_destination = 'Maitri Research Station [DEMO] (Hold Pending QA)',
  expected_arrival_date = '2026-12-11',
  last_scanned_at = NOW() - INTERVAL '5 hours',
  last_scanned_by = 'log.vikram',
  is_fragile = TRUE
WHERE cargo_code = 'CRG-AUR-1008' AND tracking_token IS NULL;

UPDATE cargo SET
  tracking_token = 'aur-trk-1009-3e7b5c1d',
  condition = 'Good',
  current_location = 'NCPOR Logistics HQ Goa [DEMO]',
  current_facility = 'Packing & Calibration Bay B',
  last_known_location = 'NCPOR Sensor Lab',
  next_destination = 'Himadri Arctic Station [DEMO]',
  expected_arrival_date = '2026-12-12',
  last_scanned_at = NOW() - INTERVAL '18 hours',
  last_scanned_by = 'log.vikram',
  is_fragile = TRUE
WHERE cargo_code = 'CRG-AUR-1009' AND tracking_token IS NULL;

UPDATE cargo SET
  tracking_token = 'aur-trk-1010-9a2e6f4b',
  status = 'In Transit',
  condition = 'Good',
  current_location = 'Indian Polar Research Logistics Vessel [DEMO]',
  current_facility = 'RV Sagar Nidhi Container Bay 4',
  last_known_location = 'Cape Town Polar Staging Port [DEMO]',
  next_destination = 'Bharati Research Station [DEMO]',
  expected_arrival_date = '2026-12-14',
  last_scanned_at = NOW() - INTERVAL '4 hours',
  last_scanned_by = 'log.vikram',
  is_fragile = TRUE
WHERE cargo_code = 'CRG-AUR-1010' AND tracking_token IS NULL;

-- Backfill any cargo row missing a tracking token
UPDATE cargo
SET tracking_token = 'aur-trk-' || LOWER(REGEXP_REPLACE(cargo_code, '[^a-zA-Z0-9]', '-', 'g')) || '-' || id
WHERE tracking_token IS NULL;

-- Shipment Checkpoints for SHP-2026-001 and SHP-2026-002
INSERT INTO shipment_checkpoints (shipment_id, sequence_order, checkpoint_name, facility_name, latitude, longitude, status, arrived_at, departed_at, notes, is_demo)
SELECT sh.id, 1, 'Cape Town Polar Staging Port', 'Berth 4 Heavy Lift Quay', -33.9188, 18.4233, 'Completed', NOW() - INTERVAL '16 days', NOW() - INTERVAL '14 days', 'Vessel loaded and cleared customs', TRUE
FROM shipments sh WHERE sh.shipment_code = 'SHP-2026-001'
AND NOT EXISTS (SELECT 1 FROM shipment_checkpoints sc WHERE sc.shipment_id = sh.id);

INSERT INTO shipment_checkpoints (shipment_id, sequence_order, checkpoint_name, facility_name, latitude, longitude, status, arrived_at, notes, is_demo)
SELECT sh.id, 2, 'Southern Ocean Transit Sector (58S)', 'MV Polar Vasily Golovnin', -58.4, 14.1, 'Current', NOW() - INTERVAL '1 day', 'Crossing Southern Ocean pack ice perimeter', TRUE
FROM shipments sh WHERE sh.shipment_code = 'SHP-2026-001'
AND NOT EXISTS (SELECT 1 FROM shipment_checkpoints sc WHERE sc.shipment_id = sh.id AND sc.sequence_order = 2);

INSERT INTO shipment_checkpoints (shipment_id, sequence_order, checkpoint_name, facility_name, latitude, longitude, status, notes, is_demo)
SELECT sh.id, 3, 'Maitri Research Station', 'Maitri Receiving & Helipad Depot', -70.7667, 11.7333, 'Pending', 'Scheduled snowcat traverse offload', TRUE
FROM shipments sh WHERE sh.shipment_code = 'SHP-2026-001'
AND NOT EXISTS (SELECT 1 FROM shipment_checkpoints sc WHERE sc.shipment_id = sh.id AND sc.sequence_order = 3);

-- Rich Journey Timeline for CRG-AUR-1010 (Example from specification)
INSERT INTO cargo_tracking_events (cargo_id, event_name, status_after, condition_after, location_name, facility_name, latitude, longitude, is_simulated_location, updated_by, updated_by_role, notes, is_public, event_timestamp)
SELECT c.id, 'Cargo Registered', 'Registered', 'Good', 'NCPOR Logistics Headquarters, Goa', 'Goa Central Logistics Depot', 15.4020, 73.8160, TRUE, 'ast.rohan', 'asset_manager', 'Desalination RO Membrane Bank registered and barcoded.', TRUE, NOW() - INTERVAL '12 days'
FROM cargo c WHERE c.cargo_code = 'CRG-AUR-1010'
AND NOT EXISTS (SELECT 1 FROM cargo_tracking_events e WHERE e.cargo_id = c.id);

INSERT INTO cargo_tracking_events (cargo_id, event_name, status_after, condition_after, location_name, facility_name, latitude, longitude, is_simulated_location, updated_by, updated_by_role, notes, is_public, event_timestamp)
SELECT c.id, 'Cargo Packed & Quality Inspected', 'Packed', 'Good', 'Goa Logistics Warehouse', 'Moisture-Sealed Export Crating Bay', 15.4020, 73.8160, TRUE, 'log.vikram', 'logistics_manager', 'Vacuum-sealed and shock-palletized for maritime transport.', TRUE, NOW() - INTERVAL '10 days'
FROM cargo c WHERE c.cargo_code = 'CRG-AUR-1010'
AND NOT EXISTS (SELECT 1 FROM cargo_tracking_events e WHERE e.cargo_id = c.id AND e.event_name = 'Cargo Packed & Quality Inspected');

INSERT INTO cargo_tracking_events (cargo_id, event_name, status_after, condition_after, location_name, facility_name, latitude, longitude, is_simulated_location, updated_by, updated_by_role, notes, is_public, event_timestamp)
SELECT c.id, 'Arrived at Transit Hub', 'At Transit Hub', 'Good', 'Cape Town Polar Staging Port', 'Polar Hub Berth 2', -33.9188, 18.4233, TRUE, 'log.vikram', 'logistics_manager', 'Customs cleared and staged for Antarctic voyage.', TRUE, NOW() - INTERVAL '6 days'
FROM cargo c WHERE c.cargo_code = 'CRG-AUR-1010'
AND NOT EXISTS (SELECT 1 FROM cargo_tracking_events e WHERE e.cargo_id = c.id AND e.event_name = 'Arrived at Transit Hub');

INSERT INTO cargo_tracking_events (cargo_id, event_name, status_after, condition_after, location_name, facility_name, latitude, longitude, is_simulated_location, updated_by, updated_by_role, notes, is_public, event_timestamp)
SELECT c.id, 'In Transit — Polar Vessel', 'In Transit', 'Good', 'Indian Polar Research Logistics Vessel', 'RV Sagar Nidhi Container Bay 4', -52.4, 48.2, TRUE, 'log.vikram', 'logistics_manager', 'Loaded aboard vessel en route to Bharati Research Station.', TRUE, NOW() - INTERVAL '4 hours'
FROM cargo c WHERE c.cargo_code = 'CRG-AUR-1010'
AND NOT EXISTS (SELECT 1 FROM cargo_tracking_events e WHERE e.cargo_id = c.id AND e.event_name = 'In Transit — Polar Vessel');

-- Journey + Damage Report + Exception for CRG-AUR-1008 (Damaged Example)
INSERT INTO cargo_tracking_events (cargo_id, event_name, status_after, condition_after, location_name, facility_name, latitude, longitude, is_simulated_location, updated_by, updated_by_role, notes, is_public, event_timestamp)
SELECT c.id, 'Cargo Registered', 'Registered', 'Good', 'NCPOR Logistics Headquarters, Goa', 'Scientific Equipment Vault', 15.4020, 73.8160, TRUE, 'log.vikram', 'logistics_manager', 'Ground-Penetrating Radar Case #4 registered.', TRUE, NOW() - INTERVAL '8 days'
FROM cargo c WHERE c.cargo_code = 'CRG-AUR-1008'
AND NOT EXISTS (SELECT 1 FROM cargo_tracking_events e WHERE e.cargo_id = c.id);

INSERT INTO cargo_tracking_events (cargo_id, event_name, status_after, condition_after, location_name, facility_name, latitude, longitude, is_simulated_location, updated_by, updated_by_role, notes, is_public, event_timestamp)
SELECT c.id, 'Damage Reported — Packaging Compromised', 'Damaged', 'Damaged', 'Cape Town Polar Staging Port', 'Port Inspection Quarantine Bay 2', -33.9188, 18.4233, TRUE, 'log.vikram', 'logistics_manager', 'Outer Pelican latch sheared during crane transfer; antenna integrity inspection required before Antarctic dispatch.', TRUE, NOW() - INTERVAL '5 hours'
FROM cargo c WHERE c.cargo_code = 'CRG-AUR-1008'
AND NOT EXISTS (SELECT 1 FROM cargo_tracking_events e WHERE e.cargo_id = c.id AND e.event_name = 'Damage Reported — Packaging Compromised');

INSERT INTO cargo_damage_reports (report_code, cargo_id, damage_category, severity, description, reported_location, reported_at, reported_by, reported_by_role, previous_condition, inspection_notes, resolution_status, is_demo)
SELECT 'DMG-2026-1008', c.id, 'Packaging Compromised', 'High', 'Outer shock-resistant case corner fractured and latch sheared during quay transfer at Cape Town.', 'Cape Town Polar Staging Port', NOW() - INTERVAL '5 hours', 'log.vikram', 'logistics_manager', 'Good', 'Action Required: Inspection before dispatch.', 'Open', TRUE
FROM cargo c WHERE c.cargo_code = 'CRG-AUR-1008'
ON CONFLICT (report_code) DO NOTHING;

INSERT INTO cargo_exceptions (exception_code, cargo_id, damage_report_id, exception_type, severity, title, description, location_name, status, created_by)
SELECT 'EXC-2026-1008', c.id, d.id, 'Damage', 'High', 'Action Required: Inspection before dispatch (CRG-AUR-1008)', 'Packaging Compromised reported at Cape Town Polar Staging Port by Logistics Manager.', 'Cape Town Polar Staging Port', 'Open', 'log.vikram'
FROM cargo c, cargo_damage_reports d WHERE c.cargo_code = 'CRG-AUR-1008' AND d.report_code = 'DMG-2026-1008'
ON CONFLICT (exception_code) DO NOTHING;

-- Backfill initial tracking event for any remaining cargo without events
INSERT INTO cargo_tracking_events (cargo_id, event_name, status_after, condition_after, location_name, facility_name, is_simulated_location, updated_by, updated_by_role, notes, is_public, event_timestamp)
SELECT c.id, 'Cargo Registered — Initial Checkpoint', c.status, c.condition, c.current_location, c.current_facility, TRUE, COALESCE(NULLIF(c.registered_by, ''), 'log.vikram'), 'logistics_manager', COALESCE(NULLIF(c.notes, ''), 'Initial cargo manifest checkpoint'), TRUE, c.updated_at
FROM cargo c
WHERE NOT EXISTS (SELECT 1 FROM cargo_tracking_events e WHERE e.cargo_id = c.id);
