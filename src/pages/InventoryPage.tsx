import React, { useState } from "react";
import { AlertTriangle, ArrowDownUp, Box, Plus, Send, X } from "lucide-react";
import { useAuroraData } from "../context/AuroraDataContext";
import { useAuth } from "../context/AuthContext";
import type { InventoryItem } from "../types/aurora";
import { apiFetch } from "../lib/apiClient";
import { ActionButton } from "../components/ActionButton";

export function InventoryPage() {
  const { data, mutateOrQueue, patchSnapshot, notify } = useAuroraData();
  const { can } = useAuth();
  const [stationFilter, setStationFilter] = useState<string>("ALL");
  const [adjustTarget, setAdjustTarget] = useState<InventoryItem | null>(null);
  const [txType, setTxType] = useState<"Consumption" | "Restock">("Consumption");
  const [delta, setDelta] = useState("1");
  const [txNotes, setTxNotes] = useState("");
  const [savingStock, setSavingStock] = useState(false);

  const [showResupply, setShowResupply] = useState(false);
  const [resupplyItem, setResupplyItem] = useState<InventoryItem | null>(null);
  const [reqQty, setReqQty] = useState("20");
  const [reqUrgency, setReqUrgency] = useState<"Critical" | "High" | "Normal">("High");
  const [reqNotes, setReqNotes] = useState("");
  const [submittingResupply, setSubmittingResupply] = useState(false);
  const [busyResupplyId, setBusyResupplyId] = useState<number | null>(null);

  const [showAddStock, setShowAddStock] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCat, setNewCat] = useState("Fuel");
  const [newStationId, setNewStationId] = useState("");
  const [newUnit, setNewUnit] = useState("Units");
  const [newQty, setNewQty] = useState("25");
  const [newMin, setNewMin] = useState("10");

  const filtered = data.inventory.filter(
    (i) => stationFilter === "ALL" || String(i.station_id) === stationFilter
  );

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setSavingStock(true);
    const amt = Math.abs(Number(delta) || 0);
    const nextQty =
      txType === "Consumption"
        ? Math.max(0, adjustTarget.quantity - amt)
        : adjustTarget.quantity + amt;

    try {
      await mutateOrQueue({
        entityType: "inventory",
        entityId: adjustTarget.id,
        operation: "UPDATE",
        baseVersion: adjustTarget.version,
        summary: `${txType} ${amt} ${adjustTarget.unit} on ${adjustTarget.sku}`,
        apiPath: `/api/inventory/${adjustTarget.id}`,
        method: "PATCH",
        payload: {
          tx_type: txType,
          quantity_delta: amt,
          notes: txNotes || `${txType} logged`,
        },
        onSuccessUpdate: (prev, res) => ({
          ...prev,
          inventory: prev.inventory.map((item) =>
            item.id === adjustTarget.id ? { ...item, ...res.item } : item
          ),
        }),
        optimisticUpdate: (prev) => ({
          ...prev,
          inventory: prev.inventory.map((item) =>
            item.id === adjustTarget.id ? { ...item, quantity: nextQty } : item
          ),
        }),
      });
      notify(`Updated stock for ${adjustTarget.sku}`, "success");
      setAdjustTarget(null);
      setTxNotes("");
    } catch (err: any) {
      notify(err?.message || "Failed to update stock", "error");
    } finally {
      setSavingStock(false);
    }
  };

  const handleCreateResupply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resupplyItem) return;
    setSubmittingResupply(true);
    const tempCode = `RSQ-${Date.now().toString().slice(-6)}`;
    try {
      await mutateOrQueue({
        entityType: "resupply",
        operation: "CREATE",
        summary: `Resupply ${resupplyItem.item_name} (${reqQty} ${resupplyItem.unit})`,
        apiPath: "/api/resupply",
        method: "POST",
        payload: {
          station_id: resupplyItem.station_id,
          inventory_id: resupplyItem.id,
          item_name: resupplyItem.item_name,
          category: resupplyItem.category,
          requested_qty: Number(reqQty),
          unit: resupplyItem.unit,
          urgency: reqUrgency,
          notes: reqNotes,
        },
        onSuccessUpdate: (prev, res) => ({
          ...prev,
          resupply: [
            { ...res.resupply, station_name: resupplyItem.station_name },
            ...prev.resupply,
          ],
        }),
        optimisticUpdate: (prev) => ({
          ...prev,
          resupply: [
            {
              id: -Date.now(),
              request_code: tempCode,
              station_id: resupplyItem.station_id,
              station_name: resupplyItem.station_name,
              inventory_id: resupplyItem.id,
              item_name: resupplyItem.item_name,
              category: resupplyItem.category,
              requested_qty: Number(reqQty),
              unit: resupplyItem.unit,
              urgency: reqUrgency,
              status: "Pending",
              requested_by: "offline-user",
              approved_by: null,
              shipment_id: null,
              notes: reqNotes,
              is_demo: false,
              version: 1,
              updated_at: new Date().toISOString(),
            },
            ...prev.resupply,
          ],
        }),
      });
      notify("Resupply request submitted", "success");
      setShowResupply(false);
      setReqNotes("");
    } catch (err: any) {
      notify(err?.message || "Failed to create resupply request", "error");
    } finally {
      setSubmittingResupply(false);
    }
  };

  const updateResupplyStatus = async (id: number, status: string) => {
    setBusyResupplyId(id);
    try {
      const res = await apiFetch<{ resupply: any }>(`/api/resupply/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      patchSnapshot((prev) => ({
        ...prev,
        resupply: prev.resupply.map((r) => (r.id === id ? { ...r, ...res.resupply } : r)),
      }));
      notify(`Resupply request updated to ${status}`, "success");
    } catch (err: any) {
      notify(err?.message || "Failed to update resupply", "error");
    } finally {
      setBusyResupplyId(null);
    }
  };

  const handleAddStock = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ item: InventoryItem }>("/api/inventory", {
        method: "POST",
        body: JSON.stringify({
          item_name: newName,
          category: newCat,
          station_id: Number(newStationId),
          unit: newUnit,
          quantity: Number(newQty),
          min_stock_level: Number(newMin),
          reorder_level: Number(newMin) * 2,
        }),
      });
      const stObj = data.stations.find((s) => s.id === Number(newStationId));
      patchSnapshot((prev) => ({
        ...prev,
        inventory: [...prev.inventory, { ...res.item, station_name: stObj?.name || "" }],
      }));
      notify("Inventory SKU created", "success");
      setShowAddStock(false);
      setNewName("");
    } catch (err: any) {
      notify(err?.message || "Failed to create SKU", "error");
    }
  };

  const isExpiringSoon = (expiry: string | null) => {
    if (!expiry) return false;
    const diffDays = (new Date(expiry).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    return diffDays <= 45;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0A192F]">
            Station Inventory &amp; Resupply
          </h1>
          <p className="text-sm text-slate-500">
            Station-wise stock levels, offline consumption logging, expiry alerts &amp; resupply workflow
          </p>
        </div>
        <div className="flex gap-2">
          <select
            value={stationFilter}
            onChange={(e) => setStationFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
          >
            <option value="ALL">All Stations</option>
            {data.stations.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          {can("inventory:write") && (
            <button
              onClick={() => {
                setNewStationId(String(data.stations[0]?.id || ""));
                setShowAddStock(true);
              }}
              className="flex items-center gap-1.5 rounded-xl bg-[#0A192F] px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-4 w-4 text-cyan-400" /> Add Stock Item
            </button>
          )}
        </div>
      </div>

      {/* Inventory Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">SKU / Item</th>
                <th className="px-4 py-3">Station</th>
                <th className="px-4 py-3">Available Qty</th>
                <th className="px-4 py-3">Min / Reorder</th>
                <th className="px-4 py-3">Expiry</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((item) => {
                const low = item.quantity <= item.min_stock_level;
                const expiring = isExpiringSoon(item.expiry_date);
                return (
                  <tr key={item.id} className={low ? "bg-amber-50/40" : ""}>
                    <td className="px-4 py-3">
                      <span className="font-mono text-[10px] text-cyan-800">{item.sku}</span>
                      <div className="font-semibold text-slate-900">{item.item_name}</div>
                      <div className="text-[11px] text-slate-400">
                        {item.category} • {item.storage_location}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{item.station_name}</td>
                    <td className="px-4 py-3 font-mono font-bold">
                      <span className={low ? "text-red-600" : "text-slate-900"}>
                        {item.quantity} {item.unit}
                      </span>
                      {low && (
                        <div className="mt-0.5 flex items-center gap-1 font-sans text-[10px] font-semibold text-red-600">
                          <AlertTriangle className="h-3 w-3" /> Low Stock
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-500">
                      {item.min_stock_level} / {item.reorder_level}
                    </td>
                    <td className="px-4 py-3 font-mono">
                      {item.expiry_date ? (
                        <span
                          className={`rounded px-2 py-0.5 text-[11px] ${
                            expiring
                              ? "bg-red-100 font-semibold text-red-700"
                              : "text-slate-600"
                          }`}
                        >
                          {item.expiry_date.slice(0, 10)}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {can("inventory:write") && (
                        <div className="flex justify-end gap-1.5">
                          <button
                            onClick={() => {
                              setAdjustTarget(item);
                              setTxType("Consumption");
                              setDelta("1");
                            }}
                            className="rounded-lg bg-[#0A192F] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#132B4D]"
                          >
                            <ArrowDownUp className="inline h-3 w-3" /> Adjust
                          </button>
                          <button
                            onClick={() => {
                              setResupplyItem(item);
                              setShowResupply(true);
                            }}
                            className="rounded-lg border border-cyan-600 px-2.5 py-1 text-[11px] font-semibold text-cyan-700 hover:bg-cyan-50"
                          >
                            <Send className="inline h-3 w-3" /> Resupply
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Resupply Requests */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="font-display mb-3 flex items-center gap-2 text-lg font-bold text-[#0A192F]">
          <Box className="h-5 w-5 text-cyan-600" /> Active Resupply Requests
        </h2>
        <div className="space-y-2.5">
          {data.resupply.map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-xs"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-cyan-800">{r.request_code}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      r.urgency === "Critical"
                        ? "bg-red-100 text-red-700"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {r.urgency}
                  </span>
                  <span className="rounded bg-white px-2 py-0.5 font-semibold ring-1 ring-slate-200">
                    {r.status}
                  </span>
                </div>
                <div className="mt-1 font-semibold text-slate-900">
                  {r.item_name} — {r.requested_qty} {r.unit} ({r.station_name})
                </div>
                <div className="text-[11px] text-slate-500">
                  Requested by {r.requested_by} • {r.notes}
                </div>
              </div>
              {can("resupply:approve") && r.status !== "Fulfilled" && (
                <div className="flex gap-1.5">
                  {r.status === "Pending" && (
                    <ActionButton
                      variant="cyan"
                      loading={busyResupplyId === r.id}
                      loadingLabel="Approving..."
                      onClick={() => updateResupplyStatus(r.id, "Approved")}
                      className="rounded-lg px-3 py-1.5 text-[11px]"
                    >
                      Approve
                    </ActionButton>
                  )}
                  {r.status === "Approved" && (
                    <ActionButton
                      variant="primary"
                      loading={busyResupplyId === r.id}
                      loadingLabel="Dispatching..."
                      onClick={() => updateResupplyStatus(r.id, "Dispatched")}
                      className="rounded-lg px-3 py-1.5 text-[11px]"
                    >
                      Mark Dispatched
                    </ActionButton>
                  )}
                  {r.status === "Dispatched" && (
                    <ActionButton
                      variant="success"
                      loading={busyResupplyId === r.id}
                      loadingLabel="Confirming..."
                      onClick={() => updateResupplyStatus(r.id, "Fulfilled")}
                      className="rounded-lg px-3 py-1.5 text-[11px]"
                    >
                      Confirm Fulfilled
                    </ActionButton>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Adjust Stock Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form onSubmit={handleAdjust} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-display text-lg font-bold text-[#0A192F]">
                Update Stock: {adjustTarget.sku}
              </h3>
              <button type="button" onClick={() => setAdjustTarget(null)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <p className="text-xs text-slate-500">{adjustTarget.item_name} (Current: {adjustTarget.quantity} {adjustTarget.unit})</p>
            <div className="grid grid-cols-2 gap-2">
              <select value={txType} onChange={(e) => setTxType(e.target.value as any)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="Consumption">Log Consumption (-)</option>
                <option value="Restock">Add Restock (+)</option>
              </select>
              <input type="number" min="1" required value={delta} onChange={(e) => setDelta(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <input placeholder="Reason / Field Team Reference" value={txNotes} onChange={(e) => setTxNotes(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAdjustTarget(null)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button>
              <ActionButton type="submit" variant="primary" loading={savingStock} loadingLabel="Saving..." className="rounded-lg px-4 py-2 text-xs">
                Save Update (Offline-Safe)
              </ActionButton>
            </div>
          </form>
        </div>
      )}

      {/* Resupply Modal */}
      {showResupply && resupplyItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form onSubmit={handleCreateResupply} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-display text-lg font-bold text-[#0A192F]">Create Resupply Request</h3>
              <button type="button" onClick={() => setShowResupply(false)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <p className="text-xs font-semibold text-slate-700">{resupplyItem.item_name} ({resupplyItem.station_name})</p>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min="1" required value={reqQty} onChange={(e) => setReqQty(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <select value={reqUrgency} onChange={(e) => setReqUrgency(e.target.value as any)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option>Critical</option>
                <option>High</option>
                <option>Normal</option>
              </select>
            </div>
            <textarea rows={2} placeholder="Justification / flight or vessel preference..." value={reqNotes} onChange={(e) => setReqNotes(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowResupply(false)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button>
              <ActionButton type="submit" variant="cyan" loading={submittingResupply} loadingLabel="Submitting..." className="rounded-lg px-4 py-2 text-xs">
                Submit Request
              </ActionButton>
            </div>
          </form>
        </div>
      )}

      {/* Add Stock Modal */}
      {showAddStock && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form onSubmit={handleAddStock} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-display text-lg font-bold text-[#0A192F]">Add Station Inventory Item</h3>
              <button type="button" onClick={() => setShowAddStock(false)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <input required placeholder="Item Name" value={newName} onChange={(e) => setNewName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="Category" value={newCat} onChange={(e) => setNewCat(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <select value={newStationId} onChange={(e) => setNewStationId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                {data.stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input placeholder="Unit" value={newUnit} onChange={(e) => setNewUnit(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <input type="number" placeholder="Qty" value={newQty} onChange={(e) => setNewQty(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <input type="number" placeholder="Min" value={newMin} onChange={(e) => setNewMin(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddStock(false)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button>
              <button type="submit" className="rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-semibold text-white">Create Item</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
