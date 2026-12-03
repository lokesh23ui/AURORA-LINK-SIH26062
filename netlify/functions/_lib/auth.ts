import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import type { AuthUser, RoleName } from "../../../src/types/aurora";
import { ROLE_PERMISSIONS } from "./permissions";
import { getDb } from "./db";

function getEnv(key: string): string | undefined {
  if (typeof Netlify !== "undefined" && Netlify.env) {
    return Netlify.env.get(key);
  }
  return process.env[key];
}

function getJwtSecret(): Uint8Array {
  const secret =
    getEnv("AURORA_JWT_SECRET") ||
    getEnv("JWT_SECRET") ||
    "aurora-link-local-dev-ephemeral-signing-key-2026";
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(user: AuthUser): Promise<string> {
  return new SignJWT({
    sub: String(user.id),
    username: user.username,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    roleDisplayName: user.roleDisplayName,
    stationId: user.stationId,
    stationName: user.stationName ?? null,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(getJwtSecret());
}

export async function verifySessionToken(token: string): Promise<AuthUser | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    const role = payload.role as RoleName;
    const permissions = ROLE_PERMISSIONS[role] ?? [];
    return {
      id: Number(payload.sub),
      username: String(payload.username),
      email: String(payload.email),
      fullName: String(payload.fullName),
      role,
      roleDisplayName: String(payload.roleDisplayName),
      stationId: payload.stationId ? Number(payload.stationId) : null,
      stationName: payload.stationName ? String(payload.stationName) : null,
      permissions,
    };
  } catch {
    return null;
  }
}

export function extractBearerToken(req: Request): string | null {
  const auth = req.headers.get("authorization") || req.headers.get("Authorization");
  if (!auth || !auth.startsWith("Bearer ")) return null;
  return auth.slice(7).trim();
}

export async function authenticateRequest(req: Request): Promise<AuthUser | null> {
  const token = extractBearerToken(req);
  if (!token) return null;
  return verifySessionToken(token);
}

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10);
}

export function verifyPassword(password: string, hash: string): boolean {
  return bcrypt.compareSync(password, hash);
}

export async function logAudit(params: {
  user: AuthUser | null;
  action: string;
  entityType: string;
  entityId?: string | number | null;
  details?: Record<string, unknown>;
  ip?: string | null;
}) {
  try {
    const db = getDb();
    await db.sql`
      INSERT INTO audit_logs (user_id, username, user_role, action, entity_type, entity_id, details_json, ip_address)
      VALUES (
        ${params.user?.id ?? null},
        ${params.user?.username ?? "system"},
        ${params.user?.role ?? "system"},
        ${params.action},
        ${params.entityType},
        ${params.entityId !== undefined && params.entityId !== null ? String(params.entityId) : null},
        ${JSON.stringify(params.details ?? {})}::jsonb,
        ${params.ip ?? null}
      )
    `;
  } catch (err) {
    console.error("Audit log error:", err);
  }
}
