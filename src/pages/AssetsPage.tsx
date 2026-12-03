import React, { useState } from "react";
import { CheckCircle, Plus, QrCode, Wrench, X } from "lucide-react";
import { useAuroraData } from "../context/AuroraDataContext";
import { useAuth } from "../context/AuthContext";
import type { AssetItem } from "../types/aurora";
import { QrCodeModal } from "../components/QrCodeModal";
import { apiFetch } from "../lib/apiClient";

export function AssetsPage() {
  const { data, refreshData, notify } = useAuroraData();
  const { can } = useAuth();
  const [qrAsset, setQrAsset] = useState<AssetItem | null>(null);
  const [showAddAsset, setShowAddAsset] = useState(false);
  const [showMaintModal, setShowMaintModal] = useState<AssetItem | null>(null);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("Scientific Instruments");
  const [stationId, setStationId] = useState("");
  const [dept, setDept] = useState("Glaciology Division");
  const [custodian, setCustodian] = useState("");
  const [locationDetail, setLocationDetail] = useState("");

  const [maintType, setMaintType] = useState("Preventive");
  const [maintDesc, setMaintDesc] = useState("");
  const [maintDate, setMaintDate] = useState("2026-12-10");
  const [techName, setTechName] = useState("Rohan Verma [DEMO]");

  const handleAddAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/api/assets", {
        method: "POST",
        body: JSON.stringify({
          name,
          category,
          station_id: stationId ? Number(stationId) : null,
          owner_department: dept,
          custodian_name: custodian,
          location_detail: locationDetail,
        }),
      });
      notify("Asset registered in polar registry", "success");
      setShowAddAsset(false);
      setName("");
      await refreshData();
    } catch (err: any) {
      notify(err?.message || "Failed to register asset", "error");
    }
  };

  const updateCondition = async (asset: AssetItem, condition: AssetItem["condition"]) => {
    try {
      await apiFetch(`/api/assets/${asset.id}`, {
        method: "PATCH",
        body: JSON.stringify({ condition, event_note: "Condition Updated" }),
      });
      notify(`${asset.asset_code} marked ${condition}`, "success");
      await refreshData();
    } catch (err: any) {
      notify(err?.message || "Update failed", "error");
    }
  };

  const handleScheduleMaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showMaintModal) return;
    try {
      await apiFetch("/api/maintenance", {
        method: "POST",
        body: JSON.stringify({
          asset_id: showMaintModal.id,
          maintenance_type: maintType,
          description: maintDesc,
          technician_name: techName,
          scheduled_date: maintDate,
        }),
      });
      notify("Maintenance scheduled", "success");
      setShowMaintModal(null);
      setMaintDesc("");
      await refreshData();
    } catch (err: any) {
      notify(err?.message || "Failed to schedule maintenance", "error");
    }
  };

  const completeMaint = async (id: number) => {
    try {
      await apiFetch(`/api/maintenance/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "Completed" }),
      });
      notify("Maintenance marked completed & asset restored to Operational", "success");
      await refreshData();
    } catch (err: any) {
      notify(err?.message || "Failed to complete maintenance", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0A192F]">
            Polar Asset &amp; Maintenance Registry
          </h1>
          <p className="text-sm text-slate-500">
            Equipment ownership, station deployment, QR tags, condition monitoring &amp; repairs
          </p>
        </div>
        {can("assets:write") && (
          <button
            onClick={() => {
              setStationId(String(data.stations[0]?.id || ""));
              setShowAddAsset(true);
            }}
            className="flex items-center gap-2 rounded-xl bg-[#0A192F] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#132B4D]"
          >
            <Plus className="h-4 w-4 text-cyan-400" /> Register Asset
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.assets.map((asset) => (
          <div
            key={asset.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-800">
                  {asset.asset_code}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    asset.condition === "Operational"
                      ? "bg-emerald-100 text-emerald-700"
                      : asset.condition === "Under Repair"
                        ? "bg-red-100 text-red-700"
                        : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {asset.condition}
                </span>
              </div>
              <h3 className="mt-2 font-semibold text-slate-900">{asset.name}</h3>
              <p className="text-xs text-slate-500">
                {asset.category} • {asset.owner_department}
              </p>

              <div className="mt-3 space-y-1 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                <div>
                  <strong>Station:</strong> {asset.station_name || "Unassigned"}
                </div>
                <div>
                  <strong>Location:</strong> {asset.location_detail}
                </div>
                <div>
                  <strong>Custodian:</strong> {asset.custodian_name}
                </div>
                <div>
                  <strong>Utilization:</strong> {asset.utilization_pct}% • Next Maint:{" "}
                  {asset.next_maintenance_at?.slice(0, 10) || "TBD"}
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <div className="flex gap-1.5">
                <button
                  onClick={() => setQrAsset(asset)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  <QrCode className="inline h-3.5 w-3.5" /> QR
                </button>
                {can("assets:write") && (
                  <button
                    onClick={() => setShowMaintModal(asset)}
                    className="rounded-lg bg-cyan-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-cyan-700"
                  >
                    <Wrench className="inline h-3.5 w-3.5" /> Schedule Service
                  </button>
                )}
              </div>

              {can("assets:write") && (
                <select
                  value={asset.condition}
                  onChange={(e) =>
                    updateCondition(asset, e.target.value as AssetItem["condition"])
                  }
                  className="rounded-lg border border-slate-200 px-2 py-1 text-[11px]"
                >
                  <option>Operational</option>
                  <option>Needs Inspection</option>
                  <option>Under Repair</option>
                  <option>Decommissioned</option>
                </select>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Maintenance Schedule Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="font-display mb-3 text-lg font-bold text-[#0A192F]">
          Scheduled &amp; Historical Maintenance Logs
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Asset</th>
                <th className="px-3 py-2.5">Type</th>
                <th className="px-3 py-2.5">Work Description</th>
                <th className="px-3 py-2.5">Technician</th>
                <th className="px-3 py-2.5">Scheduled</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.maintenance.map((m) => (
                <tr key={m.id}>
                  <td className="px-3 py-2.5 font-mono font-semibold text-cyan-800">
                    {m.asset_code}
                    <div className="font-sans font-normal text-slate-600">{m.asset_name}</div>
                  </td>
                  <td className="px-3 py-2.5">{m.maintenance_type}</td>
                  <td className="px-3 py-2.5 text-slate-700">{m.description}</td>
                  <td className="px-3 py-2.5">{m.technician_name}</td>
                  <td className="px-3 py-2.5 font-mono">{m.scheduled_date?.slice(0, 10)}</td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        m.status === "Completed"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {m.status}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {can("assets:write") && m.status !== "Completed" && (
                      <button
                        onClick={() => completeMaint(m.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle className="h-3.5 w-3.5" /> Complete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {qrAsset && (
        <QrCodeModal
          code={qrAsset.asset_code}
          title={qrAsset.name}
          subtitle={`${qrAsset.station_name} • ${qrAsset.location_detail}`}
          metadata={[
            { label: "Condition", value: qrAsset.condition },
            { label: "Custodian", value: qrAsset.custodian_name },
            { label: "Serial", value: qrAsset.serial_number || "N/A" },
            { label: "Department", value: qrAsset.owner_department },
          ]}
          onClose={() => setQrAsset(null)}
        />
      )}

      {showAddAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form onSubmit={handleAddAsset} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-display text-lg font-bold text-[#0A192F]">Register Equipment Asset</h3>
              <button type="button" onClick={() => setShowAddAsset(false)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <input required placeholder="Asset Name" value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="Category" value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <select value={stationId} onChange={(e) => setStationId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                {data.stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <input required placeholder="Owner Department" value={dept} onChange={(e) => setDept(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input required placeholder="Custodian Name" value={custodian} onChange={(e) => setCustodian(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input placeholder="Location Detail" value={locationDetail} onChange={(e) => setLocationDetail(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddAsset(false)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button>
              <button type="submit" className="rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-semibold text-white">Save Asset</button>
            </div>
          </form>
        </div>
      )}

      {showMaintModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form onSubmit={handleScheduleMaint} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-display text-lg font-bold text-[#0A192F]">Schedule Maintenance ({showMaintModal.asset_code})</h3>
              <button type="button" onClick={() => setShowMaintModal(null)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <select value={maintType} onChange={(e) => setMaintType(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option>Preventive</option>
              <option>Corrective</option>
              <option>Calibration</option>
              <option>Emergency Repair</option>
            </select>
            <textarea required rows={3} placeholder="Maintenance description..." value={maintDesc} onChange={(e) => setMaintDesc(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input required placeholder="Technician Name" value={techName} onChange={(e) => setTechName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input type="date" required value={maintDate} onChange={(e) => setMaintDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowMaintModal(null)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button>
              <button type="submit" className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white">Schedule</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
