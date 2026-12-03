import React from "react";
import { AlertTriangle, CheckCircle2, CloudOff, Database, RefreshCw, Wifi } from "lucide-react";
import { useAuroraData } from "../context/AuroraDataContext";
import { ActionButton } from "../components/ActionButton";

export function SyncQueuePage() {
  const {
    data,
    isOnline,
    simulatedOffline,
    setSimulatedOffline,
    queue,
    syncMeta,
    syncing,
    syncNow,
    resolveConflict,
  } = useAuroraData();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0A192F]">
            Offline Persistence &amp; Synchronization Engine
          </h1>
          <p className="text-sm text-slate-500">
            IndexedDB local ledger, pending mutation queue, optimistic version conflict resolution &amp; server sync logs
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSimulatedOffline(!simulatedOffline)}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold ${
              simulatedOffline
                ? "bg-amber-600 text-white"
                : "border border-slate-300 bg-white text-slate-700"
            }`}
          >
            {simulatedOffline ? <Wifi className="h-4 w-4" /> : <CloudOff className="h-4 w-4" />}
            {simulatedOffline ? "Restore Connectivity" : "Simulate Polar Blackout"}
          </button>
          <ActionButton
            variant="primary"
            onClick={syncNow}
            disabled={!isOnline}
            loading={syncing}
            loadingLabel="Syncing..."
            icon={<RefreshCw className="h-4 w-4" />}
            className="rounded-xl px-4 py-2 text-xs"
          >
            Sync Queue Now ({queue.length})
          </ActionButton>
        </div>
      </div>

      {/* Status Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Connectivity</div>
          <div className={`mt-1 text-lg font-bold ${isOnline ? "text-emerald-600" : "text-amber-600"}`}>
            {isOnline ? "Online" : "Offline"}
          </div>
          <div className="text-[11px] text-slate-400">Device ID: {syncMeta.clientId}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Queued Offline Mutations</div>
          <div className="mt-1 font-display text-2xl font-bold text-[#0A192F]">{queue.length}</div>
          <div className="text-[11px] text-slate-400">Stored safely in IndexedDB</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Last Sync Timestamp</div>
          <div className="mt-1 font-mono text-sm font-bold text-slate-800">
            {syncMeta.lastSyncedAt ? new Date(syncMeta.lastSyncedAt).toLocaleString() : "Never"}
          </div>
          <div className="text-[11px] text-slate-400">Status: {syncMeta.lastSyncStatus}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Cached Snapshot Records</div>
          <div className="mt-1 font-display text-2xl font-bold text-cyan-700">
            {data.cargo.length + data.inventory.length + data.assets.length + data.incidents.length}
          </div>
          <div className="text-[11px] text-slate-400">Available for offline reads</div>
        </div>
      </div>

      {/* Pending / Conflicted Queue */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="font-display mb-3 flex items-center gap-2 text-lg font-bold text-[#0A192F]">
          <Database className="h-5 w-5 text-cyan-600" /> Local IndexedDB Sync Queue
        </h2>

        {queue.length === 0 ? (
          <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-4 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            All local records are synchronized with PostgreSQL. No pending offline mutations.
          </div>
        ) : (
          <div className="space-y-3">
            {queue.map((mut) => (
              <div
                key={mut.clientMutationId}
                className={`rounded-xl border p-4 text-xs ${
                  mut.status === "conflict"
                    ? "border-red-300 bg-red-50/50"
                    : "border-amber-200 bg-amber-50/40"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-slate-800">{mut.clientMutationId}</span>{" "}
                    <span className="rounded bg-white px-2 py-0.5 text-[10px] font-bold uppercase ring-1 ring-slate-200">
                      {mut.entityType} • {mut.operation}
                    </span>
                    <span
                      className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        mut.status === "conflict"
                          ? "bg-red-600 text-white"
                          : "bg-amber-200 text-amber-900"
                      }`}
                    >
                      {mut.status}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500">
                    Queued: {new Date(mut.queuedAt).toLocaleString()}
                  </span>
                </div>
                <div className="mt-1.5 font-semibold text-slate-900">{mut.summary}</div>
                {mut.errorMessage && (
                  <div className="mt-1 flex items-center gap-1.5 text-red-700">
                    <AlertTriangle className="h-3.5 w-3.5" /> {mut.errorMessage}
                  </div>
                )}

                {mut.status === "conflict" && (
                  <div className="mt-3 rounded-lg border border-red-200 bg-white p-3">
                    <div className="mb-2 font-bold text-red-800">
                      Conflict Resolution Required (Base v{mut.baseVersion} vs Server v
                      {String(mut.serverSnapshot?.version || "?")})
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <pre className="overflow-x-auto rounded bg-slate-50 p-2 font-mono text-[10px]">
                        Your Offline Edit: {JSON.stringify(mut.payload, null, 2)}
                      </pre>
                      <pre className="overflow-x-auto rounded bg-slate-50 p-2 font-mono text-[10px]">
                        Server Current State: {JSON.stringify(mut.serverSnapshot, null, 2)}
                      </pre>
                    </div>
                    <div className="mt-3 flex gap-2">
                      <button
                        onClick={() => resolveConflict(mut.clientMutationId, "keep_server")}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Keep Server State
                      </button>
                      <button
                        onClick={() => resolveConflict(mut.clientMutationId, "force_client")}
                        className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                      >
                        Force Apply My Offline Update
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Server Sync Ledger */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="font-display mb-3 text-lg font-bold text-[#0A192F]">
          PostgreSQL Sync Audit Ledger
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2">Mutation ID</th>
                <th className="px-3 py-2">Entity / Op</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Synced By</th>
                <th className="px-3 py-2">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.syncHistory.map((row: any) => (
                <tr key={row.id}>
                  <td className="px-3 py-2 font-mono text-[11px]">{row.client_mutation_id}</td>
                  <td className="px-3 py-2">
                    {row.entity_type} ({row.operation}) #{row.entity_id || "-"}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        row.status === "Applied"
                          ? "bg-emerald-100 text-emerald-700"
                          : row.status === "Conflict"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-red-100 text-red-700"
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                  <td className="px-3 py-2">{row.synced_by}</td>
                  <td className="px-3 py-2 font-mono text-[11px] text-slate-500">
                    {new Date(row.synced_at).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
