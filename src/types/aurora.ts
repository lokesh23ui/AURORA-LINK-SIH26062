export type RoleName =
  | "super_admin"
  | "expedition_manager"
  | "logistics_manager"
  | "station_manager"
  | "asset_manager"
  | "safety_officer"
  | "viewer";

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  fullName: string;
  role: RoleName;
  roleDisplayName: string;
  stationId: number | null;
  stationName?: string | null;
  permissions: string[];
}

export interface Station {
  id: number;
  code: string;
  name: string;
  region: "Antarctic" | "Arctic" | "Logistics Hub";
  country_operator: string;
  latitude: number;
  longitude: number;
  elevation_m: number;
  capacity_personnel: number;
  current_occupancy?: number;
  status: string;
  comms_status: string;
  weather_summary: string;
  temperature_c: number;
  is_demo: boolean;
}

export interface Milestone {
  id: string;
  title: string;
  target_date: string;
  completed: boolean;
}

export interface Expedition {
  id: number;
  code: string;
  title: string;
  polar_region: "Antarctic" | "Arctic";
  destination_station_id: number | null;
  station_name?: string;
  manager_user_id: number | null;
  manager_name?: string;
  vessel_name: string;
  departure_date: string;
  arrival_date: string;
  return_date: string | null;
  status: "Planning" | "Mobilizing" | "In Transit" | "Active" | "Completed" | "Suspended";
  objectives: string;
  milestones_json: Milestone[];
  is_demo: boolean;
  version: number;
  updated_at: string;
}

export interface ExpeditionMember {
  id: number;
  expedition_id: number | null;
  expedition_title?: string;
  user_id: number | null;
  personnel_code: string;
  personnel_name: string;
  role_in_expedition: string;
  specialization: string;
  assigned_station_id: number | null;
  station_name?: string;
  status: "Assigned" | "Checked In" | "In Field" | "Checked Out" | "Returned";
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  medical_clearance?: string;
  checkin_at: string | null;
  checkout_at: string | null;
  last_updated_by?: string | null;
  is_demo: boolean;
  version: number;
  updated_at: string;
}

export type CargoStatus =
  | "Registered"
  | "Packed"
  | "Ready for Dispatch"
  | "Dispatched"
  | "In Transit"
  | "At Transit Hub"
  | "Customs / Inspection"
  | "Arrived at Destination"
  | "Arrived at Station"
  | "Received"
  | "Delayed"
  | "Damaged"
  | "Missing"
  | "Returned";

export type CargoCondition =
  | "Good"
  | "Under Inspection"
  | "Damaged"
  | "Severely Damaged"
  | "Wet / Moisture Detected"
  | "Temperature Excursion"
  | "Packaging Compromised"
  | "Missing Components"
  | "Unknown";

export interface CargoTrackingEvent {
  id: number;
  cargo_id?: number;
  event_name: string;
  status_after: string;
  condition_after: string;
  location_name: string;
  facility_name: string;
  latitude: number | null;
  longitude: number | null;
  is_simulated_location: boolean;
  updated_by?: string;
  updated_by_role?: string;
  notes: string;
  is_public: boolean;
  evidence_urls_json?: string[];
  event_timestamp: string;
}

export interface CargoDamageReport {
  id: number;
  report_code: string;
  cargo_id: number;
  damage_category: string;
  severity: "Critical" | "High" | "Medium" | "Low";
  description: string;
  reported_location: string;
  reported_at: string;
  reported_by?: string;
  reported_by_role?: string;
  previous_condition: string;
  inspection_notes?: string;
  resolution_status: "Open" | "Under Inspection" | "Resolved";
  resolved_by?: string | null;
  resolved_at?: string | null;
  resolution_notes?: string;
}

export interface CargoEvidenceItem {
  id: number;
  cargo_id: number;
  damage_report_id: number | null;
  tracking_event_id: number | null;
  file_name: string;
  mime_type: string;
  data_url: string;
  caption: string;
  uploaded_by: string;
  uploaded_at: string;
}

export interface CargoException {
  id: number;
  exception_code: string;
  cargo_id: number;
  damage_report_id: number | null;
  exception_type: string;
  severity: string;
  title: string;
  description: string;
  location_name: string;
  status: "Open" | "Acknowledged" | "Resolved";
  created_by?: string;
  resolved_by?: string | null;
  resolved_at?: string | null;
  created_at: string;
}

export interface ShipmentCheckpoint {
  id: number;
  shipment_id: number;
  sequence_order: number;
  checkpoint_name: string;
  facility_name: string;
  latitude: number | null;
  longitude: number | null;
  status: "Completed" | "Current" | "Pending";
  arrived_at: string | null;
  departed_at: string | null;
  notes: string;
}

export interface CargoHistoryEntry {
  timestamp: string;
  status: string;
  location: string;
  actor: string;
  notes: string;
}

export interface CargoItem {
  id: number;
  cargo_code: string;
  tracking_token?: string;
  title: string;
  category: string;
  expedition_id: number | null;
  expedition_code?: string;
  origin_station_id: number | null;
  origin_name?: string;
  origin_lat?: number | null;
  origin_lng?: number | null;
  destination_station_id: number | null;
  destination_name?: string;
  destination_lat?: number | null;
  destination_lng?: number | null;
  shipment_id: number | null;
  shipment_code?: string;
  weight_kg: number;
  volume_m3: number;
  priority: "Critical" | "High" | "Standard" | "Low";
  status: CargoStatus;
  condition: CargoCondition;
  current_location: string;
  current_facility: string;
  last_known_location: string;
  next_destination: string;
  expected_arrival_date: string | null;
  last_scanned_at: string | null;
  last_scanned_by?: string | null;
  is_fragile: boolean;
  product_image_url?: string | null;
  temperature_req: string;
  hazmat_class: string;
  registered_by?: string;
  dispatched_at: string | null;
  arrived_at: string | null;
  received_at: string | null;
  notes: string;
  history_json: CargoHistoryEntry[];
  is_demo: boolean;
  version: number;
  updated_at: string;
}

export interface Shipment {
  id: number;
  shipment_code: string;
  expedition_id: number | null;
  expedition_code?: string;
  vessel_or_vehicle: string;
  transport_mode: string;
  origin_station_id: number | null;
  origin_name?: string;
  destination_station_id: number | null;
  destination_name?: string;
  scheduled_departure: string;
  actual_departure: string | null;
  estimated_arrival: string;
  actual_arrival: string | null;
  status: "Planned" | "Loading" | "Dispatched" | "In Transit" | "Delayed" | "Delivered";
  route_waypoints_json: Array<{ name: string; lat: number; lng: number; eta?: string }>;
  delay_reason: string | null;
  commander_name: string;
  delivery_confirmed_by: string | null;
  is_demo: boolean;
  version: number;
  updated_at: string;
}

export interface AssetItem {
  id: number;
  asset_code: string;
  name: string;
  category: string;
  station_id: number | null;
  station_name?: string;
  owner_department: string;
  custodian_name: string;
  serial_number: string;
  condition: "Operational" | "Needs Inspection" | "Under Repair" | "Decommissioned";
  location_detail: string;
  purchase_date: string | null;
  last_maintenance_at: string | null;
  next_maintenance_at: string | null;
  utilization_pct: number;
  history_json: Array<{ timestamp: string; event: string; actor: string; details: string }>;
  is_demo: boolean;
  version: number;
  updated_at: string;
}

export interface MaintenanceRecord {
  id: number;
  asset_id: number;
  asset_code?: string;
  asset_name?: string;
  maintenance_type: "Preventive" | "Corrective" | "Calibration" | "Emergency Repair";
  description: string;
  technician_name: string;
  scheduled_date: string;
  completed_date: string | null;
  status: "Scheduled" | "In Progress" | "Completed" | "Overdue";
  parts_used: string;
  cost_inr: number;
  is_demo: boolean;
}

export interface InventoryItem {
  id: number;
  sku: string;
  item_name: string;
  category: string;
  station_id: number;
  station_name?: string;
  unit: string;
  quantity: number;
  min_stock_level: number;
  reorder_level: number;
  expiry_date: string | null;
  batch_number: string;
  storage_location: string;
  is_demo: boolean;
  version: number;
  updated_at: string;
}

export interface ResupplyRequest {
  id: number;
  request_code: string;
  station_id: number;
  station_name?: string;
  inventory_id: number | null;
  item_name: string;
  category: string;
  requested_qty: number;
  unit: string;
  urgency: "Critical" | "High" | "Normal";
  status: "Pending" | "Approved" | "Dispatched" | "Fulfilled" | "Rejected";
  requested_by: string;
  approved_by: string | null;
  shipment_id: number | null;
  notes: string;
  is_demo: boolean;
  version: number;
  updated_at: string;
}

export interface PersonnelMovement {
  id: number;
  movement_code: string;
  expedition_member_id: number | null;
  personnel_name: string;
  from_location: string;
  to_location: string;
  station_id: number | null;
  station_name?: string;
  purpose: string;
  departure_time: string;
  expected_return: string;
  actual_return: string | null;
  status: "Planned" | "Departed" | "In Field" | "Overdue" | "Returned";
  last_reported_location: string;
  location_source: "Manual Check-in" | "Simulated Field Relay" | "Base Radio Log";
  latitude: number | null;
  longitude: number | null;
  last_checkin_at: string | null;
  notes: string;
  is_demo: boolean;
  version: number;
  updated_at: string;
}

export interface EmergencyIncident {
  id: number;
  incident_code: string;
  title: string;
  severity: "Critical" | "High" | "Medium" | "Low";
  incident_type: string;
  station_id: number | null;
  station_name?: string;
  location_detail: string;
  latitude: number | null;
  longitude: number | null;
  personnel_involved: string;
  reported_by: string;
  assigned_responder: string;
  status: "Open" | "Acknowledged" | "Responding" | "Resolved";
  acknowledged_at: string | null;
  acknowledged_by: string | null;
  resolved_at: string | null;
  resolution_notes: string;
  is_demo: boolean;
  version: number;
  updated_at: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  severity: "critical" | "warning" | "info" | "success";
  module: string;
  is_read: boolean;
  created_at: string;
}

export interface AuditLogEntry {
  id: number;
  username: string;
  user_role: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details_json: Record<string, unknown>;
  created_at: string;
}

export interface SyncQueueMutation {
  clientMutationId: string;
  entityType:
    | "cargo"
    | "cargo_checkpoint"
    | "cargo_damage"
    | "inventory"
    | "resupply"
    | "movement"
    | "incident"
    | "asset"
    | "expedition"
    | "shipment";
  entityId?: number | string;
  operation: "CREATE" | "UPDATE";
  baseVersion?: number;
  summary: string;
  payload: Record<string, unknown>;
  queuedAt: string;
  status: "pending" | "syncing" | "conflict" | "failed";
  errorMessage?: string;
  serverSnapshot?: Record<string, unknown>;
}
