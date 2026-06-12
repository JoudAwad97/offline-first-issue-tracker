// Minimal promise wrappers around IndexedDB's request/event model.
//
// ┌─ THE TRANSACTION-LIFETIME GOTCHA (post ch. 2) ────────────────────────────┐
// │ An IndexedDB transaction is "active" only within the task that created it │
// │ and within its requests' success/error handlers. The instant control     │
// │ returns to the event loop with no pending request, it auto-commits and    │
// │ goes inactive — and the next operation on it throws TransactionInactive-  │
// │ Error.                                                                     │
// │                                                                            │
// │ Practical rule: NEVER `await` a non-IDB promise (fetch, a timer, an       │
// │ unrelated microtask) between two operations in the SAME transaction. Do   │
// │ all of a transaction's reads/writes synchronously, THEN await the whole   │
// │ transaction's completion via `txComplete`.                                 │
// └────────────────────────────────────────────────────────────────────────-─┘

export function promisifyRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Resolve when the whole transaction commits (not when one request succeeds). */
export function txComplete(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () =>
      reject(tx.error ?? new DOMException('Transaction aborted', 'AbortError'));
  });
}
