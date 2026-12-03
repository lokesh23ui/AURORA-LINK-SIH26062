import React, { useState } from "react";
import { Lock, Plus, UserCheck, UserMinus, Users, X } from "lucide-react";
import { useAuroraData } from "../context/AuroraDataContext";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/apiClient";

export function PersonnelPage() {
  const { data, refreshData, notify } = useAuroraData();
  const { can } = useAuth();
  const canSensitive = can("personnel:sensitive");
  const [showAdd, setShowAdd] = useState(false);

  const [name, setName] = useState("");
  const [roleExp, setRoleExp] = useState("Research Scientist");
  const [spec, setSpec] = useState("");
  const [expId, setExpId] = useState("");
  const [stationId, setStationId] = useState("");
  const [ecName, setEcName] = useState("");
  const [ecPhone, setEcPhone] = useState("");

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/api/personnel", {
        method: "POST",
        body: JSON.stringify({
          personnel_name: name,
          role_in_expedition: roleExp,
          specialization: spec,
          expedition_id: expId ? Number(expId) : null,
          assigned_station_id: stationId ? Number(stationId) : null,
          emergency_contact_name: ecName,
          emergency_contact_phone: ecPhone,
        }),
      });
      notify("Personnel registered to expedition roster", "success");
      setShowAdd(false);
      setName("");
      setSpec("");
      await refreshData();
    } catch (err: any) {
      notify(err?.message || "Failed to add personnel", "error");
    }
  };

  const updateStatus = async (id: number, status: string) => {
    try {
      await apiFetch(`/api/personnel/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      notify(`Personnel status updated to ${status}`, "success");
      await refreshData();
    } catch (err: any) {
      notify(err?.message || "Update failed", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0A192F]">
            Expedition Personnel Roster
          </h1>
          <p className="text-sm text-slate-500">
            Team allocation, station check-in/out, medical clearance &amp; RBAC-protected emergency contacts
          </p>
        </div>
        {can("personnel:write") && (
          <button
            onClick={() => {
              setExpId(String(data.expeditions[0]?.id || ""));
              setStationId(String(data.stations[0]?.id || ""));
              setShowAdd(true);
            }}
            className="flex items-center gap-2 rounded-xl bg-[#0A192F] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#132B4D]"
          >
            <Plus className="h-4 w-4 text-cyan-400" /> Register Personnel
          </button>
        )}
      </div>

      {!canSensitive && (
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
          <Lock className="h-4 w-4 text-slate-500" />
          <span>
            <strong>Privacy Guard Active:</strong> Sensitive personnel emergency contacts and medical clearances are masked for your role.
          </span>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Code / Member</th>
                <th className="px-4 py-3">Role &amp; Specialization</th>
                <th className="px-4 py-3">Station / Expedition</th>
                <th className="px-4 py-3">Medical &amp; Emergency Contact</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Check-In / Out</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.members.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3">
                    <span className="font-mono text-[10px] font-bold text-cyan-800">
                      {m.personnel_code}
                    </span>
                    <div className="font-semibold text-slate-900">{m.personnel_name}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{m.role_in_expedition}</div>
                    <div className="text-[11px] text-slate-500">{m.specialization}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-700">{m.station_name || "Unassigned"}</div>
                    <div className="text-[11px] text-slate-400">{m.expedition_title || "—"}</div>
                  </td>
                  <td className="px-4 py-3">
                    {canSensitive ? (
                      <div>
                        <div className="text-emerald-700">{m.medical_clearance}</div>
                        <div className="text-[11px] text-slate-500">
                          ICE: {m.emergency_contact_name} ({m.emergency_contact_phone})
                        </div>
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500">
                        <Lock className="h-3 w-3" /> [Restricted]
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        m.status === "In Field"
                          ? "bg-amber-100 text-amber-800"
                          : m.status === "Checked In"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {m.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {can("personnel:write") && (
                      <div className="flex justify-end gap-1.5">
                        <button
                          onClick={() => updateStatus(m.id, "Checked In")}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                        >
                          <UserCheck className="h-3 w-3" /> Check In
                        </button>
                        <button
                          onClick={() => updateStatus(m.id, "Checked Out")}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <UserMinus className="h-3 w-3" /> Check Out
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form onSubmit={handleAdd} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#0A192F]">
                <Users className="h-5 w-5 text-cyan-600" /> Register Expedition Member
              </h3>
              <button type="button" onClick={() => setShowAdd(false)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <input required placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="Expedition Role" value={roleExp} onChange={(e) => setRoleExp(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <input required placeholder="Specialization" value={spec} onChange={(e) => setSpec(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select value={expId} onChange={(e) => setExpId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                {data.expeditions.map((x) => <option key={x.id} value={x.id}>{x.code}</option>)}
              </select>
              <select value={stationId} onChange={(e) => setStationId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                {data.stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="Emergency Contact Name" value={ecName} onChange={(e) => setEcName(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <input placeholder="Emergency Phone" value={ecPhone} onChange={(e) => setEcPhone(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAdd(false)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button>
              <button type="submit" className="rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-semibold text-white">Register</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
