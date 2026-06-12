// The mutation queue / operation log (post ch. 5). Append-only, ordered by an
// autoIncrement `seq`. Each row is a replayable OPERATION, not a row snapshot.

import { STORE_MUTATIONS } from '../db/schema';
import { promisifyRequest, txComplete } from '../db/idb';
import type { Mutation } from '../types';

export class MutationsQueue {
  constructor(private db: IDBDatabase) {}

  /** Append an operation. Returns the assigned seq (its position in the log). */
  async enqueue(mutation: Omit<Mutation, 'seq'>): Promise<number> {
    const tx = this.db.transaction(STORE_MUTATIONS, 'readwrite');
    const seq = await promisifyRequest(
      tx.objectStore(STORE_MUTATIONS).add(mutation as Mutation),
    );
    await txComplete(tx);
    return seq as number;
  }

  /** Pending operations, in the exact order they happened. */
  async pending(): Promise<Mutation[]> {
    const tx = this.db.transaction(STORE_MUTATIONS, 'readonly');
    const all = (await promisifyRequest(
      tx.objectStore(STORE_MUTATIONS).getAll(),
    )) as Mutation[];
    return all
      .filter((m) => m.status !== 'canceled')
      .sort((a, b) => a.seq - b.seq);
  }

  async update(mutation: Mutation): Promise<void> {
    const tx = this.db.transaction(STORE_MUTATIONS, 'readwrite');
    tx.objectStore(STORE_MUTATIONS).put(mutation);
    await txComplete(tx);
  }

  async remove(seq: number): Promise<void> {
    const tx = this.db.transaction(STORE_MUTATIONS, 'readwrite');
    tx.objectStore(STORE_MUTATIONS).delete(seq);
    await txComplete(tx);
  }

  async count(): Promise<number> {
    const tx = this.db.transaction(STORE_MUTATIONS, 'readonly');
    return (await promisifyRequest(tx.objectStore(STORE_MUTATIONS).count())) as number;
  }
}
