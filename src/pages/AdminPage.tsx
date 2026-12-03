import React, { useEffect, useState } from "react";
import { Plus, ShieldCheck, UserCheck, UserX, X } from "lucide-react";
import { apiFetch } from "../lib/apiClient";
import { useAuroraData } from "../context/AuroraDataContext";
import type { AuditLogEntry } from "../types/aurora";

export function AdminPage() {
  const { data, notify } = useAuroraData();
  const [users, setUsers] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [showCreate, setShowCreate] = useState(false);

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("viewer");
  const [stationId, setStationId] = useState("");

  const loadAdmin = async () => {
    try {
      const [uRes, lRes] = await Promise.all([
        apiFetch("/api/users"),
        apiFetch("/api/audit-logs"),
      ]);
      setUsers(uRes.users || []);
      setRoles(uRes.roles || []);
      setLogs(lRes.logs || []);
    } catch (err: any) {
      notify(err?.message || "Failed to load admin data", "error");
    }
  };

  useEffect(() => {
    loadAdmin();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/api/users", {
        method: "POST",
        body: JSON.stringify({
          username,
          email,
          full_name: fullName,
          password,
          role,
          station_id: stationId ? Number(stationId) : null,
        }),
      });
      notify("User account created", "success");
      setShowCreate(false);
      setUsername("");
      setEmail("");
      setFullName("");
      setPassword("");
      await loadAdmin();
    } catch (err: any) {
      notify(err?.message || "Failed to create user", "error");
    }
  };

  const toggleActive = async (u: any) => {
    try {
      await apiFetch(`/api/users/${u.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !u.is_active }),
      });
      notify(`User ${u.username} ${!u.is_active ? "activated" : "deactivated"}`, "success");
      await loadAdmin();
    } catch (err: any) {
      notify(err?.message || "Update failed", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display flex items-center gap-2 text-2xl font-bold text-[#0A192F]">
            <ShieldCheck className="h-6 w-6 text-cyan-600" /> User Management &amp; Security Audit Logs
          </h1>
          <p className="text-sm text-slate-500">
            Role-based access governance across all 7 operational roles &amp; immutable audit trail
          </p>
        </div>
        <button
          onClick={() => {
            setStationId(String(data.stations[0]?.id || ""));
            setShowCreate(true);
          }}
          className="flex items-center gap-2 rounded-xl bg-[#0A192F] px-4 py-2.5 text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4 text-cyan-400" /> Create User
        </button>
      </div>

      {/* Users Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-100 px-5 py-3 font-display text-sm font-bold text-[#0A192F]">
          Platform Accounts ({users.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Username / Email</th>
                <th className="px-4 py-3">Full Name</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Station</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <div className="font-mono font-bold text-cyan-800">{u.username}</div>
                    <div className="text-[11px] text-slate-500">{u.email}</div>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">{u.full_name}</td>
                  <td className="px-4 py-3">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                      {u.role_display_name}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{u.station_name || "Global"}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        u.is_active ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"
                      }`}
                    >
                      {u.is_active ? "Active" : "Suspended"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => toggleActive(u)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-50"
                    >
                      {u.is_active ? (
                        <>
                          <UserX className="h-3 w-3 text-red-600" /> Suspend
                        </>
                      ) : (
                        <>
                          <UserCheck className="h-3 w-3 text-emerald-600" /> Activate
                        </>
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Logs */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-100 px-5 py-3 font-display text-sm font-bold text-[#0A192F]">
          Recent Security &amp; Operational Audit Logs
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Actor / Role</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Target</th>
                <th className="px-4 py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500">
                    {new Date(l.created_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="font-mono font-semibold text-slate-800">{l.username}</span>{" "}
                    <span className="text-[10px] text-slate-400">({l.user_role})</span>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[11px] font-bold text-cyan-800">
                    {l.action}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">
                    {l.entity_type} #{l.entity_id || "-"}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[10px] text-slate-500">
                    {JSON.stringify(l.details_json)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form onSubmit={handleCreateUser} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-display text-lg font-bold text-[#0A192F]">Create Platform User</h3>
              <button type="button" onClick={() => setShowCreate(false)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <input required placeholder="Username (e.g. stn.vikas)" value={username} onChange={(e) => setUsername(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input required type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input required placeholder="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input required type="password" minLength={8} placeholder="Password (min 8 chars)" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <select value={role} onChange={(e) => setRole(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                {roles.map((r) => <option key={r.id} value={r.name}>{r.display_name}</option>)}
              </select>
              <select value={stationId} onChange={(e) => setStationId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">Global</option>
                {data.stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button>
              <button type="submit" className="rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-semibold text-white">Create User</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
