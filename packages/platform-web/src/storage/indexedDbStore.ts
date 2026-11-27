/**
 * LocalStore over IndexedDB (on-device only: authorship log, suggestion cache, metrics outbox).
 * Falls back to an in-memory store when IndexedDB is unavailable (private mode, blocked storage),
 * so the conversation loop never fails because of storage.
 */
import type { LocalStore } from '@speakup/core';

const DB_NAME = 'speakup';
const DB_VERSION = 1;
export const STORES = ['utterances', 'suggestionCache', 'metricsOutbox', 'kv'] as const;

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export class IndexedDbStore implements LocalStore {
  private dbp: Promise<IDBDatabase> | null = null;

  constructor(private readonly factory: IDBFactory = indexedDB) {}

  private db(): Promise<IDBDatabase> {
    if (!this.dbp) {
      this.dbp = new Promise((resolve, reject) => {
        const open = this.factory.open(DB_NAME, DB_VERSION);
        open.onupgradeneeded = () => {
          for (const s of STORES) if (!open.result.objectStoreNames.contains(s)) open.result.createObjectStore(s);
        };
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
        open.onblocked = () => reject(new Error('IndexedDB upgrade blocked by another tab'));
      });
    }
    return this.dbp;
  }

  private async tx(store: string, mode: IDBTransactionMode): Promise<IDBObjectStore> {
    return (await this.db()).transaction(store, mode).objectStore(store);
  }

  async get<T>(store: string, key: string): Promise<T | undefined> {
    return (await req((await this.tx(store, 'readonly')).get(key))) as T | undefined;
  }
  async set<T>(store: string, key: string, value: T): Promise<void> {
    await req((await this.tx(store, 'readwrite')).put(value, key));
  }
  async delete(store: string, key: string): Promise<void> {
    await req((await this.tx(store, 'readwrite')).delete(key));
  }
  async all<T>(store: string): Promise<T[]> {
    return (await req((await this.tx(store, 'readonly')).getAll())) as T[];
  }
  async clear(store: string): Promise<void> {
    await req((await this.tx(store, 'readwrite')).clear());
  }
}

export class MemoryStore implements LocalStore {
  private readonly data = new Map<string, Map<string, unknown>>();
  private s(n: string) {
    let m = this.data.get(n);
    if (!m) this.data.set(n, (m = new Map()));
    return m;
  }
  async get<T>(store: string, key: string) { return this.s(store).get(key) as T | undefined; }
  async set<T>(store: string, key: string, value: T) { this.s(store).set(key, value); }
  async delete(store: string, key: string) { this.s(store).delete(key); }
  async all<T>(store: string) { return [...this.s(store).entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, v]) => v as T); }
  async clear(store: string) { this.s(store).clear(); }
}

/** Picks IndexedDB when it actually works, else memory. */
export async function createLocalStore(): Promise<LocalStore> {
  if (typeof indexedDB === 'undefined') return new MemoryStore();
  const store = new IndexedDbStore();
  try {
    await store.get('kv', '__probe__');
    return store;
  } catch {
    return new MemoryStore();
  }
}
