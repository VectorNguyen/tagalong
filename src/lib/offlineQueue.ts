"use client";
/**
 * FR-LOC-10: when the network drops but the page is still open, GPS keeps
 * working. Readings are kept in IndexedDB and sent as one ordered batch when
 * the connection comes back.
 */

export type QueuedLoc = { lat: number; lng: number; acc?: number | null; t: number };

const DB = "tagalong";
const STORE = "pending_locations";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { autoIncrement: true });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

type Row = QueuedLoc & { session: string };

export async function enqueue(session: string, loc: QueuedLoc): Promise<void> {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).add({ ...loc, session } satisfies Row);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

/** Remove and return all queued readings for a session, oldest first. */
export async function drain(session: string): Promise<QueuedLoc[]> {
  const db = await open();
  const rows = await new Promise<QueuedLoc[]>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    const out: QueuedLoc[] = [];
    const req = store.openCursor();
    req.onsuccess = () => {
      const cur = req.result;
      if (!cur) return;
      const v = cur.value as Row;
      if (v.session === session) {
        out.push({ lat: v.lat, lng: v.lng, acc: v.acc, t: v.t });
        cur.delete();
      }
      cur.continue();
    };
    tx.oncomplete = () => resolve(out.sort((a, b) => a.t - b.t));
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return rows;
}

export async function pendingCount(session: string): Promise<number> {
  const db = await open();
  const n = await new Promise<number>((resolve) => {
    const tx = db.transaction(STORE, "readonly");
    let c = 0;
    const req = tx.objectStore(STORE).openCursor();
    req.onsuccess = () => {
      const cur = req.result;
      if (!cur) return resolve(c);
      if ((cur.value as Row).session === session) c++;
      cur.continue();
    };
    req.onerror = () => resolve(0);
  });
  db.close();
  return n;
}
