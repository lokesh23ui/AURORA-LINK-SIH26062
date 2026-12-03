import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, Plus, Ship, Truck, X } from "lucide-react";
import { useAuroraData } from "../context/AuroraDataContext";
import { useAuth } from "../context/AuthContext";
import { PolarMap } from "../components/PolarMap";
import { apiFetch } from "../lib/apiClient";
import { ActionButton } from "../components/ActionButton";
import type { Shipment } from "../types/aurora";

export function LogisticsPage() {
  const { data, patchSnapshot, notify } = useAuroraData();
  const { can } = useAuth();
  const [showCreate, setShowCreate] = useState(false);
  const [submittingShipment, setSubmittingShipment] = useState(false);
  const [busyShipmentId, setBusyShipmentId] = useState<number | null>(null);
  const [delayTarget, setDelayTarget] = useState<Shipment | null>(null);
  const [delayReason, setDelayReason] = useState("");

  const [vessel, setVessel] = useState("");
  const [mode, setMode] = useState("Icebreaker Vessel");
  const [expId, setExpId] = useState("");
  const [originId, setOriginId] = useState("");
  const [destId, setDestId] = useState("");
  const [schedDep, setSchedDep] = useState("2026-12-08T08:00");
  const [estArr, setEstArr] = useState("2026-12-22T14:00");

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingShipment(true);
    const oSt = data.stations.find((s) => s.id === Number(originId));
    const dSt = data.stations.find((s) => s.id === Number(destId));
    const expObj = data.expeditions.find((x) => x.id === Number(expId));
    const waypoints =
      oSt && dSt
        ? [
            { name: oSt.name, lat: oSt.latitude, lng: oSt.longitude },
            { name: dSt.name, lat: dSt.latitude, lng: dSt.longitude },
          ]
        : [];
    try {
      const res = await apiFetch<{ shipment: Shipment }>("/api/shipments", {
        method: "POST",
        body: JSON.stringify({
          expedition_id: expId ? Number(expId) : null,
          vessel_or_vehicle: vessel,
          transport_mode: mode,
          origin_station_id: originId ? Number(originId) : null,
          destination_station_id: destId ? Number(destId) : null,
          scheduled_departure: new Date(schedDep).toISOString(),
          estimated_arrival: new Date(estArr).toISOString(),
          route_waypoints_json: waypoints,
        }),
      });
      patchSnapshot((prev) => ({
        ...prev,
        shipments: [
          {
            ...res.shipment,
            expedition_code: expObj?.code,
            origin_name: oSt?.name,
            destination_name: dSt?.name,
          },
          ...prev.shipments,
        ],
      }));
      notify("Shipment planned & vessel allocated", "success");
      setShowCreate(false);
      setVessel("");
    } catch (err: any) {
      notify(err?.message || "Failed to plan shipment", "error");
    } finally {
      setSubmittingShipment(false);
    }
  };

  const updateShipment = async (id: number, status: string, reason?: string) => {
    setBusyShipmentId(id);
    try {
      const res = await apiFetch<{ shipment: Shipment }>(`/api/shipments/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status, delay_reason: reason }),
      });
      patchSnapshot((prev) => ({
        ...prev,
        shipments: prev.shipments.map((s) => (s.id === id ? { ...s, ...res.shipment } : s)),
      }));
      notify(`Shipment status updated to ${status}`, "success");
    } catch (err: any) {
      notify(err?.message || "Failed to update shipment", "error");
    } finally {
      setBusyShipmentId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0A192F]">
            Logistics, Vessels &amp; Transportation
          </h1>
          <p className="text-sm text-slate-500">
            Icebreaker &amp; airlift allocation, route tracking, delay notifications &amp; delivery confirmation
          </p>
        </div>
        {can("logistics:write") && (
          <button
            onClick={() => {
              setExpId(String(data.expeditions[0]?.id || ""));
              setOriginId(String(data.stations.find((s) => s.code === "CAPETOWN-FWD")?.id || data.stations[0]?.id || ""));
              setDestId(String(data.stations.find((s) => s.code === "MAITRI")?.id || data.stations[0]?.id || ""));
              setShowCreate(true);
            }}
            className="flex items-center gap-2 rounded-xl bg-[#0A192F] px-4 py-2.5 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4 text-cyan-400" /> Plan Shipment
          </button>
        )}
      </div>

      <PolarMap
        stations={data.stations}
        shipments={data.shipments}
        heightClass="h-72"
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {data.shipments.map((sh) => {
          const manifestedCargo = data.cargo.filter((c) => c.shipment_id === sh.id);
          return (
            <div
              key={sh.id}
              className={`rounded-2xl border bg-white p-5 shadow-xs ${
                sh.status === "Delayed" ? "border-amber-300" : "border-slate-200"
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="font-mono text-xs font-bold text-cyan-800">{sh.shipment_code}</span>
                  <h3 className="mt-0.5 flex items-center gap-2 font-display text-lg font-bold text-slate-900">
                    {sh.transport_mode.includes("Vessel") ? (
                      <Ship className="h-4 w-4 text-cyan-600" />
                    ) : (
                      <Truck className="h-4 w-4 text-cyan-600" />
                    )}
                    {sh.vessel_or_vehicle}
                  </h3>
                  <div className="text-xs text-slate-500">
                    {sh.transport_mode} • Commander: {sh.commander_name}
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    sh.status === "Delayed"
                      ? "bg-amber-100 text-amber-800"
                      : sh.status === "Delivered"
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-sky-100 text-sky-800"
                  }`}
                >
                  {sh.status}
                </span>
              </div>

              <div className="mt-3 space-y-1 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                <div>
                  <strong>Route:</strong> {sh.origin_name || "Origin"} → {sh.destination_name || "Destination"}
                </div>
                <div>
                  <strong>ETA:</strong> {new Date(sh.estimated_arrival).toLocaleDateString()} •{" "}
                  <strong>Manifested Cargo:</strong> {manifestedCargo.length} item(s)
                </div>
                {sh.delay_reason && (
                  <div className="mt-1 flex items-start gap-1.5 rounded bg-amber-100/70 p-2 text-amber-900">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{sh.delay_reason}</span>
                  </div>
                )}
                {sh.delivery_confirmed_by && (
                  <div className="text-emerald-700">
                    <strong>Delivery Confirmed By:</strong> {sh.delivery_confirmed_by}
                  </div>
                )}
              </div>

              {can("logistics:write") && sh.status !== "Delivered" && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {(sh.status === "Planned" || sh.status === "Loading") && (
                    <ActionButton
                      variant="primary"
                      loading={busyShipmentId === sh.id}
                      loadingLabel="Dispatching..."
                      onClick={() => updateShipment(sh.id, "Dispatched")}
                      className="rounded-lg px-3 py-1.5 text-xs"
                    >
                      Confirm Dispatch
                    </ActionButton>
                  )}
                  <ActionButton
                    variant="outline"
                    disabled={busyShipmentId === sh.id}
                    onClick={() => {
                      setDelayTarget(sh);
                      setDelayReason(sh.delay_reason || "Heavy sea ice / katabatic weather hold");
                    }}
                    className="rounded-lg border-amber-400 px-3 py-1.5 text-xs text-amber-800 hover:bg-amber-50"
                  >
                    Flag Delay
                  </ActionButton>
                  <ActionButton
                    variant="success"
                    loading={busyShipmentId === sh.id}
                    loadingLabel="Confirming..."
                    icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                    onClick={() => updateShipment(sh.id, "Delivered")}
                    className="rounded-lg px-3 py-1.5 text-xs"
                  >
                    Confirm Delivery
                  </ActionButton>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form onSubmit={handleCreate} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-display text-lg font-bold text-[#0A192F]">Plan Polar Shipment</h3>
              <button type="button" onClick={() => setShowCreate(false)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <input required placeholder="Vessel / Aircraft / Convoy Name" value={vessel} onChange={(e) => setVessel(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <select value={mode} onChange={(e) => setMode(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option>Icebreaker Vessel</option>
                <option>Cargo Aircraft</option>
                <option>Tracked Snowcat</option>
                <option>Helicopter</option>
              </select>
              <select value={expId} onChange={(e) => setExpId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                {data.expeditions.map((x) => <option key={x.id} value={x.id}>{x.code}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select value={originId} onChange={(e) => setOriginId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                {data.stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <select value={destId} onChange={(e) => setDestId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                {data.stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="datetime-local" value={schedDep} onChange={(e) => setSchedDep(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              <input type="datetime-local" value={estArr} onChange={(e) => setEstArr(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button>
              <ActionButton type="submit" variant="primary" loading={submittingShipment} loadingLabel="Saving..." className="rounded-lg px-4 py-2 text-xs">
                Create Shipment
              </ActionButton>
            </div>
          </form>
        </div>
      )}

      {delayTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await updateShipment(delayTarget.id, "Delayed", delayReason);
              setDelayTarget(null);
            }}
            className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3 className="font-display text-lg font-bold text-[#0A192F]">
              Report Delay ({delayTarget.shipment_code})
            </h3>
            <textarea required rows={3} value={delayReason} onChange={(e) => setDelayReason(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDelayTarget(null)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button>
              <button type="submit" className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white">Notify Delay</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
