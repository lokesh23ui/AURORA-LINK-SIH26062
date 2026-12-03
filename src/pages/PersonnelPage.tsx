import React, { useState } from "react";
import { Lock, Plus, UserCheck, UserMinus, Users, X } from "lucide-react";
import { useAuroraData } from "../context/AuroraDataContext";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/apiClient";
import { ActionButton } from "../components/ActionButton";
import type { ExpeditionMember } from "../types/aurora";

export function PersonnelPage() {
  const { data, patchSnapshot, notify } = useAuroraData();
  const { can } = useAuth();
  const canSensitive = can("personnel:sensitive");
  const [showAdd, setShowAdd] = useState(false);
  const [submittingAdd, setSubmittingAdd] = useState(false);

  // Per-row action state: tracks loading & brief success feedback without blocking other rows
  const [pendingAction, setPendingAction] = useState<{
    id: number;
    action: "Checked In" | "Checked Out";
  } | null>(null);
  const [recentSuccess, setRecentSuccess] = useState<{
    id: number;
    action: "Checked In" | "Checked Out";
  } | null>(null);

  const [name, setName] = useState("");
  const [roleExp, setRoleExp] = useState("Research Scientist");
  const [spec, setSpec] = useState("");
  const [expId, setExpId] = useState("");
  const [stationId, setStationId] = useState("");
  const [ecName, setEcName] = useState("");
  const [ecPhone, setEcPhone] = useState("");

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingAdd(true);
    try {
      const res = await apiFetch<{ member: ExpeditionMember }>("/api/personnel", {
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
      const stObj = data.stations.find((s) => s.id === Number(stationId));
      const expObj = data.expeditions.find((x) => x.id === Number(expId));
      patchSnapshot((prev) => ({
        ...prev,
        members: [
          ...prev.members,
          {
            ...res.member,
            station_name: stObj?.name || "",
            expedition_title: expObj?.title || "",
          },
        ],
      }));
      notify("Personnel registered to expedition roster", "success");
      setShowAdd(false);
      setName("");
      setSpec("");
    } catch (err: any) {
      notify(err?.message || "Failed to add personnel", "error");
    } finally {
      setSubmittingAdd(false);
    }
  };

  const handleCheckInOut = async (
    member: ExpeditionMember,
    nextStatus: "Checked In" | "Checked Out"
  ) => {
    if (pendingAction?.id === member.id) return;
    setPendingAction({ id: member.id, action: nextStatus });

    try {
      const res = await apiFetch<{
        member: ExpeditionMember;
        stations?: any[];
        movement?: any;
      }>(`/api/personnel/${member.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: nextStatus,
          version: member.version,
        }),
      });

      // Surgically update member, station occupancy, and movement history in one pass
      patchSnapshot((prev) => ({
        ...prev,
        members: prev.members.map((m) => (m.id === member.id ? res.member : m)),
        stations: res.stations && res.stations.length > 0 ? res.stations : prev.stations,
        movements: res.movement ? [res.movement, ...prev.movements] : prev.movements,
      }));

      setRecentSuccess({ id: member.id, action: nextStatus });
      setTimeout(() => {
        setRecentSuccess((cur) => (cur?.id === member.id ? null : cur));
      }, 1800);

      notify(
        `${res.member.personnel_name} ${nextStatus === "Checked In" ? "checked in" : "checked out"} successfully.`,
        "success"
      );
    } catch (err: any) {
      notify(err?.message || "Unable to update personnel status", "error");
    } finally {
      setPendingAction(null);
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
            Team allocation, station check-in/out, occupancy tracking &amp; RBAC-protected emergency contacts
          </p>
        </div>
        {can("personnel:write") && (
          <ActionButton
            variant="primary"
            icon={<Plus className="h-4 w-4 text-cyan-400" />}
            onClick={() => {
              setExpId(String(data.expeditions[0]?.id || ""));
              setStationId(String(data.stations[0]?.id || ""));
              setShowAdd(true);
            }}
            className="rounded-xl px-4 py-2.5 text-xs"
          >
            Register Personnel
          </ActionButton>
        )}
      </div>

      {/* Live Station Occupancy Summary Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {data.stations
          .filter((s) => s.region !== "Logistics Hub")
          .map((st) => {
            const occ =
              st.current_occupancy ??
              data.members.filter(
                (m) =>
                  m.assigned_station_id === st.id &&
                  (m.status === "Checked In" || m.status === "In Field")
              ).length;
            return (
              <div
                key={st.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs shadow-xs"
              >
                <div>
                  <div className="font-mono text-[10px] font-bold text-cyan-700">{st.code}</div>
                  <div className="font-semibold text-slate-900">{st.name}</div>
                </div>
                <div className="text-right">
                  <div className="font-display text-lg font-bold text-[#0A192F]">
                    {occ} <span className="text-xs font-normal text-slate-400">/ {st.capacity_personnel}</span>
                  </div>
                  <div className="text-[10px] text-slate-500">Active Occupancy</div>
                </div>
              </div>
            );
          })}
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
                <th className="px-4 py-3">Status &amp; Timestamps</th>
                <th className="px-4 py-3 text-right">Check-In / Out</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.members.map((m) => {
                const isRowPending = pendingAction?.id === m.id;
                const isCheckingIn = isRowPending && pendingAction?.action === "Checked In";
                const isCheckingOut = isRowPending && pendingAction?.action === "Checked Out";
                const isHighlighted = recentSuccess?.id === m.id;
                const canCheckIn = m.status !== "Checked In";
                const canCheckOut = m.status === "Checked In" || m.status === "In Field";

                return (
                  <tr
                    key={m.id}
                    className={`transition-colors duration-300 ${
                      isHighlighted ? "bg-emerald-50/70" : ""
                    }`}
                  >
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
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors duration-200 ${
                          m.status === "In Field"
                            ? "bg-amber-100 text-amber-800"
                            : m.status === "Checked In"
                              ? "bg-emerald-100 text-emerald-700"
                              : m.status === "Checked Out"
                                ? "bg-slate-200 text-slate-800"
                                : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {m.status}
                      </span>
                      <div className="mt-1 space-y-0.5 font-mono text-[10px] text-slate-400">
                        {m.checkin_at && <div>In: {new Date(m.checkin_at).toLocaleString()}</div>}
                        {m.checkout_at && <div>Out: {new Date(m.checkout_at).toLocaleString()}</div>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {can("personnel:write") && (
                        <div className="flex justify-end gap-1.5">
                          <ActionButton
                            variant="success"
                            loading={isCheckingIn}
                            loadingLabel="Checking In..."
                            success={recentSuccess?.id === m.id && recentSuccess?.action === "Checked In"}
                            successLabel="Checked In"
                            disabled={!canCheckIn || isRowPending}
                            icon={<UserCheck className="h-3 w-3" />}
                            onClick={() => handleCheckInOut(m, "Checked In")}
                            className="rounded-lg px-2.5 py-1 text-[11px]"
                            title={canCheckIn ? "Check personnel into assigned station" : "Already Checked In"}
                          >
                            Check In
                          </ActionButton>
                          <ActionButton
                            variant="outline"
                            loading={isCheckingOut}
                            loadingLabel="Checking Out..."
                            success={recentSuccess?.id === m.id && recentSuccess?.action === "Checked Out"}
                            successLabel="Checked Out"
                            disabled={!canCheckOut || isRowPending}
                            icon={<UserMinus className="h-3 w-3" />}
                            onClick={() => handleCheckInOut(m, "Checked Out")}
                            className="rounded-lg px-2.5 py-1 text-[11px]"
                            title={
                              canCheckOut
                                ? "Check personnel out of station"
                                : "Only Checked In or In Field personnel can be checked out"
                            }
                          >
                            Check Out
                          </ActionButton>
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
              <ActionButton type="submit" variant="primary" loading={submittingAdd} loadingLabel="Saving..." className="rounded-lg px-4 py-2 text-xs">
                Save Member
              </ActionButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
