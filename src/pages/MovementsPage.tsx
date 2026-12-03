import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, MapPin, Navigation, Plus, Radio, X } from "lucide-react";
import { useAuroraData } from "../context/AuroraDataContext";
import { useAuth } from "../context/AuthContext";
import type { PersonnelMovement } from "../types/aurora";

export function MovementsPage() {
  const { data, mutateOrQueue } = useAuroraData();
  const { can } = useAuth();
  const [showCreate, setShowCreate] = useState(false);
  const [checkinTarget, setCheckinTarget] = useState<PersonnelMovement | null>(null);

  const [personnelName, setPersonnelName] = useState("");
  const [fromLoc, setFromLoc] = useState("Maitri Main Base");
  const [toLoc, setToLoc] = useState("");
  const [stationId, setStationId] = useState("");
  const [purpose, setPurpose] = useState("");
  const [expectedReturn, setExpectedReturn] = useState("2026-12-03T18:00");

  const [reportedLoc, setReportedLoc] = useState("");
  const [locSource, setLocSource] = useState<PersonnelMovement["location_source"]>("Manual Check-in");
  const [nextStatus, setNextStatus] = useState<PersonnelMovement["status"]>("In Field");
  const [checkinNotes, setCheckinNotes] = useState("");

  const handleLogMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    const stObj = data.stations.find((s) => s.id === Number(stationId));
    const code = `MOV-${Date.now().toString().slice(-5)}`;
    const nowIso = new Date().toISOString();

    await mutateOrQueue({
      entityType: "movement",
      operation: "CREATE",
      summary: `Log field departure: ${personnelName} → ${toLoc}`,
      apiPath: "/api/movements",
      method: "POST",
      payload: {
        personnel_name: personnelName,
        from_location: fromLoc,
        to_location: toLoc,
        station_id: stationId ? Number(stationId) : null,
        purpose,
        departure_time: nowIso,
        expected_return: new Date(expectedReturn).toISOString(),
        status: "In Field",
        last_reported_location: fromLoc,
        location_source: "Manual Check-in",
        latitude: stObj?.latitude ?? null,
        longitude: stObj?.longitude ?? null,
      },
      optimisticUpdate: (prev) => ({
        ...prev,
        movements: [
          {
            id: -Date.now(),
            movement_code: code,
            expedition_member_id: null,
            personnel_name: personnelName,
            from_location: fromLoc,
            to_location: toLoc,
            station_id: stationId ? Number(stationId) : null,
            station_name: stObj?.name || "",
            purpose,
            departure_time: nowIso,
            expected_return: new Date(expectedReturn).toISOString(),
            actual_return: null,
            status: "In Field",
            last_reported_location: fromLoc,
            location_source: "Manual Check-in",
            latitude: stObj?.latitude ?? null,
            longitude: stObj?.longitude ?? null,
            last_checkin_at: nowIso,
            notes: "Logged",
            is_demo: false,
            version: 1,
            updated_at: nowIso,
          },
          ...prev.movements,
        ],
      }),
    });
    setShowCreate(false);
    setPersonnelName("");
    setToLoc("");
    setPurpose("");
  };

  const handleCheckin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkinTarget) return;
    await mutateOrQueue({
      entityType: "movement",
      entityId: checkinTarget.id,
      operation: "UPDATE",
      baseVersion: checkinTarget.version,
      summary: `Check-in ${checkinTarget.movement_code} (${nextStatus})`,
      apiPath: `/api/movements/${checkinTarget.id}`,
      method: "PATCH",
      payload: {
        status: nextStatus,
        last_reported_location: reportedLoc,
        location_source: locSource,
        notes: checkinNotes,
      },
      optimisticUpdate: (prev) => ({
        ...prev,
        movements: prev.movements.map((m) =>
          m.id === checkinTarget.id
            ? {
                ...m,
                status: nextStatus,
                last_reported_location: reportedLoc,
                location_source: locSource,
                last_checkin_at: new Date().toISOString(),
                notes: checkinNotes,
              }
            : m
        ),
      }),
    });
    setCheckinTarget(null);
  };

  const overdueCount = data.movements.filter((m) => m.status === "Overdue").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0A192F]">
            Personnel Movement &amp; Field Check-Ins
          </h1>
          <p className="text-sm text-slate-500">
            Track polar field departures, expected returns, overdue alerts, and manual / simulated relay check-ins
          </p>
        </div>
        {can("movements:write") && (
          <button
            onClick={() => {
              setStationId(String(data.stations[0]?.id || ""));
              setShowCreate(true);
            }}
            className="flex items-center gap-2 rounded-xl bg-[#0A192F] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#132B4D]"
          >
            <Plus className="h-4 w-4 text-cyan-400" /> Log Field Departure
          </button>
        )}
      </div>

      <div className="rounded-2xl border border-cyan-200 bg-cyan-50/70 px-4 py-3 text-xs text-cyan-950">
        <strong>Telemetry Transparency Notice:</strong> Live hardware GPS is unavailable in disconnected polar terrain; coordinates and locations below reflect <strong>Manual Radio Check-ins</strong> or <strong>Simulated Field Relay</strong> entries.
      </div>

      {overdueCount > 0 && (
        <div className="flex items-center gap-2 rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
          <AlertTriangle className="h-4 w-4 text-red-600" />
          {overdueCount} field team movement(s) are marked OVERDUE past expected return time!
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {data.movements.map((mv) => (
          <div
            key={mv.id}
            className={`rounded-2xl border bg-white p-5 shadow-xs ${
              mv.status === "Overdue" ? "border-red-300 ring-1 ring-red-200" : "border-slate-200"
            }`}
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="font-mono text-xs font-bold text-cyan-800">{mv.movement_code}</span>
                <h3 className="mt-0.5 font-semibold text-slate-900">{mv.personnel_name}</h3>
                <p className="text-xs text-slate-500">{mv.purpose}</p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  mv.status === "Overdue"
                    ? "bg-red-100 text-red-700"
                    : mv.status === "Returned"
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-amber-100 text-amber-800"
                }`}
              >
                {mv.status}
              </span>
            </div>

            <div className="mt-3 space-y-1.5 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
              <div className="flex items-center gap-1.5">
                <Navigation className="h-3.5 w-3.5 text-cyan-600" />
                <span>
                  {mv.from_location} → <strong>{mv.to_location}</strong>
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-slate-500" />
                <span>
                  Last Reported: <strong>{mv.last_reported_location || "—"}</strong>{" "}
                  <span className="rounded bg-white px-1.5 py-0.5 text-[10px] ring-1 ring-slate-200">
                    {mv.location_source}
                  </span>
                </span>
              </div>
              <div className="text-[11px] text-slate-500">
                Expected Return: {new Date(mv.expected_return).toLocaleString()} • Last Check-in:{" "}
                {mv.last_checkin_at ? new Date(mv.last_checkin_at).toLocaleTimeString() : "None"}
              </div>
              {mv.notes && <div className="text-[11px] italic text-slate-500">{mv.notes}</div>}
            </div>

            {can("movements:write") && mv.status !== "Returned" && (
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  onClick={() => {
                    setCheckinTarget(mv);
                    setReportedLoc(mv.last_reported_location || mv.to_location);
                    setLocSource(mv.location_source);
                    setNextStatus("In Field");
                    setCheckinNotes("Radio check-in confirmed");
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-700"
                >
                  <Radio className="h-3.5 w-3.5" /> Record Check-In / Location
                </button>
                <button
                  onClick={() => {
                    mutateOrQueue({
                      entityType: "movement",
                      entityId: mv.id,
                      operation: "UPDATE",
                      baseVersion: mv.version,
                      summary: `Mark ${mv.movement_code} Returned`,
                      apiPath: `/api/movements/${mv.id}`,
                      method: "PATCH",
                      payload: {
                        status: "Returned",
                        last_reported_location: mv.from_location,
                        location_source: "Base Radio Log",
                      },
                      optimisticUpdate: (prev) => ({
                        ...prev,
                        movements: prev.movements.map((x) =>
                          x.id === mv.id ? { ...x, status: "Returned" } : x
                        ),
                      }),
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Mark Returned
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form onSubmit={handleLogMovement} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-display text-lg font-bold text-[#0A192F]">Log Field Departure</h3>
              <button type="button" onClick={() => setShowCreate(false)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <input required placeholder="Personnel / Team Lead Name" value={personnelName} onChange={(e) => setPersonnelName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="From Base" value={fromLoc} onChange={(e) => setFromLoc(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <input required placeholder="Destination Sector" value={toLoc} onChange={(e) => setToLoc(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <select value={stationId} onChange={(e) => setStationId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              {data.stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <input required placeholder="Mission / Field Purpose" value={purpose} onChange={(e) => setPurpose(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <div>
              <label className="block text-xs font-semibold text-slate-600">Expected Return</label>
              <input type="datetime-local" required value={expectedReturn} onChange={(e) => setExpectedReturn(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button>
              <button type="submit" className="rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-semibold text-white">Log Movement</button>
            </div>
          </form>
        </div>
      )}

      {checkinTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form onSubmit={handleCheckin} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-display text-lg font-bold text-[#0A192F]">Field Check-In ({checkinTarget.movement_code})</h3>
              <button type="button" onClick={() => setCheckinTarget(null)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <input required placeholder="Reported Location" value={reportedLoc} onChange={(e) => setReportedLoc(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <select value={locSource} onChange={(e) => setLocSource(e.target.value as any)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option>Manual Check-in</option>
                <option>Simulated Field Relay</option>
                <option>Base Radio Log</option>
              </select>
              <select value={nextStatus} onChange={(e) => setNextStatus(e.target.value as any)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option>In Field</option>
                <option>Overdue</option>
                <option>Returned</option>
              </select>
            </div>
            <input placeholder="Check-in notes..." value={checkinNotes} onChange={(e) => setCheckinNotes(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCheckinTarget(null)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button>
              <button type="submit" className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white">Save Check-In</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
