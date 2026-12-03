import React, { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import jsPDF from "jspdf";
import { Download, FileText, Printer, RefreshCw, X } from "lucide-react";

interface QrCodeModalProps {
  code: string;
  trackingToken?: string;
  title: string;
  subtitle?: string;
  metadata?: Array<{ label: string; value: string }>;
  onClose: () => void;
}

export function QrCodeModal({
  code,
  trackingToken,
  title,
  subtitle,
  metadata = [],
  onClose,
}: QrCodeModalProps) {
  const [dataUrl, setDataUrl] = useState<string>("");
  const [labelVersion, setLabelVersion] = useState(1);

  const trackIdentifier = trackingToken || code;
  const originUrl = typeof window !== "undefined" ? window.location.origin : "https://aurora-link-sih26062.netlify.app";
  const trackUrl = trackingToken
    ? `${originUrl}/track/${trackIdentifier}`
    : JSON.stringify({ system: "AURORA-LINK", code });

  const renderQr = useCallback(() => {
    QRCode.toDataURL(trackUrl, {
      width: 420,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#071324", light: "#FFFFFF" },
    }).then(setDataUrl);
  }, [trackUrl]);

  useEffect(() => {
    renderQr();
  }, [renderQr]);

  const getMeta = (lbl: string) =>
    metadata.find((m) => m.label.toLowerCase().includes(lbl.toLowerCase()))?.value || "—";

  const handleDownloadPng = () => {
    if (!dataUrl) return;
    // Render full industrial shipping label on an offscreen canvas for crisp PNG download
    const canvas = document.createElement("canvas");
    canvas.width = 900;
    canvas.height = 560;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, 900, 560);
    ctx.strokeStyle = "#071324";
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 12, 876, 536);

    // Header band
    ctx.fillStyle = "#071324";
    ctx.fillRect(12, 12, 876, 78);
    ctx.fillStyle = "#22D3EE";
    ctx.font = "bold 26px sans-serif";
    ctx.fillText("AURORA-LINK • MoES / NCPOR POLAR LOGISTICS", 36, 54);
    ctx.fillStyle = "#CBD5E1";
    ctx.font = "14px monospace";
    ctx.fillText(`LABEL REV #${labelVersion} • TOKEN: ${trackIdentifier}`, 36, 76);

    // Cargo ID + Product
    ctx.fillStyle = "#071324";
    ctx.font = "bold 36px monospace";
    ctx.fillText(code, 36, 138);
    ctx.font = "bold 20px sans-serif";
    ctx.fillText(title.slice(0, 44), 36, 174);
    ctx.fillStyle = "#475569";
    ctx.font = "16px sans-serif";
    ctx.fillText(subtitle || "", 36, 202);

    // Metadata grid
    const fields = [
      ["ORIGIN", getMeta("origin")],
      ["DESTINATION", getMeta("destination")],
      ["PRIORITY", getMeta("priority")],
      ["WEIGHT", getMeta("weight")],
      ["SHIPMENT REF", getMeta("shipment")],
      ["HANDLING", getMeta("handling")],
    ];
    let y = 250;
    fields.forEach(([k, v], i) => {
      const x = i % 2 === 0 ? 36 : 300;
      if (i % 2 === 0 && i > 0) y += 72;
      ctx.fillStyle = "#64748B";
      ctx.font = "bold 12px sans-serif";
      ctx.fillText(k, x, y);
      ctx.fillStyle = "#0F172A";
      ctx.font = "bold 16px sans-serif";
      ctx.fillText(String(v).slice(0, 26), x, y + 22);
    });

    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 580, 125, 280, 280);
      ctx.fillStyle = "#071324";
      ctx.font = "12px monospace";
      ctx.fillText("SCAN TO TRACK PACKAGE", 636, 428);
      ctx.fillStyle = "#64748B";
      ctx.font = "11px monospace";
      ctx.fillText(trackUrl.slice(0, 52), 545, 450);

      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = `${code}-INDUSTRIAL-LABEL.png`;
      a.click();
    };
    img.src = dataUrl;
  };

  const handleDownloadPdf = () => {
    if (!dataUrl) return;
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: [150, 100] });
    doc.setFillColor(7, 19, 36);
    doc.rect(0, 0, 150, 16, "F");
    doc.setTextColor(34, 211, 238);
    doc.setFontSize(11);
    doc.text("AURORA-LINK | MoES / NCPOR SMART CARGO LABEL", 6, 10);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(16);
    doc.text(code, 6, 26);
    doc.setFontSize(10);
    doc.text(title.slice(0, 48), 6, 33);
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(subtitle || "", 6, 38);

    let y = 47;
    metadata.slice(0, 6).forEach((m, idx) => {
      const x = idx % 2 === 0 ? 6 : 52;
      if (idx % 2 === 0 && idx > 0) y += 12;
      doc.setTextColor(100, 116, 139);
      doc.setFontSize(7);
      doc.text(m.label.toUpperCase(), x, y);
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(8.5);
      doc.text(String(m.value).slice(0, 24), x, y + 4);
    });

    doc.addImage(dataUrl, "PNG", 100, 22, 44, 44);
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text(`Scan QR or visit: /track/${trackIdentifier}`, 100, 71, { maxWidth: 44 });
    doc.text(`Tracking Token Preserved • Rev #${labelVersion}`, 6, 94);

    doc.save(`${code}-LABEL.pdf`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-300 bg-white p-6 shadow-2xl">
        <div className="no-print flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="text-xs font-bold uppercase tracking-wider text-cyan-700">
            Industrial Polar Cargo QR Label (Rev #{labelVersion})
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close QR Modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Printable Industrial Label Card */}
        <div className="mt-4 overflow-hidden rounded-xl border-2 border-[#071324] bg-white">
          <div className="flex items-center justify-between bg-[#071324] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <img src="/aurora-icon.svg" alt="AURORA-LINK" className="h-7 w-7 rounded" />
              <div>
                <div className="font-display text-sm font-bold tracking-wide text-cyan-300">
                  AURORA-LINK • MoES / NCPOR
                </div>
                <div className="font-mono text-[10px] text-slate-300">
                  POLAR EXPEDITION CARGO MANIFEST LABEL
                </div>
              </div>
            </div>
            <span className="rounded bg-cyan-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-cyan-200">
              {getMeta("priority")}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-12">
            <div className="space-y-3 sm:col-span-7">
              <div>
                <div className="font-mono text-2xl font-extrabold tracking-tight text-[#071324]">
                  {code}
                </div>
                <div className="mt-0.5 text-sm font-bold text-slate-900">{title}</div>
                {subtitle && <div className="text-xs text-slate-500">{subtitle}</div>}
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs">
                {metadata.map((m) => (
                  <div key={m.label}>
                    <div className="text-[10px] font-bold uppercase text-slate-400">{m.label}</div>
                    <div className="font-semibold text-slate-800">{m.value}</div>
                  </div>
                ))}
              </div>

              <div className="font-mono text-[10px] text-slate-500">
                Resolvable Tracking URL: <span className="text-cyan-800">/track/{trackIdentifier}</span>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-3 sm:col-span-5">
              {dataUrl ? (
                <img
                  src={dataUrl}
                  alt={`QR Code for ${code}`}
                  className="h-44 w-44"
                />
              ) : (
                <div className="flex h-44 w-44 items-center justify-center bg-slate-100 text-xs text-slate-500">
                  Generating QR...
                </div>
              )}
              <div className="mt-1 font-mono text-[10px] font-bold tracking-wider text-[#071324]">
                SCAN WITH CAMERA OR APP
              </div>
            </div>
          </div>
        </div>

        <div className="no-print mt-4 flex flex-wrap gap-2">
          <button
            onClick={handleDownloadPng}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0A192F] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#132B4D]"
          >
            <Download className="h-4 w-4" /> Download Label PNG
          </button>
          <button
            onClick={handleDownloadPdf}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-cyan-700"
          >
            <FileText className="h-4 w-4" /> Download Label PDF
          </button>
          <button
            onClick={() => window.print()}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" /> Print
          </button>
          <button
            onClick={() => {
              setLabelVersion((v) => v + 1);
              renderQr();
            }}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            title="Regenerate label graphic while preserving tracking token"
          >
            <RefreshCw className="h-4 w-4" /> Regenerate
          </button>
        </div>
      </div>
    </div>
  );
}
