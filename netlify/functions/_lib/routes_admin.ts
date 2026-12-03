import type { AuthUser, RoleName } from "../../../src/types/aurora";
import { getDb } from "./db";
import {
  hashPassword,
  logAudit,
  signSessionToken,
  verifyPassword,
} from "./auth";
import { jsonError, jsonOk, parseJsonBody, requireFields } from "./http";
import { hasPermission, ROLE_PERMISSIONS } from "./permissions";

export async function handleAuthLogin(req: Request, ip?: string): Promise<Response> {
  const body = await parseJsonBody<{ identifier?: string; username?: string; email?: string; password?: string }>(req);
  if (!body) return jsonError("Invalid JSON payload", 400);

  const identifier = (body.identifier || body.username || body.email || "").trim().toLowerCase();
  const password = body.password || "";
  if (!identifier || !password) {
    return jsonError("Username/email and password are required", 400);
  }

  const db = getDb();
  const rows = await db.sql<{
    id: number;
    username: string;
    email: string;
    full_name: string;
    password_hash: string;
    is_active: boolean;
    station_id: number | null;
    station_name: string | null;
    role_name: RoleName;
    role_display_name: string;
  }>`
    SELECT u.id, u.username, u.email, u.full_name, u.password_hash, u.is_active,
           u.station_id, s.name AS station_name, r.name AS role_name, r.display_name AS role_display_name
    FROM users u
    JOIN roles r ON r.id = u.role_id
    LEFT JOIN stations s ON s.id = u.station_id
    WHERE LOWER(u.username) = ${identifier} OR LOWER(u.email) = ${identifier}
    LIMIT 1
  `;

  if (rows.length === 0) {
    return jsonError("Invalid credentials", 401);
  }

  const row = rows[0];
  if (!row.is_active) {
    return jsonError("User account is deactivated. Contact Super Administrator.", 403);
  }

  const valid = verifyPassword(password, row.password_hash);
  if (!valid) {
    await logAudit({
      user: null,
      action: "AUTH_LOGIN_FAILED",
      entityType: "user",
      entityId: row.username,
      details: { reason: "Invalid password" },
      ip,
    });
    return jsonError("Invalid credentials", 401);
  }

  await db.sql`UPDATE users SET last_login_at = NOW() WHERE id = ${row.id}`;

  const user: AuthUser = {
    id: row.id,
    username: row.username,
    email: row.email,
    fullName: row.full_name,
    role: row.role_name,
    roleDisplayName: row.role_display_name,
    stationId: row.station_id,
    stationName: row.station_name,
    permissions: ROLE_PERMISSIONS[row.role_name] ?? [],
  };

  const token = await signSessionToken(user);

  await logAudit({
    user,
    action: "AUTH_LOGIN_SUCCESS",
    entityType: "user",
    entityId: user.id,
    details: { role: user.role },
    ip,
  });

  return jsonOk({ token, user });
}

export async function handleListUsers(user: AuthUser): Promise<Response> {
  if (!hasPermission(user.permissions, "users:manage")) {
    return jsonError("Forbidden: Super Administrator role required", 403);
  }
  const db = getDb();
  const users = await db.sql`
    SELECT u.id, u.username, u.email, u.full_name, u.is_active, u.phone,
           u.station_id, s.name AS station_name, r.name AS role, r.display_name AS role_display_name,
           u.last_login_at, u.created_at
    FROM users u
    JOIN roles r ON r.id = u.role_id
    LEFT JOIN stations s ON s.id = u.station_id
    ORDER BY u.id ASC
  `;
  const roles = await db.sql`SELECT id, name, display_name, description FROM roles ORDER BY id ASC`;
  return jsonOk({ users, roles });
}

export async function handleCreateUser(req: Request, user: AuthUser, ip?: string): Promise<Response> {
  if (!hasPermission(user.permissions, "users:manage")) {
    return jsonError("Forbidden: Super Administrator role required", 403);
  }
  const body = await parseJsonBody<Record<string, unknown>>(req);
  if (!body) return jsonError("Invalid JSON", 400);
  const missing = requireFields(body, ["username", "email", "full_name", "password", "role"]);
  if (missing) return jsonError(missing, 400);

  const passwordStr = String(body.password);
  if (passwordStr.length < 8) {
    return jsonError("Password must be at least 8 characters", 400);
  }

  const db = getDb();
  const roleRows = await db.sql<{ id: number }>`SELECT id FROM roles WHERE name = ${String(body.role)} LIMIT 1`;
  if (roleRows.length === 0) return jsonError("Unknown role", 400);

  const hash = hashPassword(passwordStr);
  const stationId = body.station_id ? Number(body.station_id) : null;

  try {
    const inserted = await db.sql`
      INSERT INTO users (username, email, full_name, password_hash, role_id, station_id, is_active, phone, emergency_contact)
      VALUES (
        ${String(body.username).trim().toLowerCase()},
        ${String(body.email).trim().toLowerCase()},
        ${String(body.full_name).trim()},
        ${hash},
        ${roleRows[0].id},
        ${stationId},
        TRUE,
        ${body.phone ? String(body.phone) : null},
        ${body.emergency_contact ? String(body.emergency_contact) : null}
      )
      RETURNING id, username, email, full_name, is_active, station_id, created_at
    `;

    await logAudit({
      user,
      action: "USER_CREATED",
      entityType: "user",
      entityId: inserted[0].id as number,
      details: { username: inserted[0].username, role: body.role },
      ip,
    });

    return jsonOk({ user: inserted[0] }, 201);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("unique") || msg.includes("duplicate")) {
      return jsonError("Username or email already exists", 409);
    }
    return jsonError("Failed to create user: " + msg, 500);
  }
}

export async function handleUpdateUser(req: Request, user: AuthUser, targetId: number, ip?: string): Promise<Response> {
  if (!hasPermission(user.permissions, "users:manage")) {
    return jsonError("Forbidden", 403);
  }
  const body = await parseJsonBody<Record<string, unknown>>(req);
  if (!body) return jsonError("Invalid JSON", 400);

  const db = getDb();
  let roleId: number | null = null;
  if (body.role) {
    const r = await db.sql<{ id: number }>`SELECT id FROM roles WHERE name = ${String(body.role)} LIMIT 1`;
    if (r.length === 0) return jsonError("Invalid role", 400);
    roleId = r[0].id;
  }

  const updated = await db.sql`
    UPDATE users
    SET
      is_active = COALESCE(${typeof body.is_active === "boolean" ? body.is_active : null}, is_active),
      role_id = COALESCE(${roleId}, role_id),
      station_id = COALESCE(${body.station_id !== undefined ? (body.station_id ? Number(body.station_id) : null) : null}, station_id),
      updated_at = NOW()
    WHERE id = ${targetId}
    RETURNING id, username, email, full_name, is_active, station_id
  `;

  if (updated.length === 0) return jsonError("User not found", 404);

  await logAudit({
    user,
    action: "USER_UPDATED",
    entityType: "user",
    entityId: targetId,
    details: body,
    ip,
  });

  return jsonOk({ user: updated[0] });
}

export async function handleAuditLogs(user: AuthUser): Promise<Response> {
  if (!hasPermission(user.permissions, "audit:view")) {
    return jsonError("Forbidden: Super Administrator access required", 403);
  }
  const db = getDb();
  const logs = await db.sql`
    SELECT id, username, user_role, action, entity_type, entity_id, details_json, ip_address, created_at
    FROM audit_logs
    ORDER BY created_at DESC
    LIMIT 150
  `;
  return jsonOk({ logs });
}
