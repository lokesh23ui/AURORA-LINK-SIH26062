import React, { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { AlertCircle, Camera, Search, X } from "lucide-react";

interface QrScannerModalProps {
  onScanCode: (code: string) => void;
  onClose: () => void;
  title?: string;
}

export function extractTrackingIdentifier(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // 1. Check URL pattern .../track/<token>
  const trackMatch = trimmed.match(/\/track\/([A-Za-z0-9_-]+)/i);
  if (trackMatch && trackMatch[1]) {
    return trackMatch[1];
  }

  // 2. Check JSON payload {"system":"AURORA-LINK","code":"CRG-AUR-1001"}
  if (trimmed.startsWith("{")) {
    try {
      const obj = JSON.parse(trimmed);
      if (obj?.tracking_token) return String(obj.tracking_token);
      if (obj?.code) return String(obj.code);
      return null;
    } catch {
      return null;
    }
  }

  // 3. Plain Cargo ID or tracking token
  if (/^[A-Za-z0-9_-]{4,64}$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export function QrScannerModal({
  onScanCode,
  onClose,
  title = "Scan Cargo / Package QR Code",
}: QrScannerModalProps) {
  const [manualCode, setManualCode] = useState("");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const regionId = "aurora-qr-reader";

  useEffect(() => {
    let mounted = true;
    const scanner = new Html5Qrcode(regionId);
    scannerRef.current = scanner;

    scanner
      .start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          if (!mounted) return;
          const id = extractTrackingIdentifier(decodedText);
          if (!id) {
            setScanError(`Invalid AURORA-LINK QR format: "${decodedText.slice(0, 40)}"`);
            return;
          }
          scanner.stop().catch(() => {});
          onScanCode(id);
        },
        () => {}
      )
      .then(() => {
        if (mounted) setCameraActive(true);
      })
      .catch((err) => {
        if (mounted) {
          setCameraError(
            "Camera permission denied or camera hardware unavailable. Use Manual Cargo ID / Tracking Token lookup below."
          );
          console.debug("QR camera error:", err);
        }
      });

    return () => {
      mounted = false;
      if (scannerRef.current?.isScanning) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, [onScanCode]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setScanError(null);
    const id = extractTrackingIdentifier(manualCode);
    if (!id) {
      setScanError("Invalid Cargo ID or Tracking URL format.");
      return;
    }
    onScanCode(id);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-cyan-600" />
            <h3 className="text-lg font-bold text-slate-900">{title}</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
          <div id={regionId} className="min-h-[230px] w-full" />
        </div>

        {cameraError && (
          <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {cameraError}
          </p>
        )}
        {cameraActive && (
          <p className="mt-2 text-center text-xs text-emerald-700">
            Camera active — point at an AURORA-LINK Smart Cargo QR label
          </p>
        )}
        {scanError && (
          <p className="mt-2 flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" /> {scanError}
          </p>
        )}

        <form onSubmit={handleManualSubmit} className="mt-4 border-t border-slate-100 pt-4">
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Manual Cargo ID / QR Token / URL Lookup (Works Offline)
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="e.g. CRG-AUR-1010 or aur-trk-1010-9a2e6f4b"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-cyan-600 focus:outline-none"
            />
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-700"
            >
              <Search className="h-4 w-4" /> Open Tracker
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
