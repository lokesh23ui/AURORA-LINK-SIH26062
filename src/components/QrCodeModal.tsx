import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, Printer, X } from "lucide-react";

interface QrCodeModalProps {
  code: string;
  title: string;
  subtitle?: string;
  metadata?: Array<{ label: string; value: string }>;
  onClose: () => void;
}

export function QrCodeModal({ code, title, subtitle, metadata, onClose }: QrCodeModalProps) {
  const [dataUrl, setDataUrl] = useState<string>("");

  useEffect(() => {
    const payload = JSON.stringify({
      system: "AURORA-LINK",
      code,
      title,
    });
    QRCode.toDataURL(payload, {
      width: 320,
      margin: 2,
      color: { dark: "#0A192F", light: "#FFFFFF" },
    }).then(setDataUrl);
  }, [code, title]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `${code}-QR.png`;
    a.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-100 pb-3">
          <div>
            <span className="inline-block rounded bg-cyan-50 px-2 py-0.5 font-mono text-xs font-semibold text-cyan-800">
              {code}
            </span>
            <h3 className="mt-1 text-lg font-bold text-slate-900">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close QR Modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="my-5 flex flex-col items-center">
          {dataUrl ? (
            <img
              src={dataUrl}
              alt={`QR Code for ${code}`}
              className="h-56 w-56 rounded-xl border border-slate-200 p-2 shadow-xs"
            />
          ) : (
            <div className="flex h-56 w-56 items-center justify-center rounded-xl bg-slate-100 text-xs text-slate-500">
              Generating QR...
            </div>
          )}
          <p className="mt-2 font-mono text-xs text-slate-500">
            AURORA-LINK SMART LABEL • {code}
          </p>
        </div>

        {metadata && metadata.length > 0 && (
          <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
            {metadata.map((m) => (
              <div key={m.label}>
                <div className="text-slate-400">{m.label}</div>
                <div className="font-medium text-slate-800">{m.value}</div>
              </div>
            ))}
          </div>
        )}

        <div className="flex gap-2">
          <button
            onClick={handleDownload}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#0A192F] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#132B4D]"
          >
            <Download className="h-4 w-4" /> Download PNG
          </button>
          <button
            onClick={() => window.print()}
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" /> Print
          </button>
        </div>
      </div>
    </div>
  );
}
