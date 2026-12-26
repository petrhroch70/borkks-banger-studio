export type StorageBackendKind = 'indexeddb' | 'tauri-fs' | 'memory';

/**
 * Unified persistence interface for profiles, projects, Frankensound patches, and Sound Hub caches.
 * Web builds use IndexedDB; Tauri v2 desktop builds can switch to TauriFsStorageAdapter.
 */
export interface StorageAdapter {
  readonly backend: StorageBackendKind;
  get<T>(namespace: string, key: string): Promise<T | null>;
  set<T>(namespace: string, key: string, value: T): Promise<void>;
  remove(namespace: string, key: string): Promise<void>;
  listKeys(namespace: string): Promise<string[]>;
}

const DB_NAME = 'borkks-banger-studio-db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';

function makeCompoundKey(namespace: string, key: string): string {
  return `${namespace}::${key}`;
}

export class MemoryStorageAdapter implements StorageAdapter {
  readonly backend: StorageBackendKind = 'memory';
  private store = new Map<string, unknown>();

  async get<T>(namespace: string, key: string): Promise<T | null> {
    const val = this.store.get(makeCompoundKey(namespace, key));
    return (val as T | undefined) ?? null;
  }

  async set<T>(namespace: string, key: string, value: T): Promise<void> {
    this.store.set(makeCompoundKey(namespace, key), value);
  }

  async remove(namespace: string, key: string): Promise<void> {
    this.store.delete(makeCompoundKey(namespace, key));
  }

  async listKeys(namespace: string): Promise<string[]> {
    const prefix = `${namespace}::`;
    const result: string[] = [];
    for (const compound of this.store.keys()) {
      if (compound.startsWith(prefix)) {
        result.push(compound.slice(prefix.length));
      }
    }
    return result;
  }
}

export class IndexedDbStorageAdapter implements StorageAdapter {
  readonly backend: StorageBackendKind = 'indexeddb';
  private dbPromise: Promise<IDBDatabase> | null = null;
  private fallback = new MemoryStorageAdapter();

  private openDb(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
    });
    return this.dbPromise;
  }

  async get<T>(namespace: string, key: string): Promise<T | null> {
    try {
      const db = await this.openDb();
      return await new Promise<T | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(makeCompoundKey(namespace, key));
        req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return this.fallback.get<T>(namespace, key);
    }
  }

  async set<T>(namespace: string, key: string, value: T): Promise<void> {
    try {
      const db = await this.openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const req = tx.objectStore(STORE_NAME).put(value, makeCompoundKey(namespace, key));
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      await this.fallback.set(namespace, key, value);
    }
  }

  async remove(namespace: string, key: string): Promise<void> {
    try {
      const db = await this.openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const req = tx.objectStore(STORE_NAME).delete(makeCompoundKey(namespace, key));
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      await this.fallback.remove(namespace, key);
    }
  }

  async listKeys(namespace: string): Promise<string[]> {
    try {
      const db = await this.openDb();
      const prefix = `${namespace}::`;
      return await new Promise<string[]>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAllKeys();
        req.onsuccess = () => {
          const keys = (req.result as string[])
            .filter((k) => typeof k === 'string' && k.startsWith(prefix))
            .map((k) => k.slice(prefix.length));
          resolve(keys);
        };
        req.onerror = () => reject(req.error);
      });
    } catch {
      return this.fallback.listKeys(namespace);
    }
  }
}

/**
 * Tauri v2 FS adapter skeleton.
 * When running inside Tauri desktop, delegates to Tauri FS plugin (to be wired when @tauri-apps/plugin-fs is bundled),
 * transparently falling back to IndexedDB so web & desktop dev never break.
 */
export class TauriFsStorageAdapter implements StorageAdapter {
  readonly backend: StorageBackendKind = 'tauri-fs';
  private readonly webFallback = new IndexedDbStorageAdapter();

  static isTauriEnvironment(): boolean {
    return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
  }

  async get<T>(namespace: string, key: string): Promise<T | null> {
    return this.webFallback.get<T>(namespace, key);
  }

  async set<T>(namespace: string, key: string, value: T): Promise<void> {
    return this.webFallback.set<T>(namespace, key, value);
  }

  async remove(namespace: string, key: string): Promise<void> {
    return this.webFallback.remove(namespace, key);
  }

  async listKeys(namespace: string): Promise<string[]> {
    return this.webFallback.listKeys(namespace);
  }
}

import { isTauriEnv, TauriStorageAdapter } from './TauriStorageAdapter';

export function createStorageAdapter(): StorageAdapter {
  if (isTauriEnv()) {
    return new TauriStorageAdapter();
  }
  if (typeof indexedDB !== 'undefined') {
    return new IndexedDbStorageAdapter();
  }
  return new MemoryStorageAdapter();
}
