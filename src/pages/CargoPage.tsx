import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ExternalLink,
  Package,
  Plus,
  QrCode,
  ScanLine,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import { useAuroraData } from "../context/AuroraDataContext";
import { useAuth } from "../context/AuthContext";
import type { CargoCondition, CargoItem, CargoStatus } from "../types/aurora";
import { QrCodeModal } from "../components/QrCodeModal";
import { QrScannerModal } from "../components/QrScannerModal";
import { ActionButton } from "../components/ActionButton";
import { getConditionBadgeStyle, getStatusBadgeStyle } from "./PublicTrackPage";

const ALL_CARGO_STATUSES: CargoStatus[] = [
  "Registered",
  "Packed",
  "Ready for Dispatch",
  "Dispatched",
  "In Transit",
  "At Transit Hub",
  "Customs / Inspection",
  "Arrived at Destination",
  "Arrived at Station",
  "Received",
  "Delayed",
  "Damaged",
  "Missing",
  "Returned",
];

const ALL_CONDITIONS: CargoCondition[] = [
  "Good",
  "Under Inspection",
  "Damaged",
  "Severely Damaged",
  "Wet / Moisture Detected",
  "Temperature Excursion",
  "Packaging Compromised",
  "Missing Components",
  "Unknown",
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
  const navigate = useNavigate();

  const [viewMode, setViewMode] = useState<"all" | "damaged" | "delayed">("all");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [conditionFilter, setConditionFilter] = useState("ALL");
  const [originFilter, setOriginFilter] = useState("ALL");
  const [destFilter, setDestFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [shipmentFilter, setShipmentFilter] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [qrTarget, setQrTarget] = useState<CargoItem | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [openingScanner, setOpeningScanner] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [submittingCargo, setSubmittingCargo] = useState(false);

  // Create form
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [expeditionId, setExpeditionId] = useState("");
  const [originId, setOriginId] = useState("");
  const [destId, setDestId] = useState("");
  const [weightKg, setWeightKg] = useState("120");
  const [priority, setPriority] = useState<CargoItem["priority"]>("High");
  const [tempReq, setTempReq] = useState("Ambient Polar");
  const [isFragile, setIsFragile] = useState(false);
  const [notes, setNotes] = useState("");

  // Summary Metrics
  const totalCargo = data.cargo.length;
  const inTransitCount = data.cargo.filter((c) =>
    ["Dispatched", "In Transit", "At Transit Hub"].includes(c.status)
  ).length;
  const receivedCount = data.cargo.filter((c) => c.status === "Received").length;
  const delayedCargoCount = data.cargo.filter((c) => c.status === "Delayed").length;
  const damagedCount = data.cargo.filter(
    (c) => c.status === "Damaged" || (c.condition && c.condition !== "Good" && c.condition !== "Under Inspection")
  ).length;
  const missingCount = data.cargo.filter((c) => c.status === "Missing").length;
  const inspectionCount = data.cargo.filter(
    (c) => c.status === "Customs / Inspection" || c.condition === "Under Inspection"
  ).length;
  const delayedShipments = data.shipments.filter((s) => s.status === "Delayed");

  const filtered = data.cargo.filter((c) => {
    if (viewMode === "damaged") {
      const isDmg = c.status === "Damaged" || (c.condition && c.condition !== "Good");
      if (!isDmg) return false;
    }
    if (viewMode === "delayed" && c.status !== "Delayed") {
      return false;
    }
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.cargo_code.toLowerCase().includes(q) ||
      (c.tracking_token || "").toLowerCase().includes(q) ||
      c.title.toLowerCase().includes(q) ||
      (c.shipment_code || "").toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q);
    const matchesStatus = statusFilter === "ALL" || c.status === statusFilter;
    const matchesCond = conditionFilter === "ALL" || (c.condition || "Good") === conditionFilter;
    const matchesOrigin = originFilter === "ALL" || String(c.origin_station_id) === originFilter;
    const matchesDest = destFilter === "ALL" || String(c.destination_station_id) === destFilter;
    const matchesPriority = priorityFilter === "ALL" || c.priority === priorityFilter;
    const matchesShipment = shipmentFilter === "ALL" || String(c.shipment_id) === shipmentFilter;
    const updatedDay = (c.updated_at || "").slice(0, 10);
    const matchesFrom = !dateFrom || updatedDay >= dateFrom;
    const matchesTo = !dateTo || updatedDay <= dateTo;
    return (
      matchesSearch &&
      matchesStatus &&
      matchesCond &&
      matchesOrigin &&
      matchesDest &&
      matchesPriority &&
      matchesShipment &&
      matchesFrom &&
      matchesTo
    );
  });

  const handleScanResult = (identifier: string) => {
    setScannerOpen(false);
    const found = data.cargo.find(
      (c) =>
        (c.tracking_token || "").toLowerCase() === identifier.toLowerCase() ||
        c.cargo_code.toUpperCase() === identifier.toUpperCase()
    );
    if (!found) {
      notify(`Unknown QR / Cargo ID: "${identifier}" not found in registry.`, "error");
      return;
    }
    navigate(`/track/${found.tracking_token || found.cargo_code}`);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingCargo(true);
    const cargoCode = `CRG-AUR-${Math.floor(1000 + Math.random() * 9000)}`;
    const token = `aur-trk-${Math.random().toString(16).slice(2, 10)}`;
    const originObj = data.stations.find((s) => s.id === Number(originId));
    const destObj = data.stations.find((s) => s.id === Number(destId));
    const expObj = data.expeditions.find((x) => x.id === Number(expeditionId));

    try {
      await mutateOrQueue({
        entityType: "cargo",
        operation: "CREATE",
        summary: `Register cargo ${cargoCode} (${title})`,
        apiPath: "/api/cargo",
        method: "POST",
        payload: {
          cargo_code: cargoCode,
          tracking_token: token,
          title,
          category,
          expedition_id: expeditionId ? Number(expeditionId) : null,
          origin_station_id: originId ? Number(originId) : null,
          destination_station_id: destId ? Number(destId) : null,
          weight_kg: Number(weightKg) || 0,
          priority,
          temperature_req: tempReq,
          is_fragile: isFragile,
          current_location: originObj?.name || "NCPOR Logistics HQ, Goa",
          next_destination: destObj?.name || "Polar Station",
          notes,
          location: originObj?.name || "Staging Hub",
        },
        onSuccessUpdate: (prev, res) => ({
          ...prev,
          cargo: [
            {
              ...res.cargo,
              expedition_code: expObj?.code,
              origin_name: originObj?.name || "",
              destination_name: destObj?.name || "",
            },
            ...prev.cargo,
          ],
        }),
        optimisticUpdate: (prev) => ({
          ...prev,
          cargo: [
            {
              id: -Date.now(),
              cargo_code: cargoCode,
              tracking_token: token,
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
              condition: "Good",
              current_location: originObj?.name || "NCPOR Logistics HQ, Goa",
              current_facility: "Staging Warehouse",
              last_known_location: "",
              next_destination: destObj?.name || "",
              expected_arrival_date: null,
              last_scanned_at: new Date().toISOString(),
              last_scanned_by: user?.username || "field",
              is_fragile: isFragile,
              temperature_req: tempReq,
              hazmat_class: "None",
              registered_by: user?.username || "field",
              dispatched_at: null,
              arrived_at: null,
              received_at: null,
              notes,
              history_json: [],
              is_demo: false,
              version: 1,
              updated_at: new Date().toISOString(),
            },
            ...prev.cargo,
          ],
        }),
      });
      notify(`Cargo ${cargoCode} registered`, "success");
      setShowCreate(false);
      setTitle("");
      setNotes("");
      setIsFragile(false);
    } catch (err: any) {
      notify(err?.message || "Failed to register cargo", "error");
    } finally {
      setSubmittingCargo(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0A192F]">
            Smart Cargo Identification &amp; Package Traceability
          </h1>
          <p className="text-sm text-slate-500">
            Resolvable QR package labels, checkpoint tracking, damage evidence reporting &amp; offline synchronization
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ActionButton
            variant="cyan"
            loading={openingScanner}
            loadingLabel="Opening Scanner..."
            icon={<ScanLine className="h-4 w-4" />}
            onClick={() => {
              setOpeningScanner(true);
              setScannerOpen(true);
              setTimeout(() => setOpeningScanner(false), 180);
            }}
            className="rounded-xl px-4 py-2.5 text-xs"
          >
            Scan Cargo QR
          </ActionButton>
          {can("cargo:write") && (
            <ActionButton
              variant="primary"
              icon={<Plus className="h-4 w-4 text-cyan-400" />}
              onClick={() => {
                setExpeditionId(String(data.expeditions[0]?.id || ""));
                setOriginId(String(data.stations.find((s) => s.code === "NCPOR-GOA")?.id || data.stations[0]?.id || ""));
                setDestId(String(data.stations.find((s) => s.code === "BHARATI")?.id || data.stations[0]?.id || ""));
                setShowCreate(true);
              }}
              className="rounded-xl px-4 py-2.5 text-xs"
            >
              Register Cargo
            </ActionButton>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        <SummaryCard label="Total Cargo" value={totalCargo} onClick={() => setViewMode("all")} active={viewMode === "all"} />
        <SummaryCard label="In Transit" value={inTransitCount} tone="text-blue-700" onClick={() => { setViewMode("all"); setStatusFilter("In Transit"); }} />
        <SummaryCard label="Received" value={receivedCount} tone="text-emerald-700" onClick={() => { setViewMode("all"); setStatusFilter("Received"); }} />
        <SummaryCard label="Delayed" value={delayedCargoCount + delayedShipments.length} tone="text-amber-700" onClick={() => setViewMode("delayed")} active={viewMode === "delayed"} />
        <SummaryCard label="Damaged" value={damagedCount} tone="text-orange-700" onClick={() => setViewMode("damaged")} active={viewMode === "damaged"} />
        <SummaryCard label="Missing" value={missingCount} tone="text-red-700" onClick={() => { setViewMode("all"); setStatusFilter("Missing"); }} />
        <SummaryCard label="Inspection" value={inspectionCount} tone="text-amber-800" onClick={() => { setViewMode("all"); setConditionFilter("Under Inspection"); }} />
      </div>

      {/* View Mode Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setViewMode("all")}
          className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
            viewMode === "all" ? "bg-[#0A192F] text-cyan-300" : "bg-white text-slate-600 ring-1 ring-slate-200"
          }`}
        >
          All Packages ({totalCargo})
        </button>
        <button
          onClick={() => setViewMode("damaged")}
          className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
            viewMode === "damaged" ? "bg-orange-600 text-white" : "bg-orange-50 text-orange-800 ring-1 ring-orange-200"
          }`}
        >
          <ShieldAlert className="h-3.5 w-3.5" /> Damaged Cargo Queue ({damagedCount})
        </button>
        <button
          onClick={() => setViewMode("delayed")}
          className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
            viewMode === "delayed" ? "bg-amber-600 text-white" : "bg-amber-50 text-amber-900 ring-1 ring-amber-200"
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5" /> Delayed Cargo &amp; Shipments ({delayedCargoCount + delayedShipments.length})
        </button>
      </div>

      {/* Delayed Shipments Banner when in delayed view */}
      {viewMode === "delayed" && delayedShipments.length > 0 && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs">
          <div className="font-bold text-amber-950">Delayed Vessels / Convoys ({delayedShipments.length})</div>
          <div className="mt-2 space-y-1.5">
            {delayedShipments.map((s) => (
              <div key={s.id} className="rounded-lg bg-white px-3 py-2 text-amber-900">
                <strong className="font-mono">{s.shipment_code}</strong> — {s.vessel_or_vehicle}: {s.delay_reason}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Multi-Filters & Search */}
      <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, QR token, product, shipment..."
            className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-xs"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs">
          <option value="ALL">Status: All</option>
          {ALL_CARGO_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={conditionFilter} onChange={(e) => setConditionFilter(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs">
          <option value="ALL">Condition: All</option>
          {ALL_CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={originFilter} onChange={(e) => setOriginFilter(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs">
          <option value="ALL">Origin: All</option>
          {data.stations.map((s) => <option key={s.id} value={s.id}>{s.code}</option>)}
        </select>
        <select value={destFilter} onChange={(e) => setDestFilter(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs">
          <option value="ALL">Dest: All</option>
          {data.stations.map((s) => <option key={s.id} value={s.id}>{s.code}</option>)}
        </select>
        <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs">
          <option value="ALL">Priority: All</option>
          <option>Critical</option>
          <option>High</option>
          <option>Standard</option>
          <option>Low</option>
        </select>
        <select value={shipmentFilter} onChange={(e) => setShipmentFilter(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs">
          <option value="ALL">Shipment: All</option>
          {data.shipments.map((sh) => <option key={sh.id} value={sh.id}>{sh.shipment_code}</option>)}
        </select>
      </div>

      {/* Date Range Row */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
        <span>Updated Date Range:</span>
        <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1" />
        <span>to</span>
        <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1" />
        {(statusFilter !== "ALL" || conditionFilter !== "ALL" || originFilter !== "ALL" || destFilter !== "ALL" || priorityFilter !== "ALL" || shipmentFilter !== "ALL" || dateFrom || dateTo || search) && (
          <button
            onClick={() => {
              setSearch(""); setStatusFilter("ALL"); setConditionFilter("ALL");
              setOriginFilter("ALL"); setDestFilter("ALL"); setPriorityFilter("ALL");
              setShipmentFilter("ALL"); setDateFrom(""); setDateTo("");
            }}
            className="font-semibold text-cyan-700 hover:underline"
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* Upgraded Cargo Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Cargo ID</th>
                <th className="px-4 py-3">Product / Category</th>
                <th className="px-4 py-3">Origin → Destination</th>
                <th className="px-4 py-3">Current Location</th>
                <th className="px-4 py-3">Weight</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Condition</th>
                <th className="px-4 py-3">Last Updated</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono">
                    <button
                      onClick={() => navigate(`/track/${item.tracking_token || item.cargo_code}`)}
                      className="font-bold text-cyan-800 hover:underline"
                    >
                      {item.cargo_code}
                    </button>
                    <div className="text-[10px] text-slate-400">{item.priority}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{item.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {item.category} {item.shipment_code ? `• ${item.shipment_code}` : ""}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    <div>{item.origin_name || "Origin"}</div>
                    <div className="text-[11px] font-medium text-cyan-700">→ {item.destination_name || "Station"}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    <div className="max-w-[190px] truncate font-medium">{item.current_location || "Staging"}</div>
                    <div className="max-w-[190px] truncate text-[10px] text-slate-400">{item.current_facility}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-700">{item.weight_kg} kg</td>
                  <td className="px-4 py-3">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeStyle(item.status)}`}>
                      {item.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getConditionBadgeStyle(item.condition || "Good")}`}>
                      {item.condition && item.condition !== "Good" && <AlertCircle className="h-3 w-3" />}
                      {item.condition || "Good"}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                    {new Date(item.updated_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1.5">
                      <ActionButton
                        variant="outline"
                        onClick={() => setQrTarget(item)}
                        icon={<QrCode className="h-3.5 w-3.5" />}
                        className="rounded-lg px-2.5 py-1 text-[11px]"
                        title="Industrial Printable QR Label"
                      >
                        Label
                      </ActionButton>
                      <ActionButton
                        variant="primary"
                        onClick={() => navigate(`/track/${item.tracking_token || item.cargo_code}`)}
                        icon={<ExternalLink className="h-3 w-3" />}
                        className="rounded-lg px-2.5 py-1 text-[11px]"
                      >
                        Track
                      </ActionButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Industrial QR Label Modal */}
      {qrTarget && (
        <QrCodeModal
          code={qrTarget.cargo_code}
          trackingToken={qrTarget.tracking_token}
          title={qrTarget.title}
          subtitle={`${qrTarget.category} • ${qrTarget.destination_name || "Polar Station"}`}
          metadata={[
            { label: "Origin", value: qrTarget.origin_name || "NCPOR Goa" },
            { label: "Destination", value: qrTarget.destination_name || "Polar Station" },
            { label: "Priority", value: qrTarget.priority },
            { label: "Weight", value: `${qrTarget.weight_kg} kg` },
            { label: "Shipment Ref", value: qrTarget.shipment_code || "Unassigned" },
            { label: "Handling", value: `${qrTarget.is_fragile ? "FRAGILE • " : ""}${qrTarget.temperature_req}` },
          ]}
          onClose={() => setQrTarget(null)}
        />
      )}

      {/* Built-in QR Scanner Modal */}
      {scannerOpen && (
        <QrScannerModal
          onScanCode={handleScanResult}
          onClose={() => setScannerOpen(false)}
          title="Scan Smart Cargo QR Label"
        />
      )}

      {/* Register Cargo Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form onSubmit={handleRegister} className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#0A192F]">
                <Package className="h-5 w-5 text-cyan-600" /> Register New Smart Cargo
              </h2>
              <button type="button" onClick={() => setShowCreate(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Product / Cargo Description</label>
              <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Cryogenic Sample Dewar Tank" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Category</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Expedition</label>
                <select value={expeditionId} onChange={(e) => setExpeditionId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  {data.expeditions.map((x) => <option key={x.id} value={x.id}>{x.code}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Origin Hub</label>
                <select value={originId} onChange={(e) => setOriginId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  {data.stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Destination Station</label>
                <select value={destId} onChange={(e) => setDestId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  {data.stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Weight (kg)</label>
                <input type="number" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Priority</label>
                <select value={priority} onChange={(e) => setPriority(e.target.value as CargoItem["priority"])} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  <option>Critical</option>
                  <option>High</option>
                  <option>Standard</option>
                  <option>Low</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Thermal Req</label>
                <input value={tempReq} onChange={(e) => setTempReq(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input type="checkbox" checked={isFragile} onChange={(e) => setIsFragile(e.target.checked)} />
              Mark Package as FRAGILE / Shock-Sensitive
            </label>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Handling Notes</label>
              <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Special handling or packaging details..." className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowCreate(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700">Cancel</button>
              <ActionButton type="submit" variant="primary" loading={submittingCargo} loadingLabel="Saving..." className="rounded-lg px-4 py-2 text-xs">
                Register &amp; Mint QR Token
              </ActionButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  tone = "text-[#0A192F]",
  onClick,
  active = false,
}: {
  label: string;
  value: number;
  tone?: string;
  onClick?: () => void;
  active?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-xl border bg-white p-3 text-left shadow-xs transition hover:border-cyan-400 ${
        active ? "border-cyan-500 ring-1 ring-cyan-300" : "border-slate-200"
      }`}
    >
      <div className="text-[11px] font-medium text-slate-500">{label}</div>
      <div className={`mt-1 font-display text-xl font-bold ${tone}`}>{value}</div>
    </button>
  );
}
