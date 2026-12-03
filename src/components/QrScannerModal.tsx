import React, { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { Camera, Search, X } from "lucide-react";

interface QrScannerModalProps {
  onScanCode: (code: string) => void;
  onClose: () => void;
  title?: string;
}

export function QrScannerModal({
  onScanCode,
  onClose,
  title = "Scan Cargo / Asset QR Code",
}: QrScannerModalProps) {
  const [manualCode, setManualCode] = useState("");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const regionId = "aurora-qr-reader";

  const parseScannedText = (raw: string) => {
    try {
      const obj = JSON.parse(raw);
      if (obj?.code) return String(obj.code);
    } catch {
      // plain code string
    }
    return raw.trim();
  };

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
          const code = parseScannedText(decodedText);
          scanner.stop().catch(() => {});
          onScanCode(code);
        },
        () => {}
      )
      .then(() => {
        if (mounted) setCameraActive(true);
      })
      .catch((err) => {
        if (mounted) {
          setCameraError(
            "Camera unavailable or permission denied in this browser. Use manual code lookup below."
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
    if (!manualCode.trim()) return;
    onScanCode(parseScannedText(manualCode));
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
          <div id={regionId} className="min-h-[240px] w-full" />
        </div>

        {cameraError && (
          <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {cameraError}
          </p>
        )}
        {cameraActive && (
          <p className="mt-2 text-center text-xs text-emerald-700">
            Camera active — point at an AURORA-LINK QR label
          </p>
        )}

        <form onSubmit={handleManualSubmit} className="mt-4 border-t border-slate-100 pt-4">
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Manual / Barcode Scanner Entry (Works Offline)
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="e.g. CRG-AUR-1001 or AST-MTR-01"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-cyan-600 focus:outline-none"
            />
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-700"
            >
              <Search className="h-4 w-4" /> Lookup
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
