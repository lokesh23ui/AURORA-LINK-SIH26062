import React, { useState } from "react";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAuroraData } from "../context/AuroraDataContext";
import { useAuth } from "../context/AuthContext";

type ReportTab =
  | "expeditions"
  | "cargo"
  | "inventory"
  | "assets"
  | "movements"
  | "emergency"
  | "logistics";

export function ReportsPage() {
  const { data } = useAuroraData();
  const { can } = useAuth();
  const [tab, setTab] = useState<ReportTab>("cargo");

  const assetChartData = data.assets.map((a) => ({
    code: a.asset_code,
    Utilization: a.utilization_pct,
  }));

  const cargoWeightByCat = Object.entries(
    data.cargo.reduce((acc: Record<string, number>, c) => {
      acc[c.category] = (acc[c.category] || 0) + Number(c.weight_kg || 0);
      return acc;
    }, {})
  ).map(([category, kg]) => ({ category: category.slice(0, 14), WeightKg: kg }));

  const getReportTable = (selected: ReportTab): { title: string; headers: string[]; rows: Array<Array<string | number>> } => {
    switch (selected) {
      case "expeditions":
        return {
          title: "Expedition Performance Report",
          headers: ["Code", "Title", "Region", "Vessel", "Departure", "Status"],
          rows: data.expeditions.map((e) => [e.code, e.title, e.polar_region, e.vessel_name, e.departure_date.slice(0, 10), e.status]),
        };
      case "cargo":
        return {
          title: "Cargo Movement & Integrity Report",
          headers: ["Cargo Code", "Title", "Category", "Weight (kg)", "Priority", "Status"],
          rows: data.cargo.map((c) => [c.cargo_code, c.title, c.category, c.weight_kg, c.priority, c.status]),
        };
      case "inventory":
        return {
          title: "Station Inventory Health Report",
          headers: ["SKU", "Item Name", "Station", "Qty", "Min Stock", "Expiry"],
          rows: data.inventory.map((i) => [i.sku, i.item_name, i.station_name || "", `${i.quantity} ${i.unit}`, i.min_stock_level, i.expiry_date?.slice(0, 10) || "N/A"]),
        };
      case "assets":
        return {
          title: "Polar Asset Utilization & Condition Report",
          headers: ["Asset Code", "Name", "Station", "Condition", "Utilization %", "Next Maint."],
          rows: data.assets.map((a) => [a.asset_code, a.name, a.station_name || "", a.condition, `${a.utilization_pct}%`, a.next_maintenance_at?.slice(0, 10) || "TBD"]),
        };
      case "movements":
        return {
          title: "Personnel Field Movement Report",
          headers: ["Code", "Personnel", "From -> To", "Status", "Last Reported", "Source"],
          rows: data.movements.map((m) => [m.movement_code, m.personnel_name, `${m.from_location} -> ${m.to_location}`, m.status, m.last_reported_location, m.location_source]),
        };
      case "emergency":
        return {
          title: "Emergency Response & Incident Report",
          headers: ["Incident Code", "Title", "Severity", "Station", "Status", "Responder"],
          rows: data.incidents.map((i) => [i.incident_code, i.title, i.severity, i.station_name || "Field", i.status, i.assigned_responder]),
        };
      case "logistics":
        return {
          title: "Logistics & Transportation Performance Report",
          headers: ["Shipment Code", "Vessel / Vehicle", "Mode", "Origin", "Destination", "Status"],
          rows: data.shipments.map((s) => [s.shipment_code, s.vessel_or_vehicle, s.transport_mode, s.origin_name || "", s.destination_name || "", s.status]),
        };
    }
  };

  const report = getReportTable(tab);

  const exportCsv = () => {
    const csvLines = [
      report.headers.map((h) => `"${h}"`).join(","),
      ...report.rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")),
    ];
    const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `aurora-link-${tab}-report.csv`;
    a.click();
  };

  const exportPdf = () => {
    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(15);
    doc.text(`AURORA-LINK (SIH26062) — ${report.title}`, 14, 16);
    doc.setFontSize(9);
    doc.text(
      `MoES / NCPOR Polar Operations • Generated: ${new Date().toLocaleString()} (Simulated Demo Data)`,
      14,
      22
    );
    autoTable(doc, {
      startY: 28,
      head: [report.headers],
      body: report.rows.map((r) => r.map(String)),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [10, 25, 47] },
    });
    doc.save(`aurora-link-${tab}-report.pdf`);
  };

  const tabs: Array<{ id: ReportTab; label: string }> = [
    { id: "expeditions", label: "Expedition Perf." },
    { id: "cargo", label: "Cargo Movement" },
    { id: "inventory", label: "Station Inventory" },
    { id: "assets", label: "Asset Utilization" },
    { id: "movements", label: "Personnel Movement" },
    { id: "emergency", label: "Emergency Response" },
    { id: "logistics", label: "Logistics Perf." },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0A192F]">
            Reports &amp; Polar Analytics
          </h1>
          <p className="text-sm text-slate-500">
            Operational KPIs, asset utilization, cargo tonnage &amp; exportable CSV / PDF briefs
          </p>
        </div>
        {can("reports:export") && (
          <div className="flex gap-2">
            <button
              onClick={exportCsv}
              className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" /> Export CSV
            </button>
            <button
              onClick={exportPdf}
              className="flex items-center gap-1.5 rounded-xl bg-[#0A192F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132B4D]"
            >
              <Download className="h-4 w-4 text-cyan-400" /> Export PDF
            </button>
          </div>
        )}
      </div>

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="font-display mb-3 text-base font-bold text-[#0A192F]">
            Asset Utilization (%)
          </h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={assetChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="Utilization" fill="#06B6D4" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="font-display mb-3 text-base font-bold text-[#0A192F]">
            Cargo Tonnage by Category (kg)
          </h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cargoWeightByCat}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="category" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="WeightKg" fill="#0A192F" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Report Selector Tabs + Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-4">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                tab === t.id
                  ? "bg-[#0A192F] text-cyan-300"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <FileText className="mr-1.5 inline h-3.5 w-3.5" />
              {t.label}
            </button>
          ))}
        </div>

        <h3 className="mt-4 font-display text-lg font-bold text-slate-900">{report.title}</h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
              <tr>
                {report.headers.map((h) => (
                  <th key={h} className="px-3 py-2.5">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-50">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-3 py-2.5 text-slate-700">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
