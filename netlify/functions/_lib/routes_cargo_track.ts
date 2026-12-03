import type { AuthUser } from "../../../src/types/aurora";
import { getDb } from "./db";
import { logAudit } from "./auth";
import { jsonError, jsonOk, parseJsonBody, requireFields } from "./http";
import { hasPermission } from "./permissions";

const DAMAGED_CONDITIONS = new Set([
  "Damaged",
  "Severely Damaged",
  "Wet / Moisture Detected",
  "Temperature Excursion",
  "Packaging Compromised",
  "Missing Components",
]);

export async function handlePublicTrack(token: string): Promise<Response> {
  if (!token || token.length < 4) {
    return jsonError("Invalid tracking identifier", 400);
  }
  const db = getDb();
  const rows = await db.sql<Record<string, unknown>>`
    SELECT c.id, c.cargo_code, c.tracking_token, c.title, c.category,
           c.weight_kg, c.volume_m3, c.priority, c.status, c.condition,
           c.is_fragile, c.product_image_url, c.temperature_req, c.hazmat_class,
           c.current_location, c.current_facility, c.last_known_location,
           c.next_destination, c.expected_arrival_date, c.last_scanned_at, c.updated_at,
           e.code AS expedition_code,
           o.name AS origin_name, o.latitude AS origin_lat, o.longitude AS origin_lng,
           d.name AS destination_name, d.latitude AS destination_lat, d.longitude AS destination_lng,
           sh.shipment_code, sh.vessel_or_vehicle, sh.transport_mode, sh.status AS shipment_status
    FROM cargo c
    LEFT JOIN expeditions e ON e.id = c.expedition_id
    LEFT JOIN stations o ON o.id = c.origin_station_id
    LEFT JOIN stations d ON d.id = c.destination_station_id
    LEFT JOIN shipments sh ON sh.id = c.shipment_id
    WHERE c.tracking_token = ${token}
    LIMIT 1
  `;

  if (rows.length === 0) {
    return jsonError("Unknown cargo tracking identifier", 404);
  }

  const pkg = rows[0];
  const cargoId = Number(pkg.id);

  // Record anonymous external scan
  await db.sql`
    INSERT INTO cargo_scan_records (cargo_id, tracking_token, scan_method, checkpoint_location, action_taken)
    VALUES (${cargoId}, ${token}, 'External Camera', ${String(pkg.current_location || "")}, 'Public QR Tracking View')
  `;

  const [events, damageReports, locations, checkpoints] = await Promise.all([
    db.sql`
      SELECT event_name, status_after, condition_after, location_name, facility_name,
             latitude, longitude, is_simulated_location, notes, event_timestamp
      FROM cargo_tracking_events
      WHERE cargo_id = ${cargoId} AND is_public = TRUE
      ORDER BY event_timestamp DESC, id DESC
    `,
    db.sql`
      SELECT report_code, damage_category, severity, reported_location, reported_at, resolution_status
      FROM cargo_damage_reports
      WHERE cargo_id = ${cargoId}
      ORDER BY reported_at DESC
    `,
    db.sql`
      SELECT location_name, facility_name, location_type, latitude, longitude, is_simulated, recorded_at
      FROM cargo_locations
      WHERE cargo_id = ${cargoId}
      ORDER BY recorded_at ASC
    `,
    db.sql`
      SELECT sc.sequence_order, sc.checkpoint_name, sc.facility_name, sc.latitude, sc.longitude, sc.status, sc.arrived_at, sc.departed_at
      FROM shipment_checkpoints sc
      JOIN cargo c ON c.shipment_id = sc.shipment_id
      WHERE c.id = ${cargoId}
      ORDER BY sc.sequence_order ASC
    `,
  ]);

  // Strip internal primary key id from public response
  const { id: _internalId, ...publicPkg } = pkg;

  return jsonOk({
    accessLevel: "public",
    package: publicPkg,
    timeline: events,
    damageAlerts: damageReports,
    locations,
    checkpoints,
  });
}

export async function handleAuthTrack(tokenOrCode: string, user: AuthUser, recordScan = false): Promise<Response> {
  if (!hasPermission(user.permissions, "cargo:view")) {
    return jsonError("Forbidden", 403);
  }
  const db = getDb();
  const rows = await db.sql<Record<string, unknown>>`
    SELECT c.*,
           e.code AS expedition_code, e.title AS expedition_title,
           o.name AS origin_name, o.latitude AS origin_lat, o.longitude AS origin_lng,
           d.name AS destination_name, d.latitude AS destination_lat, d.longitude AS destination_lng,
           sh.shipment_code, sh.vessel_or_vehicle, sh.transport_mode, sh.status AS shipment_status, sh.commander_name
    FROM cargo c
    LEFT JOIN expeditions e ON e.id = c.expedition_id
    LEFT JOIN stations o ON o.id = c.origin_station_id
    LEFT JOIN stations d ON d.id = c.destination_station_id
    LEFT JOIN shipments sh ON sh.id = c.shipment_id
    WHERE c.tracking_token = ${tokenOrCode} OR UPPER(c.cargo_code) = UPPER(${tokenOrCode})
    LIMIT 1
  `;

  if (rows.length === 0) {
    return jsonError("Cargo record not found for QR or Cargo ID", 404);
  }

  const pkg = rows[0];
  const cargoId = Number(pkg.id);

  if (recordScan) {
    await db.sql`
      INSERT INTO cargo_scan_records (cargo_id, tracking_token, scan_method, scanner_user, scanner_role, checkpoint_location, action_taken)
      VALUES (${cargoId}, ${String(pkg.tracking_token || pkg.cargo_code)}, 'App QR Scanner', ${user.username}, ${user.role}, ${String(pkg.current_location || "")}, 'Authenticated QR Scan')
    `;
  }

  const [timeline, conditionReports, damageReports, evidence, exceptions, scanRecords, locations, checkpoints] =
    await Promise.all([
      db.sql`SELECT * FROM cargo_tracking_events WHERE cargo_id = ${cargoId} ORDER BY event_timestamp DESC, id DESC`,
      db.sql`SELECT * FROM cargo_condition_reports WHERE cargo_id = ${cargoId} ORDER BY reported_at DESC`,
      db.sql`SELECT * FROM cargo_damage_reports WHERE cargo_id = ${cargoId} ORDER BY reported_at DESC`,
      db.sql`SELECT * FROM cargo_evidence WHERE cargo_id = ${cargoId} ORDER BY uploaded_at DESC`,
      db.sql`SELECT * FROM cargo_exceptions WHERE cargo_id = ${cargoId} ORDER BY created_at DESC`,
      db.sql`SELECT * FROM cargo_scan_records WHERE cargo_id = ${cargoId} ORDER BY scanned_at DESC LIMIT 30`,
      db.sql`SELECT * FROM cargo_locations WHERE cargo_id = ${cargoId} ORDER BY recorded_at ASC`,
      db.sql`
        SELECT sc.*
        FROM shipment_checkpoints sc
        JOIN cargo c ON c.shipment_id = sc.shipment_id
        WHERE c.id = ${cargoId}
        ORDER BY sc.sequence_order ASC
      `,
    ]);

  return jsonOk({
    accessLevel: "authenticated",
    package: pkg,
    timeline,
    conditionReports,
    damageReports,
    evidence,
    exceptions,
    scanRecords,
    locations,
    checkpoints,
  });
}

export async function handleCargoCheckpoint(req: Request, user: AuthUser, cargoId: number): Promise<Response> {
  if (!hasPermission(user.permissions, "cargo:write")) {
    return jsonError("Forbidden: cargo:write permission required", 403);
  }
  const body = await parseJsonBody<Record<string, unknown>>(req);
  if (!body) return jsonError("Invalid JSON payload", 400);

  const missing = requireFields(body, ["location_name"]);
  if (missing) return jsonError(missing, 400);

  const db = getDb();
  const client = await db.pool.connect();
  try {
    await client.query("BEGIN");
    const curRes = await client.query("SELECT * FROM cargo WHERE id = $1 FOR UPDATE", [cargoId]);
    if (curRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return jsonError("Cargo not found", 404);
    }
    const cur = curRes.rows[0];
    const nextStatus = String(body.status || cur.status);
    const nextCondition = String(body.condition || cur.condition);
    const locationName = String(body.location_name);
    const facilityName = String(body.facility_name || cur.current_facility || "");
    const eventName = String(body.event_name || `Checkpoint Update — ${nextStatus}`);
    const notes = String(body.notes || `Scanned at ${locationName}`);
    const lat = body.latitude !== undefined && body.latitude !== null && body.latitude !== "" ? Number(body.latitude) : null;
    const lng = body.longitude !== undefined && body.longitude !== null && body.longitude !== "" ? Number(body.longitude) : null;

    // Guard: never mark a damaged package Good without resolving open damage reports
    if (DAMAGED_CONDITIONS.has(String(cur.condition)) && nextCondition === "Good") {
      const openDmg = await client.query(
        "SELECT id FROM cargo_damage_reports WHERE cargo_id = $1 AND resolution_status != 'Resolved' LIMIT 1",
        [cargoId]
      );
      if (openDmg.rows.length > 0) {
        await client.query("ROLLBACK");
        return jsonError(
          "Cannot mark a damaged package as Good without completing an authorized damage inspection & resolution.",
          400
        );
      }
    }

    const history = Array.isArray(cur.history_json) ? [...cur.history_json] : [];
    history.push({
      timestamp: new Date().toISOString(),
      status: nextStatus,
      location: locationName,
      actor: user.username,
      notes,
    });

    const dispatchedAt = nextStatus === "Dispatched" && !cur.dispatched_at ? new Date().toISOString() : cur.dispatched_at;
    const arrivedAt =
      (nextStatus === "Arrived at Destination" || nextStatus === "Arrived at Station") && !cur.arrived_at
        ? new Date().toISOString()
        : cur.arrived_at;
    const receivedAt = nextStatus === "Received" && !cur.received_at ? new Date().toISOString() : cur.received_at;

    const updatedRes = await client.query(
      `UPDATE cargo
       SET status = $1,
           condition = $2,
           last_known_location = CASE WHEN current_location != $3 THEN current_location ELSE last_known_location END,
           current_location = $3,
           current_facility = $4,
           next_destination = COALESCE($5, next_destination),
           expected_arrival_date = COALESCE($6, expected_arrival_date),
           last_scanned_at = NOW(),
           last_scanned_by = $7,
           dispatched_at = $8,
           arrived_at = $9,
           received_at = $10,
           history_json = $11::jsonb,
           version = version + 1,
           updated_at = NOW()
       WHERE id = $12
       RETURNING *`,
      [
        nextStatus,
        nextCondition,
        locationName,
        facilityName,
        body.next_destination ? String(body.next_destination) : null,
        body.expected_arrival_date ? String(body.expected_arrival_date) : null,
        user.username,
        dispatchedAt,
        arrivedAt,
        receivedAt,
        JSON.stringify(history),
        cargoId,
      ]
    );

    await client.query(
      `INSERT INTO cargo_locations (cargo_id, location_name, facility_name, location_type, latitude, longitude, is_simulated, recorded_by)
       VALUES ($1, $2, $3, 'Checkpoint', $4, $5, TRUE, $6)`,
      [cargoId, locationName, facilityName, lat, lng, user.username]
    );

    await client.query(
      `INSERT INTO cargo_tracking_events (cargo_id, event_name, status_after, condition_after, location_name, facility_name, latitude, longitude, is_simulated_location, updated_by, updated_by_role, notes, is_public)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE, $9, $10, $11, TRUE)`,
      [cargoId, eventName, nextStatus, nextCondition, locationName, facilityName, lat, lng, user.username, user.role, notes]
    );

    await client.query(
      `INSERT INTO cargo_scan_records (cargo_id, tracking_token, scan_method, scanner_user, scanner_role, checkpoint_location, action_taken)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [cargoId, String(cur.tracking_token || cur.cargo_code), String(body.scan_method || "App QR Scanner"), user.username, user.role, locationName, eventName]
    );

    if (nextCondition !== cur.condition) {
      await client.query(
        `INSERT INTO cargo_condition_reports (cargo_id, previous_condition, new_condition, location_name, reported_by, reported_by_role, inspection_notes, requires_inspection)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [cargoId, cur.condition, nextCondition, locationName, user.username, user.role, notes, nextCondition === "Under Inspection"]
      );
      await client.query(
        `INSERT INTO notifications (title, message, severity, module, target_role, entity_type, entity_id)
         VALUES ($1, $2, 'warning', 'Smart Cargo', 'logistics_manager', 'cargo', $3)`,
        [`Condition Changed: ${cur.cargo_code}`, `${cur.title} condition updated from ${cur.condition} to ${nextCondition} at ${locationName}.`, cargoId]
      );
    }

    if (nextStatus === "Missing" || nextStatus === "Delayed") {
      const excCode = `EXC-${Date.now().toString().slice(-6)}`;
      await client.query(
        `INSERT INTO cargo_exceptions (exception_code, cargo_id, exception_type, severity, title, description, location_name, status, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'Open', $8)`,
        [
          excCode,
          cargoId,
          nextStatus === "Missing" ? "Missing" : "Delay",
          nextStatus === "Missing" ? "Critical" : "High",
          `${nextStatus} Cargo Alert: ${cur.cargo_code}`,
          notes,
          locationName,
          user.username,
        ]
      );
      await client.query(
        `INSERT INTO notifications (title, message, severity, module, entity_type, entity_id)
         VALUES ($1, $2, $3, 'Smart Cargo', 'cargo', $4)`,
        [
          `${nextStatus} Cargo: ${cur.cargo_code}`,
          `${cur.title} marked ${nextStatus} at ${locationName} by ${user.username}.`,
          nextStatus === "Missing" ? "critical" : "warning",
          cargoId,
        ]
      );
    } else if (nextStatus === "Arrived at Destination" || nextStatus === "Arrived at Station" || nextStatus === "Received" || nextStatus === "Customs / Inspection") {
      await client.query(
        `INSERT INTO notifications (title, message, severity, module, entity_type, entity_id)
         VALUES ($1, $2, $3, 'Smart Cargo', 'cargo', $4)`,
        [
          `${nextStatus}: ${cur.cargo_code}`,
          `${cur.title} — ${eventName} at ${locationName}.`,
          nextStatus === "Customs / Inspection" ? "warning" : "info",
          cargoId,
        ]
      );
    }

    await client.query("COMMIT");
    await logAudit({ user, action: "CARGO_CHECKPOINT_SCANNED", entityType: "cargo", entityId: String(cur.cargo_code), details: { eventName, nextStatus, locationName } });
    return jsonOk({ cargo: updatedRes.rows[0] });
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function handleReportDamage(req: Request, user: AuthUser, cargoId: number): Promise<Response> {
  if (!hasPermission(user.permissions, "cargo:write")) {
    return jsonError("Forbidden: cargo:write permission required", 403);
  }
  const body = await parseJsonBody<Record<string, unknown>>(req);
  if (!body) return jsonError("Invalid JSON payload", 400);

  const missing = requireFields(body, ["damage_category", "severity", "description", "reported_location"]);
  if (missing) return jsonError(missing, 400);

  const evidenceList = Array.isArray(body.evidence) ? body.evidence : [];
  for (const ev of evidenceList) {
    if (typeof ev?.data_url === "string" && ev.data_url.length > 2_000_000) {
      return jsonError("Evidence image exceeds 1.5 MB limit after compression", 400);
    }
  }

  const db = getDb();
  const client = await db.pool.connect();
  try {
    await client.query("BEGIN");
    const curRes = await client.query("SELECT * FROM cargo WHERE id = $1 FOR UPDATE", [cargoId]);
    if (curRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return jsonError("Cargo not found", 404);
    }
    const cur = curRes.rows[0];
    const damageCat = String(body.damage_category);
    const severity = String(body.severity);
    const description = String(body.description);
    const reportedLocation = String(body.reported_location);
    const inspectionNotes = String(body.inspection_notes || "Action Required: Inspection before dispatch.");
    const nextCondition = DAMAGED_CONDITIONS.has(damageCat) ? damageCat : "Damaged";
    const reportCode = `DMG-${Date.now().toString().slice(-6)}`;
    const excCode = `EXC-${Date.now().toString().slice(-6)}`;

    const dmgRes = await client.query(
      `INSERT INTO cargo_damage_reports (
        report_code, cargo_id, damage_category, severity, description, reported_location,
        reported_by, reported_by_role, previous_condition, inspection_notes, resolution_status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'Open')
      RETURNING *`,
      [reportCode, cargoId, damageCat, severity, description, reportedLocation, user.username, user.role, cur.condition, inspectionNotes]
    );
    const dmgId = dmgRes.rows[0].id;

    await client.query(
      `INSERT INTO cargo_condition_reports (cargo_id, previous_condition, new_condition, location_name, reported_by, reported_by_role, inspection_notes, requires_inspection)
       VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)`,
      [cargoId, cur.condition, nextCondition, reportedLocation, user.username, user.role, inspectionNotes]
    );

    const evtRes = await client.query(
      `INSERT INTO cargo_tracking_events (cargo_id, event_name, status_after, condition_after, location_name, facility_name, is_simulated_location, updated_by, updated_by_role, notes, is_public)
       VALUES ($1, $2, 'Damaged', $3, $4, $5, TRUE, $6, $7, $8, TRUE)
       RETURNING id`,
      [cargoId, `Damage Reported — ${damageCat}`, nextCondition, reportedLocation, String(cur.current_facility || ""), user.username, user.role, description]
    );
    const evtId = evtRes.rows[0].id;

    for (const ev of evidenceList) {
      if (ev?.data_url) {
        await client.query(
          `INSERT INTO cargo_evidence (cargo_id, damage_report_id, tracking_event_id, file_name, mime_type, data_url, caption, uploaded_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            cargoId,
            dmgId,
            evtId,
            String(ev.file_name || "evidence.jpg"),
            String(ev.mime_type || "image/jpeg"),
            String(ev.data_url),
            String(ev.caption || "Damage photo evidence"),
            user.username,
          ]
        );
      }
    }

    await client.query(
      `INSERT INTO cargo_exceptions (exception_code, cargo_id, damage_report_id, exception_type, severity, title, description, location_name, status, created_by)
       VALUES ($1, $2, $3, 'Damage', $4, $5, $6, $7, 'Open', $8)`,
      [
        excCode,
        cargoId,
        dmgId,
        severity,
        `Damage Alert (${cur.cargo_code}): ${damageCat}`,
        description,
        reportedLocation,
        user.username,
      ]
    );

    const history = Array.isArray(cur.history_json) ? [...cur.history_json] : [];
    history.push({
      timestamp: new Date().toISOString(),
      status: "Damaged",
      location: reportedLocation,
      actor: user.username,
      notes: `${damageCat} (${severity}): ${description}`,
    });

    await client.query(
      `UPDATE cargo
       SET status = 'Damaged',
           condition = $1,
           current_location = $2,
           last_scanned_at = NOW(),
           last_scanned_by = $3,
           history_json = $4::jsonb,
           version = version + 1,
           updated_at = NOW()
       WHERE id = $5`,
      [nextCondition, reportedLocation, user.username, JSON.stringify(history), cargoId]
    );

    // Notify Logistics Manager and Super Administrator
    for (const targetRole of ["logistics_manager", "super_admin"]) {
      await client.query(
        `INSERT INTO notifications (title, message, severity, module, target_role, entity_type, entity_id)
         VALUES ($1, $2, 'critical', 'Smart Cargo', $3, 'cargo', $4)`,
        [
          `DAMAGED CARGO ${cur.cargo_code} (${severity})`,
          `${cur.title} reported as ${damageCat} at ${reportedLocation} by ${user.username}. Action Required: Inspection before dispatch.`,
          targetRole,
          cargoId,
        ]
      );
    }

    await client.query("COMMIT");
    await logAudit({ user, action: "CARGO_DAMAGE_REPORTED", entityType: "cargo", entityId: String(cur.cargo_code), details: { reportCode, damageCat, severity } });
    return jsonOk({ damageReport: dmgRes.rows[0] }, 201);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function handleResolveDamage(
  req: Request,
  user: AuthUser,
  cargoId: number,
  reportId: number
): Promise<Response> {
  if (!hasPermission(user.permissions, "cargo:write") && !hasPermission(user.permissions, "emergency:respond")) {
    return jsonError("Forbidden: Authorized logistics or safety role required to resolve damage", 403);
  }
  const body = await parseJsonBody<Record<string, unknown>>(req);
  if (!body) return jsonError("Invalid JSON payload", 400);

  const missing = requireFields(body, ["resolution_notes"]);
  if (missing) return jsonError(missing, 400);

  const db = getDb();
  const client = await db.pool.connect();
  try {
    await client.query("BEGIN");
    const curRes = await client.query("SELECT * FROM cargo WHERE id = $1 FOR UPDATE", [cargoId]);
    if (curRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return jsonError("Cargo not found", 404);
    }
    const cur = curRes.rows[0];
    const dmgRes = await client.query(
      "SELECT * FROM cargo_damage_reports WHERE id = $1 AND cargo_id = $2 FOR UPDATE",
      [reportId, cargoId]
    );
    if (dmgRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return jsonError("Damage report not found", 404);
    }

    const resolutionNotes = String(body.resolution_notes);
    const nextCondition = String(body.next_condition || "Good");
    const nextStatus = String(body.next_status || "Ready for Dispatch");

    const resolvedDmg = await client.query(
      `UPDATE cargo_damage_reports
       SET resolution_status = 'Resolved',
           resolved_by = $1,
           resolved_at = NOW(),
           resolution_notes = $2,
           inspection_notes = COALESCE($3, inspection_notes)
       WHERE id = $4
       RETURNING *`,
      [user.username, resolutionNotes, body.inspection_notes ? String(body.inspection_notes) : null, reportId]
    );

    await client.query(
      `UPDATE cargo_exceptions
       SET status = 'Resolved', resolved_by = $1, resolved_at = NOW()
       WHERE damage_report_id = $2`,
      [user.username, reportId]
    );

    await client.query(
      `INSERT INTO cargo_condition_reports (cargo_id, previous_condition, new_condition, location_name, reported_by, reported_by_role, inspection_notes, requires_inspection)
       VALUES ($1, $2, $3, $4, $5, $6, $7, FALSE)`,
      [cargoId, cur.condition, nextCondition, String(cur.current_location || ""), user.username, user.role, resolutionNotes]
    );

    await client.query(
      `INSERT INTO cargo_tracking_events (cargo_id, event_name, status_after, condition_after, location_name, facility_name, is_simulated_location, updated_by, updated_by_role, notes, is_public)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE, $7, $8, $9, TRUE)`,
      [
        cargoId,
        "Damage Inspection Completed & Resolved",
        nextStatus,
        nextCondition,
        String(cur.current_location || ""),
        String(cur.current_facility || ""),
        user.username,
        user.role,
        resolutionNotes,
      ]
    );

    const history = Array.isArray(cur.history_json) ? [...cur.history_json] : [];
    history.push({
      timestamp: new Date().toISOString(),
      status: nextStatus,
      location: String(cur.current_location || ""),
      actor: user.username,
      notes: `Inspection resolved (${nextCondition}): ${resolutionNotes}`,
    });

    await client.query(
      `UPDATE cargo
       SET status = $1,
           condition = $2,
           last_scanned_at = NOW(),
           last_scanned_by = $3,
           history_json = $4::jsonb,
           version = version + 1,
           updated_at = NOW()
       WHERE id = $5`,
      [nextStatus, nextCondition, user.username, JSON.stringify(history), cargoId]
    );

    await client.query("COMMIT");
    await logAudit({ user, action: "CARGO_DAMAGE_RESOLVED", entityType: "cargo", entityId: String(cur.cargo_code), details: { reportId, nextCondition, nextStatus } });
    return jsonOk({ damageReport: resolvedDmg.rows[0] });
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
