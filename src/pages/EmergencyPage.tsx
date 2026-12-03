import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertOctagon, CheckCircle2, Plus, ShieldAlert, X } from "lucide-react";
import { useAuroraData } from "../context/AuroraDataContext";
import { useAuth } from "../context/AuthContext";
import type { EmergencyIncident } from "../types/aurora";
import { apiFetch } from "../lib/apiClient";
import { ActionButton } from "../components/ActionButton";

export function EmergencyPage() {
  const { data, mutateOrQueue, patchSnapshot, notify } = useAuroraData();
  const { can, user } = useAuth();
  const [searchParams] = useSearchParams();
  const [showCreate, setShowCreate] = useState(false);
  const [submittingSos, setSubmittingSos] = useState(false);
  const [busyIncId, setBusyIncId] = useState<number | null>(null);
  const [resolveTarget, setResolveTarget] = useState<EmergencyIncident | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState("");

  const [title, setTitle] = useState("");
  const [severity, setSeverity] = useState<EmergencyIncident["severity"]>("Critical");
  const [incType, setIncType] = useState("Emergency SOS / Distress");
  const [stationId, setStationId] = useState("");
  const [locationDetail, setLocationDetail] = useState("");
  const [involved, setInvolved] = useState("");

  useEffect(() => {
    if (searchParams.get("sos") === "1" && can("emergency:write")) {
      setSeverity("Critical");
      setIncType("Emergency SOS / Distress");
      setStationId(String(data.stations[0]?.id || ""));
      setShowCreate(true);
    }
  }, [searchParams, can, data.stations]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingSos(true);
    const stObj = data.stations.find((s) => s.id === Number(stationId));
    const code = `INC-${Date.now().toString().slice(-6)}`;
    try {
      await mutateOrQueue({
        entityType: "incident",
        operation: "CREATE",
        summary: `Emergency ${severity}: ${title}`,
        apiPath: "/api/incidents",
        method: "POST",
        payload: {
          title,
          severity,
          incident_type: incType,
          station_id: stationId ? Number(stationId) : null,
          location_detail: locationDetail,
          latitude: stObj?.latitude ?? null,
          longitude: stObj?.longitude ?? null,
          personnel_involved: involved,
        },
        onSuccessUpdate: (prev, res) => ({
          ...prev,
          incidents: [{ ...res.incident, station_name: stObj?.name || "" }, ...prev.incidents],
        }),
        optimisticUpdate: (prev) => ({
          ...prev,
          incidents: [
            {
              id: -Date.now(),
              incident_code: code,
              title,
              severity,
              incident_type: incType,
              station_id: stationId ? Number(stationId) : null,
              station_name: stObj?.name || "",
              location_detail: locationDetail,
              latitude: stObj?.latitude ?? null,
              longitude: stObj?.longitude ?? null,
              personnel_involved: involved,
              reported_by: user?.username || "field",
              assigned_responder: "Station Safety Team",
              status: "Open",
              acknowledged_at: null,
              acknowledged_by: null,
              resolved_at: null,
              resolution_notes: "",
              is_demo: false,
              version: 1,
              updated_at: new Date().toISOString(),
            },
            ...prev.incidents,
          ],
        }),
      });
      notify(`Emergency alert ${severity} recorded`, "success");
      setShowCreate(false);
      setTitle("");
      setLocationDetail("");
      setInvolved("");
    } catch (err: any) {
      notify(err?.message || "Failed to broadcast emergency alert", "error");
    } finally {
      setSubmittingSos(false);
    }
  };

  const transitionIncident = async (
    inc: EmergencyIncident,
    status: EmergencyIncident["status"],
    notes?: string
  ) => {
    setBusyIncId(inc.id);
    try {
      const res = await apiFetch<{ incident: EmergencyIncident }>(`/api/incidents/${inc.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status,
          assigned_responder: user?.fullName || inc.assigned_responder,
          resolution_notes: notes ?? inc.resolution_notes,
        }),
      });
      patchSnapshot((prev) => ({
        ...prev,
        incidents: prev.incidents.map((x) =>
          x.id === inc.id ? { ...x, ...res.incident } : x
        ),
      }));
      notify(`Incident ${inc.incident_code} → ${status}`, "success");
    } catch {
      // fallback to offline queue if network unavailable
      await mutateOrQueue({
        entityType: "incident",
        entityId: inc.id,
        operation: "UPDATE",
        baseVersion: inc.version,
        summary: `Incident ${inc.incident_code} → ${status}`,
        apiPath: `/api/incidents/${inc.id}`,
        method: "PATCH",
        payload: { status, resolution_notes: notes ?? inc.resolution_notes },
        optimisticUpdate: (prev) => ({
          ...prev,
          incidents: prev.incidents.map((x) =>
            x.id === inc.id ? { ...x, status, resolution_notes: notes ?? x.resolution_notes } : x
          ),
        }),
      });
    } finally {
      setBusyIncId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0A192F]">
            Polar Emergency Response Centre
          </h1>
          <p className="text-sm text-slate-500">
            SOS distress triggers, severity-graded incident triage, responder dispatch &amp; offline incident logging
          </p>
        </div>
        {can("emergency:write") && (
          <div className="flex gap-2">
            <ActionButton
              variant="danger"
              icon={<AlertOctagon className="h-4 w-4" />}
              onClick={() => {
                setSeverity("Critical");
                setIncType("Emergency SOS / Distress");
                setStationId(String(data.stations[0]?.id || ""));
                setShowCreate(true);
              }}
              className="rounded-xl px-4 py-2.5 text-xs font-bold shadow-sm"
            >
              Trigger Emergency SOS
            </ActionButton>
            <ActionButton
              variant="primary"
              icon={<Plus className="h-4 w-4 text-cyan-400" />}
              onClick={() => {
                setSeverity("Medium");
                setIncType("Operational Incident");
                setStationId(String(data.stations[0]?.id || ""));
                setShowCreate(true);
              }}
              className="rounded-xl px-4 py-2.5 text-xs"
            >
              Log Incident
            </ActionButton>
          </div>
        )}
      </div>

      <div className="space-y-3">
        {data.incidents.map((inc) => (
          <div
            key={inc.id}
            className={`rounded-2xl border bg-white p-5 shadow-xs ${
              inc.status !== "Resolved" && inc.severity === "Critical"
                ? "border-red-300 ring-1 ring-red-200"
                : "border-slate-200"
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-slate-700">{inc.incident_code}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      inc.severity === "Critical"
                        ? "bg-red-600 text-white"
                        : inc.severity === "High"
                          ? "bg-orange-100 text-orange-800"
                          : inc.severity === "Medium"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {inc.severity}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                    {inc.status}
                  </span>
                </div>
                <h3 className="mt-1.5 font-display text-lg font-bold text-slate-900">{inc.title}</h3>
                <div className="mt-1 text-xs text-slate-600">
                  <strong>Location:</strong> {inc.location_detail} ({inc.station_name || "Polar Field"}) •{" "}
                  <strong>Type:</strong> {inc.incident_type}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  <strong>Personnel Involved:</strong> {inc.personnel_involved || "None specified"} •{" "}
                  <strong>Reported by:</strong> {inc.reported_by} • <strong>Responder:</strong>{" "}
                  {inc.assigned_responder}
                </div>
                {inc.resolution_notes && (
                  <div className="mt-2 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700">
                    <strong>Notes:</strong> {inc.resolution_notes}
                  </div>
                )}
              </div>

              {can("emergency:respond") && inc.status !== "Resolved" && (
                <div className="flex flex-wrap gap-2">
                  {inc.status === "Open" && (
                    <ActionButton
                      variant="warning"
                      loading={busyIncId === inc.id}
                      loadingLabel="Acknowledging..."
                      onClick={() => transitionIncident(inc, "Acknowledged")}
                      className="rounded-lg px-3 py-1.5 text-xs"
                    >
                      Acknowledge
                    </ActionButton>
                  )}
                  {(inc.status === "Open" || inc.status === "Acknowledged") && (
                    <ActionButton
                      variant="cyan"
                      loading={busyIncId === inc.id}
                      loadingLabel="Dispatching..."
                      onClick={() => transitionIncident(inc, "Responding")}
                      className="rounded-lg px-3 py-1.5 text-xs"
                    >
                      Dispatch Response
                    </ActionButton>
                  )}
                  <ActionButton
                    variant="success"
                    disabled={busyIncId === inc.id}
                    icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                    onClick={() => {
                      setResolveTarget(inc);
                      setResolutionNotes(inc.resolution_notes || "Situation stabilized and verified.");
                    }}
                    className="rounded-lg px-3 py-1.5 text-xs"
                  >
                    Resolve
                  </ActionButton>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
          <form onSubmit={handleCreate} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="flex items-center gap-2 font-display text-lg font-bold text-red-700">
                <ShieldAlert className="h-5 w-5" /> Report Polar Emergency / Incident
              </h3>
              <button type="button" onClick={() => setShowCreate(false)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <input required placeholder="Incident Title / SOS Summary" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <select value={severity} onChange={(e) => setSeverity(e.target.value as any)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option>Critical</option>
                <option>High</option>
                <option>Medium</option>
                <option>Low</option>
              </select>
              <select value={stationId} onChange={(e) => setStationId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                {data.stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <input required placeholder="Incident Type (e.g. Medical, Blizzard, Fuel Leak)" value={incType} onChange={(e) => setIncType(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input required placeholder="Exact Location Detail" value={locationDetail} onChange={(e) => setLocationDetail(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input placeholder="Personnel Involved" value={involved} onChange={(e) => setInvolved(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button>
              <ActionButton type="submit" variant="danger" loading={submittingSos} loadingLabel="Submitting SOS..." className="rounded-lg px-4 py-2 text-xs font-bold">
                Broadcast Alert (Offline-Safe)
              </ActionButton>
            </div>
          </form>
        </div>
      )}

      {resolveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await transitionIncident(resolveTarget, "Resolved", resolutionNotes);
              setResolveTarget(null);
            }}
            className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3 className="font-display text-lg font-bold text-[#0A192F]">
              Resolve Incident {resolveTarget.incident_code}
            </h3>
            <textarea
              required
              rows={3}
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              placeholder="Enter final resolution report..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setResolveTarget(null)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button>
              <button type="submit" className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white">Confirm Resolution</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
