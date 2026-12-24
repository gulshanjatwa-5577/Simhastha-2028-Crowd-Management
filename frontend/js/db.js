/**
 * IndexedDB offline cache helper for Ujjain Simhastha 2028 Pilgrim PWA.
 *
 * Persists the latest API snapshots for zones, sanitation, parking,
 * river_alerts, and lost_found so the app remains fully informative
 * without connectivity (or when the backend is unreachable).
 * Falls back gracefully to localStorage if IndexedDB is blocked.
 */
(function (global) {
  "use strict";

  const DB_NAME = "SimhasthaOfflineDB";
  const DB_VERSION = 1;
  const STORE_CACHE = "api_cache";
  const LS_PREFIX = "simhastha_offline_";

  let dbPromise = null;

  function openDatabase() {
    if (dbPromise) {
      return dbPromise;
    }

    dbPromise = new Promise((resolve, reject) => {
      if (!("indexedDB" in global)) {
        reject(new Error("IndexedDB not supported in this browser."));
        return;
      }

      const request = global.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_CACHE)) {
          db.createObjectStore(STORE_CACHE, { keyPath: "key" });
        }
      };

      request.onsuccess = (event) => resolve(event.target.result);
      request.onerror = (event) => reject(event.target.error);
    });

    return dbPromise;
  }

  /**
   * Store a JSON snapshot under `key` with an ISO updatedAt timestamp.
   */
  async function saveSnapshot(key, payload) {
    const record = {
      key,
      payload,
      updatedAt: new Date().toISOString(),
    };

    try {
      const db = await openDatabase();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_CACHE, "readwrite");
        tx.objectStore(STORE_CACHE).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (_err) {
      // Graceful fallback when IndexedDB is unavailable (e.g., private mode).
      try {
        global.localStorage.setItem(LS_PREFIX + key, JSON.stringify(record));
      } catch (_storageErr) {
        // Ignore quota errors; live session state remains in memory.
      }
    }

    return record;
  }

  /**
   * Read a cached snapshot by `key`, returning `{ key, payload, updatedAt }`
   * or `null` if nothing has been cached yet.
   */
  async function loadSnapshot(key) {
    try {
      const db = await openDatabase();
      const record = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_CACHE, "readonly");
        const req = tx.objectStore(STORE_CACHE).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
      if (record) {
        return record;
      }
    } catch (_err) {
      // Fall through to localStorage backup.
    }

    try {
      const raw = global.localStorage.getItem(LS_PREFIX + key);
      return raw ? JSON.parse(raw) : null;
    } catch (_storageErr) {
      return null;
    }
  }

  /**
   * Convenience wrapper to save the latest global sync timestamp.
   */
  async function saveLastSynced(isoTimestamp) {
    return saveSnapshot("meta_last_synced", { timestamp: isoTimestamp });
  }

  async function loadLastSynced() {
    const rec = await loadSnapshot("meta_last_synced");
    return rec && rec.payload ? rec.payload.timestamp : null;
  }

  global.SimhasthaDB = {
    saveSnapshot,
    loadSnapshot,
    saveLastSynced,
    loadLastSynced,
  };
})(window);
