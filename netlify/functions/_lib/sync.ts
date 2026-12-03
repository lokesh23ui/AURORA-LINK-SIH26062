import type { AuthUser } from "../../../src/types/aurora";
import { getDb } from "./db";
import { logAudit } from "./auth";
import { jsonError, jsonOk, parseJsonBody, toNumber } from "./http";
import { hasPermission } from "./permissions";

interface IncomingMutation {
  clientId?: string;
  clientMutationId: string;
  entityType: string;
  entityId?: number | string;
  operation: "CREATE" | "UPDATE";
  baseVersion?: number;
  forceOverwrite?: boolean;
  payload: Record<string, unknown>;
}

const ENTITY_PERMISSION: Record<string, string> = {
  cargo: "cargo:write",
  inventory: "inventory:write",
  resupply: "inventory:write",
  movement: "movements:write",
  incident: "emergency:write",
  asset: "assets:write",
  expedition: "expeditions:write",
  shipment: "logistics:write",
};

export async function handleSyncBatch(req: Request, user: AuthUser): Promise<Response> {
  if (!hasPermission(user.permissions, "sync:write")) {
    return jsonError("Forbidden: Read-only role cannot push offline mutations", 403);
  }

  const body = await parseJsonBody<{ clientId?: string; mutations?: IncomingMutation[] }>(req);
  if (!body || !Array.isArray(body.mutations)) {
    return jsonError("Expected { mutations: [...] }", 400);
  }

  const db = getDb();
  const clientId = String(body.clientId || "pwa-field-client");
  const results: Array<{
    clientMutationId: string;
    status: "Applied" | "Conflict" | "Failed" | "Duplicate";
    entityId?: string | number;
    serverSnapshot?: Record<string, unknown>;
    error?: string;
  }> = [];

  for (const mut of body.mutations) {
    if (!mut.clientMutationId || !mut.entityType || !mut.operation) {
      results.push({
        clientMutationId: mut.clientMutationId || "unknown",
        status: "Failed",
        error: "Malformed mutation entry",
      });
      continue;
    }

    const reqPerm = ENTITY_PERMISSION[mut.entityType];
    if (!reqPerm || !hasPermission(user.permissions, reqPerm)) {
      results.push({
        clientMutationId: mut.clientMutationId,
        status: "Failed",
        error: `Role ${user.role} lacks permission ${reqPerm || mut.entityType}`,
      });
      continue;
    }

    // Idempotency check
    const dup = await db.sql<{ id: number; status: string; entity_id: string | null }>`
      SELECT id, status, entity_id FROM sync_records WHERE client_mutation_id = ${mut.clientMutationId} LIMIT 1
    `;
    if (dup.length > 0 && dup[0].status === "Applied") {
      results.push({
        clientMutationId: mut.clientMutationId,
        status: "Duplicate",
        entityId: dup[0].entity_id ?? undefined,
      });
      continue;
    }

    try {
      const outcome = await applySingleMutation(mut, user);
      if (outcome.conflict) {
        await db.sql`
          INSERT INTO sync_records (client_id, client_mutation_id, entity_type, entity_id, operation, status, payload_json, synced_by)
          VALUES (${clientId}, ${mut.clientMutationId}, ${mut.entityType}, ${mut.entityId ? String(mut.entityId) : null}, ${mut.operation}, 'Conflict', ${JSON.stringify(mut.payload)}::jsonb, ${user.username})
          ON CONFLICT (client_mutation_id) DO UPDATE SET status = 'Conflict', synced_at = NOW()
        `;
        results.push({
          clientMutationId: mut.clientMutationId,
          status: "Conflict",
          entityId: mut.entityId,
          serverSnapshot: outcome.serverSnapshot,
          error: `Version conflict: client baseVersion=${mut.baseVersion}, server version=${outcome.serverSnapshot?.version}`,
        });
      } else {
        await db.sql`
          INSERT INTO sync_records (client_id, client_mutation_id, entity_type, entity_id, operation, status, conflict_resolution, payload_json, synced_by)
          VALUES (${clientId}, ${mut.clientMutationId}, ${mut.entityType}, ${outcome.entityId ? String(outcome.entityId) : null}, ${mut.operation}, 'Applied', ${mut.forceOverwrite ? "Client Force Overwrite" : null}, ${JSON.stringify(mut.payload)}::jsonb, ${user.username})
          ON CONFLICT (client_mutation_id) DO UPDATE SET status = 'Applied', conflict_resolution = ${mut.forceOverwrite ? "Client Force Overwrite" : null}, synced_at = NOW()
        `;
        results.push({
          clientMutationId: mut.clientMutationId,
          status: "Applied",
          entityId: outcome.entityId,
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      await db.sql`
        INSERT INTO sync_records (client_id, client_mutation_id, entity_type, entity_id, operation, status, payload_json, synced_by)
        VALUES (${clientId}, ${mut.clientMutationId}, ${mut.entityType}, ${mut.entityId ? String(mut.entityId) : null}, ${mut.operation}, 'Failed', ${JSON.stringify({ error: msg, ...mut.payload })}::jsonb, ${user.username})
        ON CONFLICT (client_mutation_id) DO UPDATE SET status = 'Failed', synced_at = NOW()
      `;
      results.push({
        clientMutationId: mut.clientMutationId,
        status: "Failed",
        error: msg,
      });
    }
  }

  await logAudit({
    user,
    action: "OFFLINE_SYNC_BATCH",
    entityType: "sync",
    entityId: clientId,
    details: { total: body.mutations.length, results: results.map((r) => ({ id: r.clientMutationId, status: r.status })) },
  });

  return jsonOk({ syncedAt: new Date().toISOString(), results });
}

async function applySingleMutation(
  mut: IncomingMutation,
  user: AuthUser
): Promise<{ conflict?: boolean; serverSnapshot?: Record<string, unknown>; entityId?: string | number }> {
  const db = getDb();
  const p = mut.payload;

  if (mut.entityType === "cargo") {
    if (mut.operation === "CREATE") {
      const code = String(p.cargo_code || `CRG-OFF-${Math.floor(1000 + Math.random() * 9000)}`).toUpperCase();
      const history = [{ timestamp: new Date().toISOString(), status: String(p.status || "Registered"), location: String(p.location || "Offline Field Entry"), actor: user.username, notes: String(p.notes || "Created offline & synced") }];
      const rows = await db.sql`
        INSERT INTO cargo (cargo_code, title, category, expedition_id, origin_station_id, destination_station_id, weight_kg, volume_m3, priority, status, temperature_req, hazmat_class, registered_by, notes, history_json, is_demo)
        VALUES (
          ${code}, ${String(p.title || "Offline Cargo")}, ${String(p.category || "Scientific Instruments")},
          ${p.expedition_id ? Number(p.expedition_id) : null}, ${p.origin_station_id ? Number(p.origin_station_id) : null},
          ${p.destination_station_id ? Number(p.destination_station_id) : null}, ${toNumber(p.weight_kg, 0)},
          ${toNumber(p.volume_m3, 0)}, ${String(p.priority || "Standard")}, ${String(p.status || "Registered")},
          ${String(p.temperature_req || "Ambient Polar")}, ${String(p.hazmat_class || "None")}, ${user.username},
          ${String(p.notes || "")}, ${JSON.stringify(history)}::jsonb, FALSE
        )
        ON CONFLICT (cargo_code) DO UPDATE SET notes = EXCLUDED.notes, updated_at = NOW()
        RETURNING id
      `;
      return { entityId: rows[0].id as number };
    }
    const id = Number(mut.entityId);
    const curRows = await db.sql<Record<string, unknown>>`SELECT * FROM cargo WHERE id = ${id} LIMIT 1`;
    if (curRows.length === 0) throw new Error("Cargo record not found on server");
    const cur = curRows[0];
    if (!mut.forceOverwrite && mut.baseVersion !== undefined && Number(cur.version) !== mut.baseVersion) {
      return { conflict: true, serverSnapshot: cur };
    }
    const nextStatus = String(p.status || cur.status);
    const history = Array.isArray(cur.history_json) ? [...cur.history_json] : [];
    history.push({
      timestamp: new Date().toISOString(),
      status: nextStatus,
      location: String(p.scan_location || "Offline Field Checkpoint"),
      actor: user.username,
      notes: String(p.notes || `Offline status sync -> ${nextStatus}`),
    });
    await db.sql`
      UPDATE cargo SET status = ${nextStatus}, notes = ${p.notes !== undefined ? String(p.notes) : String(cur.notes || "")},
      history_json = ${JSON.stringify(history)}::jsonb, version = version + 1, updated_at = NOW()
      WHERE id = ${id}
    `;
    return { entityId: id };
  }

  if (mut.entityType === "inventory") {
    const id = Number(mut.entityId);
    const curRows = await db.sql<Record<string, unknown>>`SELECT * FROM inventory WHERE id = ${id} LIMIT 1`;
    if (curRows.length === 0) throw new Error("Inventory item not found");
    const cur = curRows[0];
    if (!mut.forceOverwrite && mut.baseVersion !== undefined && Number(cur.version) !== mut.baseVersion) {
      return { conflict: true, serverSnapshot: cur };
    }
    const txType = String(p.tx_type || "Adjustment");
    const delta = toNumber(p.quantity_delta, 0);
    const newQty = txType === "Consumption" ? Math.max(0, Number(cur.quantity) - Math.abs(delta)) : Math.max(0, Number(cur.quantity) + delta);
    await db.sql`UPDATE inventory SET quantity = ${newQty}, version = version + 1, updated_at = NOW() WHERE id = ${id}`;
    await db.sql`
      INSERT INTO inventory_transactions (inventory_id, station_id, tx_type, quantity_delta, balance_after, performed_by, reference_code, notes)
      VALUES (${id}, ${Number(cur.station_id)}, ${txType}, ${txType === "Consumption" ? -Math.abs(delta) : delta}, ${newQty}, ${user.username}, ${String(cur.sku)}, ${String(p.notes || "Synced from offline queue")})
    `;
    return { entityId: id };
  }

  if (mut.entityType === "movement") {
    if (mut.operation === "CREATE") {
      const code = `MOV-OFF-${Date.now().toString().slice(-5)}`;
      const rows = await db.sql`
        INSERT INTO personnel_movements (movement_code, personnel_name, from_location, to_location, station_id, purpose, departure_time, expected_return, status, last_reported_location, location_source, last_checkin_at, notes, is_demo)
        VALUES (
          ${code}, ${String(p.personnel_name || user.fullName)}, ${String(p.from_location || "Station Base")},
          ${String(p.to_location || "Field Sector")}, ${p.station_id ? Number(p.station_id) : user.stationId},
          ${String(p.purpose || "Field Task")}, ${String(p.departure_time || new Date().toISOString())},
          ${String(p.expected_return || new Date(Date.now() + 14400000).toISOString())},
          ${String(p.status || "In Field")}, ${String(p.last_reported_location || p.from_location || "Field")},
          ${String(p.location_source || "Manual Check-in")}, NOW(), ${String(p.notes || "Logged offline")}, FALSE
        ) RETURNING id
      `;
      return { entityId: rows[0].id as number };
    }
    const id = Number(mut.entityId);
    const curRows = await db.sql<Record<string, unknown>>`SELECT * FROM personnel_movements WHERE id = ${id} LIMIT 1`;
    if (curRows.length === 0) throw new Error("Movement record not found");
    const cur = curRows[0];
    if (!mut.forceOverwrite && mut.baseVersion !== undefined && Number(cur.version) !== mut.baseVersion) {
      return { conflict: true, serverSnapshot: cur };
    }
    await db.sql`
      UPDATE personnel_movements
      SET status = ${String(p.status || cur.status)},
          last_reported_location = ${String(p.last_reported_location || cur.last_reported_location || "")},
          location_source = ${String(p.location_source || cur.location_source || "Manual Check-in")},
          last_checkin_at = NOW(),
          notes = ${String(p.notes || cur.notes || "")},
          version = version + 1, updated_at = NOW()
      WHERE id = ${id}
    `;
    return { entityId: id };
  }

  if (mut.entityType === "incident") {
    if (mut.operation === "CREATE") {
      const code = `INC-OFF-${Date.now().toString().slice(-5)}`;
      const rows = await db.sql`
        INSERT INTO emergency_incidents (incident_code, title, severity, incident_type, station_id, location_detail, personnel_involved, reported_by, assigned_responder, status, is_demo)
        VALUES (
          ${code}, ${String(p.title || "Offline Emergency Report")}, ${String(p.severity || "High")},
          ${String(p.incident_type || "Field Emergency")}, ${p.station_id ? Number(p.station_id) : user.stationId},
          ${String(p.location_detail || "Field Location")}, ${String(p.personnel_involved || "")},
          ${user.username}, 'Station Safety Team', 'Open', FALSE
        ) RETURNING id
      `;
      await db.sql`
        INSERT INTO notifications (title, message, severity, module, entity_type, entity_id)
        VALUES (${`OFFLINE SOS SYNCED: ${code}`}, ${String(p.title)}, 'critical', 'Emergency Response', 'emergency_incidents', ${rows[0].id as number})
      `;
      return { entityId: rows[0].id as number };
    }
    const id = Number(mut.entityId);
    const curRows = await db.sql<Record<string, unknown>>`SELECT * FROM emergency_incidents WHERE id = ${id} LIMIT 1`;
    if (curRows.length === 0) throw new Error("Incident not found");
    const cur = curRows[0];
    if (!mut.forceOverwrite && mut.baseVersion !== undefined && Number(cur.version) !== mut.baseVersion) {
      return { conflict: true, serverSnapshot: cur };
    }
    const nextStatus = String(p.status || cur.status);
    await db.sql`
      UPDATE emergency_incidents
      SET status = ${nextStatus},
          resolution_notes = ${String(p.resolution_notes || cur.resolution_notes || "")},
          version = version + 1, updated_at = NOW()
      WHERE id = ${id}
    `;
    return { entityId: id };
  }

  if (mut.entityType === "resupply" && mut.operation === "CREATE") {
    const code = `RSQ-OFF-${Date.now().toString().slice(-5)}`;
    const rows = await db.sql`
      INSERT INTO resupply_requests (request_code, station_id, inventory_id, item_name, category, requested_qty, unit, urgency, status, requested_by, notes, is_demo)
      VALUES (
        ${code}, ${Number(p.station_id || user.stationId || 1)}, ${p.inventory_id ? Number(p.inventory_id) : null},
        ${String(p.item_name || "Field Resupply")}, ${String(p.category || "Medical Supplies")},
        ${toNumber(p.requested_qty, 10)}, ${String(p.unit || "Units")}, ${String(p.urgency || "High")},
        'Pending', ${user.username}, ${String(p.notes || "Queued offline")}, FALSE
      ) RETURNING id
    `;
    return { entityId: rows[0].id as number };
  }

  throw new Error(`Unsupported sync entity/operation: ${mut.entityType} ${mut.operation}`);
}
