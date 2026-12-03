-- AURORA-LINK (SIH26062) Synthetic Demonstration Data Seed
-- All records are clearly marked is_demo = TRUE for hackathon demonstration.

INSERT INTO roles (name, display_name, description) VALUES
  ('super_admin', 'Super Administrator', 'Full platform governance, user & role administration, audit oversight, and emergency override'),
  ('expedition_manager', 'Expedition Manager', 'End-to-end expedition planning, milestones, team allocation, and manifest approval'),
  ('logistics_manager', 'Logistics Manager', 'Cargo registration, QR dispatch tracking, vessel/aircraft routing, and resupply approvals'),
  ('station_manager', 'Station Manager', 'Polar station inventory control, stock consumption, cargo receipt, and station check-in/out'),
  ('asset_manager', 'Asset Manager', 'Scientific and heavy equipment registry, QR asset tracking, condition, and maintenance scheduling'),
  ('safety_officer', 'Safety Officer', 'Emergency SOS command, incident triage/resolution, and field personnel movement safety monitoring'),
  ('viewer', 'Viewer', 'Read-only situational awareness across non-sensitive expedition, cargo, asset, and analytics dashboards')
ON CONFLICT (name) DO NOTHING;

INSERT INTO permissions (code, module, description) VALUES
  ('dashboard:view', 'Command Centre', 'View Expedition Command Centre metrics'),
  ('expeditions:view', 'Expeditions', 'View expedition plans and manifests'),
  ('expeditions:write', 'Expeditions', 'Create and edit expeditions and milestones'),
  ('cargo:view', 'Smart Cargo', 'View cargo manifests and QR tracking history'),
  ('cargo:write', 'Smart Cargo', 'Register cargo and update shipment status'),
  ('assets:view', 'Asset Management', 'View polar equipment assets and maintenance schedules'),
  ('assets:write', 'Asset Management', 'Register assets and log repairs/maintenance'),
  ('inventory:view', 'Inventory', 'View station inventory levels and expiry dates'),
  ('inventory:write', 'Inventory', 'Update stock, log consumption, and request resupply'),
  ('resupply:approve', 'Inventory', 'Approve or dispatch station resupply requests'),
  ('personnel:view', 'Personnel', 'View expedition personnel roster'),
  ('personnel:write', 'Personnel', 'Register personnel and update check-in/check-out'),
  ('personnel:sensitive', 'Personnel', 'View sensitive emergency contacts and medical clearances'),
  ('movements:view', 'Personnel Movements', 'View field movement schedules and check-ins'),
  ('movements:write', 'Personnel Movements', 'Log departures, check-ins, and simulated field locations'),
  ('emergency:view', 'Emergency Response', 'View emergency incidents and SOS alerts'),
  ('emergency:write', 'Emergency Response', 'Trigger SOS alerts and create incident reports'),
  ('emergency:respond', 'Emergency Response', 'Acknowledge, assign responders, and resolve incidents'),
  ('logistics:view', 'Logistics', 'View vessels, routes, and dispatch schedules'),
  ('logistics:write', 'Logistics', 'Plan shipments, assign transport, and confirm delivery'),
  ('reports:view', 'Reports', 'View operational analytics and performance reports'),
  ('reports:export', 'Reports', 'Export CSV and PDF reports'),
  ('sync:write', 'Offline Sync', 'Synchronize offline field mutations'),
  ('users:manage', 'Administration', 'Manage platform user accounts and role assignments'),
  ('audit:view', 'Administration', 'Inspect system security and operational audit logs')
ON CONFLICT (code) DO NOTHING;

-- Stations (Antarctic, Arctic & Logistics Hubs)
INSERT INTO stations (code, name, region, country_operator, latitude, longitude, elevation_m, capacity_personnel, status, comms_status, weather_summary, temperature_c, is_demo) VALUES
  ('MAITRI', 'Maitri Research Station [DEMO]', 'Antarctic', 'India (NCPOR / MoES)', -70.7667, 11.7333, 117, 65, 'Operational', 'VSAT Ka-Band Active (Intermittent)', 'Katabatic Gusts 34 kt', -19.4, TRUE),
  ('BHARATI', 'Bharati Research Station [DEMO]', 'Antarctic', 'India (NCPOR / MoES)', -69.4072, 76.1872, 35, 72, 'Operational', 'Satellite Link Nominal', 'Overcast / Light Drift', -16.8, TRUE),
  ('HIMADRI', 'Himadri Arctic Station [DEMO]', 'Arctic', 'India (NCPOR / MoES)', 78.9243, 11.9288, 12, 18, 'Seasonal Active', 'Fiber + Iridium Backup', 'Polar Twilight / Clear', -11.2, TRUE),
  ('NCPOR-GOA', 'NCPOR Logistics HQ Goa [DEMO]', 'Logistics Hub', 'India (NCPOR / MoES)', 15.4020, 73.8160, 42, 150, 'Operational', 'High-Speed Fiber', 'Coastal Clear', 29.5, TRUE),
  ('CAPETOWN-FWD', 'Cape Town Polar Staging Port [DEMO]', 'Logistics Hub', 'Forward Staging Hub', -33.9188, 18.4233, 8, 90, 'Operational', 'Fiber + Maritime VHF', 'Moderate Swell', 18.0, TRUE)
ON CONFLICT (code) DO NOTHING;

-- 7 Demo User Accounts (Unique Passwords documented in DEMO_LOGIN_CREDENTIALS.md)
INSERT INTO users (username, email, full_name, password_hash, role_id, station_id, is_active, phone, emergency_contact)
SELECT 'cmd.arjun', 'superadmin@aurora-link.demo', 'Dr. Arjun Deshmukh [DEMO]', '$2b$10$4WOS7kgpNEBT2xkV54IhE.ogKVJhlAw9wNwSVHwoNFbZII.PxL/yS', r.id, s.id, TRUE, '+91-90001-10001', 'Mrs. Kavita Deshmukh (+91-90001-10099)'
FROM roles r, stations s WHERE r.name = 'super_admin' AND s.code = 'NCPOR-GOA'
ON CONFLICT (username) DO NOTHING;

INSERT INTO users (username, email, full_name, password_hash, role_id, station_id, is_active, phone, emergency_contact)
SELECT 'exp.meera', 'expedition@aurora-link.demo', 'Dr. Meera Nair [DEMO]', '$2b$10$q1L3JnAX.TC2W002cYEqpOVVZmzBY0UCfqARD6Hv5mdV/X/uxEjIC', r.id, s.id, TRUE, '+91-90001-10002', 'Mr. Suresh Nair (+91-90001-10098)'
FROM roles r, stations s WHERE r.name = 'expedition_manager' AND s.code = 'NCPOR-GOA'
ON CONFLICT (username) DO NOTHING;

INSERT INTO users (username, email, full_name, password_hash, role_id, station_id, is_active, phone, emergency_contact)
SELECT 'log.vikram', 'logistics@aurora-link.demo', 'Cdr. Vikram Rathore [DEMO]', '$2b$10$.iCJrwFjPvc.t97cCWZeme91d60TkyC.QEsQ7iQ/RgXwnIp6UU1lm', r.id, s.id, TRUE, '+91-90001-10003', 'Mrs. Sunita Rathore (+91-90001-10097)'
FROM roles r, stations s WHERE r.name = 'logistics_manager' AND s.code = 'CAPETOWN-FWD'
ON CONFLICT (username) DO NOTHING;

INSERT INTO users (username, email, full_name, password_hash, role_id, station_id, is_active, phone, emergency_contact)
SELECT 'stn.ananya', 'station@aurora-link.demo', 'Eng. Ananya Kulkarni [DEMO]', '$2b$10$UqOdq/JKWG/yvFi037/JCePVF.PEsS0lTWs5wbnh4GVyctR3dtea6', r.id, s.id, TRUE, '+91-90001-10004', 'Dr. Prakash Kulkarni (+91-90001-10096)'
FROM roles r, stations s WHERE r.name = 'station_manager' AND s.code = 'MAITRI'
ON CONFLICT (username) DO NOTHING;

INSERT INTO users (username, email, full_name, password_hash, role_id, station_id, is_active, phone, emergency_contact)
SELECT 'ast.rohan', 'assets@aurora-link.demo', 'Rohan Verma [DEMO]', '$2b$10$prYeNV4g9q26o/2.sgo7A.f29yqz20VrDrnYtBujMXiLUhzOn4ptC', r.id, s.id, TRUE, '+91-90001-10005', 'Mrs. Rekha Verma (+91-90001-10095)'
FROM roles r, stations s WHERE r.name = 'asset_manager' AND s.code = 'BHARATI'
ON CONFLICT (username) DO NOTHING;

INSERT INTO users (username, email, full_name, password_hash, role_id, station_id, is_active, phone, emergency_contact)
SELECT 'saf.kavya', 'safety@aurora-link.demo', 'Maj. Kavya Menon [DEMO]', '$2b$10$cwMzaV7AXeF6SzNr56S9nOOjxRHh0f3TI8Boksnj.gSEFaXNKp5EG', r.id, s.id, TRUE, '+91-90001-10006', 'Col. Rajan Menon (+91-90001-10094)'
FROM roles r, stations s WHERE r.name = 'safety_officer' AND s.code = 'MAITRI'
ON CONFLICT (username) DO NOTHING;

INSERT INTO users (username, email, full_name, password_hash, role_id, station_id, is_active, phone, emergency_contact)
SELECT 'obs.nikhil', 'viewer@aurora-link.demo', 'Nikhil Rao [DEMO]', '$2b$10$fReys8hYbUUSyiXKHnjxOOWAOHlRNeAsxWhCF1SuHIvcVH6aEyJze', r.id, s.id, TRUE, '+91-90001-10007', 'Mrs. Priya Rao (+91-90001-10093)'
FROM roles r, stations s WHERE r.name = 'viewer' AND s.code = 'NCPOR-GOA'
ON CONFLICT (username) DO NOTHING;

-- Expeditions
INSERT INTO expeditions (code, title, polar_region, destination_station_id, manager_user_id, vessel_name, departure_date, arrival_date, return_date, status, objectives, milestones_json, is_demo)
SELECT
  'EXP-IAE46-MAITRI',
  '46th Indian Antarctic Scientific Expedition — Maitri [DEMO]',
  'Antarctic',
  s.id,
  u.id,
  'MV Polar Vasily Golovnin [DEMO]',
  '2026-11-15',
  '2026-12-09',
  '2027-03-20',
  'Active',
  'Glaciology ice-core drilling at Schirmacher Oasis, atmospheric lidar upgrade, and Maitri winter-over fuel replenishment.',
  '[{"id":"m1","title":"Cargo Consolidation at Cape Town","target_date":"2026-11-14","completed":true},{"id":"m2","title":"Ice-Edge Sea Transfer","target_date":"2026-12-01","completed":true},{"id":"m3","title":"Snowcat Traverse to Maitri","target_date":"2026-12-06","completed":false},{"id":"m4","title":"Commission Cryo-Lab Array","target_date":"2026-12-18","completed":false}]'::jsonb,
  TRUE
FROM stations s, users u WHERE s.code = 'MAITRI' AND u.username = 'exp.meera'
ON CONFLICT (code) DO NOTHING;

INSERT INTO expeditions (code, title, polar_region, destination_station_id, manager_user_id, vessel_name, departure_date, arrival_date, return_date, status, objectives, milestones_json, is_demo)
SELECT
  'EXP-IAE46-BHARATI',
  'Bharati Larsemann Hills Marine & Geodesy Mission [DEMO]',
  'Antarctic',
  s.id,
  u.id,
  'RV Sagar Nidhi Polar Wing [DEMO]',
  '2026-11-22',
  '2026-12-14',
  '2027-03-28',
  'In Transit',
  'Hydrographic bathymetry around Larsemann Hills, station desalination overhaul, and overwintering medical stock rotation.',
  '[{"id":"m1","title":"Goa Port Loadout Inspection","target_date":"2026-11-20","completed":true},{"id":"m2","title":"Southern Ocean 60S Crossing","target_date":"2026-12-04","completed":false},{"id":"m3","title":"Helicopter Sling Offload at Bharati","target_date":"2026-12-15","completed":false}]'::jsonb,
  TRUE
FROM stations s, users u WHERE s.code = 'BHARATI' AND u.username = 'exp.meera'
ON CONFLICT (code) DO NOTHING;

INSERT INTO expeditions (code, title, polar_region, destination_station_id, manager_user_id, vessel_name, departure_date, arrival_date, return_date, status, objectives, milestones_json, is_demo)
SELECT
  'EXP-ARC26-HIMADRI',
  'Himadri Winter Fjord Telemetry & Permafrost Survey [DEMO]',
  'Arctic',
  s.id,
  u.id,
  'Polar Airlift Flight AL-76 [DEMO]',
  '2026-12-10',
  '2026-12-12',
  '2027-02-15',
  'Mobilizing',
  'Deploy autonomous permafrost thermistors and calibrate Kongsfjorden underwater acoustic observatory.',
  '[{"id":"m1","title":"Cold-Chamber Sensor Calibration","target_date":"2026-12-05","completed":true},{"id":"m2","title":"Tromso-Longyearbyen Air Transit","target_date":"2026-12-10","completed":false},{"id":"m3","title":"Ny-Alesund Sensor Deployment","target_date":"2026-12-14","completed":false}]'::jsonb,
  TRUE
FROM stations s, users u WHERE s.code = 'HIMADRI' AND u.username = 'exp.meera'
ON CONFLICT (code) DO NOTHING;

-- Expedition Members / Personnel
INSERT INTO expedition_members (expedition_id, user_id, personnel_code, personnel_name, role_in_expedition, specialization, assigned_station_id, status, emergency_contact_name, emergency_contact_phone, medical_clearance, checkin_at, is_demo)
SELECT e.id, u.id, 'PER-4601', 'Eng. Ananya Kulkarni [DEMO]', 'Station Leader', 'Cryogenic Power & HVAC', s.id, 'Checked In', 'Dr. Prakash Kulkarni', '+91-90001-10096', 'Cleared - Polar Cat I (Valid 2027-06)', NOW() - INTERVAL '12 days', TRUE
FROM expeditions e, users u, stations s WHERE e.code = 'EXP-IAE46-MAITRI' AND u.username = 'stn.ananya' AND s.code = 'MAITRI'
ON CONFLICT (personnel_code) DO NOTHING;

INSERT INTO expedition_members (expedition_id, user_id, personnel_code, personnel_name, role_in_expedition, specialization, assigned_station_id, status, emergency_contact_name, emergency_contact_phone, medical_clearance, checkin_at, is_demo)
SELECT e.id, u.id, 'PER-4602', 'Maj. Kavya Menon [DEMO]', 'Field Safety Lead', 'Polar Search & Rescue / Trauma', s.id, 'In Field', 'Col. Rajan Menon', '+91-90001-10094', 'Cleared - Polar Cat I (Valid 2027-08)', NOW() - INTERVAL '10 days', TRUE
FROM expeditions e, users u, stations s WHERE e.code = 'EXP-IAE46-MAITRI' AND u.username = 'saf.kavya' AND s.code = 'MAITRI'
ON CONFLICT (personnel_code) DO NOTHING;

INSERT INTO expedition_members (expedition_id, user_id, personnel_code, personnel_name, role_in_expedition, specialization, assigned_station_id, status, emergency_contact_name, emergency_contact_phone, medical_clearance, checkin_at, is_demo)
SELECT e.id, NULL, 'PER-4603', 'Dr. Siddharth Bose [DEMO]', 'Lead Glaciologist', 'Deep Ice Core Stratigraphy', s.id, 'In Field', 'Mrs. Nandita Bose', '+91-98220-44112', 'Cleared - Polar Cat I (Valid 2027-05)', NOW() - INTERVAL '9 days', TRUE
FROM expeditions e, stations s WHERE e.code = 'EXP-IAE46-MAITRI' AND s.code = 'MAITRI'
ON CONFLICT (personnel_code) DO NOTHING;

INSERT INTO expedition_members (expedition_id, user_id, personnel_code, personnel_name, role_in_expedition, specialization, assigned_station_id, status, emergency_contact_name, emergency_contact_phone, medical_clearance, checkin_at, is_demo)
SELECT e.id, NULL, 'PER-4604', 'Dr. Priya Ramanathan [DEMO]', 'Expedition Medical Officer', 'Hyperbaric & Cold Trauma Medicine', s.id, 'Checked In', 'Mr. Arvind Ramanathan', '+91-98401-77321', 'Cleared - Polar Cat I (Valid 2027-09)', NOW() - INTERVAL '11 days', TRUE
FROM expeditions e, stations s WHERE e.code = 'EXP-IAE46-MAITRI' AND s.code = 'MAITRI'
ON CONFLICT (personnel_code) DO NOTHING;

INSERT INTO expedition_members (expedition_id, user_id, personnel_code, personnel_name, role_in_expedition, specialization, assigned_station_id, status, emergency_contact_name, emergency_contact_phone, medical_clearance, checkin_at, is_demo)
SELECT e.id, u.id, 'PER-4605', 'Rohan Verma [DEMO]', 'Asset & Fleet Engineer', 'Tracked Vehicle & Generator Maintenance', s.id, 'Checked In', 'Mrs. Rekha Verma', '+91-90001-10095', 'Cleared - Polar Cat I (Valid 2027-04)', NOW() - INTERVAL '8 days', TRUE
FROM expeditions e, users u, stations s WHERE e.code = 'EXP-IAE46-BHARATI' AND u.username = 'ast.rohan' AND s.code = 'BHARATI'
ON CONFLICT (personnel_code) DO NOTHING;

INSERT INTO expedition_members (expedition_id, user_id, personnel_code, personnel_name, role_in_expedition, specialization, assigned_station_id, status, emergency_contact_name, emergency_contact_phone, medical_clearance, checkin_at, is_demo)
SELECT e.id, NULL, 'PER-4606', 'Dr. Karthik Subramanian [DEMO]', 'Geodesy Scientist', 'GNSS & Tide Gauge Telemetry', s.id, 'Checked In', 'Mrs. Lakshmi Subramanian', '+91-94450-11223', 'Cleared - Polar Cat I (Valid 2027-07)', NOW() - INTERVAL '7 days', TRUE
FROM expeditions e, stations s WHERE e.code = 'EXP-IAE46-BHARATI' AND s.code = 'BHARATI'
ON CONFLICT (personnel_code) DO NOTHING;

INSERT INTO expedition_members (expedition_id, user_id, personnel_code, personnel_name, role_in_expedition, specialization, assigned_station_id, status, emergency_contact_name, emergency_contact_phone, medical_clearance, checkin_at, is_demo)
SELECT e.id, NULL, 'PER-4607', 'Dr. Farah Siddiqui [DEMO]', 'Arctic Atmospheric Physicist', 'Permafrost & Tropospheric Lidar', s.id, 'Assigned', 'Mr. Tariq Siddiqui', '+91-99100-55432', 'Cleared - Polar Cat II (Valid 2027-03)', NULL, TRUE
FROM expeditions e, stations s WHERE e.code = 'EXP-ARC26-HIMADRI' AND s.code = 'HIMADRI'
ON CONFLICT (personnel_code) DO NOTHING;

INSERT INTO expedition_members (expedition_id, user_id, personnel_code, personnel_name, role_in_expedition, specialization, assigned_station_id, status, emergency_contact_name, emergency_contact_phone, medical_clearance, checkin_at, is_demo)
SELECT e.id, u.id, 'PER-4608', 'Cdr. Vikram Rathore [DEMO]', 'Voyage Logistics Commander', 'Icebreaker Cargo & Airlift Ops', s.id, 'Checked In', 'Mrs. Sunita Rathore', '+91-90001-10097', 'Cleared - Polar Cat I (Valid 2027-10)', NOW() - INTERVAL '5 days', TRUE
FROM expeditions e, users u, stations s WHERE e.code = 'EXP-IAE46-BHARATI' AND u.username = 'log.vikram' AND s.code = 'CAPETOWN-FWD'
ON CONFLICT (personnel_code) DO NOTHING;

-- Shipments
INSERT INTO shipments (shipment_code, expedition_id, vessel_or_vehicle, transport_mode, origin_station_id, destination_station_id, scheduled_departure, actual_departure, estimated_arrival, status, route_waypoints_json, commander_name, is_demo)
SELECT
  'SHP-2026-001',
  e.id,
  'MV Polar Vasily Golovnin [DEMO]',
  'Icebreaker Vessel',
  o.id,
  d.id,
  NOW() - INTERVAL '14 days',
  NOW() - INTERVAL '14 days',
  NOW() + INTERVAL '3 days',
  'In Transit',
  '[{"name":"Cape Town Port","lat":-33.9188,"lng":18.4233},{"name":"Roaring 40s Waypoint","lat":-48.5,"lng":15.2},{"name":"Antarctic Ice Shelf Edge","lat":-69.9,"lng":11.9},{"name":"Maitri Station","lat":-70.7667,"lng":11.7333}]'::jsonb,
  'Capt. V. K. Sharma [DEMO]',
  TRUE
FROM expeditions e, stations o, stations d WHERE e.code = 'EXP-IAE46-MAITRI' AND o.code = 'CAPETOWN-FWD' AND d.code = 'MAITRI'
ON CONFLICT (shipment_code) DO NOTHING;

INSERT INTO shipments (shipment_code, expedition_id, vessel_or_vehicle, transport_mode, origin_station_id, destination_station_id, scheduled_departure, actual_departure, estimated_arrival, status, route_waypoints_json, delay_reason, commander_name, is_demo)
SELECT
  'SHP-2026-002',
  e.id,
  'RV Sagar Nidhi Polar Wing [DEMO]',
  'Icebreaker Vessel',
  o.id,
  d.id,
  NOW() - INTERVAL '11 days',
  NOW() - INTERVAL '10 days',
  NOW() + INTERVAL '5 days',
  'Delayed',
  '[{"name":"NCPOR Goa","lat":15.402,"lng":73.816},{"name":"Mauritius Bunkering","lat":-20.16,"lng":57.5},{"name":"Larsemann Pack Ice","lat":-67.2,"lng":75.1},{"name":"Bharati Station","lat":-69.4072,"lng":76.1872}]'::jsonb,
  'Dense multi-year pack ice ridge at 66.8S requiring icebreaker escort detour (+36h)',
  'Capt. R. Nair [DEMO]',
  TRUE
FROM expeditions e, stations o, stations d WHERE e.code = 'EXP-IAE46-BHARATI' AND o.code = 'NCPOR-GOA' AND d.code = 'BHARATI'
ON CONFLICT (shipment_code) DO NOTHING;

INSERT INTO shipments (shipment_code, expedition_id, vessel_or_vehicle, transport_mode, origin_station_id, destination_station_id, scheduled_departure, estimated_arrival, status, route_waypoints_json, commander_name, is_demo)
SELECT
  'SHP-2026-003',
  e.id,
  'IL-76TD DROMLAN Polar Airlift [DEMO]',
  'Cargo Aircraft',
  o.id,
  d.id,
  NOW() + INTERVAL '2 days',
  NOW() + INTERVAL '3 days',
  'Loading',
  '[{"name":"Cape Town Airfield","lat":-33.9715,"lng":18.6021},{"name":"Novo Airbase Runway","lat":-70.825,"lng":11.637},{"name":"Maitri Station","lat":-70.7667,"lng":11.7333}]'::jsonb,
  'Wg Cdr. A. Chauhan [DEMO]',
  TRUE
FROM expeditions e, stations o, stations d WHERE e.code = 'EXP-IAE46-MAITRI' AND o.code = 'CAPETOWN-FWD' AND d.code = 'MAITRI'
ON CONFLICT (shipment_code) DO NOTHING;

INSERT INTO shipments (shipment_code, expedition_id, vessel_or_vehicle, transport_mode, origin_station_id, destination_station_id, scheduled_departure, actual_departure, estimated_arrival, actual_arrival, status, route_waypoints_json, commander_name, delivery_confirmed_by, is_demo)
SELECT
  'SHP-2026-004',
  e.id,
  'Arctic Twin Otter AL-09 [DEMO]',
  'Cargo Aircraft',
  o.id,
  d.id,
  NOW() - INTERVAL '6 days',
  NOW() - INTERVAL '6 days',
  NOW() - INTERVAL '5 days',
  NOW() - INTERVAL '5 days',
  'Delivered',
  '[{"name":"Goa Logistics HQ","lat":15.402,"lng":73.816},{"name":"Svalbard Longyearbyen","lat":78.246,"lng":15.465},{"name":"Himadri Ny-Alesund","lat":78.9243,"lng":11.9288}]'::jsonb,
  'Capt. M. Lindqvist [DEMO]',
  'Dr. Farah Siddiqui [DEMO]',
  TRUE
FROM expeditions e, stations o, stations d WHERE e.code = 'EXP-ARC26-HIMADRI' AND o.code = 'NCPOR-GOA' AND d.code = 'HIMADRI'
ON CONFLICT (shipment_code) DO NOTHING;

-- Cargo Items (covering all required statuses)
INSERT INTO cargo (cargo_code, title, category, expedition_id, origin_station_id, destination_station_id, shipment_id, weight_kg, volume_m3, priority, status, temperature_req, hazmat_class, registered_by, dispatched_at, notes, history_json, is_demo)
SELECT
  'CRG-AUR-1001', 'Cryo-Core Drilling Bit Assembly [DEMO]', 'Scientific Instruments', e.id, o.id, d.id, sh.id,
  480, 1.8, 'Critical', 'In Transit', 'Ambient Polar', 'None', 'log.vikram', NOW() - INTERVAL '14 days',
  'Shock-mounted titanium core head for 400m Schirmacher ice borehole.',
  '[{"timestamp":"2026-11-18T08:00:00Z","status":"Registered","location":"Cape Town Staging","actor":"log.vikram","notes":"Manifest verified"},{"timestamp":"2026-11-19T11:30:00Z","status":"Dispatched","location":"Cape Town Berth 4","actor":"log.vikram","notes":"Loaded onto MV Polar Vasily Golovnin"},{"timestamp":"2026-11-28T06:00:00Z","status":"In Transit","location":"Southern Ocean 58S","actor":"Capt. Sharma","notes":"Lashing inspected"}]'::jsonb,
  TRUE
FROM expeditions e, stations o, stations d, shipments sh WHERE e.code = 'EXP-IAE46-MAITRI' AND o.code = 'CAPETOWN-FWD' AND d.code = 'MAITRI' AND sh.shipment_code = 'SHP-2026-001'
ON CONFLICT (cargo_code) DO NOTHING;

INSERT INTO cargo (cargo_code, title, category, expedition_id, origin_station_id, destination_station_id, shipment_id, weight_kg, volume_m3, priority, status, temperature_req, hazmat_class, registered_by, dispatched_at, notes, history_json, is_demo)
SELECT
  'CRG-AUR-1002', 'Jet-A1 / JP-8 Polar Aviation Fuel Drums (24x) [DEMO]', 'Fuel', e.id, o.id, d.id, sh.id,
  4420, 6.4, 'Critical', 'In Transit', 'Sub-Zero Rated (-50C)', 'Class 3 Flammable', 'log.vikram', NOW() - INTERVAL '14 days',
  'Anti-gel arctic-grade fuel drums for helicopter & snowcat operations.',
  '[{"timestamp":"2026-11-18T09:00:00Z","status":"Registered","location":"Cape Town Hazmat Yard","actor":"log.vikram","notes":"UN1863 certified"},{"timestamp":"2026-11-19T12:00:00Z","status":"In Transit","location":"MV Polar Deck Hold 2","actor":"log.vikram","notes":"Secured with ice-rated chains"}]'::jsonb,
  TRUE
FROM expeditions e, stations o, stations d, shipments sh WHERE e.code = 'EXP-IAE46-MAITRI' AND o.code = 'CAPETOWN-FWD' AND d.code = 'MAITRI' AND sh.shipment_code = 'SHP-2026-001'
ON CONFLICT (cargo_code) DO NOTHING;

INSERT INTO cargo (cargo_code, title, category, expedition_id, origin_station_id, destination_station_id, shipment_id, weight_kg, volume_m3, priority, status, temperature_req, hazmat_class, registered_by, notes, history_json, is_demo)
SELECT
  'CRG-AUR-1003', 'Emergency Trauma & Hyperbaric Medical Pallet [DEMO]', 'Medical Supplies', e.id, o.id, d.id, sh.id,
  215, 0.9, 'Critical', 'Ready for Dispatch', '+2C to +8C Cold Chain', 'None', 'log.vikram',
  'Active battery-cooled medical container queued for DROMLAN IL-76 airlift.',
  '[{"timestamp":"2026-12-01T10:00:00Z","status":"Registered","location":"Cape Town Medical Cold Room","actor":"log.vikram","notes":"Cold-chain logger armed"},{"timestamp":"2026-12-02T14:20:00Z","status":"Packed","location":"Cape Town Air Cargo","actor":"log.vikram","notes":"Foam insulated"},{"timestamp":"2026-12-03T03:00:00Z","status":"Ready for Dispatch","location":"Airlift Apron B","actor":"log.vikram","notes":"Cleared customs"}]'::jsonb,
  TRUE
FROM expeditions e, stations o, stations d, shipments sh WHERE e.code = 'EXP-IAE46-MAITRI' AND o.code = 'CAPETOWN-FWD' AND d.code = 'MAITRI' AND sh.shipment_code = 'SHP-2026-003'
ON CONFLICT (cargo_code) DO NOTHING;

INSERT INTO cargo (cargo_code, title, category, expedition_id, origin_station_id, destination_station_id, shipment_id, weight_kg, volume_m3, priority, status, temperature_req, hazmat_class, registered_by, dispatched_at, notes, history_json, is_demo)
SELECT
  'CRG-AUR-1004', 'Freeze-Dried Polar Rations (90-Day Supply) [DEMO]', 'Food Supplies', e.id, o.id, d.id, sh.id,
  1650, 4.2, 'High', 'Dispatched', 'Dry Ambient', 'None', 'log.vikram', NOW() - INTERVAL '10 days',
  'High-calorie expedition rations for Bharati overwintering crew.',
  '[{"timestamp":"2026-11-22T07:00:00Z","status":"Dispatched","location":"NCPOR Goa Wharf","actor":"log.vikram","notes":"Vessel departed"}]'::jsonb,
  TRUE
FROM expeditions e, stations o, stations d, shipments sh WHERE e.code = 'EXP-IAE46-BHARATI' AND o.code = 'NCPOR-GOA' AND d.code = 'BHARATI' AND sh.shipment_code = 'SHP-2026-002'
ON CONFLICT (cargo_code) DO NOTHING;

INSERT INTO cargo (cargo_code, title, category, expedition_id, origin_station_id, destination_station_id, shipment_id, weight_kg, volume_m3, priority, status, temperature_req, hazmat_class, registered_by, arrived_at, received_at, notes, history_json, is_demo)
SELECT
  'CRG-AUR-1005', 'Kongsfjorden Underwater Acoustic Array [DEMO]', 'Research Equipment', e.id, o.id, d.id, sh.id,
  340, 1.4, 'High', 'Received', 'Ambient Polar', 'Lithium Batteries (UN3481)', 'exp.meera', NOW() - INTERVAL '5 days', NOW() - INTERVAL '4 days',
  'Delivered and verified intact at Himadri wet lab.',
  '[{"timestamp":"2026-11-28T09:00:00Z","status":"Arrived at Station","location":"Ny-Alesund Airstrip","actor":"Dr. Farah","notes":"Offloaded"},{"timestamp":"2026-11-29T12:15:00Z","status":"Received","location":"Himadri Lab Bay","actor":"Dr. Farah","notes":"Calibration check passed"}]'::jsonb,
  TRUE
FROM expeditions e, stations o, stations d, shipments sh WHERE e.code = 'EXP-ARC26-HIMADRI' AND o.code = 'NCPOR-GOA' AND d.code = 'HIMADRI' AND sh.shipment_code = 'SHP-2026-004'
ON CONFLICT (cargo_code) DO NOTHING;

INSERT INTO cargo (cargo_code, title, category, expedition_id, origin_station_id, destination_station_id, weight_kg, volume_m3, priority, status, temperature_req, hazmat_class, registered_by, arrived_at, notes, history_json, is_demo)
SELECT
  'CRG-AUR-1006', 'Iridium Certus 700 Spare Transceiver Kit [DEMO]', 'Communication Equipment', e.id, o.id, d.id,
  62, 0.4, 'High', 'Arrived at Station', 'Heated Enclosure', 'None', 'stn.ananya', NOW() - INTERVAL '1 day',
  'Staged at Maitri Heliport receiving shelter awaiting sign-off.',
  '[{"timestamp":"2026-12-02T10:00:00Z","status":"Arrived at Station","location":"Maitri Helipad","actor":"stn.ananya","notes":"Awaiting QA sign-off"}]'::jsonb,
  TRUE
FROM expeditions e, stations o, stations d WHERE e.code = 'EXP-IAE46-MAITRI' AND o.code = 'CAPETOWN-FWD' AND d.code = 'MAITRI'
ON CONFLICT (cargo_code) DO NOTHING;

INSERT INTO cargo (cargo_code, title, category, expedition_id, origin_station_id, destination_station_id, shipment_id, weight_kg, volume_m3, priority, status, temperature_req, hazmat_class, registered_by, notes, history_json, is_demo)
SELECT
  'CRG-AUR-1007', 'Snowcat Hydraulic Track Tensioner Spares [DEMO]', 'Spare Parts', e.id, o.id, d.id, sh.id,
  390, 1.1, 'High', 'Damaged', 'Ambient Polar', 'None', 'ast.rohan',
  'Outer crate crushed during deck cargo shift in 55S storm; requires hydraulic seal inspection.',
  '[{"timestamp":"2026-11-30T16:40:00Z","status":"Damaged","location":"MV Polar Hold 1","actor":"Capt. Sharma","notes":"Forklift brace bent; seals intact pending inspection"}]'::jsonb,
  TRUE
FROM expeditions e, stations o, stations d, shipments sh WHERE e.code = 'EXP-IAE46-MAITRI' AND o.code = 'CAPETOWN-FWD' AND d.code = 'MAITRI' AND sh.shipment_code = 'SHP-2026-001'
ON CONFLICT (cargo_code) DO NOTHING;

INSERT INTO cargo (cargo_code, title, category, expedition_id, origin_station_id, destination_station_id, weight_kg, volume_m3, priority, status, temperature_req, hazmat_class, registered_by, notes, history_json, is_demo)
SELECT
  'CRG-AUR-1008', 'Glaciology Ground-Penetrating Radar Case #4 [DEMO]', 'Scientific Instruments', e.id, o.id, d.id,
  48, 0.3, 'High', 'Missing', 'Ambient Polar', 'None', 'log.vikram',
  'Manifested on advance barge offload at Lazarev Ice Shelf; barcode not scanned at Maitri gate.',
  '[{"timestamp":"2026-11-29T18:00:00Z","status":"Dispatched","location":"Ice Shelf Depot","actor":"log.vikram","notes":"Loaded on sled 3"},{"timestamp":"2026-12-01T09:00:00Z","status":"Missing","location":"Maitri Receiving","actor":"stn.ananya","notes":"Missing from sled 3 offload tally"}]'::jsonb,
  TRUE
FROM expeditions e, stations o, stations d WHERE e.code = 'EXP-IAE46-MAITRI' AND o.code = 'CAPETOWN-FWD' AND d.code = 'MAITRI'
ON CONFLICT (cargo_code) DO NOTHING;

INSERT INTO cargo (cargo_code, title, category, expedition_id, origin_station_id, destination_station_id, weight_kg, volume_m3, priority, status, temperature_req, hazmat_class, registered_by, notes, history_json, is_demo)
SELECT
  'CRG-AUR-1009', 'Permafrost Borehole Thermistor Strings (12x) [DEMO]', 'Research Equipment', e.id, o.id, d.id,
  110, 0.5, 'Standard', 'Packed', 'Ambient', 'None', 'exp.meera',
  'Foam-packed and awaiting Tromso cargo consolidation.',
  '[{"timestamp":"2026-12-02T08:30:00Z","status":"Registered","location":"NCPOR Goa Lab","actor":"exp.meera","notes":"Registered"},{"timestamp":"2026-12-02T15:00:00Z","status":"Packed","location":"NCPOR Packing Bay","actor":"log.vikram","notes":"Pelican cases sealed"}]'::jsonb,
  TRUE
FROM expeditions e, stations o, stations d WHERE e.code = 'EXP-ARC26-HIMADRI' AND o.code = 'NCPOR-GOA' AND d.code = 'HIMADRI'
ON CONFLICT (cargo_code) DO NOTHING;

INSERT INTO cargo (cargo_code, title, category, expedition_id, origin_station_id, destination_station_id, weight_kg, volume_m3, priority, status, temperature_req, hazmat_class, registered_by, notes, history_json, is_demo)
SELECT
  'CRG-AUR-1010', 'Desalination Reverse-Osmosis Membrane Bank [DEMO]', 'Spare Parts', e.id, o.id, d.id,
  540, 1.6, 'Standard', 'Registered', '+5C to +25C', 'None', 'ast.rohan',
  'Newly registered replacement membranes for Bharati freshwater plant.',
  '[{"timestamp":"2026-12-03T02:00:00Z","status":"Registered","location":"NCPOR Goa Warehouse","actor":"ast.rohan","notes":"Awaiting vessel assignment"}]'::jsonb,
  TRUE
FROM expeditions e, stations o, stations d WHERE e.code = 'EXP-IAE46-BHARATI' AND o.code = 'NCPOR-GOA' AND d.code = 'BHARATI'
ON CONFLICT (cargo_code) DO NOTHING;

-- Assets
INSERT INTO assets (asset_code, name, category, station_id, owner_department, custodian_name, serial_number, condition, location_detail, purchase_date, last_maintenance_at, next_maintenance_at, utilization_pct, history_json, is_demo)
SELECT 'AST-MTR-01', 'Kassbohrer PistenBully 300 Snowcat #1 [DEMO]', 'Polar Transport', s.id, 'Field Logistics', 'stn.ananya', 'PB300-ANT-8841', 'Operational', 'Maitri Heated Garage Bay A', '2022-09-15', '2026-11-10', '2027-01-10', 88, '[{"timestamp":"2026-11-10","event":"Preventive Service","actor":"ast.rohan","details":"Cold-weather hydraulic fluid flush"}]'::jsonb, TRUE
FROM stations s WHERE s.code = 'MAITRI' ON CONFLICT (asset_code) DO NOTHING;

INSERT INTO assets (asset_code, name, category, station_id, owner_department, custodian_name, serial_number, condition, location_detail, purchase_date, last_maintenance_at, next_maintenance_at, utilization_pct, history_json, is_demo)
SELECT 'AST-MTR-02', 'Deep Ice Core Electromechanical Drill [DEMO]', 'Scientific Instruments', s.id, 'Glaciology Division', 'Dr. Siddharth Bose [DEMO]', 'ICEDRILL-400M-19', 'Operational', 'Schirmacher Drill Camp Alpha', '2023-10-01', '2026-11-20', '2026-12-25', 92, '[{"timestamp":"2026-11-20","event":"Calibration","actor":"ast.rohan","details":"Torque limiter calibrated"}]'::jsonb, TRUE
FROM stations s WHERE s.code = 'MAITRI' ON CONFLICT (asset_code) DO NOTHING;

INSERT INTO assets (asset_code, name, category, station_id, owner_department, custodian_name, serial_number, condition, location_detail, purchase_date, last_maintenance_at, next_maintenance_at, utilization_pct, history_json, is_demo)
SELECT 'AST-MTR-03', 'Caterpillar 150kVA Polar Diesel GenSet B [DEMO]', 'Power Generation', s.id, 'Station Engineering', 'stn.ananya', 'CAT-150-PLR-02', 'Needs Inspection', 'Maitri Power House', '2020-11-12', '2026-09-18', '2026-12-05', 96, '[{"timestamp":"2026-12-01","event":"Alert","actor":"stn.ananya","details":"Minor coolant pressure fluctuation noted"}]'::jsonb, TRUE
FROM stations s WHERE s.code = 'MAITRI' ON CONFLICT (asset_code) DO NOTHING;

INSERT INTO assets (asset_code, name, category, station_id, owner_department, custodian_name, serial_number, condition, location_detail, purchase_date, last_maintenance_at, next_maintenance_at, utilization_pct, history_json, is_demo)
SELECT 'AST-BHR-01', 'VSAT 2.4m Radome Earth Station Terminal [DEMO]', 'Communication Equipment', s.id, 'IT & Telemetry', 'ast.rohan', 'VSAT-BHR-7712', 'Operational', 'Bharati Communications Tower', '2024-01-18', '2026-10-15', '2027-02-15', 99, '[{"timestamp":"2026-10-15","event":"Inspection","actor":"ast.rohan","details":"Radome de-icing heaters verified"}]'::jsonb, TRUE
FROM stations s WHERE s.code = 'BHARATI' ON CONFLICT (asset_code) DO NOTHING;

INSERT INTO assets (asset_code, name, category, station_id, owner_department, custodian_name, serial_number, condition, location_detail, purchase_date, last_maintenance_at, next_maintenance_at, utilization_pct, history_json, is_demo)
SELECT 'AST-BHR-02', 'Automated Weather Station AWS-Larsemann [DEMO]', 'Scientific Instruments', s.id, 'Atmospheric Sciences', 'Dr. Karthik Subramanian [DEMO]', 'AWS-LRS-442', 'Under Repair', 'Larsemann Ridge Mast 2', '2021-12-02', '2026-08-22', '2026-12-04', 45, '[{"timestamp":"2026-11-29","event":"Repair Logged","actor":"ast.rohan","details":"Anemometer vane sheared by 68kt blizzard"}]'::jsonb, TRUE
FROM stations s WHERE s.code = 'BHARATI' ON CONFLICT (asset_code) DO NOTHING;

INSERT INTO assets (asset_code, name, category, station_id, owner_department, custodian_name, serial_number, condition, location_detail, purchase_date, last_maintenance_at, next_maintenance_at, utilization_pct, history_json, is_demo)
SELECT 'AST-HMD-01', 'Kongsfjorden Cryo-Lidar Profiler [DEMO]', 'Scientific Instruments', s.id, 'Arctic Research', 'Dr. Farah Siddiqui [DEMO]', 'LIDAR-HMD-09', 'Operational', 'Himadri Roof Observatory', '2024-06-10', '2026-11-01', '2027-03-01', 78, '[{"timestamp":"2026-11-01","event":"Calibration","actor":"ast.rohan","details":"Optical alignment complete"}]'::jsonb, TRUE
FROM stations s WHERE s.code = 'HIMADRI' ON CONFLICT (asset_code) DO NOTHING;

-- Maintenance Records
INSERT INTO maintenance_records (asset_id, maintenance_type, description, technician_name, scheduled_date, completed_date, status, parts_used, cost_inr, is_demo)
SELECT a.id, 'Preventive', '1000-hour polar hydraulic & track bogie overhaul', 'Rohan Verma [DEMO]', '2026-11-10', '2026-11-10', 'Completed', 'Arctic Hydraulic Fluid 40L, Bogie Seals x4', 84000, TRUE
FROM assets a WHERE a.asset_code = 'AST-MTR-01';

INSERT INTO maintenance_records (asset_id, maintenance_type, description, technician_name, scheduled_date, status, parts_used, cost_inr, is_demo)
SELECT a.id, 'Corrective', 'Replace sheared ultrasonic anemometer head and heater element', 'Rohan Verma [DEMO]', '2026-12-04', 'In Progress', 'Ultrasonic Wind Sensor WMT700, Heated Cable', 142000, TRUE
FROM assets a WHERE a.asset_code = 'AST-BHR-02';

INSERT INTO maintenance_records (asset_id, maintenance_type, description, technician_name, scheduled_date, status, parts_used, cost_inr, is_demo)
SELECT a.id, 'Preventive', 'Inspect GenSet B coolant pump and fuel injector seals', 'Eng. Ananya Kulkarni [DEMO]', '2026-12-05', 'Scheduled', 'Injector Gasket Kit, Coolant Seal', 56000, TRUE
FROM assets a WHERE a.asset_code = 'AST-MTR-03';

-- Station Inventory
INSERT INTO inventory (sku, item_name, category, station_id, unit, quantity, min_stock_level, reorder_level, expiry_date, batch_number, storage_location, is_demo)
SELECT 'INV-MTR-FUEL01', 'Arctic Diesel Fuel (ATF / Jet-A1) [DEMO]', 'Fuel', s.id, 'Liters', 18400, 12000, 22000, '2027-12-31', 'BATCH-ATF-26A', 'Maitri Tank Farm 1', TRUE
FROM stations s WHERE s.code = 'MAITRI' ON CONFLICT (sku) DO NOTHING;

INSERT INTO inventory (sku, item_name, category, station_id, unit, quantity, min_stock_level, reorder_level, expiry_date, batch_number, storage_location, is_demo)
SELECT 'INV-MTR-MED01', 'Polar Hypothermia & Trauma Med Kits [DEMO]', 'Medical Supplies', s.id, 'Kits', 14, 15, 25, '2026-12-28', 'MED-HYP-241', 'Maitri Sickbay Vault', TRUE
FROM stations s WHERE s.code = 'MAITRI' ON CONFLICT (sku) DO NOTHING;

INSERT INTO inventory (sku, item_name, category, station_id, unit, quantity, min_stock_level, reorder_level, expiry_date, batch_number, storage_location, is_demo)
SELECT 'INV-MTR-FOOD01', 'High-Calorie Polar Field Rations [DEMO]', 'Food Supplies', s.id, 'Man-Days', 920, 400, 750, '2027-09-15', 'RAT-2026-M4', 'Maitri Cold Provision Store', TRUE
FROM stations s WHERE s.code = 'MAITRI' ON CONFLICT (sku) DO NOTHING;

INSERT INTO inventory (sku, item_name, category, station_id, unit, quantity, min_stock_level, reorder_level, expiry_date, batch_number, storage_location, is_demo)
SELECT 'INV-MTR-COM01', 'Iridium Handheld Battery Packs [DEMO]', 'Communication Equipment', s.id, 'Units', 8, 12, 20, '2027-04-01', 'IRD-BAT-88', 'Maitri Comms Locker', TRUE
FROM stations s WHERE s.code = 'MAITRI' ON CONFLICT (sku) DO NOTHING;

INSERT INTO inventory (sku, item_name, category, station_id, unit, quantity, min_stock_level, reorder_level, expiry_date, batch_number, storage_location, is_demo)
SELECT 'INV-BHR-FUEL01', 'Bharati Marine Gas Oil (MGO) [DEMO]', 'Fuel', s.id, 'Liters', 42000, 20000, 35000, '2028-01-31', 'MGO-26-B1', 'Bharati Fuel Silo A', TRUE
FROM stations s WHERE s.code = 'BHARATI' ON CONFLICT (sku) DO NOTHING;

INSERT INTO inventory (sku, item_name, category, station_id, unit, quantity, min_stock_level, reorder_level, expiry_date, batch_number, storage_location, is_demo)
SELECT 'INV-BHR-FOOD01', 'Freeze-Dried Vegetable & Protein Packs [DEMO]', 'Food Supplies', s.id, 'Cases', 34, 40, 65, '2027-02-10', 'FDV-25-B9', 'Bharati Galley Dry Store', TRUE
FROM stations s WHERE s.code = 'BHARATI' ON CONFLICT (sku) DO NOTHING;

INSERT INTO inventory (sku, item_name, category, station_id, unit, quantity, min_stock_level, reorder_level, expiry_date, batch_number, storage_location, is_demo)
SELECT 'INV-BHR-SPR01', 'RO Desalination Pre-Filter Cartridges [DEMO]', 'Spare Parts', s.id, 'Units', 16, 15, 30, NULL, 'ROF-26-04', 'Bharati Utility Room', TRUE
FROM stations s WHERE s.code = 'BHARATI' ON CONFLICT (sku) DO NOTHING;

INSERT INTO inventory (sku, item_name, category, station_id, unit, quantity, min_stock_level, reorder_level, expiry_date, batch_number, storage_location, is_demo)
SELECT 'INV-HMD-SCI01', 'Cryo-Vial Polypropylene Sample Tubes [DEMO]', 'Scientific Instruments', s.id, 'Boxes', 45, 20, 35, NULL, 'CRV-ARC-12', 'Himadri Wet Lab Cabinet 3', TRUE
FROM stations s WHERE s.code = 'HIMADRI' ON CONFLICT (sku) DO NOTHING;

-- Resupply Requests
INSERT INTO resupply_requests (request_code, station_id, inventory_id, item_name, category, requested_qty, unit, urgency, status, requested_by, notes, is_demo)
SELECT 'RSQ-2026-01', s.id, i.id, i.item_name, i.category, 20, 'Kits', 'Critical', 'Approved', 'stn.ananya', 'Below minimum stock; batch expiring 2026-12-28. Linked to IL-76 airlift.', TRUE
FROM stations s, inventory i WHERE s.code = 'MAITRI' AND i.sku = 'INV-MTR-MED01' ON CONFLICT (request_code) DO NOTHING;

INSERT INTO resupply_requests (request_code, station_id, inventory_id, item_name, category, requested_qty, unit, urgency, status, requested_by, notes, is_demo)
SELECT 'RSQ-2026-02', s.id, i.id, i.item_name, i.category, 24, 'Units', 'High', 'Pending', 'stn.ananya', 'Field traverses consuming extra satellite battery packs in -24C ambient.', TRUE
FROM stations s, inventory i WHERE s.code = 'MAITRI' AND i.sku = 'INV-MTR-COM01' ON CONFLICT (request_code) DO NOTHING;

INSERT INTO resupply_requests (request_code, station_id, inventory_id, item_name, category, requested_qty, unit, urgency, status, requested_by, notes, is_demo)
SELECT 'RSQ-2026-03', s.id, i.id, i.item_name, i.category, 50, 'Cases', 'High', 'Dispatched', 'ast.rohan', 'Dispatched aboard RV Sagar Nidhi (SHP-2026-002).', TRUE
FROM stations s, inventory i WHERE s.code = 'BHARATI' AND i.sku = 'INV-BHR-FOOD01' ON CONFLICT (request_code) DO NOTHING;

-- Personnel Movements (Manual + Simulated check-ins; overdue example included)
INSERT INTO personnel_movements (movement_code, expedition_member_id, personnel_name, from_location, to_location, station_id, purpose, departure_time, expected_return, status, last_reported_location, location_source, latitude, longitude, last_checkin_at, notes, is_demo)
SELECT 'MOV-4601', m.id, m.personnel_name, 'Maitri Main Base', 'Schirmacher Ice Core Drill Camp Alpha', s.id, 'Deep ice core extraction shift', NOW() - INTERVAL '6 hours', NOW() + INTERVAL '4 hours', 'In Field', 'Drill Camp Alpha (3.4 km SSE of Maitri)', 'Manual Check-in', -70.791, 11.785, NOW() - INTERVAL '45 minutes', 'HF radio check-in OK; wind 22 kt.', TRUE
FROM expedition_members m, stations s WHERE m.personnel_code = 'PER-4603' AND s.code = 'MAITRI' ON CONFLICT (movement_code) DO NOTHING;

INSERT INTO personnel_movements (movement_code, expedition_member_id, personnel_name, from_location, to_location, station_id, purpose, departure_time, expected_return, status, last_reported_location, location_source, latitude, longitude, last_checkin_at, notes, is_demo)
SELECT 'MOV-4602', m.id, m.personnel_name, 'Maitri Main Base', 'Blue Ice Runway Sector 2', s.id, 'Snow-bridge crevasse safety reconnaissance', NOW() - INTERVAL '9 hours', NOW() - INTERVAL '2 hours', 'Overdue', 'Waymark Beacon B-4 (Unconfirmed)', 'Simulated Field Relay', -70.812, 11.690, NOW() - INTERVAL '3 hours', 'OVERDUE > 2h past expected return due to whiteout squall; safety team monitoring.', TRUE
FROM expedition_members m, stations s WHERE m.personnel_code = 'PER-4602' AND s.code = 'MAITRI' ON CONFLICT (movement_code) DO NOTHING;

INSERT INTO personnel_movements (movement_code, expedition_member_id, personnel_name, from_location, to_location, station_id, purpose, departure_time, expected_return, actual_return, status, last_reported_location, location_source, latitude, longitude, last_checkin_at, notes, is_demo)
SELECT 'MOV-4603', m.id, m.personnel_name, 'Bharati Main Building', 'Larsemann Ridge AWS Mast 2', s.id, 'Wind sensor hardware diagnostics', NOW() - INTERVAL '18 hours', NOW() - INTERVAL '12 hours', NOW() - INTERVAL '11 hours', 'Returned', 'Bharati Main Building', 'Base Radio Log', -69.4072, 76.1872, NOW() - INTERVAL '11 hours', 'Team returned safely before gale onset.', TRUE
FROM expedition_members m, stations s WHERE m.personnel_code = 'PER-4605' AND s.code = 'BHARATI' ON CONFLICT (movement_code) DO NOTHING;

-- Emergency Incidents (Critical, High, Medium, Low)
INSERT INTO emergency_incidents (incident_code, title, severity, incident_type, station_id, location_detail, latitude, longitude, personnel_involved, reported_by, assigned_responder, status, resolution_notes, is_demo)
SELECT 'INC-2026-001', 'Overdue Crevasse Recon Team & Whiteout Squall [DEMO]', 'Critical', 'Field Team Overdue / Weather', s.id, 'Blue Ice Runway Sector 2 (7 km S of Maitri)', -70.812, 11.690, 'Maj. Kavya Menon [DEMO], Field Driver S. Nair [DEMO]', 'stn.ananya', 'Maitri SAR Tracked Team', 'Open', '', TRUE
FROM stations s WHERE s.code = 'MAITRI' ON CONFLICT (incident_code) DO NOTHING;

INSERT INTO emergency_incidents (incident_code, title, severity, incident_type, station_id, location_detail, latitude, longitude, personnel_involved, reported_by, assigned_responder, status, acknowledged_at, acknowledged_by, resolution_notes, is_demo)
SELECT 'INC-2026-002', 'GenSet B Coolant Pressure Drop Alert [DEMO]', 'High', 'Station Infrastructure / Power', s.id, 'Maitri Power House Bay B', -70.7667, 11.7333, 'Eng. Ananya Kulkarni [DEMO]', 'stn.ananya', 'ast.rohan', 'Responding', NOW() - INTERVAL '2 hours', 'saf.kavya', 'Backup GenSet A carrying 100% station thermal load while seals are inspected.', TRUE
FROM stations s WHERE s.code = 'MAITRI' ON CONFLICT (incident_code) DO NOTHING;

INSERT INTO emergency_incidents (incident_code, title, severity, incident_type, station_id, location_detail, latitude, longitude, personnel_involved, reported_by, assigned_responder, status, acknowledged_at, acknowledged_by, resolution_notes, is_demo)
SELECT 'INC-2026-003', 'Cargo Crate Crush During Sea Swell (CRG-AUR-1007) [DEMO]', 'Medium', 'Cargo Integrity / Maritime', s.id, 'MV Polar Vasily Golovnin Hold 1', -55.1, 14.3, 'Vessel Deck Crew', 'log.vikram', 'log.vikram', 'Acknowledged', NOW() - INTERVAL '1 day', 'log.vikram', 'Secondary hydraulic seals inspected; spare crate flagged for station QA.', TRUE
FROM stations s WHERE s.code = 'CAPETOWN-FWD' ON CONFLICT (incident_code) DO NOTHING;

INSERT INTO emergency_incidents (incident_code, title, severity, incident_type, station_id, location_detail, latitude, longitude, personnel_involved, reported_by, assigned_responder, status, acknowledged_at, acknowledged_by, resolved_at, resolution_notes, is_demo)
SELECT 'INC-2026-004', 'AWS Larsemann Mast Anemometer Blizzard Damage [DEMO]', 'Low', 'Equipment Failure', s.id, 'Larsemann Ridge Mast 2', -69.415, 76.201, 'Dr. Karthik Subramanian [DEMO]', 'ast.rohan', 'ast.rohan', 'Resolved', NOW() - INTERVAL '3 days', 'saf.kavya', NOW() - INTERVAL '2 days', 'Mast safely isolated; replacement ultrasonic head scheduled for installation.', TRUE
FROM stations s WHERE s.code = 'BHARATI' ON CONFLICT (incident_code) DO NOTHING;

-- Notifications
INSERT INTO notifications (title, message, severity, module, target_role, is_read, entity_type)
VALUES
  ('SOS / Critical Incident INC-2026-001', 'Crevasse Recon Team (MOV-4602) is overdue >2h near Blue Ice Runway Sector 2.', 'critical', 'Emergency Response', NULL, FALSE, 'emergency_incidents'),
  ('Low Stock & Expiry Alert: Maitri', 'Polar Hypothermia & Trauma Med Kits (14 Kits) below minimum threshold (15) and expiring 2026-12-28.', 'warning', 'Inventory', NULL, FALSE, 'inventory'),
  ('Delayed Shipment SHP-2026-002', 'RV Sagar Nidhi delayed +36h due to dense multi-year pack ice ridge at 66.8S.', 'warning', 'Logistics', NULL, FALSE, 'shipments'),
  ('Missing Cargo Alert CRG-AUR-1008', 'Glaciology Ground-Penetrating Radar Case #4 missing from sled 3 offload tally at Maitri.', 'critical', 'Smart Cargo', NULL, FALSE, 'cargo');

-- Initial Audit Logs
INSERT INTO audit_logs (username, user_role, action, entity_type, entity_id, details_json)
VALUES
  ('cmd.arjun', 'super_admin', 'SYSTEM_INITIALIZED', 'platform', 'AURORA-LINK-v1', '{"environment":"demo_seed","note":"Initial synthetic expedition baseline loaded"}'),
  ('exp.meera', 'expedition_manager', 'EXPEDITION_ACTIVATED', 'expedition', 'EXP-IAE46-MAITRI', '{"station":"MAITRI","vessel":"MV Polar Vasily Golovnin"}'),
  ('saf.kavya', 'safety_officer', 'INCIDENT_ACKNOWLEDGED', 'emergency_incident', 'INC-2026-002', '{"severity":"High","station":"MAITRI"}');

