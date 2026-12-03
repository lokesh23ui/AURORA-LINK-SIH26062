import React, { useState } from "react";
import { CheckCircle2, Circle, Compass, FileText, Plus, X } from "lucide-react";
import { useAuroraData } from "../context/AuroraDataContext";
import { useAuth } from "../context/AuthContext";
import { ActionButton } from "../components/ActionButton";
import type { Expedition, Milestone } from "../types/aurora";

export function ExpeditionsPage() {
  const { data, mutateOrQueue } = useAuroraData();
  const { can } = useAuth();
  const [selected, setSelected] = useState<Expedition | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [savingExp, setSavingExp] = useState(false);

  const [title, setTitle] = useState("");
  const [polarRegion, setPolarRegion] = useState<"Antarctic" | "Arctic">("Antarctic");
  const [stationId, setStationId] = useState<string>("");
  const [vesselName, setVesselName] = useState("");
  const [departureDate, setDepartureDate] = useState("2026-12-15");
  const [arrivalDate, setArrivalDate] = useState("2026-12-28");
  const [status, setStatus] = useState<Expedition["status"]>("Planning");
  const [objectives, setObjectives] = useState("");
  const [milestoneText, setMilestoneText] = useState("");

  const openCreate = () => {
    setEditingId(null);
    setTitle("");
    setPolarRegion("Antarctic");
    setStationId(String(data.stations[0]?.id || ""));
    setVesselName("");
    setDepartureDate("2026-12-15");
    setArrivalDate("2026-12-28");
    setStatus("Planning");
    setObjectives("");
    setShowForm(true);
  };

  const openEdit = (exp: Expedition) => {
    setEditingId(exp.id);
    setTitle(exp.title);
    setPolarRegion(exp.polar_region);
    setStationId(String(exp.destination_station_id || ""));
    setVesselName(exp.vessel_name);
    setDepartureDate(exp.departure_date.slice(0, 10));
    setArrivalDate(exp.arrival_date.slice(0, 10));
    setStatus(exp.status);
    setObjectives(exp.objectives);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingExp(true);
    const stObj = data.stations.find((s) => s.id === Number(stationId));
    try {
      if (editingId) {
        const existing = data.expeditions.find((x) => x.id === editingId);
        await mutateOrQueue({
          entityType: "expedition",
          entityId: editingId,
          operation: "UPDATE",
          baseVersion: existing?.version,
          summary: `Update expedition ${existing?.code}`,
          apiPath: `/api/expeditions/${editingId}`,
          method: "PATCH",
          payload: {
            title,
            destination_station_id: stationId ? Number(stationId) : null,
            vessel_name: vesselName,
            status,
            objectives,
          },
          onSuccessUpdate: (prev, res) => ({
            ...prev,
            expeditions: prev.expeditions.map((x) =>
              x.id === editingId ? { ...x, ...res.expedition, station_name: stObj?.name } : x
            ),
          }),
          optimisticUpdate: (prev) => ({
            ...prev,
            expeditions: prev.expeditions.map((x) =>
              x.id === editingId
                ? { ...x, title, vessel_name: vesselName, status, objectives, station_name: stObj?.name }
                : x
            ),
          }),
        });
      } else {
        const tempCode = `EXP-${Date.now().toString().slice(-5)}`;
        const defaultMilestones: Milestone[] = [
          { id: "m1", title: "Staging & Cargo Consolidation", target_date: departureDate, completed: false },
          { id: "m2", title: "Polar Station Arrival", target_date: arrivalDate, completed: false },
        ];
        await mutateOrQueue({
          entityType: "expedition",
          operation: "CREATE",
          summary: `Create expedition ${title}`,
          apiPath: "/api/expeditions",
          method: "POST",
          payload: {
            code: tempCode,
            title,
            polar_region: polarRegion,
            destination_station_id: stationId ? Number(stationId) : null,
            vessel_name: vesselName,
            departure_date: departureDate,
            arrival_date: arrivalDate,
            status,
            objectives,
            milestones_json: defaultMilestones,
          },
          onSuccessUpdate: (prev, res) => ({
            ...prev,
            expeditions: [{ ...res.expedition, station_name: stObj?.name || "" }, ...prev.expeditions],
          }),
          optimisticUpdate: (prev) => ({
            ...prev,
            expeditions: [
              {
                id: -Date.now(),
                code: tempCode,
                title,
                polar_region: polarRegion,
                destination_station_id: stationId ? Number(stationId) : null,
                station_name: stObj?.name || "",
                vessel_name: vesselName,
                departure_date: departureDate,
                arrival_date: arrivalDate,
                status,
                objectives,
                milestones_json: defaultMilestones,
                is_demo: false,
                version: 1,
                updated_at: new Date().toISOString(),
              },
              ...prev.expeditions,
            ],
          }),
        });
      }
      setShowForm(false);
    } finally {
      setSavingExp(false);
    }
  };

  const toggleMilestone = async (exp: Expedition, milestoneId: string) => {
    if (!can("expeditions:write")) return;
    const nextMilestones = (exp.milestones_json || []).map((m) =>
      m.id === milestoneId ? { ...m, completed: !m.completed } : m
    );
    await mutateOrQueue({
      entityType: "expedition",
      entityId: exp.id,
      operation: "UPDATE",
      baseVersion: exp.version,
      summary: `Toggle milestone on ${exp.code}`,
      apiPath: `/api/expeditions/${exp.id}`,
      method: "PATCH",
      payload: { milestones_json: nextMilestones },
      optimisticUpdate: (prev) => ({
        ...prev,
        expeditions: prev.expeditions.map((x) =>
          x.id === exp.id ? { ...x, milestones_json: nextMilestones } : x
        ),
      }),
    });
    if (selected?.id === exp.id) {
      setSelected({ ...exp, milestones_json: nextMilestones });
    }
  };

  const addMilestone = async (exp: Expedition) => {
    if (!milestoneText.trim() || !can("expeditions:write")) return;
    const nextMilestones = [
      ...(exp.milestones_json || []),
      {
        id: `m-${Date.now()}`,
        title: milestoneText.trim(),
        target_date: exp.arrival_date.slice(0, 10),
        completed: false,
      },
    ];
    await mutateOrQueue({
      entityType: "expedition",
      entityId: exp.id,
      operation: "UPDATE",
      baseVersion: exp.version,
      summary: `Add milestone to ${exp.code}`,
      apiPath: `/api/expeditions/${exp.id}`,
      method: "PATCH",
      payload: { milestones_json: nextMilestones },
      optimisticUpdate: (prev) => ({
        ...prev,
        expeditions: prev.expeditions.map((x) =>
          x.id === exp.id ? { ...x, milestones_json: nextMilestones } : x
        ),
      }),
    });
    setSelected({ ...exp, milestones_json: nextMilestones });
    setMilestoneText("");
  };

  const exportManifestCsv = (exp: Expedition) => {
    const cargoRows = data.cargo.filter((c) => c.expedition_id === exp.id);
    const memberRows = data.members.filter((m) => m.expedition_id === exp.id);
    const lines = [
      `AURORA-LINK EXPEDITION MANIFEST,${exp.code},"${exp.title}"`,
      `Region,${exp.polar_region},Vessel,"${exp.vessel_name}",Status,${exp.status}`,
      "",
      "PERSONNEL ROSTER",
      "Code,Name,Role,Specialization,Status",
      ...memberRows.map(
        (m) => `${m.personnel_code},"${m.personnel_name}","${m.role_in_expedition}","${m.specialization}",${m.status}`
      ),
      "",
      "CARGO MANIFEST",
      "Cargo ID,Title,Category,Weight (kg),Priority,Status",
      ...cargoRows.map(
        (c) => `${c.cargo_code},"${c.title}","${c.category}",${c.weight_kg},${c.priority},${c.status}`
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${exp.code}-manifest.csv`;
    a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0A192F]">
            Expedition Planning &amp; Manifests
          </h1>
          <p className="text-sm text-slate-500">
            Campaign scheduling, destination routing, milestone tracking, and expedition manifests
          </p>
        </div>
        {can("expeditions:write") && (
          <ActionButton
            variant="primary"
            icon={<Plus className="h-4 w-4 text-cyan-400" />}
            onClick={openCreate}
            className="rounded-xl px-4 py-2.5 text-xs"
          >
            New Expedition
          </ActionButton>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {data.expeditions.map((exp) => {
          const teamCount = data.members.filter((m) => m.expedition_id === exp.id).length;
          const cargoCount = data.cargo.filter((c) => c.expedition_id === exp.id).length;
          const completedMs = (exp.milestones_json || []).filter((m: Milestone) => m.completed).length;
          const totalMs = (exp.milestones_json || []).length;

          return (
            <div
              key={exp.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded bg-cyan-50 px-2 py-0.5 font-mono text-[11px] font-bold text-cyan-800">
                    {exp.code} • {exp.polar_region}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                    {exp.status}
                  </span>
                </div>
                <h3 className="mt-2 font-display text-lg font-bold text-slate-900">
                  {exp.title}
                </h3>
                <p className="mt-1 text-xs text-slate-500">{exp.objectives}</p>

                <div className="mt-4 space-y-1.5 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                  <div>
                    <strong>Station:</strong> {exp.station_name || "TBD"}
                  </div>
                  <div>
                    <strong>Vessel / Airlift:</strong> {exp.vessel_name}
                  </div>
                  <div>
                    <strong>Schedule:</strong> {exp.departure_date.slice(0, 10)} →{" "}
                    {exp.arrival_date.slice(0, 10)}
                  </div>
                  <div>
                    <strong>Assigned:</strong> {teamCount} personnel • {cargoCount} cargo lots
                  </div>
                  <div>
                    <strong>Milestones:</strong> {completedMs}/{totalMs} completed
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                <button
                  onClick={() => setSelected(exp)}
                  className="flex items-center gap-1 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-700"
                >
                  <Compass className="h-3.5 w-3.5" /> Milestones &amp; Manifest
                </button>
                <button
                  onClick={() => exportManifestCsv(exp)}
                  className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <FileText className="h-3.5 w-3.5" /> Manifest CSV
                </button>
                {can("expeditions:write") && (
                  <button
                    onClick={() => openEdit(exp)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Edit
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Expedition Details / Milestones Drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="font-mono text-xs font-bold text-cyan-700">{selected.code}</span>
                <h2 className="font-display text-xl font-bold text-slate-900">{selected.title}</h2>
              </div>
              <button onClick={() => setSelected(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Expedition Milestones
              </h3>
              <div className="mt-2 space-y-2">
                {(selected.milestones_json || []).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => toggleMilestone(selected, m.id)}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 text-left text-xs hover:bg-slate-50"
                  >
                    <span className="flex items-center gap-2">
                      {m.completed ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Circle className="h-4 w-4 text-slate-400" />
                      )}
                      <span className={m.completed ? "line-through text-slate-400" : "font-medium text-slate-800"}>
                        {m.title}
                      </span>
                    </span>
                    <span className="font-mono text-slate-500">{m.target_date}</span>
                  </button>
                ))}
              </div>

              {can("expeditions:write") && (
                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={milestoneText}
                    onChange={(e) => setMilestoneText(e.target.value)}
                    placeholder="Add new expedition milestone..."
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <button
                    onClick={() => addMilestone(selected)}
                    className="rounded-lg bg-[#0A192F] px-3 py-2 text-xs font-semibold text-white"
                  >
                    Add
                  </button>
                </div>
              )}
            </div>

            <div className="mt-6">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Manifest Summary
              </h3>
              <div className="mt-2 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-slate-50 p-3">
                  <div className="font-bold text-slate-700">Assigned Personnel</div>
                  <ul className="mt-1.5 space-y-1 text-slate-600">
                    {data.members
                      .filter((m) => m.expedition_id === selected.id)
                      .map((m) => (
                        <li key={m.id}>
                          • {m.personnel_name} ({m.role_in_expedition})
                        </li>
                      ))}
                  </ul>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <div className="font-bold text-slate-700">Manifested Cargo</div>
                  <ul className="mt-1.5 space-y-1 text-slate-600">
                    {data.cargo
                      .filter((c) => c.expedition_id === selected.id)
                      .map((c) => (
                        <li key={c.id}>
                          • {c.cargo_code}: {c.title} ({c.status})
                        </li>
                      ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-display text-lg font-bold text-[#0A192F]">
                {editingId ? "Edit Expedition" : "Create New Polar Expedition"}
              </h2>
              <button type="button" onClick={() => setShowForm(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Expedition Title</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. 47th Indian Antarctic Glaciology Traverse"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Polar Region</label>
                <select
                  value={polarRegion}
                  onChange={(e) => setPolarRegion(e.target.value as "Antarctic" | "Arctic")}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="Antarctic">Antarctic</option>
                  <option value="Arctic">Arctic</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Destination Station</label>
                <select
                  value={stationId}
                  onChange={(e) => setStationId(e.target.value)}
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

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Vessel / Airlift</label>
                <input
                  required
                  value={vesselName}
                  onChange={(e) => setVesselName(e.target.value)}
                  placeholder="e.g. MV Polar Explorer"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as Expedition["status"])}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option>Planning</option>
                  <option>Mobilizing</option>
                  <option>In Transit</option>
                  <option>Active</option>
                  <option>Completed</option>
                  <option>Suspended</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Departure Date</label>
                <input
                  type="date"
                  required
                  value={departureDate}
                  onChange={(e) => setDepartureDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Arrival Date</label>
                <input
                  type="date"
                  required
                  value={arrivalDate}
                  onChange={(e) => setArrivalDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Scientific &amp; Logistics Objectives</label>
              <textarea
                rows={3}
                value={objectives}
                onChange={(e) => setObjectives(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <ActionButton
                type="submit"
                variant="primary"
                loading={savingExp}
                loadingLabel="Saving..."
                className="rounded-lg px-4 py-2 text-xs"
              >
                Save Expedition
              </ActionButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
