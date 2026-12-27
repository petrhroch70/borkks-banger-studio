import { IndexedDbStorageAdapter, type StorageAdapter, type StorageBackendKind } from './StorageAdapter';

interface TauriInternals {
  invoke: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
}

/** Reliable runtime check for Tauri v2 desktop container (always false on Web PWA). */
export function isTauriEnv(): boolean {
  return (
    typeof window !== 'undefined' &&
    '__TAURI_INTERNALS__' in window &&
    typeof (window as unknown as { __TAURI_INTERNALS__?: TauriInternals }).__TAURI_INTERNALS__
      ?.invoke === 'function'
  );
}

/** Safe typed wrapper around Tauri v2 IPC invoke without pulling desktop-only imports into Web bundles. */
export async function invokeTauriCommand<T>(
  command: string,
  args?: Record<string, unknown>
): Promise<T> {
  if (!isTauriEnv()) {
    throw new Error(`Tauri command "${command}" called outside desktop environment.`);
  }
  const internals = (window as unknown as { __TAURI_INTERNALS__: TauriInternals })
    .__TAURI_INTERNALS__;
  return internals.invoke<T>(command, args);
}

/**
 * Full Tauri v2 native filesystem storage adapter.
 * Persists structured JSON under `AppData/BorkksBangerStudio/<namespace>/<key>.json`
 * via sanitized Rust commands, falling back gracefully to IndexedDB if unavailable.
 */
export class TauriStorageAdapter implements StorageAdapter {
  readonly backend: StorageBackendKind = 'tauri-fs';
  private readonly webFallback = new IndexedDbStorageAdapter();

  async get<T>(namespace: string, key: string): Promise<T | null> {
    if (!isTauriEnv()) return this.webFallback.get<T>(namespace, key);
    try {
      const raw = await invokeTauriCommand<string | null>('bbs_storage_get', { namespace, key });
      if (!raw) return null;
      return JSON.parse(raw) as T;
    } catch {
      return this.webFallback.get<T>(namespace, key);
    }
  }

  async set<T>(namespace: string, key: string, value: T): Promise<void> {
    if (!isTauriEnv()) return this.webFallback.set<T>(namespace, key, value);
    try {
      await invokeTauriCommand<void>('bbs_storage_set', {
        namespace,
        key,
        jsonValue: JSON.stringify(value),
      });
    } catch {
      await this.webFallback.set<T>(namespace, key, value);
    }
  }

  async remove(namespace: string, key: string): Promise<void> {
    if (!isTauriEnv()) return this.webFallback.remove(namespace, key);
    try {
      await invokeTauriCommand<void>('bbs_storage_remove', { namespace, key });
    } catch {
      await this.webFallback.remove(namespace, key);
    }
  }

  async listKeys(namespace: string): Promise<string[]> {
    if (!isTauriEnv()) return this.webFallback.listKeys(namespace);
    try {
      return await invokeTauriCommand<string[]>('bbs_storage_list', { namespace });
    } catch {
      return this.webFallback.listKeys(namespace);
    }
  }
}

/**
 * Unified binary file save helper:
 * - On Tauri v2 desktop: saves via native Rust dialog/FS command.
 * - On Web PWA: triggers standard browser download.
 */
export async function saveBinaryFile(
  defaultFileName: string,
  blob: Blob
): Promise<{ saved: boolean; path?: string }> {
  if (isTauriEnv()) {
    try {
      const buf = new Uint8Array(await blob.arrayBuffer());
      const savedPath = await invokeTauriCommand<string | null>('bbs_save_binary_file', {
        defaultName: defaultFileName,
        bytes: Array.from(buf),
      });
      if (savedPath) {
        return { saved: true, path: savedPath };
      }
    } catch {
      // Fallback to browser download below
    }
  }

  if (typeof document !== 'undefined') {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = defaultFileName;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    return { saved: true };
  }
  return { saved: false };
}

/** Unified file open dialog helper (browser file picker fallback works in both Web and Tauri WebView). */
export function openFileDialog(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve(null);
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = () => {
      resolve(input.files?.[0] ?? null);
    };
    input.click();
  });
}

/**
 * Opens an external http/https URL safely in the system's default browser:
 * - On Tauri v2 desktop: invokes native Rust `bbs_open_external_url` (WebView2 blocks target="_blank").
 * - On Web PWA: uses `window.open(..., '_blank', 'noopener,noreferrer')`.
 */
export async function openExternalUrl(url: string): Promise<void> {
  const clean = url.trim();
  if (!(clean.startsWith('https://') || clean.startsWith('http://'))) return;
  if (isTauriEnv()) {
    try {
      await invokeTauriCommand<void>('bbs_open_external_url', { url: clean });
      return;
    } catch {
      // Fallback to browser window.open below
    }
  }
  if (typeof window !== 'undefined') {
    window.open(clean, '_blank', 'noopener,noreferrer');
  }
}
