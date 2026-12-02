import type { DraftRecord } from "./types";

const DB_NAME = "buildreceipt_db";
const DB_VERSION = 1;
const STORE_NAME = "drafts";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || typeof window.indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Failed to open IndexedDB"));
  });
}

export async function saveDraft(draft: DraftRecord): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put(draft);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error("Failed to save draft"));
      };
    });
  } catch {
    // Gracefully degrade when IndexedDB is restricted
  }
}

export async function getAllDrafts(): Promise<DraftRecord[]> {
  try {
    const db = await openDatabase();
    return await new Promise<DraftRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as DraftRecord[] | undefined) ?? [];
        items.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
        db.close();
        resolve(items);
      };
      req.onerror = () => {
        db.close();
        reject(req.error ?? new Error("Failed to read drafts"));
      };
    });
  } catch {
    return [];
  }
}

export async function getLatestDraft(): Promise<DraftRecord | null> {
  const drafts = await getAllDrafts();
  return drafts[0] ?? null;
}

export async function deleteDraft(id: string): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error("Failed to delete draft"));
      };
    });
  } catch {
    // No-op
  }
}
