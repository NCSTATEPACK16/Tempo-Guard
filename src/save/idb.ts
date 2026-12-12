import { migrate } from './migrate';
import type { SaveData } from './schema';
import { MemorySaveStore, type SaveStore } from './types';

const DB_NAME = 'tempo-guard';
const STORE = 'saves';
const KEY = 'main';

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

/** IndexedDB `saves` store (PRD §3.4). */
export class IdbSaveStore implements SaveStore {
  private dbp: Promise<IDBDatabase> | null = null;

  private db(): Promise<IDBDatabase> {
    this.dbp ??= new Promise((resolve, reject) => {
      const open = indexedDB.open(DB_NAME, 1);
      open.onupgradeneeded = () => open.result.createObjectStore(STORE);
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    return this.dbp;
  }

  async load(): Promise<SaveData | null> {
    const db = await this.db();
    const raw = await req(db.transaction(STORE).objectStore(STORE).get(KEY));
    return raw === undefined ? null : migrate(raw);
  }

  async save(data: SaveData): Promise<void> {
    const db = await this.db();
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(structuredClone(data), KEY);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async clear(): Promise<void> {
    const db = await this.db();
    await req(db.transaction(STORE, 'readwrite').objectStore(STORE).delete(KEY));
  }
}

export function createSaveStore(): SaveStore {
  return typeof indexedDB !== 'undefined' ? new IdbSaveStore() : new MemorySaveStore();
}
