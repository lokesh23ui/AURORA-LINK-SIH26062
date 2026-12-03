import { describe, expect, it } from "vitest";
import { extractTrackingIdentifier } from "../src/components/QrScannerModal";

describe("Smart Cargo QR Identifier Parsing", () => {
  it("extracts tracking token from full tracking URL", () => {
    expect(
      extractTrackingIdentifier("https://aurora-link-sih26062.netlify.app/track/aur-trk-1010-9a2e6f4b")
    ).toBe("aur-trk-1010-9a2e6f4b");
  });

  it("extracts cargo code from legacy JSON QR payload", () => {
    expect(
      extractTrackingIdentifier('{"system":"AURORA-LINK","code":"CRG-AUR-1001"}')
    ).toBe("CRG-AUR-1001");
  });

  it("accepts plain Cargo IDs and rejects invalid payloads", () => {
    expect(extractTrackingIdentifier("CRG-AUR-1010")).toBe("CRG-AUR-1010");
    expect(extractTrackingIdentifier("   ")).toBeNull();
    expect(extractTrackingIdentifier("{broken-json")).toBeNull();
  });
});
