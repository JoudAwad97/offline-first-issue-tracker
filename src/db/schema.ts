// IndexedDB open + versioned migration. The ONLY place schema changes are legal
// is inside `onupgradeneeded` (which runs in an auto-created versionchange
// transaction). See post ch. 2.

export const DB_NAME = 'offline-issues';
export const DB_VERSION = 1;
export const STORE_ISSUES = 'issues';
export const STORE_MUTATIONS = 'mutations';

export function openDB(): Promise<IDBDatabase> {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = request.result;
      const oldVersion = event.oldVersion; // 0 on first install

      // Migrations are append-only and keyed on the version you're coming FROM.
      if (oldVersion < 1) {
        const issues = db.createObjectStore(STORE_ISSUES, { keyPath: 'id' });
        issues.createIndex('by_status', 'status');
        issues.createIndex('by_updatedAt', 'updatedAt');

        // autoIncrement `seq` is the operation log's ordering guarantee.
        const mutations = db.createObjectStore(STORE_MUTATIONS, {
          keyPath: 'seq',
          autoIncrement: true,
        });
        mutations.createIndex('by_status', 'status');
      }
      // Future: if (oldVersion < 2) { /* add stores/indexes for v2 */ }
    };

    request.onsuccess = () => {
      const db = request.result;
      // If ANOTHER tab later opens a higher version, it fires `versionchange`
      // here. Close our connection so we don't become the stale tab that hangs
      // everyone else's upgrade (the `blocked` event below is the other side).
      db.onversionchange = () => db.close();
      resolve(db);
    };

    request.onerror = () => reject(request.error);

    // Fires when a DIFFERENT open connection is blocking OUR upgrade.
    request.onblocked = () => {
      console.warn(
        '[idb] upgrade blocked by another open connection — a stale tab is ' +
          'holding the old version open. Close other tabs to proceed.',
      );
    };
  });
}
