/**
 * Minimal observable store compatible with React's useSyncExternalStore
 * (subscribe + getSnapshot with referentially stable snapshots). Framework-agnostic.
 */
export class Store<S extends object> {
  private state: S;
  private readonly listeners = new Set<() => void>();

  constructor(initial: S) {
    this.state = Object.freeze({ ...initial });
  }

  getSnapshot = (): S => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Shallow-merges a patch; notifies only when something actually changed. */
  set(patch: Partial<S> | ((s: S) => Partial<S>)): void {
    const p = typeof patch === 'function' ? patch(this.state) : patch;
    let changed = false;
    for (const k of Object.keys(p) as Array<keyof S>) {
      if (!Object.is(this.state[k], p[k])) {
        changed = true;
        break;
      }
    }
    if (!changed) return;
    this.state = Object.freeze({ ...this.state, ...p });
    for (const l of [...this.listeners]) l();
  }
}
