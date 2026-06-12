// The tiniest possible observable — the "State Holder" the UI subscribes to.
//
// In a real app this is signals / RxJS / Zustand / Redux / a framework store.
// The PATTERN is what matters: the UI observes one reactive value that is fed
// exclusively from the local Single Source of Truth.

export type Listener<T> = (value: T) => void;

export class Observable<T> {
  private listeners = new Set<Listener<T>>();

  constructor(private value: T) {}

  get(): T {
    return this.value;
  }

  set(value: T): void {
    this.value = value;
    for (const listener of this.listeners) listener(value);
  }

  /** Subscribe and immediately receive the current value. Returns an unsubscribe. */
  subscribe(listener: Listener<T>): () => void {
    this.listeners.add(listener);
    listener(this.value);
    return () => this.listeners.delete(listener);
  }
}
