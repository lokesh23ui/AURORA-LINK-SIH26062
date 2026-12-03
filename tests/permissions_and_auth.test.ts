import { describe, expect, it } from "vitest";
import { hasPermission, ROLE_PERMISSIONS } from "../netlify/functions/_lib/permissions";
import { hashPassword, signSessionToken, verifyPassword, verifySessionToken } from "../netlify/functions/_lib/auth";
import type { AuthUser, RoleName } from "../src/types/aurora";

describe("AURORA-LINK RBAC & Auth Security", () => {
  it("defines all 7 required polar operational roles", () => {
    const roles: RoleName[] = [
      "super_admin",
      "expedition_manager",
      "logistics_manager",
      "station_manager",
      "asset_manager",
      "safety_officer",
      "viewer",
    ];
    for (const r of roles) {
      expect(ROLE_PERMISSIONS[r]).toBeDefined();
      expect(ROLE_PERMISSIONS[r].length).toBeGreaterThan(0);
    }
  });

  it("restricts sensitive personnel PII and admin actions from unauthorized roles", () => {
    expect(hasPermission(ROLE_PERMISSIONS.viewer, "personnel:sensitive")).toBe(false);
    expect(hasPermission(ROLE_PERMISSIONS.viewer, "cargo:write")).toBe(false);
    expect(hasPermission(ROLE_PERMISSIONS.viewer, "sync:write")).toBe(false);
    expect(hasPermission(ROLE_PERMISSIONS.logistics_manager, "personnel:sensitive")).toBe(false);
    expect(hasPermission(ROLE_PERMISSIONS.safety_officer, "personnel:sensitive")).toBe(true);
    expect(hasPermission(ROLE_PERMISSIONS.safety_officer, "emergency:respond")).toBe(true);
    expect(hasPermission(ROLE_PERMISSIONS.super_admin, "users:manage")).toBe(true);
    expect(hasPermission(ROLE_PERMISSIONS.expedition_manager, "users:manage")).toBe(false);
  });

  it("hashes and verifies passwords with bcrypt", () => {
    const hash = hashPassword("AuroraCmd#2026!SA");
    expect(hash.startsWith("$2")).toBe(true);
    expect(verifyPassword("AuroraCmd#2026!SA", hash)).toBe(true);
    expect(verifyPassword("WrongPassword", hash)).toBe(false);
  });

  it("signs and verifies JWT session tokens", async () => {
    const user: AuthUser = {
      id: 1,
      username: "cmd.arjun",
      email: "superadmin@aurora-link.demo",
      fullName: "Dr. Arjun Deshmukh [DEMO]",
      role: "super_admin",
      roleDisplayName: "Super Administrator",
      stationId: 4,
      stationName: "NCPOR Logistics HQ Goa [DEMO]",
      permissions: ROLE_PERMISSIONS.super_admin,
    };
    const token = await signSessionToken(user);
    const decoded = await verifySessionToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.username).toBe("cmd.arjun");
    expect(decoded?.role).toBe("super_admin");
    expect(decoded?.permissions).toContain("users:manage");
  });
});
