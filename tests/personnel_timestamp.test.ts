import { describe, expect, it } from "vitest";
import { toIsoOrNull } from "../netlify/functions/_lib/routes_ops";

describe("Timestamp Serialization & Personnel Check-In/Out Safety", () => {
  it("converts JS Date objects into valid ISO-8601 strings instead of Date.prototype.toString()", () => {
    const d = new Date("2026-11-21T04:20:00.000Z");
    const iso = toIsoOrNull(d);
    expect(iso).toBe("2026-11-21T04:20:00.000Z");
    expect(iso).not.toContain("Standard Time");
    expect(iso).not.toContain("Universal Time");
  });

  it("handles null, undefined, empty string, and ISO strings cleanly", () => {
    expect(toIsoOrNull(null)).toBeNull();
    expect(toIsoOrNull(undefined)).toBeNull();
    expect(toIsoOrNull("")).toBeNull();
    expect(toIsoOrNull("2026-12-03T10:00:00Z")).toBe("2026-12-03T10:00:00.000Z");
    expect(toIsoOrNull("not-a-date")).toBeNull();
  });
});
