import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { SyncQueueMutation } from "../types/aurora";
import { apiFetch, ApiError } from "../lib/apiClient";
import {
  enqueueMutation,
  getOrCreateClientId,
  getQueuedMutations,
  loadSnapshot,
  loadSyncMeta,
  removeQueuedMutation,
  saveSnapshot,
  saveSyncMeta,
  updateQueuedMutation,
  type BootstrapSnapshot,
  type SyncMeta,
} from "../lib/offlineDb";
import { useAuth } from "./AuthContext";

interface AuroraDataContextValue {
  data: BootstrapSnapshot;
  loading: boolean;
  isOnline: boolean;
  simulatedOffline: boolean;
  setSimulatedOffline: (val: boolean) => void;
  queue: SyncQueueMutation[];
  syncMeta: SyncMeta;
  syncing: boolean;
  toast: { id: string; text: string; type: "info" | "success" | "warning" | "error" } | null;
  notify: (text: string, type?: "info" | "success" | "warning" | "error") => void;
  patchSnapshot: (updater: (prev: BootstrapSnapshot) => BootstrapSnapshot) => void;
  refreshData: () => Promise<void>;
  syncNow: () => Promise<void>;
  resolveConflict: (clientMutationId: string, resolution: "keep_server" | "force_client") => Promise<void>;
  mutateOrQueue: (opts: {
    entityType: SyncQueueMutation["entityType"];
    entityId?: number | string;
    operation: "CREATE" | "UPDATE";
    baseVersion?: number;
    summary: string;
    apiPath: string;
    method: "POST" | "PATCH";
    payload: Record<string, unknown>;
    optimisticUpdate: (prev: BootstrapSnapshot) => BootstrapSnapshot;
    onSuccessUpdate?: (prev: BootstrapSnapshot, response: any) => BootstrapSnapshot;
  }) => Promise<{ queued: boolean; response?: any }>;
}

const EMPTY_SNAPSHOT: BootstrapSnapshot = {
  syncedAt: "",
  stations: [],
  expeditions: [],
  members: [],
  cargo: [],
  shipments: [],
  assets: [],
  maintenance: [],
  inventory: [],
  transactions: [],
  resupply: [],
  movements: [],
  incidents: [],
  notifications: [],
  syncHistory: [],
  cargoTrackingEvents: [],
  cargoDamageReports: [],
  cargoExceptions: [],
  shipmentCheckpoints: [],
};

const AuroraDataContext = createContext<AuroraDataContextValue | null>(null);

export function AuroraDataProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [data, setData] = useState<BootstrapSnapshot>(EMPTY_SNAPSHOT);
  const [loading, setLoading] = useState(true);
  const [browserOnline, setBrowserOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [queue, setQueue] = useState<SyncQueueMutation[]>([]);
  const [syncMeta, setSyncMeta] = useState<SyncMeta>({
    clientId: "AUR-CLIENT",
    lastSyncedAt: null,
    lastSyncStatus: "idle",
  });
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<{
    id: string;
    text: string;
    type: "info" | "success" | "warning" | "error";
  } | null>(null);

  const isOnline = browserOnline && !simulatedOffline;
  const isOnlineRef = useRef(isOnline);
  isOnlineRef.current = isOnline;

  const notify = useCallback((text: string, type: "info" | "success" | "warning" | "error" = "info") => {
    const id = String(Date.now());
    setToast({ id, text, type });
    setTimeout(() => {
      setToast((cur) => (cur?.id === id ? null : cur));
    }, 5000);
  }, []);

  const patchSnapshot = useCallback((updater: (prev: BootstrapSnapshot) => BootstrapSnapshot) => {
    setData((prev) => {
      const next = updater(prev);
      saveSnapshot(next).catch(() => {});
      return next;
    });
  }, []);

  const refreshData = useCallback(async () => {
    if (!user) return;
    const cached = await loadSnapshot();
    if (cached) setData(cached);

    const q = await getQueuedMutations();
    setQueue(q);
    const meta = await loadSyncMeta();
    setSyncMeta(meta);

    if (!isOnlineRef.current) {
      setLoading(false);
      return;
    }

    try {
      const fresh = await apiFetch<BootstrapSnapshot>("/api/bootstrap");
      setData(fresh);
      await saveSnapshot(fresh);
      const nextMeta = await saveSyncMeta({
        lastSyncedAt: fresh.syncedAt,
        lastSyncStatus: meta.lastSyncStatus === "partial_conflict" ? "partial_conflict" : "success",
      });
      setSyncMeta(nextMeta);
    } catch (err) {
      console.warn("Bootstrap fetch failed, using offline IndexedDB cache:", err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  const syncNow = useCallback(async () => {
    if (!user || !isOnlineRef.current || syncing) return;
    const currentQueue = await getQueuedMutations();
    const pendingItems = currentQueue.filter((m) => m.status === "pending" || m.status === "failed");
    if (pendingItems.length === 0) {
      await refreshData();
      return;
    }

    setSyncing(true);
    try {
      const clientId = await getOrCreateClientId();
      const res = await apiFetch<{
        syncedAt: string;
        results: Array<{
          clientMutationId: string;
          status: "Applied" | "Conflict" | "Failed" | "Duplicate";
          serverSnapshot?: Record<string, unknown>;
          error?: string;
        }>;
      }>("/api/sync/batch", {
        method: "POST",
        body: JSON.stringify({
          clientId,
          mutations: pendingItems.map((m) => ({
            clientMutationId: m.clientMutationId,
            entityType: m.entityType,
            entityId: m.entityId,
            operation: m.operation,
            baseVersion: m.baseVersion,
            payload: m.payload,
          })),
        }),
      });

      let appliedCount = 0;
      let conflictCount = 0;
      let failedCount = 0;

      for (const r of res.results) {
        const orig = pendingItems.find((i) => i.clientMutationId === r.clientMutationId);
        if (!orig) continue;
        if (r.status === "Applied" || r.status === "Duplicate") {
          await removeQueuedMutation(r.clientMutationId);
          appliedCount++;
        } else if (r.status === "Conflict") {
          await updateQueuedMutation({
            ...orig,
            status: "conflict",
            errorMessage: r.error || "Version conflict detected on server",
            serverSnapshot: r.serverSnapshot,
          });
          conflictCount++;
        } else {
          await updateQueuedMutation({
            ...orig,
            status: "failed",
            errorMessage: r.error || "Sync failed",
          });
          failedCount++;
        }
      }

      const nextQueue = await getQueuedMutations();
      setQueue(nextQueue);

      const nextStatus =
        conflictCount > 0 ? "partial_conflict" : failedCount > 0 ? "error" : "success";
      const nextMeta = await saveSyncMeta({
        lastSyncedAt: res.syncedAt,
        lastSyncStatus: nextStatus,
        lastSyncMessage: `Applied ${appliedCount}, Conflicts ${conflictCount}, Failed ${failedCount}`,
      });
      setSyncMeta(nextMeta);

      if (conflictCount > 0) {
        notify(`Sync completed with ${conflictCount} conflict(s). Review in Sync Queue.`, "warning");
      } else if (appliedCount > 0) {
        notify(`Synchronized ${appliedCount} offline record(s) with PostgreSQL.`, "success");
      }
      await refreshData();
    } catch (err: any) {
      const nextMeta = await saveSyncMeta({
        lastSyncStatus: "error",
        lastSyncMessage: err?.message || "Sync interrupted",
      });
      setSyncMeta(nextMeta);
      notify(`Sync failed: ${err?.message || "Connection error"}`, "error");
    } finally {
      setSyncing(false);
    }
  }, [user, syncing, refreshData, notify]);

  const resolveConflict = useCallback(
    async (clientMutationId: string, resolution: "keep_server" | "force_client") => {
      const q = await getQueuedMutations();
      const target = q.find((m) => m.clientMutationId === clientMutationId);
      if (!target) return;

      if (resolution === "keep_server") {
        await removeQueuedMutation(clientMutationId);
        setQueue(await getQueuedMutations());
        await refreshData();
        notify("Server record retained; conflicting offline edit discarded.", "info");
        return;
      }

      // force_client
      try {
        const clientId = await getOrCreateClientId();
        await apiFetch("/api/sync/batch", {
          method: "POST",
          body: JSON.stringify({
            clientId,
            mutations: [
              {
                clientMutationId: target.clientMutationId,
                entityType: target.entityType,
                entityId: target.entityId,
                operation: target.operation,
                baseVersion: target.baseVersion,
                forceOverwrite: true,
                payload: target.payload,
              },
            ],
          }),
        });
        await removeQueuedMutation(clientMutationId);
        setQueue(await getQueuedMutations());
        await refreshData();
        notify("Offline update force-applied to server.", "success");
      } catch (err: any) {
        notify(`Force overwrite failed: ${err?.message}`, "error");
      }
    },
    [refreshData, notify]
  );

  const mutateOrQueue: AuroraDataContextValue["mutateOrQueue"] = useCallback(
    async ({
      entityType,
      entityId,
      operation,
      baseVersion,
      summary,
      apiPath,
      method,
      payload,
      optimisticUpdate,
      onSuccessUpdate,
    }) => {
      if (isOnlineRef.current) {
        try {
          const res = await apiFetch(apiPath, {
            method,
            body: JSON.stringify(payload),
          });
          // Apply surgical state update immediately without redundant full /api/bootstrap round-trip
          patchSnapshot((prev) =>
            onSuccessUpdate ? onSuccessUpdate(prev, res) : optimisticUpdate(prev)
          );
          return { queued: false, response: res };
        } catch (err) {
          if (!(err instanceof ApiError) || !err.isNetworkError) {
            throw err;
          }
          // Network dropped mid-request: fall through to offline queue!
        }
      }

      const mutation: SyncQueueMutation = {
        clientMutationId: `MUT-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
        entityType,
        entityId,
        operation,
        baseVersion,
        summary,
        payload,
        queuedAt: new Date().toISOString(),
        status: "pending",
      };

      await enqueueMutation(mutation);
      const nextQueue = await getQueuedMutations();
      setQueue(nextQueue);

      setData((prev) => {
        const updated = optimisticUpdate(prev);
        saveSnapshot(updated).catch(() => {});
        return updated;
      });

      notify(`Saved offline to IndexedDB queue: ${summary}`, "warning");
      return { queued: true };
    },
    [refreshData, notify]
  );

  useEffect(() => {
    const onOnline = () => {
      setBrowserOnline(true);
    };
    const onOffline = () => {
      setBrowserOnline(false);
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    if (user) {
      refreshData();
    } else {
      setData(EMPTY_SNAPSHOT);
      setLoading(false);
    }
  }, [user, refreshData]);

  // Auto-sync whenever connectivity is restored and pending items exist
  useEffect(() => {
    if (user && isOnline && queue.some((m) => m.status === "pending")) {
      syncNow();
    }
  }, [user, isOnline, queue.length, syncNow]);

  return (
    <AuroraDataContext.Provider
      value={{
        data,
        loading,
        isOnline,
        simulatedOffline,
        setSimulatedOffline,
        queue,
        syncMeta,
        syncing,
        toast,
        notify,
        patchSnapshot,
        refreshData,
        syncNow,
        resolveConflict,
        mutateOrQueue,
      }}
    >
      {children}
    </AuroraDataContext.Provider>
  );
}

export function useAuroraData() {
  const ctx = useContext(AuroraDataContext);
  if (!ctx) throw new Error("useAuroraData must be used inside AuroraDataProvider");
  return ctx;
}
