import React, { useState } from "react";
import { AlertCircle, History, Package, Plus, QrCode, ScanLine, Search, X } from "lucide-react";
import { useAuroraData } from "../context/AuroraDataContext";
import { useAuth } from "../context/AuthContext";
import type { CargoItem, CargoStatus } from "../types/aurora";
import { QrCodeModal } from "../components/QrCodeModal";
import { QrScannerModal } from "../components/QrScannerModal";

const ALL_CARGO_STATUSES: CargoStatus[] = [
  "Registered",
  "Packed",
  "Ready for Dispatch",
  "Dispatched",
  "In Transit",
  "Arrived at Station",
  "Received",
  "Damaged",
  "Missing",
];

const CATEGORIES = [
  "Scientific Instruments",
  "Food Supplies",
  "Medical Supplies",
  "Fuel",
  "Spare Parts",
  "Communication Equipment",
  "Research Equipment",
];

export function CargoPage() {
  const { data, mutateOrQueue, notify } = useAuroraData();
  const { can, user } = useAuth();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [qrTarget, setQrTarget] = useState<CargoItem | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannedItem, setScannedItem] = useState<CargoItem | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [scanLocation, setScanLocation] = useState("Maitri Receiving Gate");

  // Create form
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [expeditionId, setExpeditionId] = useState("");
  const [originId, setOriginId] = useState("");
  const [destId, setDestId] = useState("");
  const [weightKg, setWeightKg] = useState("120");
  const [priority, setPriority] = useState<CargoItem["priority"]>("High");
  const [tempReq, setTempReq] = useState("Ambient Polar");
  const [notes, setNotes] = useState("");

  const filtered = data.cargo.filter((c) => {
    const matchesSearch =
      !search ||
      c.cargo_code.toLowerCase().includes(search.toLowerCase()) ||
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      c.category.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "ALL" || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleScanResult = (code: string) => {
    setScannerOpen(false);
    const found = data.cargo.find(
      (c) => c.cargo_code.toUpperCase() === code.trim().toUpperCase()
    );
    if (!found) {
      notify(`No cargo found for QR code "${code}"`, "warning");
      return;
    }
    setScannedItem(found);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const cargoCode = `CRG-AUR-${Math.floor(1000 + Math.random() * 9000)}`;
    const originObj = data.stations.find((s) => s.id === Number(originId));
    const destObj = data.stations.find((s) => s.id === Number(destId));
    const expObj = data.expeditions.find((x) => x.id === Number(expeditionId));

    await mutateOrQueue({
      entityType: "cargo",
      operation: "CREATE",
      summary: `Register cargo ${cargoCode} (${title})`,
      apiPath: "/api/cargo",
      method: "POST",
      payload: {
        cargo_code: cargoCode,
        title,
        category,
        expedition_id: expeditionId ? Number(expeditionId) : null,
        origin_station_id: originId ? Number(originId) : null,
        destination_station_id: destId ? Number(destId) : null,
        weight_kg: Number(weightKg) || 0,
        priority,
        temperature_req: tempReq,
        notes,
        location: originObj?.name || "Staging Hub",
      },
      optimisticUpdate: (prev) => ({
        ...prev,
        cargo: [
          {
            id: -Date.now(),
            cargo_code: cargoCode,
            title,
            category,
            expedition_id: expeditionId ? Number(expeditionId) : null,
            expedition_code: expObj?.code,
            origin_station_id: originId ? Number(originId) : null,
            origin_name: originObj?.name || "",
            destination_station_id: destId ? Number(destId) : null,
            destination_name: destObj?.name || "",
            shipment_id: null,
            weight_kg: Number(weightKg) || 0,
            volume_m3: 0.5,
            priority,
            status: "Registered",
            temperature_req: tempReq,
            hazmat_class: "None",
            registered_by: user?.username || "field",
            dispatched_at: null,
            arrived_at: null,
            received_at: null,
            notes,
            history_json: [
              {
                timestamp: new Date().toISOString(),
                status: "Registered",
                location: originObj?.name || "Offline Entry",
                actor: user?.username || "field",
                notes: "Registered",
              },
            ],
            is_demo: false,
            version: 1,
            updated_at: new Date().toISOString(),
          },
          ...prev.cargo,
        ],
      }),
    });

    setShowCreate(false);
    setTitle("");
    setNotes("");
  };

  const updateCargoStatus = async (item: CargoItem, nextStatus: CargoStatus) => {
    const newEntry = {
      timestamp: new Date().toISOString(),
      status: nextStatus,
      location: scanLocation,
      actor: user?.username || "operator",
      notes: `Updated via Smart Cargo (${scanLocation})`,
    };
    await mutateOrQueue({
      entityType: "cargo",
      entityId: item.id,
      operation: "UPDATE",
      baseVersion: item.version,
      summary: `Cargo ${item.cargo_code} → ${nextStatus}`,
      apiPath: `/api/cargo/${item.id}`,
      method: "PATCH",
      payload: {
        status: nextStatus,
        scan_location: scanLocation,
        notes: newEntry.notes,
      },
      optimisticUpdate: (prev) => ({
        ...prev,
        cargo: prev.cargo.map((c) =>
          c.id === item.id
            ? {
                ...c,
                status: nextStatus,
                history_json: [...(c.history_json || []), newEntry],
              }
            : c
        ),
      }),
    });
    if (scannedItem?.id === item.id) {
      setScannedItem({
        ...item,
        status: nextStatus,
        history_json: [...(item.history_json || []), newEntry],
      });
    }
  };

  const flaggedCount = data.cargo.filter(
    (c) => c.status === "Damaged" || c.status === "Missing"
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0A192F]">
            Smart Cargo &amp; QR Tracking
          </h1>
          <p className="text-sm text-slate-500">
            End-to-end polar cargo lifecycle, QR label generation, mobile camera scanning &amp; offline checkpoint updates
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setScannerOpen(true)}
            className="flex items-center gap-2 rounded-xl bg-cyan-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-cyan-700"
          >
            <ScanLine className="h-4 w-4" /> Scan Cargo QR
          </button>
          {can("cargo:write") && (
            <button
              onClick={() => {
                setExpeditionId(String(data.expeditions[0]?.id || ""));
                setOriginId(String(data.stations.find((s) => s.code === "CAPETOWN-FWD")?.id || data.stations[0]?.id || ""));
                setDestId(String(data.stations.find((s) => s.code === "MAITRI")?.id || data.stations[0]?.id || ""));
                setShowCreate(true);
              }}
              className="flex items-center gap-2 rounded-xl bg-[#0A192F] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#132B4D]"
            >
              <Plus className="h-4 w-4 text-cyan-400" /> Register Cargo
            </button>
          )}
        </div>
      </div>

      {flaggedCount > 0 && (
        <div className="flex items-center justify-between rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-amber-600" />
            <strong>Attention:</strong> {flaggedCount} cargo shipment(s) are flagged as{" "}
            <strong>Damaged</strong> or <strong>Missing</strong>.
          </span>
          <button
            onClick={() => setStatusFilter("Missing")}
            className="rounded-lg bg-amber-600 px-3 py-1 font-semibold text-white hover:bg-amber-700"
          >
            Filter Missing
          </button>
        </div>
      )}

      {/* Search & Status Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Cargo ID, title, or category..."
            className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-xs focus:border-cyan-600 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700"
        >
          <option value="ALL">All Statuses ({data.cargo.length})</option>
          {ALL_CARGO_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Cargo Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Cargo ID</th>
                <th className="px-4 py-3">Manifest Item</th>
                <th className="px-4 py-3">Route</th>
                <th className="px-4 py-3">Weight / Cond.</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono font-bold text-cyan-800">
                    {item.cargo_code}
                    <div className="text-[10px] font-normal text-slate-400">
                      {item.priority} Priority
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{item.title}</div>
                    <div className="text-[11px] text-slate-500">{item.category}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    <div>{item.origin_name || "Origin"}</div>
                    <div className="text-[11px] text-cyan-700">→ {item.destination_name || "Station"}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    <div className="font-mono">{item.weight_kg} kg</div>
                    <div className="text-[11px] text-slate-400">{item.temperature_req}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        item.status === "Missing" || item.status === "Damaged"
                          ? "bg-red-100 text-red-700"
                          : item.status === "Received"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-sky-100 text-sky-800"
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1.5">
                      <button
                        onClick={() => setQrTarget(item)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                        title="Generate QR Code"
                      >
                        <QrCode className="inline h-3.5 w-3.5" /> QR
                      </button>
                      <button
                        onClick={() => setScannedItem(item)}
                        className="rounded-lg bg-[#0A192F] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#132B4D]"
                      >
                        Track / Update
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* QR Code Modal */}
      {qrTarget && (
        <QrCodeModal
          code={qrTarget.cargo_code}
          title={qrTarget.title}
          subtitle={`${qrTarget.category} • ${qrTarget.destination_name || "Polar Station"}`}
          metadata={[
            { label: "Status", value: qrTarget.status },
            { label: "Weight", value: `${qrTarget.weight_kg} kg` },
            { label: "Thermal", value: qrTarget.temperature_req },
            { label: "Priority", value: qrTarget.priority },
          ]}
          onClose={() => setQrTarget(null)}
        />
      )}

      {/* QR Scanner Modal */}
      {scannerOpen && (
        <QrScannerModal
          onScanCode={handleScanResult}
          onClose={() => setScannerOpen(false)}
          title="Scan Smart Cargo QR Label"
        />
      )}

      {/* Cargo Detail & Status Transition Modal */}
      {scannedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="rounded bg-cyan-50 px-2 py-0.5 font-mono text-xs font-bold text-cyan-800">
                  {scannedItem.cargo_code}
                </span>
                <h2 className="mt-1 font-display text-lg font-bold text-slate-900">
                  {scannedItem.title}
                </h2>
              </div>
              <button onClick={() => setScannedItem(null)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-xs">
              <div>
                <span className="text-slate-400">Current Status</span>
                <div className="font-bold text-slate-900">{scannedItem.status}</div>
              </div>
              <div>
                <span className="text-slate-400">Destination</span>
                <div className="font-semibold text-slate-800">{scannedItem.destination_name}</div>
              </div>
              <div>
                <span className="text-slate-400">Hazmat / Thermal</span>
                <div className="text-slate-700">
                  {scannedItem.hazmat_class} • {scannedItem.temperature_req}
                </div>
              </div>
              <div>
                <span className="text-slate-400">Notes</span>
                <div className="text-slate-700">{scannedItem.notes || "—"}</div>
              </div>
            </div>

            {can("cargo:write") && (
              <div className="mt-4 rounded-xl border border-slate-200 p-3">
                <label className="block text-[11px] font-bold uppercase text-slate-500">
                  Checkpoint Location &amp; Status Transition
                </label>
                <input
                  type="text"
                  value={scanLocation}
                  onChange={(e) => setScanLocation(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  placeholder="Checkpoint location..."
                />
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {ALL_CARGO_STATUSES.map((st) => (
                    <button
                      key={st}
                      onClick={() => updateCargoStatus(scannedItem, st)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                        scannedItem.status === st
                          ? "bg-cyan-600 text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-4">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase text-slate-500">
                <History className="h-3.5 w-3.5" /> Movement History
              </h3>
              <div className="mt-2 space-y-2">
                {(scannedItem.history_json || []).map((h, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div className="flex justify-between font-semibold text-slate-800">
                      <span>
                        {h.status} — {h.location}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {new Date(h.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      By {h.actor}: {h.notes}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Register Cargo Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form
            onSubmit={handleRegister}
            className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#0A192F]">
                <Package className="h-5 w-5 text-cyan-600" /> Register New Cargo
              </h2>
              <button type="button" onClick={() => setShowCreate(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Cargo Description</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Cryogenic Sample Dewar Tank"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Expedition</label>
                <select
                  value={expeditionId}
                  onChange={(e) => setExpeditionId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {data.expeditions.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.code}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Origin Hub</label>
                <select
                  value={originId}
                  onChange={(e) => setOriginId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {data.stations.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Destination Station</label>
                <select
                  value={destId}
                  onChange={(e) => setDestId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {data.stations.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Weight (kg)</label>
                <input
                  type="number"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Priority</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as CargoItem["priority"])}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option>Critical</option>
                  <option>High</option>
                  <option>Standard</option>
                  <option>Low</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Thermal Req</label>
                <input
                  value={tempReq}
                  onChange={(e) => setTempReq(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Handling Notes</label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Special handling or packaging details..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-semibold text-white"
              >
                Register &amp; Generate ID
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
