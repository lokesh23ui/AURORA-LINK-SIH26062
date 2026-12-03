import { openDB, type IDBPDatabase } from "idb";
import type { AuthUser, SyncQueueMutation } from "../types/aurora";

const DB_NAME = "aurora-link-offline-db";
const DB_VERSION = 1;

export interface BootstrapSnapshot {
  syncedAt: string;
  stations: any[];
  expeditions: any[];
  members: any[];
  cargo: any[];
  shipments: any[];
  assets: any[];
  maintenance: any[];
  inventory: any[];
  transactions: any[];
  resupply: any[];
  movements: any[];
  incidents: any[];
  notifications: any[];
  syncHistory: any[];
  cargoTrackingEvents?: any[];
  cargoDamageReports?: any[];
  cargoExceptions?: any[];
  shipmentCheckpoints?: any[];
}

export interface SyncMeta {
  clientId: string;
  lastSyncedAt: string | null;
  lastSyncStatus: "idle" | "success" | "partial_conflict" | "error";
  lastSyncMessage?: string;
}

let dbPromise: Promise<IDBPDatabase> | null = null;

function getOfflineDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("snapshot")) {
          db.createObjectStore("snapshot");
        }
        if (!db.objectStoreNames.contains("syncQueue")) {
          const store = db.createObjectStore("syncQueue", { keyPath: "clientMutationId" });
          store.createIndex("queuedAt", "queuedAt");
          store.createIndex("status", "status");
        }
        if (!db.objectStoreNames.contains("meta")) {
          db.createObjectStore("meta");
        }
      },
    });
  }
  return dbPromise;
}

export async function getOrCreateClientId(): Promise<string> {
  const db = await getOfflineDb();
  let id = await db.get("meta", "clientId");
  if (!id) {
    id = `AUR-CLIENT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    await db.put("meta", id, "clientId");
  }
  return id;
}

export async function saveCachedSession(user: AuthUser, token: string): Promise<void> {
  const db = await getOfflineDb();
  await db.put("meta", { user, token, savedAt: new Date().toISOString() }, "session");
}

export async function loadCachedSession(): Promise<{ user: AuthUser; token: string } | null> {
  const db = await getOfflineDb();
  const sess = await db.get("meta", "session");
  return sess || null;
}

export async function clearCachedSession(): Promise<void> {
  const db = await getOfflineDb();
  await db.delete("meta", "session");
}

export async function saveSnapshot(snapshot: BootstrapSnapshot): Promise<void> {
  const db = await getOfflineDb();
  await db.put("snapshot", snapshot, "latest");
}

export async function loadSnapshot(): Promise<BootstrapSnapshot | null> {
  const db = await getOfflineDb();
  return (await db.get("snapshot", "latest")) || null;
}

export async function enqueueMutation(mut: SyncQueueMutation): Promise<void> {
  const db = await getOfflineDb();
  await db.put("syncQueue", mut);
}

export async function getQueuedMutations(): Promise<SyncQueueMutation[]> {
  const db = await getOfflineDb();
  const items = await db.getAll("syncQueue");
  return items.sort((a, b) => a.queuedAt.localeCompare(b.queuedAt));
}

export async function updateQueuedMutation(mut: SyncQueueMutation): Promise<void> {
  const db = await getOfflineDb();
  await db.put("syncQueue", mut);
}

export async function removeQueuedMutation(clientMutationId: string): Promise<void> {
  const db = await getOfflineDb();
  await db.delete("syncQueue", clientMutationId);
}

export async function saveSyncMeta(meta: Partial<SyncMeta>): Promise<SyncMeta> {
  const db = await getOfflineDb();
  const existing = (await db.get("meta", "syncStatus")) || {
    clientId: await getOrCreateClientId(),
    lastSyncedAt: null,
    lastSyncStatus: "idle",
  };
  const next = { ...existing, ...meta };
  await db.put("meta", next, "syncStatus");
  return next;
}

export async function loadSyncMeta(): Promise<SyncMeta> {
  const db = await getOfflineDb();
  const clientId = await getOrCreateClientId();
  const existing = await db.get("meta", "syncStatus");
  return (
    existing || {
      clientId,
      lastSyncedAt: null,
      lastSyncStatus: "idle",
    }
  );
}
