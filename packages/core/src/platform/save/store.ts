/** Persistence for one save slot. */
export interface SaveStore<T> {
  load(): Promise<T | null>;
  save(data: T): Promise<void>;
  clear(): Promise<void>;
}

/** In-memory store for tests and as the fallback when IndexedDB is unavailable. */
export class MemorySaveStore<T> implements SaveStore<T> {
  private data: T | null = null;
  async load(): Promise<T | null> {
    return this.data === null ? null : structuredClone(this.data);
  }
  async save(data: T): Promise<void> {
    this.data = structuredClone(data);
  }
  async clear(): Promise<void> {
    this.data = null;
  }
}

function req<R>(r: IDBRequest<R>): Promise<R> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

/** IndexedDB store: database `dbName`, object store `saves`, one key per slot. Loads run through `migrate`. */
export class IdbSaveStore<T> implements SaveStore<T> {
  private dbp: Promise<IDBDatabase> | null = null;

  constructor(
    private readonly dbName: string,
    private readonly migrate: (raw: unknown) => T,
    private readonly key = 'main',
  ) {}

  private db(): Promise<IDBDatabase> {
    this.dbp ??= new Promise((resolve, reject) => {
      const open = indexedDB.open(this.dbName, 1);
      open.onupgradeneeded = () => open.result.createObjectStore('saves');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    return this.dbp;
  }

  async load(): Promise<T | null> {
    const db = await this.db();
    const raw = await req(db.transaction('saves').objectStore('saves').get(this.key));
    return raw === undefined ? null : this.migrate(raw);
  }

  async save(data: T): Promise<void> {
    const db = await this.db();
    const tx = db.transaction('saves', 'readwrite');
    tx.objectStore('saves').put(structuredClone(data), this.key);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async clear(): Promise<void> {
    const db = await this.db();
    await req(db.transaction('saves', 'readwrite').objectStore('saves').delete(this.key));
  }
}

/** IndexedDB when available, else memory. */
export function createSaveStore<T>(dbName: string, migrate: (raw: unknown) => T): SaveStore<T> {
  return typeof indexedDB !== 'undefined' ? new IdbSaveStore(dbName, migrate) : new MemorySaveStore<T>();
}
