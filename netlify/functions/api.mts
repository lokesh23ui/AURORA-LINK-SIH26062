import type { Config, Context } from "@netlify/functions";
import { authenticateRequest, logAudit } from "./_lib/auth";
import { getDb } from "./_lib/db";
import { jsonError, jsonOk } from "./_lib/http";
import {
  handleAuditLogs,
  handleAuthLogin,
  handleCreateUser,
  handleListUsers,
  handleUpdateUser,
} from "./_lib/routes_admin";
import {
  handleAssets,
  handleBootstrap,
  handleCargo,
  handleExpeditions,
  handleIncidents,
  handleInventory,
  handleMaintenance,
  handleMovements,
  handlePersonnel,
  handleResupply,
  handleShipments,
} from "./_lib/routes_ops";
import {
  handleAuthTrack,
  handleCargoCheckpoint,
  handlePublicTrack,
  handleReportDamage,
  handleResolveDamage,
} from "./_lib/routes_cargo_track";
import { handleSyncBatch } from "./_lib/sync";

export default async (req: Request, context: Context): Promise<Response> => {
  try {
    const url = new URL(req.url);
    const path = url.pathname.replace(/^\/api/, "") || "/";
    const segments = path.split("/").filter(Boolean);
    const ip = context.ip || null;

    // Public endpoints
    if (path === "/health" && req.method === "GET") {
      const db = getDb();
      await db.sql`SELECT 1 AS ok`;
      return jsonOk({
        ok: true,
        service: "AURORA-LINK API",
        db: "connected",
        serverTime: new Date().toISOString(),
      });
    }

    if (path === "/auth/login" && req.method === "POST") {
      return await handleAuthLogin(req, ip || undefined);
    }

    if (segments[0] === "public" && segments[1] === "track" && segments[2] && req.method === "GET") {
      return await handlePublicTrack(decodeURIComponent(segments[2]));
    }

    // Authenticated endpoints
    const user = await authenticateRequest(req);
    if (!user) {
      return jsonError("Unauthorized: Valid session token required", 401);
    }

    if (path === "/auth/me" && req.method === "GET") {
      return jsonOk({ user });
    }

    if (path === "/auth/logout" && req.method === "POST") {
      await logAudit({ user, action: "AUTH_LOGOUT", entityType: "user", entityId: user.id, ip });
      return jsonOk({ ok: true });
    }

    if (path === "/bootstrap" && req.method === "GET") {
      return await handleBootstrap(user);
    }

    if (path === "/sync/batch" && req.method === "POST") {
      return await handleSyncBatch(req, user);
    }

    if (path === "/sync/history" && req.method === "GET") {
      const db = getDb();
      const history = await db.sql`SELECT * FROM sync_records ORDER BY synced_at DESC LIMIT 60`;
      return jsonOk({ history });
    }

    if (path === "/notifications" && req.method === "GET") {
      const db = getDb();
      const notifications =
        user.role === "super_admin"
          ? await db.sql`SELECT * FROM notifications ORDER BY created_at DESC LIMIT 40`
          : await db.sql`SELECT * FROM notifications WHERE target_role IS NULL OR target_role = ${user.role} ORDER BY created_at DESC LIMIT 40`;
      return jsonOk({ notifications });
    }

    if (segments[0] === "notifications" && segments[1] && segments[2] === "read" && req.method === "PATCH") {
      const db = getDb();
      await db.sql`UPDATE notifications SET is_read = TRUE WHERE id = ${Number(segments[1])}`;
      return jsonOk({ ok: true });
    }

    if (segments[0] === "users") {
      if (req.method === "GET" && segments.length === 1) return await handleListUsers(user);
      if (req.method === "POST" && segments.length === 1) return await handleCreateUser(req, user, ip || undefined);
      if (req.method === "PATCH" && segments[1]) return await handleUpdateUser(req, user, Number(segments[1]), ip || undefined);
    }

    if (path === "/audit-logs" && req.method === "GET") {
      return await handleAuditLogs(user);
    }

    if (segments[0] === "stations" && req.method === "GET") {
      const db = getDb();
      const stations = await db.sql`SELECT * FROM stations ORDER BY id ASC`;
      return jsonOk({ stations });
    }

    if (segments[0] === "expeditions") {
      return await handleExpeditions(req, user, segments[1] ? Number(segments[1]) : undefined);
    }

    if (segments[0] === "cargo") {
      if (segments[1] === "track" && segments[2] && req.method === "GET") {
        const recordScan = url.searchParams.get("recordScan") === "1";
        return await handleAuthTrack(decodeURIComponent(segments[2]), user, recordScan);
      }
      if (segments[1] && segments[2] === "checkpoint" && req.method === "POST") {
        return await handleCargoCheckpoint(req, user, Number(segments[1]));
      }
      if (segments[1] && segments[2] === "damage" && segments[3] && segments[4] === "resolve" && req.method === "POST") {
        return await handleResolveDamage(req, user, Number(segments[1]), Number(segments[3]));
      }
      if (segments[1] && segments[2] === "damage" && req.method === "POST") {
        return await handleReportDamage(req, user, Number(segments[1]));
      }
      const lookup = segments[1] === "lookup" ? segments[2] : segments[1];
      return await handleCargo(req, user, lookup);
    }

    if (segments[0] === "assets") {
      return await handleAssets(req, user, segments[1] ? Number(segments[1]) : undefined);
    }

    if (segments[0] === "maintenance") {
      return await handleMaintenance(req, user, segments[1] ? Number(segments[1]) : undefined);
    }

    if (segments[0] === "inventory") {
      if (segments[1] === "transactions" && req.method === "GET") {
        const db = getDb();
        const transactions = await db.sql`
          SELECT t.*, i.item_name, i.sku, s.name AS station_name
          FROM inventory_transactions t
          JOIN inventory i ON i.id = t.inventory_id
          JOIN stations s ON s.id = t.station_id
          ORDER BY t.created_at DESC LIMIT 80
        `;
        return jsonOk({ transactions });
      }
      return await handleInventory(req, user, segments[1] ? Number(segments[1]) : undefined);
    }

    if (segments[0] === "resupply") {
      return await handleResupply(req, user, segments[1] ? Number(segments[1]) : undefined);
    }

    if (segments[0] === "personnel") {
      return await handlePersonnel(req, user, segments[1] ? Number(segments[1]) : undefined);
    }

    if (segments[0] === "movements") {
      return await handleMovements(req, user, segments[1] ? Number(segments[1]) : undefined);
    }

    if (segments[0] === "incidents") {
      return await handleIncidents(req, user, segments[1] ? Number(segments[1]) : undefined);
    }

    if (segments[0] === "shipments") {
      return await handleShipments(req, user, segments[1] ? Number(segments[1]) : undefined);
    }

    return jsonError(`Route not found: ${req.method} ${path}`, 404);
  } catch (err: unknown) {
    console.error("API unhandled error:", err);
    const msg = err instanceof Error ? err.message : "Internal Server Error";
    return jsonError(msg, 500);
  }
};

export const config: Config = {
  path: ["/api/*"],
};
