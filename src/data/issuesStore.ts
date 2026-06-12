// Object-store access layer for issues (the "DAO" in the reference architecture).
// One responsibility: read/write the `issues` object store. Nothing above this
// layer touches IndexedDB directly.

import { STORE_ISSUES } from '../db/schema';
import { promisifyRequest, txComplete } from '../db/idb';
import type { Issue } from '../types';

export class IssuesStore {
  constructor(private db: IDBDatabase) {}

  async getAll(): Promise<Issue[]> {
    const tx = this.db.transaction(STORE_ISSUES, 'readonly');
    return (await promisifyRequest(tx.objectStore(STORE_ISSUES).getAll())) as Issue[];
  }

  get(id: string): Promise<Issue | undefined> {
    const tx = this.db.transaction(STORE_ISSUES, 'readonly');
    return promisifyRequest(tx.objectStore(STORE_ISSUES).get(id)) as Promise<Issue | undefined>;
  }

  async put(issue: Issue): Promise<void> {
    const tx = this.db.transaction(STORE_ISSUES, 'readwrite');
    tx.objectStore(STORE_ISSUES).put(issue);
    await txComplete(tx);
  }

  /** Apply a server snapshot. All puts happen in ONE transaction — note the
   *  synchronous loop with no `await` between puts, so the txn stays active. */
  async putMany(issues: Issue[]): Promise<void> {
    const tx = this.db.transaction(STORE_ISSUES, 'readwrite');
    const store = tx.objectStore(STORE_ISSUES);
    for (const issue of issues) store.put(issue);
    await txComplete(tx);
  }

  async delete(id: string): Promise<void> {
    const tx = this.db.transaction(STORE_ISSUES, 'readwrite');
    tx.objectStore(STORE_ISSUES).delete(id);
    await txComplete(tx);
  }
}
