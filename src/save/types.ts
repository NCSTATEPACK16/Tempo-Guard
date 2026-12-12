import type { SaveData } from './schema';

/** Persistence interface; IndexedDB implementation lands in M2 (PRD §3.4). */
export interface SaveStore {
  load(): Promise<SaveData | null>;
  save(data: SaveData): Promise<void>;
  clear(): Promise<void>;
}

/** In-memory store for tests and as a fallback when IndexedDB is unavailable. */
export class MemorySaveStore implements SaveStore {
  private data: SaveData | null = null;
  async load(): Promise<SaveData | null> {
    return this.data ? structuredClone(this.data) : null;
  }
  async save(data: SaveData): Promise<void> {
    this.data = structuredClone(data);
  }
  async clear(): Promise<void> {
    this.data = null;
  }
}
