import crypto from "node:crypto";
import type { AuthUser } from "../../../src/types/aurora";
import { getDb } from "./db";
import { logAudit } from "./auth";
import { jsonError, jsonOk, parseJsonBody, requireFields, toNumber } from "./http";
import { hasPermission } from "./permissions";

export function toIsoOrNull(val: unknown): string | null {
  if (val === undefined || val === null || val === "") return null;
  if (val instanceof Date) return Number.isNaN(val.getTime()) ? null : val.toISOString();
  const parsed = new Date(String(val));
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function maskPersonnelRow(row: Record<string, unknown>, canViewSensitive: boolean) {
  if (canViewSensitive) return row;
  return {
    ...row,
    emergency_contact_name: "[Restricted]",
    emergency_contact_phone: "[Restricted]",
    medical_clearance: "[Restricted]",
  };
}

export async function handleBootstrap(user: AuthUser): Promise<Response> {
  const db = getDb();
  const canSensitive = hasPermission(user.permissions, "personnel:sensitive");

  const [
    stations,
    expeditions,
    membersRaw,
    cargo,
    shipments,
    assets,
    maintenance,
    inventory,
    transactions,
    resupply,
    movements,
    incidents,
    notifications,
    syncHistory,
    cargoTrackingEvents,
    cargoDamageReports,
    cargoExceptions,
    shipmentCheckpoints,
  ] = await Promise.all([
    db.sql`SELECT * FROM stations ORDER BY id ASC`,
    db.sql`
      SELECT e.*, s.name AS station_name, u.full_name AS manager_name
      FROM expeditions e
      LEFT JOIN stations s ON s.id = e.destination_station_id
      LEFT JOIN users u ON u.id = e.manager_user_id
      ORDER BY e.departure_date DESC, e.id DESC
    `,
    db.sql`
      SELECT m.*, e.title AS expedition_title, s.name AS station_name
      FROM expedition_members m
      LEFT JOIN expeditions e ON e.id = m.expedition_id
      LEFT JOIN stations s ON s.id = m.assigned_station_id
      ORDER BY m.id ASC
    `,
    db.sql`
      SELECT c.*, e.code AS expedition_code,
             o.name AS origin_name, o.latitude AS origin_lat, o.longitude AS origin_lng,
             d.name AS destination_name, d.latitude AS destination_lat, d.longitude AS destination_lng,
             sh.shipment_code
      FROM cargo c
      LEFT JOIN expeditions e ON e.id = c.expedition_id
      LEFT JOIN stations o ON o.id = c.origin_station_id
      LEFT JOIN stations d ON d.id = c.destination_station_id
      LEFT JOIN shipments sh ON sh.id = c.shipment_id
      ORDER BY c.updated_at DESC, c.id DESC
    `,
    db.sql`
      SELECT sh.*, e.code AS expedition_code, o.name AS origin_name, d.name AS destination_name
      FROM shipments sh
      LEFT JOIN expeditions e ON e.id = sh.expedition_id
      LEFT JOIN stations o ON o.id = sh.origin_station_id
      LEFT JOIN stations d ON d.id = sh.destination_station_id
      ORDER BY sh.scheduled_departure DESC, sh.id DESC
    `,
    db.sql`
      SELECT a.*, s.name AS station_name
      FROM assets a
      LEFT JOIN stations s ON s.id = a.station_id
      ORDER BY a.id ASC
    `,
    db.sql`
      SELECT mr.*, a.asset_code, a.name AS asset_name
      FROM maintenance_records mr
      JOIN assets a ON a.id = mr.asset_id
      ORDER BY mr.scheduled_date DESC, mr.id DESC
    `,
    db.sql`
      SELECT i.*, s.name AS station_name
      FROM inventory i
      JOIN stations s ON s.id = i.station_id
      ORDER BY i.station_id ASC, i.item_name ASC
    `,
    db.sql`
      SELECT t.*, i.item_name, i.sku, s.name AS station_name
      FROM inventory_transactions t
      JOIN inventory i ON i.id = t.inventory_id
      JOIN stations s ON s.id = t.station_id
      ORDER BY t.created_at DESC
      LIMIT 60
    `,
    db.sql`
      SELECT r.*, s.name AS station_name
      FROM resupply_requests r
      JOIN stations s ON s.id = r.station_id
      ORDER BY r.created_at DESC, r.id DESC
    `,
    db.sql`
      SELECT pm.*, s.name AS station_name
      FROM personnel_movements pm
      LEFT JOIN stations s ON s.id = pm.station_id
      ORDER BY pm.departure_time DESC, pm.id DESC
    `,
    db.sql`
      SELECT inc.*, s.name AS station_name
      FROM emergency_incidents inc
      LEFT JOIN stations s ON s.id = inc.station_id
      ORDER BY
        CASE inc.status WHEN 'Open' THEN 1 WHEN 'Acknowledged' THEN 2 WHEN 'Responding' THEN 3 ELSE 4 END,
        inc.created_at DESC
    `,
    user.role === "super_admin"
      ? db.sql`SELECT * FROM notifications ORDER BY created_at DESC LIMIT 40`
      : db.sql`SELECT * FROM notifications WHERE target_role IS NULL OR target_role = ${user.role} ORDER BY created_at DESC LIMIT 40`,
    db.sql`SELECT * FROM sync_records ORDER BY synced_at DESC LIMIT 40`,
    db.sql`SELECT * FROM cargo_tracking_events ORDER BY event_timestamp DESC, id DESC LIMIT 200`,
    db.sql`SELECT * FROM cargo_damage_reports ORDER BY reported_at DESC LIMIT 80`,
    db.sql`SELECT * FROM cargo_exceptions ORDER BY created_at DESC LIMIT 80`,
    db.sql`SELECT * FROM shipment_checkpoints ORDER BY shipment_id ASC, sequence_order ASC`,
  ]);

  const members = membersRaw.map((m) => maskPersonnelRow(m as Record<string, unknown>, canSensitive));

  return jsonOk({
    syncedAt: new Date().toISOString(),
    stations,
    expeditions,
    members,
    cargo,
    shipments,
    assets,
    maintenance,
    inventory,
    transactions,
    resupply,
    movements,
    incidents,
    notifications,
    syncHistory,
    cargoTrackingEvents,
    cargoDamageReports,
    cargoExceptions,
    shipmentCheckpoints,
  });
}

// --- EXPEDITIONS ---
export async function handleExpeditions(req: Request, user: AuthUser, id?: number): Promise<Response> {
  const db = getDb();
  if (req.method === "GET") {
    if (!hasPermission(user.permissions, "expeditions:view")) return jsonError("Forbidden", 403);
    const rows = await db.sql`
      SELECT e.*, s.name AS station_name, u.full_name AS manager_name
      FROM expeditions e
      LEFT JOIN stations s ON s.id = e.destination_station_id
      LEFT JOIN users u ON u.id = e.manager_user_id
      ORDER BY e.departure_date DESC
    `;
    return jsonOk({ expeditions: rows });
  }

  if (!hasPermission(user.permissions, "expeditions:write")) return jsonError("Forbidden", 403);
  const body = await parseJsonBody<Record<string, unknown>>(req);
  if (!body) return jsonError("Invalid JSON", 400);

  if (req.method === "POST") {
    const missing = requireFields(body, ["title", "polar_region", "vessel_name", "departure_date", "arrival_date"]);
    if (missing) return jsonError(missing, 400);
    const code = String(body.code || `EXP-${Date.now().toString().slice(-5)}`);
    const milestones = Array.isArray(body.milestones_json) ? body.milestones_json : [];
    const rows = await db.sql`
      INSERT INTO expeditions (code, title, polar_region, destination_station_id, manager_user_id, vessel_name, departure_date, arrival_date, return_date, status, objectives, milestones_json, is_demo)
      VALUES (
        ${code},
        ${String(body.title)},
        ${String(body.polar_region)},
        ${body.destination_station_id ? Number(body.destination_station_id) : null},
        ${body.manager_user_id ? Number(body.manager_user_id) : user.id},
        ${String(body.vessel_name)},
        ${String(body.departure_date)},
        ${String(body.arrival_date)},
        ${body.return_date ? String(body.return_date) : null},
        ${String(body.status || "Planning")},
        ${String(body.objectives || "")},
        ${JSON.stringify(milestones)}::jsonb,
        FALSE
      )
      RETURNING *
    `;
    await logAudit({ user, action: "EXPEDITION_CREATED", entityType: "expedition", entityId: rows[0].id as number, details: { code, title: body.title } });
    return jsonOk({ expedition: rows[0] }, 201);
  }

  if (req.method === "PATCH" && id) {
    const existing = await db.sql<Record<string, unknown>>`SELECT * FROM expeditions WHERE id = ${id} LIMIT 1`;
    if (existing.length === 0) return jsonError("Expedition not found", 404);
    const cur = existing[0];
    const rows = await db.sql`
      UPDATE expeditions
      SET
        title = ${body.title !== undefined ? String(body.title) : String(cur.title)},
        status = ${body.status !== undefined ? String(body.status) : String(cur.status)},
        vessel_name = ${body.vessel_name !== undefined ? String(body.vessel_name) : String(cur.vessel_name)},
        objectives = ${body.objectives !== undefined ? String(body.objectives) : String(cur.objectives)},
        destination_station_id = ${body.destination_station_id !== undefined ? (body.destination_station_id ? Number(body.destination_station_id) : null) : (cur.destination_station_id as number | null)},
        milestones_json = ${body.milestones_json !== undefined ? JSON.stringify(body.milestones_json) : JSON.stringify(cur.milestones_json)}::jsonb,
        version = version + 1,
        updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;
    await logAudit({ user, action: "EXPEDITION_UPDATED", entityType: "expedition", entityId: id, details: body });
    return jsonOk({ expedition: rows[0] });
  }

  return jsonError("Method not allowed", 405);
}

// --- CARGO ---
export async function handleCargo(req: Request, user: AuthUser, idOrCode?: string): Promise<Response> {
  const db = getDb();
  if (req.method === "GET") {
    if (!hasPermission(user.permissions, "cargo:view")) return jsonError("Forbidden", 403);
    if (idOrCode) {
      const rows = await db.sql`
        SELECT c.*, e.code AS expedition_code, o.name AS origin_name, d.name AS destination_name, sh.shipment_code
        FROM cargo c
        LEFT JOIN expeditions e ON e.id = c.expedition_id
        LEFT JOIN stations o ON o.id = c.origin_station_id
        LEFT JOIN stations d ON d.id = c.destination_station_id
        LEFT JOIN shipments sh ON sh.id = c.shipment_id
        WHERE UPPER(c.cargo_code) = UPPER(${idOrCode}) OR CAST(c.id AS TEXT) = ${idOrCode}
        LIMIT 1
      `;
      if (rows.length === 0) return jsonError("Cargo not found", 404);
      return jsonOk({ cargo: rows[0] });
    }
    const rows = await db.sql`
      SELECT c.*, e.code AS expedition_code, o.name AS origin_name, d.name AS destination_name, sh.shipment_code
      FROM cargo c
      LEFT JOIN expeditions e ON e.id = c.expedition_id
      LEFT JOIN stations o ON o.id = c.origin_station_id
      LEFT JOIN stations d ON d.id = c.destination_station_id
      LEFT JOIN shipments sh ON sh.id = c.shipment_id
      ORDER BY c.updated_at DESC
    `;
    return jsonOk({ cargo: rows });
  }

  if (!hasPermission(user.permissions, "cargo:write")) return jsonError("Forbidden", 403);
  const body = await parseJsonBody<Record<string, unknown>>(req);
  if (!body) return jsonError("Invalid JSON", 400);

  if (req.method === "POST") {
    const missing = requireFields(body, ["title", "category"]);
    if (missing) return jsonError(missing, 400);
    const cargoCode = String(body.cargo_code || `CRG-AUR-${Math.floor(1000 + Math.random() * 9000)}`).toUpperCase();
    const trackingToken = String(body.tracking_token || `aur-trk-${crypto.randomBytes(5).toString("hex")}`);
    const status = String(body.status || "Registered");
    const condition = String(body.condition || "Good");
    const currentLocation = String(body.current_location || body.location || "NCPOR Logistics HQ, Goa");
    const currentFacility = String(body.current_facility || "Main Cargo Staging");
    const history = [
      {
        timestamp: new Date().toISOString(),
        status,
        location: currentLocation,
        actor: user.username,
        notes: String(body.notes || "Cargo registered"),
      },
    ];
    const rows = await db.sql`
      INSERT INTO cargo (
        cargo_code, tracking_token, title, category, expedition_id, origin_station_id, destination_station_id,
        shipment_id, weight_kg, volume_m3, priority, status, condition, current_location, current_facility,
        next_destination, expected_arrival_date, is_fragile, temperature_req, hazmat_class,
        registered_by, last_scanned_at, last_scanned_by, notes, history_json, is_demo
      )
      VALUES (
        ${cargoCode},
        ${trackingToken},
        ${String(body.title)},
        ${String(body.category)},
        ${body.expedition_id ? Number(body.expedition_id) : null},
        ${body.origin_station_id ? Number(body.origin_station_id) : null},
        ${body.destination_station_id ? Number(body.destination_station_id) : null},
        ${body.shipment_id ? Number(body.shipment_id) : null},
        ${toNumber(body.weight_kg, 0)},
        ${toNumber(body.volume_m3, 0)},
        ${String(body.priority || "Standard")},
        ${status},
        ${condition},
        ${currentLocation},
        ${currentFacility},
        ${String(body.next_destination || "")},
        ${body.expected_arrival_date ? String(body.expected_arrival_date) : null},
        ${Boolean(body.is_fragile)},
        ${String(body.temperature_req || "Ambient Polar")},
        ${String(body.hazmat_class || "None")},
        ${user.username},
        NOW(),
        ${user.username},
        ${String(body.notes || "")},
        ${JSON.stringify(history)}::jsonb,
        FALSE
      )
      RETURNING *
    `;
    const newCargoId = Number(rows[0].id);
    await db.sql`
      INSERT INTO cargo_tracking_events (cargo_id, event_name, status_after, condition_after, location_name, facility_name, is_simulated_location, updated_by, updated_by_role, notes, is_public)
      VALUES (${newCargoId}, 'Cargo Registered', ${status}, ${condition}, ${currentLocation}, ${currentFacility}, TRUE, ${user.username}, ${user.role}, ${String(body.notes || "Package registered and QR label generated")}, TRUE)
    `;
    await db.sql`
      INSERT INTO cargo_locations (cargo_id, location_name, facility_name, location_type, is_simulated, recorded_by)
      VALUES (${newCargoId}, ${currentLocation}, ${currentFacility}, 'Origin', TRUE, ${user.username})
    `;
    await logAudit({ user, action: "CARGO_REGISTERED", entityType: "cargo", entityId: cargoCode, details: { title: body.title, trackingToken } });
    return jsonOk({ cargo: rows[0] }, 201);
  }

  if (req.method === "PATCH" && idOrCode) {
    const id = Number(idOrCode);
    const existing = await db.sql<Record<string, unknown>>`SELECT * FROM cargo WHERE id = ${id} LIMIT 1`;
    if (existing.length === 0) return jsonError("Cargo not found", 404);
    const cur = existing[0];
    const nextStatus = String(body.status || cur.status);
    const history = Array.isArray(cur.history_json) ? [...cur.history_json] : [];
    if (body.status || body.scan_location || body.notes) {
      history.push({
        timestamp: new Date().toISOString(),
        status: nextStatus,
        location: String(body.scan_location || "Station / Transit Checkpoint"),
        actor: user.username,
        notes: String(body.notes || `Status updated to ${nextStatus}`),
      });
    }
    const dispatchedAt = nextStatus === "Dispatched" && !cur.dispatched_at ? new Date().toISOString() : cur.dispatched_at;
    const arrivedAt = nextStatus === "Arrived at Station" && !cur.arrived_at ? new Date().toISOString() : cur.arrived_at;
    const receivedAt = nextStatus === "Received" && !cur.received_at ? new Date().toISOString() : cur.received_at;

    const rows = await db.sql`
      UPDATE cargo
      SET
        status = ${nextStatus},
        notes = ${body.notes !== undefined ? String(body.notes) : String(cur.notes || "")},
        shipment_id = ${body.shipment_id !== undefined ? (body.shipment_id ? Number(body.shipment_id) : null) : (cur.shipment_id as number | null)},
        dispatched_at = ${toIsoOrNull(dispatchedAt)},
        arrived_at = ${toIsoOrNull(arrivedAt)},
        received_at = ${toIsoOrNull(receivedAt)},
        history_json = ${JSON.stringify(history)}::jsonb,
        version = version + 1,
        updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;
    if (nextStatus === "Missing" || nextStatus === "Damaged") {
      await db.sql`
        INSERT INTO notifications (title, message, severity, module, entity_type, entity_id)
        VALUES (
          ${`Cargo Alert: ${cur.cargo_code}`},
          ${`${cur.title} marked as ${nextStatus} by ${user.username}`},
          'critical',
          'Smart Cargo',
          'cargo',
          ${id}
        )
      `;
    }
    await logAudit({ user, action: "CARGO_UPDATED", entityType: "cargo", entityId: String(cur.cargo_code), details: { status: nextStatus } });
    return jsonOk({ cargo: rows[0] });
  }

  return jsonError("Method not allowed", 405);
}

// --- ASSETS & MAINTENANCE ---
export async function handleAssets(req: Request, user: AuthUser, id?: number): Promise<Response> {
  const db = getDb();
  if (req.method === "GET") {
    if (!hasPermission(user.permissions, "assets:view")) return jsonError("Forbidden", 403);
    const rows = await db.sql`
      SELECT a.*, s.name AS station_name
      FROM assets a
      LEFT JOIN stations s ON s.id = a.station_id
      ORDER BY a.id ASC
    `;
    return jsonOk({ assets: rows });
  }
  if (!hasPermission(user.permissions, "assets:write")) return jsonError("Forbidden", 403);
  const body = await parseJsonBody<Record<string, unknown>>(req);
  if (!body) return jsonError("Invalid JSON", 400);

  if (req.method === "POST") {
    const missing = requireFields(body, ["name", "category", "owner_department", "custodian_name"]);
    if (missing) return jsonError(missing, 400);
    const assetCode = String(body.asset_code || `AST-${Math.floor(1000 + Math.random() * 9000)}`).toUpperCase();
    const history = [{ timestamp: new Date().toISOString().slice(0, 10), event: "Registered", actor: user.username, details: "Asset added to registry" }];
    const rows = await db.sql`
      INSERT INTO assets (asset_code, name, category, station_id, owner_department, custodian_name, serial_number, condition, location_detail, next_maintenance_at, utilization_pct, history_json, is_demo)
      VALUES (
        ${assetCode},
        ${String(body.name)},
        ${String(body.category)},
        ${body.station_id ? Number(body.station_id) : null},
        ${String(body.owner_department)},
        ${String(body.custodian_name)},
        ${String(body.serial_number || "")},
        ${String(body.condition || "Operational")},
        ${String(body.location_detail || "")},
        ${body.next_maintenance_at ? String(body.next_maintenance_at) : null},
        ${toNumber(body.utilization_pct, 75)},
        ${JSON.stringify(history)}::jsonb,
        FALSE
      )
      RETURNING *
    `;
    await logAudit({ user, action: "ASSET_REGISTERED", entityType: "asset", entityId: assetCode, details: { name: body.name } });
    return jsonOk({ asset: rows[0] }, 201);
  }

  if (req.method === "PATCH" && id) {
    const existing = await db.sql<Record<string, unknown>>`SELECT * FROM assets WHERE id = ${id} LIMIT 1`;
    if (existing.length === 0) return jsonError("Asset not found", 404);
    const cur = existing[0];
    const history = Array.isArray(cur.history_json) ? [...cur.history_json] : [];
    history.push({
      timestamp: new Date().toISOString().slice(0, 10),
      event: String(body.event_note || "Status / Assignment Update"),
      actor: user.username,
      details: `Condition: ${body.condition ?? cur.condition}, Location: ${body.location_detail ?? cur.location_detail}`,
    });
    const rows = await db.sql`
      UPDATE assets
      SET
        station_id = ${body.station_id !== undefined ? (body.station_id ? Number(body.station_id) : null) : (cur.station_id as number | null)},
        condition = ${body.condition !== undefined ? String(body.condition) : String(cur.condition)},
        custodian_name = ${body.custodian_name !== undefined ? String(body.custodian_name) : String(cur.custodian_name)},
        location_detail = ${body.location_detail !== undefined ? String(body.location_detail) : String(cur.location_detail)},
        utilization_pct = ${body.utilization_pct !== undefined ? toNumber(body.utilization_pct, 75) : Number(cur.utilization_pct)},
        history_json = ${JSON.stringify(history)}::jsonb,
        version = version + 1,
        updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;
    await logAudit({ user, action: "ASSET_UPDATED", entityType: "asset", entityId: String(cur.asset_code), details: body });
    return jsonOk({ asset: rows[0] });
  }
  return jsonError("Method not allowed", 405);
}

export async function handleMaintenance(req: Request, user: AuthUser, id?: number): Promise<Response> {
  const db = getDb();
  if (req.method === "GET") {
    if (!hasPermission(user.permissions, "assets:view")) return jsonError("Forbidden", 403);
    const rows = await db.sql`
      SELECT mr.*, a.asset_code, a.name AS asset_name
      FROM maintenance_records mr
      JOIN assets a ON a.id = mr.asset_id
      ORDER BY mr.scheduled_date DESC
    `;
    return jsonOk({ maintenance: rows });
  }
  if (!hasPermission(user.permissions, "assets:write")) return jsonError("Forbidden", 403);
  const body = await parseJsonBody<Record<string, unknown>>(req);
  if (!body) return jsonError("Invalid JSON", 400);

  if (req.method === "POST") {
    const missing = requireFields(body, ["asset_id", "maintenance_type", "description", "technician_name", "scheduled_date"]);
    if (missing) return jsonError(missing, 400);
    const rows = await db.sql`
      INSERT INTO maintenance_records (asset_id, maintenance_type, description, technician_name, scheduled_date, status, parts_used, cost_inr, is_demo)
      VALUES (
        ${Number(body.asset_id)},
        ${String(body.maintenance_type)},
        ${String(body.description)},
        ${String(body.technician_name)},
        ${String(body.scheduled_date)},
        ${String(body.status || "Scheduled")},
        ${String(body.parts_used || "")},
        ${toNumber(body.cost_inr, 0)},
        FALSE
      )
      RETURNING *
    `;
    await logAudit({ user, action: "MAINTENANCE_SCHEDULED", entityType: "maintenance", entityId: rows[0].id as number, details: body });
    return jsonOk({ maintenance: rows[0] }, 201);
  }

  if (req.method === "PATCH" && id) {
    const existing = await db.sql<Record<string, unknown>>`SELECT * FROM maintenance_records WHERE id = ${id} LIMIT 1`;
    if (existing.length === 0) return jsonError("Maintenance record not found", 404);
    const status = String(body.status || "Completed");
    const completedDate = status === "Completed" ? new Date().toISOString().slice(0, 10) : null;
    const rows = await db.sql`
      UPDATE maintenance_records
      SET status = ${status},
          completed_date = COALESCE(${completedDate}, completed_date),
          updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;
    if (status === "Completed") {
      await db.sql`
        UPDATE assets
        SET condition = 'Operational', last_maintenance_at = CURRENT_DATE, updated_at = NOW()
        WHERE id = ${Number(existing[0].asset_id)}
      `;
    }
    return jsonOk({ maintenance: rows[0] });
  }
  return jsonError("Method not allowed", 405);
}

// --- INVENTORY & RESUPPLY ---
export async function handleInventory(req: Request, user: AuthUser, id?: number): Promise<Response> {
  const db = getDb();
  if (req.method === "GET") {
    if (!hasPermission(user.permissions, "inventory:view")) return jsonError("Forbidden", 403);
    const items = await db.sql`
      SELECT i.*, s.name AS station_name FROM inventory i JOIN stations s ON s.id = i.station_id ORDER BY i.station_id, i.item_name
    `;
    return jsonOk({ inventory: items });
  }
  if (!hasPermission(user.permissions, "inventory:write")) return jsonError("Forbidden", 403);
  const body = await parseJsonBody<Record<string, unknown>>(req);
  if (!body) return jsonError("Invalid JSON", 400);

  if (req.method === "POST") {
    const missing = requireFields(body, ["item_name", "category", "station_id", "unit"]);
    if (missing) return jsonError(missing, 400);
    const sku = String(body.sku || `INV-${Math.floor(10000 + Math.random() * 90000)}`).toUpperCase();
    const qty = toNumber(body.quantity, 0);
    const rows = await db.sql`
      INSERT INTO inventory (sku, item_name, category, station_id, unit, quantity, min_stock_level, reorder_level, expiry_date, batch_number, storage_location, is_demo)
      VALUES (
        ${sku},
        ${String(body.item_name)},
        ${String(body.category)},
        ${Number(body.station_id)},
        ${String(body.unit)},
        ${qty},
        ${toNumber(body.min_stock_level, 10)},
        ${toNumber(body.reorder_level, 25)},
        ${body.expiry_date ? String(body.expiry_date) : null},
        ${String(body.batch_number || "")},
        ${String(body.storage_location || "Main Store")},
        FALSE
      )
      RETURNING *
    `;
    await db.sql`
      INSERT INTO inventory_transactions (inventory_id, station_id, tx_type, quantity_delta, balance_after, performed_by, reference_code, notes)
      VALUES (${rows[0].id as number}, ${Number(body.station_id)}, 'Restock', ${qty}, ${qty}, ${user.username}, ${sku}, 'Initial stock entry')
    `;
    return jsonOk({ item: rows[0] }, 201);
  }

  if (req.method === "PATCH" && id) {
    const existing = await db.sql<Record<string, unknown>>`SELECT * FROM inventory WHERE id = ${id} LIMIT 1`;
    if (existing.length === 0) return jsonError("Inventory item not found", 404);
    const cur = existing[0];
    const txType = String(body.tx_type || "Adjustment");
    const delta = toNumber(body.quantity_delta, 0);
    const curQty = Number(cur.quantity);
    const newQty = txType === "Consumption" ? Math.max(0, curQty - Math.abs(delta)) : Math.max(0, curQty + delta);

    const rows = await db.sql`
      UPDATE inventory
      SET quantity = ${newQty},
          min_stock_level = ${body.min_stock_level !== undefined ? toNumber(body.min_stock_level, Number(cur.min_stock_level)) : Number(cur.min_stock_level)},
          reorder_level = ${body.reorder_level !== undefined ? toNumber(body.reorder_level, Number(cur.reorder_level)) : Number(cur.reorder_level)},
          version = version + 1,
          updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;
    await db.sql`
      INSERT INTO inventory_transactions (inventory_id, station_id, tx_type, quantity_delta, balance_after, performed_by, reference_code, notes)
      VALUES (${id}, ${Number(cur.station_id)}, ${txType}, ${txType === "Consumption" ? -Math.abs(delta) : delta}, ${newQty}, ${user.username}, ${String(cur.sku)}, ${String(body.notes || "")})
    `;
    if (newQty <= Number(rows[0].min_stock_level)) {
      await db.sql`
        INSERT INTO notifications (title, message, severity, module, entity_type, entity_id)
        VALUES (
          ${`Low Stock Alert: ${cur.item_name}`},
          ${`Balance dropped to ${newQty} ${cur.unit} (Min: ${rows[0].min_stock_level}).`},
          'warning',
          'Inventory',
          'inventory',
          ${id}
        )
      `;
    }
    await logAudit({ user, action: "INVENTORY_ADJUSTED", entityType: "inventory", entityId: String(cur.sku), details: { txType, delta, newQty } });
    return jsonOk({ item: rows[0] });
  }
  return jsonError("Method not allowed", 405);
}

export async function handleResupply(req: Request, user: AuthUser, id?: number): Promise<Response> {
  const db = getDb();
  if (req.method === "GET") {
    if (!hasPermission(user.permissions, "inventory:view")) return jsonError("Forbidden", 403);
    const rows = await db.sql`SELECT r.*, s.name AS station_name FROM resupply_requests r JOIN stations s ON s.id = r.station_id ORDER BY r.created_at DESC`;
    return jsonOk({ resupply: rows });
  }
  const body = await parseJsonBody<Record<string, unknown>>(req);
  if (!body) return jsonError("Invalid JSON", 400);

  if (req.method === "POST") {
    if (!hasPermission(user.permissions, "inventory:write")) return jsonError("Forbidden", 403);
    const missing = requireFields(body, ["station_id", "item_name", "category", "requested_qty", "unit"]);
    if (missing) return jsonError(missing, 400);
    const code = `RSQ-${Date.now().toString().slice(-6)}`;
    const rows = await db.sql`
      INSERT INTO resupply_requests (request_code, station_id, inventory_id, item_name, category, requested_qty, unit, urgency, status, requested_by, notes, is_demo)
      VALUES (
        ${code},
        ${Number(body.station_id)},
        ${body.inventory_id ? Number(body.inventory_id) : null},
        ${String(body.item_name)},
        ${String(body.category)},
        ${toNumber(body.requested_qty, 1)},
        ${String(body.unit)},
        ${String(body.urgency || "High")},
        'Pending',
        ${user.username},
        ${String(body.notes || "")},
        FALSE
      )
      RETURNING *
    `;
    await logAudit({ user, action: "RESUPPLY_REQUESTED", entityType: "resupply", entityId: code, details: body });
    return jsonOk({ resupply: rows[0] }, 201);
  }

  if (req.method === "PATCH" && id) {
    if (!hasPermission(user.permissions, "resupply:approve") && !hasPermission(user.permissions, "inventory:write")) {
      return jsonError("Forbidden", 403);
    }
    const existing = await db.sql<Record<string, unknown>>`SELECT * FROM resupply_requests WHERE id = ${id} LIMIT 1`;
    if (existing.length === 0) return jsonError("Resupply request not found", 404);
    const cur = existing[0];
    const nextStatus = String(body.status || cur.status);
    const approvedBy = nextStatus === "Approved" || nextStatus === "Dispatched" ? user.username : cur.approved_by;
    const rows = await db.sql`
      UPDATE resupply_requests
      SET status = ${nextStatus},
          approved_by = ${approvedBy ? String(approvedBy) : null},
          version = version + 1,
          updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;
    if (nextStatus === "Fulfilled" && cur.inventory_id) {
      await db.sql`
        UPDATE inventory SET quantity = quantity + ${Number(cur.requested_qty)}, updated_at = NOW() WHERE id = ${Number(cur.inventory_id)}
      `;
    }
    return jsonOk({ resupply: rows[0] });
  }
  return jsonError("Method not allowed", 405);
}

// --- PERSONNEL & MOVEMENTS ---
export async function handlePersonnel(req: Request, user: AuthUser, id?: number): Promise<Response> {
  const db = getDb();
  const canSensitive = hasPermission(user.permissions, "personnel:sensitive");
  if (req.method === "GET") {
    if (!hasPermission(user.permissions, "personnel:view")) return jsonError("Forbidden", 403);
    const rows = await db.sql`
      SELECT m.*, e.title AS expedition_title, s.name AS station_name
      FROM expedition_members m
      LEFT JOIN expeditions e ON e.id = m.expedition_id
      LEFT JOIN stations s ON s.id = m.assigned_station_id
      ORDER BY m.id ASC
    `;
    return jsonOk({ members: rows.map((r) => maskPersonnelRow(r as Record<string, unknown>, canSensitive)) });
  }
  if (!hasPermission(user.permissions, "personnel:write")) return jsonError("Forbidden", 403);
  const body = await parseJsonBody<Record<string, unknown>>(req);
  if (!body) return jsonError("Invalid JSON", 400);

  if (req.method === "POST") {
    const missing = requireFields(body, ["personnel_name", "role_in_expedition", "specialization"]);
    if (missing) return jsonError(missing, 400);
    const code = String(body.personnel_code || `PER-${Math.floor(4700 + Math.random() * 900)}`);
    const rows = await db.sql`
      INSERT INTO expedition_members (
        expedition_id, personnel_code, personnel_name, role_in_expedition, specialization,
        assigned_station_id, status, emergency_contact_name, emergency_contact_phone, medical_clearance, is_demo
      )
      VALUES (
        ${body.expedition_id ? Number(body.expedition_id) : null},
        ${code},
        ${String(body.personnel_name)},
        ${String(body.role_in_expedition)},
        ${String(body.specialization)},
        ${body.assigned_station_id ? Number(body.assigned_station_id) : null},
        ${String(body.status || "Assigned")},
        ${String(body.emergency_contact_name || "")},
        ${String(body.emergency_contact_phone || "")},
        ${String(body.medical_clearance || "Cleared - Polar Cat I")},
        FALSE
      )
      RETURNING *
    `;
    await logAudit({ user, action: "PERSONNEL_ADDED", entityType: "personnel", entityId: code, details: { name: body.personnel_name } });
    return jsonOk({ member: maskPersonnelRow(rows[0] as Record<string, unknown>, canSensitive) }, 201);
  }

  if (req.method === "PATCH" && id) {
    const nextStatus = body.status !== undefined ? String(body.status) : undefined;
    const allowedStatuses = new Set(["Assigned", "Checked In", "In Field", "Checked Out", "Returned"]);
    if (nextStatus && !allowedStatuses.has(nextStatus)) {
      return jsonError("Invalid personnel status value", 400);
    }

    const client = await db.pool.connect();
    try {
      await client.query("BEGIN");
      const curRes = await client.query("SELECT * FROM expedition_members WHERE id = $1 FOR UPDATE", [id]);
      if (curRes.rows.length === 0) {
        await client.query("ROLLBACK");
        return jsonError("Personnel record not found", 404);
      }
      const cur = curRes.rows[0];

      // Optimistic concurrency check
      if (body.version !== undefined && Number(body.version) !== Number(cur.version)) {
        await client.query("ROLLBACK");
        return jsonError(
          "Personnel record was updated by another operator. Please refresh and try again.",
          409
        );
      }

      const targetStatus = nextStatus || String(cur.status);

      // Validate Check-In / Check-Out transitions
      if (targetStatus === "Checked In" && cur.status === "Checked In") {
        await client.query("ROLLBACK");
        return jsonError(`${cur.personnel_name} is already Checked In.`, 400);
      }
      if (
        targetStatus === "Checked Out" &&
        cur.status !== "Checked In" &&
        cur.status !== "In Field"
      ) {
        await client.query("ROLLBACK");
        return jsonError(
          `${cur.personnel_name} cannot be checked out because current status is '${cur.status}'. Only Checked In or In Field personnel can be checked out.`,
          400
        );
      }

      const prevStationId: number | null = cur.assigned_station_id ? Number(cur.assigned_station_id) : null;
      const nextStationId: number | null =
        body.assigned_station_id !== undefined
          ? body.assigned_station_id
            ? Number(body.assigned_station_id)
            : null
          : prevStationId;

      const checkinIso =
        targetStatus === "Checked In"
          ? new Date().toISOString()
          : toIsoOrNull(cur.checkin_at);
      const checkoutIso =
        targetStatus === "Checked Out" || targetStatus === "Returned"
          ? new Date().toISOString()
          : toIsoOrNull(cur.checkout_at);

      const updRes = await client.query(
        `UPDATE expedition_members
         SET status = $1,
             assigned_station_id = $2,
             checkin_at = $3::timestamptz,
             checkout_at = $4::timestamptz,
             last_updated_by = $5,
             version = version + 1,
             updated_at = NOW()
         WHERE id = $6
         RETURNING *`,
        [targetStatus, nextStationId, checkinIso, checkoutIso, user.username, id]
      );

      // Recompute station occupancy for affected station(s)
      const stationIdsToSync = Array.from(
        new Set([prevStationId, nextStationId].filter((s): s is number => s !== null))
      );
      for (const sId of stationIdsToSync) {
        await client.query(
          `UPDATE stations s
           SET current_occupancy = (
             SELECT COUNT(*)::int FROM expedition_members
             WHERE assigned_station_id = $1 AND status IN ('Checked In', 'In Field')
           ),
           updated_at = NOW()
           WHERE s.id = $1`,
          [sId]
        );
      }

      // Look up station & expedition names for complete response
      const enrichedRes = await client.query(
        `SELECT m.*, e.title AS expedition_title, s.name AS station_name
         FROM expedition_members m
         LEFT JOIN expeditions e ON e.id = m.expedition_id
         LEFT JOIN stations s ON s.id = m.assigned_station_id
         WHERE m.id = $1`,
        [id]
      );
      const enrichedMember = enrichedRes.rows[0] || updRes.rows[0];
      const stationLabel = String(enrichedMember.station_name || "Assigned Polar Station");

      // Record personnel movement event for Check In / Check Out
      let movementRow: Record<string, unknown> | null = null;
      if (targetStatus === "Checked In" || targetStatus === "Checked Out") {
        const isOut = targetStatus === "Checked Out";
        const movCode = `MOV-${isOut ? "CO" : "CI"}-${Date.now().toString().slice(-5)}`;
        const nowIso = new Date().toISOString();
        const movRes = await client.query(
          `INSERT INTO personnel_movements (
             movement_code, expedition_member_id, personnel_name, from_location, to_location,
             station_id, purpose, departure_time, expected_return, actual_return, status,
             last_reported_location, location_source, last_checkin_at, notes, is_demo
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::timestamptz, $9::timestamptz, $10::timestamptz, $11, $12, 'Base Radio Log', NOW(), $13, FALSE)
           RETURNING *`,
          [
            movCode,
            id,
            String(cur.personnel_name),
            isOut ? stationLabel : "Transit / Field Inbound",
            isOut ? String(body.destination || "Off-Station / Transit") : stationLabel,
            nextStationId,
            isOut ? "Station Check-Out" : "Station Check-In",
            nowIso,
            nowIso,
            isOut ? null : nowIso,
            isOut ? "Departed" : "Returned",
            isOut ? String(body.destination || "Departed Station") : stationLabel,
            `${isOut ? "Checked out" : "Checked in"} by ${user.username}`,
          ]
        );
        movementRow = { ...movRes.rows[0], station_name: enrichedMember.station_name || null };
      }

      const stationsRes = await client.query("SELECT * FROM stations ORDER BY id ASC");

      await client.query("COMMIT");

      await logAudit({
        user,
        action:
          targetStatus === "Checked Out"
            ? "PERSONNEL_CHECK_OUT"
            : targetStatus === "Checked In"
              ? "PERSONNEL_CHECK_IN"
              : "PERSONNEL_UPDATED",
        entityType: "personnel",
        entityId: String(cur.personnel_code),
        details: {
          previousStatus: cur.status,
          status: targetStatus,
          stationId: nextStationId,
          recordedBy: user.username,
        },
      });

      return jsonOk({
        member: maskPersonnelRow(enrichedMember as Record<string, unknown>, canSensitive),
        stations: stationsRes.rows,
        movement: movementRow,
      });
    } catch (err) {
      await client.query("ROLLBACK");
      console.error("Personnel update transaction failed:", err);
      return jsonError("Unable to update personnel check-in/out status. Please try again.", 500);
    } finally {
      client.release();
    }
  }
  return jsonError("Method not allowed", 405);
}

export async function handleMovements(req: Request, user: AuthUser, id?: number): Promise<Response> {
  const db = getDb();
  if (req.method === "GET") {
    if (!hasPermission(user.permissions, "movements:view")) return jsonError("Forbidden", 403);
    const rows = await db.sql`SELECT pm.*, s.name AS station_name FROM personnel_movements pm LEFT JOIN stations s ON s.id = pm.station_id ORDER BY pm.departure_time DESC`;
    return jsonOk({ movements: rows });
  }
  if (!hasPermission(user.permissions, "movements:write")) return jsonError("Forbidden", 403);
  const body = await parseJsonBody<Record<string, unknown>>(req);
  if (!body) return jsonError("Invalid JSON", 400);

  if (req.method === "POST") {
    const missing = requireFields(body, ["personnel_name", "from_location", "to_location", "purpose", "departure_time", "expected_return"]);
    if (missing) return jsonError(missing, 400);
    const code = `MOV-${Date.now().toString().slice(-5)}`;
    const rows = await db.sql`
      INSERT INTO personnel_movements (
        movement_code, expedition_member_id, personnel_name, from_location, to_location, station_id,
        purpose, departure_time, expected_return, status, last_reported_location, location_source,
        latitude, longitude, last_checkin_at, notes, is_demo
      )
      VALUES (
        ${code},
        ${body.expedition_member_id ? Number(body.expedition_member_id) : null},
        ${String(body.personnel_name)},
        ${String(body.from_location)},
        ${String(body.to_location)},
        ${body.station_id ? Number(body.station_id) : null},
        ${String(body.purpose)},
        ${String(body.departure_time)},
        ${String(body.expected_return)},
        ${String(body.status || "Departed")},
        ${String(body.last_reported_location || body.from_location)},
        ${String(body.location_source || "Manual Check-in")},
        ${body.latitude !== undefined && body.latitude !== null && body.latitude !== "" ? Number(body.latitude) : null},
        ${body.longitude !== undefined && body.longitude !== null && body.longitude !== "" ? Number(body.longitude) : null},
        NOW(),
        ${String(body.notes || "")},
        FALSE
      )
      RETURNING *
    `;
    await logAudit({ user, action: "MOVEMENT_LOGGED", entityType: "movement", entityId: code, details: body });
    return jsonOk({ movement: rows[0] }, 201);
  }

  if (req.method === "PATCH" && id) {
    const existing = await db.sql<Record<string, unknown>>`SELECT * FROM personnel_movements WHERE id = ${id} LIMIT 1`;
    if (existing.length === 0) return jsonError("Movement record not found", 404);
    const cur = existing[0];
    const nextStatus = String(body.status || cur.status);
    const actualReturn = nextStatus === "Returned" ? new Date().toISOString() : cur.actual_return;
    const rows = await db.sql`
      UPDATE personnel_movements
      SET
        status = ${nextStatus},
        last_reported_location = ${body.last_reported_location !== undefined ? String(body.last_reported_location) : String(cur.last_reported_location || "")},
        location_source = ${body.location_source !== undefined ? String(body.location_source) : String(cur.location_source || "Manual Check-in")},
        latitude = ${body.latitude !== undefined ? (body.latitude !== null ? Number(body.latitude) : null) : (cur.latitude as number | null)},
        longitude = ${body.longitude !== undefined ? (body.longitude !== null ? Number(body.longitude) : null) : (cur.longitude as number | null)},
        actual_return = ${toIsoOrNull(actualReturn)},
        last_checkin_at = NOW(),
        notes = ${body.notes !== undefined ? String(body.notes) : String(cur.notes || "")},
        version = version + 1,
        updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;
    return jsonOk({ movement: rows[0] });
  }
  return jsonError("Method not allowed", 405);
}

// --- EMERGENCY INCIDENTS ---
export async function handleIncidents(req: Request, user: AuthUser, id?: number): Promise<Response> {
  const db = getDb();
  if (req.method === "GET") {
    if (!hasPermission(user.permissions, "emergency:view")) return jsonError("Forbidden", 403);
    const rows = await db.sql`SELECT inc.*, s.name AS station_name FROM emergency_incidents inc LEFT JOIN stations s ON s.id = inc.station_id ORDER BY inc.created_at DESC`;
    return jsonOk({ incidents: rows });
  }
  const body = await parseJsonBody<Record<string, unknown>>(req);
  if (!body) return jsonError("Invalid JSON", 400);

  if (req.method === "POST") {
    if (!hasPermission(user.permissions, "emergency:write")) return jsonError("Forbidden", 403);
    const missing = requireFields(body, ["title", "severity", "incident_type", "location_detail"]);
    if (missing) return jsonError(missing, 400);
    const code = `INC-${Date.now().toString().slice(-6)}`;
    const rows = await db.sql`
      INSERT INTO emergency_incidents (
        incident_code, title, severity, incident_type, station_id, location_detail,
        latitude, longitude, personnel_involved, reported_by, assigned_responder, status, is_demo
      )
      VALUES (
        ${code},
        ${String(body.title)},
        ${String(body.severity)},
        ${String(body.incident_type)},
        ${body.station_id ? Number(body.station_id) : null},
        ${String(body.location_detail)},
        ${body.latitude !== undefined && body.latitude !== null && body.latitude !== "" ? Number(body.latitude) : null},
        ${body.longitude !== undefined && body.longitude !== null && body.longitude !== "" ? Number(body.longitude) : null},
        ${String(body.personnel_involved || "")},
        ${user.username},
        ${String(body.assigned_responder || "Station Safety Team")},
        'Open',
        FALSE
      )
      RETURNING *
    `;
    await db.sql`
      INSERT INTO notifications (title, message, severity, module, entity_type, entity_id)
      VALUES (
        ${`EMERGENCY ${String(body.severity).toUpperCase()}: ${code}`},
        ${`${body.title} at ${body.location_detail} (Reported by ${user.username})`},
        ${body.severity === "Critical" || body.severity === "High" ? "critical" : "warning"},
        'Emergency Response',
        'emergency_incidents',
        ${rows[0].id as number}
      )
    `;
    await logAudit({ user, action: "EMERGENCY_INCIDENT_CREATED", entityType: "emergency_incident", entityId: code, details: body });
    return jsonOk({ incident: rows[0] }, 201);
  }

  if (req.method === "PATCH" && id) {
    if (!hasPermission(user.permissions, "emergency:respond") && !hasPermission(user.permissions, "emergency:write")) {
      return jsonError("Forbidden: Safety Officer or Super Admin required", 403);
    }
    const existing = await db.sql<Record<string, unknown>>`SELECT * FROM emergency_incidents WHERE id = ${id} LIMIT 1`;
    if (existing.length === 0) return jsonError("Incident not found", 404);
    const cur = existing[0];
    const nextStatus = String(body.status || cur.status);
    const ackAt = (nextStatus === "Acknowledged" || nextStatus === "Responding") && !cur.acknowledged_at ? new Date().toISOString() : cur.acknowledged_at;
    const ackBy = (nextStatus === "Acknowledged" || nextStatus === "Responding") && !cur.acknowledged_by ? user.username : cur.acknowledged_by;
    const resolvedAt = nextStatus === "Resolved" ? new Date().toISOString() : cur.resolved_at;

    const rows = await db.sql`
      UPDATE emergency_incidents
      SET
        status = ${nextStatus},
        assigned_responder = ${body.assigned_responder !== undefined ? String(body.assigned_responder) : String(cur.assigned_responder || "")},
        acknowledged_at = ${toIsoOrNull(ackAt)},
        acknowledged_by = ${ackBy ? String(ackBy) : null},
        resolved_at = ${toIsoOrNull(resolvedAt)},
        resolution_notes = ${body.resolution_notes !== undefined ? String(body.resolution_notes) : String(cur.resolution_notes || "")},
        version = version + 1,
        updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;
    await logAudit({ user, action: `INCIDENT_${nextStatus.toUpperCase()}`, entityType: "emergency_incident", entityId: String(cur.incident_code), details: body });
    return jsonOk({ incident: rows[0] });
  }
  return jsonError("Method not allowed", 405);
}

// --- SHIPMENTS / LOGISTICS ---
export async function handleShipments(req: Request, user: AuthUser, id?: number): Promise<Response> {
  const db = getDb();
  if (req.method === "GET") {
    if (!hasPermission(user.permissions, "logistics:view")) return jsonError("Forbidden", 403);
    const rows = await db.sql`
      SELECT sh.*, e.code AS expedition_code, o.name AS origin_name, d.name AS destination_name
      FROM shipments sh
      LEFT JOIN expeditions e ON e.id = sh.expedition_id
      LEFT JOIN stations o ON o.id = sh.origin_station_id
      LEFT JOIN stations d ON d.id = sh.destination_station_id
      ORDER BY sh.scheduled_departure DESC
    `;
    return jsonOk({ shipments: rows });
  }
  if (!hasPermission(user.permissions, "logistics:write")) return jsonError("Forbidden", 403);
  const body = await parseJsonBody<Record<string, unknown>>(req);
  if (!body) return jsonError("Invalid JSON", 400);

  if (req.method === "POST") {
    const missing = requireFields(body, ["vessel_or_vehicle", "transport_mode", "scheduled_departure", "estimated_arrival"]);
    if (missing) return jsonError(missing, 400);
    const code = String(body.shipment_code || `SHP-${Date.now().toString().slice(-6)}`);
    const rows = await db.sql`
      INSERT INTO shipments (
        shipment_code, expedition_id, vessel_or_vehicle, transport_mode, origin_station_id, destination_station_id,
        scheduled_departure, estimated_arrival, status, route_waypoints_json, commander_name, is_demo
      )
      VALUES (
        ${code},
        ${body.expedition_id ? Number(body.expedition_id) : null},
        ${String(body.vessel_or_vehicle)},
        ${String(body.transport_mode)},
        ${body.origin_station_id ? Number(body.origin_station_id) : null},
        ${body.destination_station_id ? Number(body.destination_station_id) : null},
        ${String(body.scheduled_departure)},
        ${String(body.estimated_arrival)},
        ${String(body.status || "Planned")},
        ${JSON.stringify(Array.isArray(body.route_waypoints_json) ? body.route_waypoints_json : [])}::jsonb,
        ${String(body.commander_name || user.fullName)},
        FALSE
      )
      RETURNING *
    `;
    await logAudit({ user, action: "SHIPMENT_CREATED", entityType: "shipment", entityId: code, details: body });
    return jsonOk({ shipment: rows[0] }, 201);
  }

  if (req.method === "PATCH" && id) {
    const existing = await db.sql<Record<string, unknown>>`SELECT * FROM shipments WHERE id = ${id} LIMIT 1`;
    if (existing.length === 0) return jsonError("Shipment not found", 404);
    const cur = existing[0];
    const nextStatus = String(body.status || cur.status);
    const actualDep = nextStatus === "Dispatched" && !cur.actual_departure ? new Date().toISOString() : cur.actual_departure;
    const actualArr = nextStatus === "Delivered" && !cur.actual_arrival ? new Date().toISOString() : cur.actual_arrival;
    const confirmedBy = nextStatus === "Delivered" ? String(body.delivery_confirmed_by || user.fullName) : cur.delivery_confirmed_by;

    const rows = await db.sql`
      UPDATE shipments
      SET
        status = ${nextStatus},
        delay_reason = ${body.delay_reason !== undefined ? (body.delay_reason ? String(body.delay_reason) : null) : (cur.delay_reason as string | null)},
        actual_departure = ${toIsoOrNull(actualDep)},
        actual_arrival = ${toIsoOrNull(actualArr)},
        delivery_confirmed_by = ${confirmedBy ? String(confirmedBy) : null},
        version = version + 1,
        updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;
    if (nextStatus === "Delayed") {
      await db.sql`
        INSERT INTO notifications (title, message, severity, module, entity_type, entity_id)
        VALUES (
          ${`Delayed Shipment ${cur.shipment_code}`},
          ${String(body.delay_reason || "Polar weather / pack ice delay reported.")},
          'warning',
          'Logistics',
          'shipments',
          ${id}
        )
      `;
    }
    return jsonOk({ shipment: rows[0] });
  }
  return jsonError("Method not allowed", 405);
}
