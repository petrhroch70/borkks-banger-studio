import { invokeTauriCommand, isTauriEnv } from '../storage/TauriStorageAdapter';
import type {
  PluginDescriptor,
  PluginHostAdapter,
  PluginHostCapabilities,
  PluginInstanceHandle,
  PluginParameterInfo,
} from './PluginHostAdapter';

export interface NativeScannedPluginInfo extends PluginDescriptor {
  arch?: 'x64' | 'x86' | 'arm64' | 'unknown';
  compatible?: boolean;
}

export interface BuiltinWam2ModuleDef {
  id: string;
  name: string;
  vendor: string;
  category: 'effect' | 'instrument';
  params: PluginParameterInfo[];
}

/**
 * 5 built-in WAM2-compatible insert FX modules working identically on Web PWA & Tauri Desktop.
 */
export const BUILTIN_WAM2_MODULES: readonly BuiltinWam2ModuleDef[] = [
  {
    id: 'wam2-metal-amp',
    name: 'Metal Amp & Cab Sim',
    vendor: 'BBS WAM2 Audio',
    category: 'effect',
    params: [
      { id: 'gain', name: 'Gain', min: 0, max: 1, value: 0.68 },
      { id: 'cabinet', name: 'Cab Tone', min: 0, max: 1, value: 0.55 },
      { id: 'mix', name: 'Mix', min: 0, max: 1, value: 0.75 },
    ],
  },
  {
    id: 'wam2-tape-sat',
    name: 'Analog Tape Saturator',
    vendor: 'BBS WAM2 Audio',
    category: 'effect',
    params: [
      { id: 'drive', name: 'Tape Drive', min: 0, max: 1, value: 0.42 },
      { id: 'warmth', name: 'Warmth', min: 0, max: 1, value: 0.6 },
      { id: 'mix', name: 'Mix', min: 0, max: 1, value: 0.65 },
    ],
  },
  {
    id: 'wam2-dim-chorus',
    name: '80s Dimension Chorus',
    vendor: 'BBS WAM2 Audio',
    category: 'effect',
    params: [
      { id: 'rate', name: 'Rate', min: 0, max: 1, value: 0.35 },
      { id: 'depth', name: 'Depth', min: 0, max: 1, value: 0.65 },
      { id: 'mix', name: 'Mix', min: 0, max: 1, value: 0.55 },
    ],
  },
  {
    id: 'wam2-bit-shred',
    name: 'Industrial Bit-Shredder',
    vendor: 'BBS WAM2 Audio',
    category: 'effect',
    params: [
      { id: 'bits', name: 'Crush', min: 0, max: 1, value: 0.5 },
      { id: 'mix', name: 'Mix', min: 0, max: 1, value: 0.6 },
    ],
  },
  {
    id: 'wam2-auto-wah',
    name: 'Auto-Wah / Envelope Filter',
    vendor: 'BBS WAM2 Audio',
    category: 'effect',
    params: [
      { id: 'sensitivity', name: 'Sweep', min: 0, max: 1, value: 0.62 },
      { id: 'resonance', name: 'Resonance', min: 0, max: 1, value: 0.58 },
      { id: 'mix', name: 'Mix', min: 0, max: 1, value: 0.7 },
    ],
  },
  {
    id: 'wam2-vintage-phaser',
    name: 'Vintage 6-Stage Phaser',
    vendor: 'BBS WAM2 Audio',
    category: 'effect',
    params: [
      { id: 'rate', name: 'Rate', min: 0, max: 1, value: 0.4 },
      { id: 'depth', name: 'Depth', min: 0, max: 1, value: 0.65 },
      { id: 'mix', name: 'Mix', min: 0, max: 1, value: 0.6 },
    ],
  },
  {
    id: 'wam2-stereo-tremolo',
    name: 'Stereo Tremolo / Rotary',
    vendor: 'BBS WAM2 Audio',
    category: 'effect',
    params: [
      { id: 'rate', name: 'Speed', min: 0, max: 1, value: 0.45 },
      { id: 'depth', name: 'Depth', min: 0, max: 1, value: 0.7 },
      { id: 'mix', name: 'Mix', min: 0, max: 1, value: 0.65 },
    ],
  },
  {
    id: 'wam2-studio-eq3',
    name: 'Studio 3-Band Mastering EQ',
    vendor: 'BBS WAM2 Audio',
    category: 'effect',
    params: [
      { id: 'low', name: 'Low', min: 0, max: 1, value: 0.55 },
      { id: 'mid', name: 'Mid', min: 0, max: 1, value: 0.5 },
      { id: 'high', name: 'High', min: 0, max: 1, value: 0.58 },
    ],
  },
];

export interface PluginParameterChangeCallback {
  (instanceId: string, descriptorId: string, params: PluginParameterInfo[], bypassed: boolean): void;
}

/**
 * Dual-backend PluginHostAdapter:
 * 1. Built-in WAM2-compatible insert FX modules + external WAM2 URL loader (Web + Desktop).
 * 2. Native Windows VST3/CLAP Rust bridge via Tauri v2 IPC (`vst_scan_plugins`, `vst_load_plugin`, ...).
 */
export class HybridPluginHostAdapter implements PluginHostAdapter {
  readonly id = 'hybrid-wam2-vst3-host';

  private externalWam2: NativeScannedPluginInfo[] = [];
  private nativeCatalog: NativeScannedPluginInfo[] = [];
  private customFolders: string[] = [];
  private instances = new Map<
    string,
    {
      descriptor: NativeScannedPluginInfo;
      params: PluginParameterInfo[];
      bypassed: boolean;
      handle: PluginInstanceHandle;
    }
  >();
  private onParamChange: PluginParameterChangeCallback | null = null;

  setParameterChangeCallback(cb: PluginParameterChangeCallback | null): void {
    this.onParamChange = cb;
  }

  getCapabilities(): PluginHostCapabilities {
    const tauri = isTauriEnv();
    return {
      supportsWam2: true,
      supportsNativeVst3: tauri,
      supportsNativeClap: tauri,
      scanDirectories: [
        'C:\\Program Files\\Common Files\\VST3',
        'C:\\Program Files\\VSTplugins',
        'C:\\Program Files (x86)\\VSTplugins',
        'C:\\Program Files\\Common Files\\CLAP',
        ...this.customFolders,
      ],
    };
  }

  registerExternalWam2Url(name: string, uri: string): PluginDescriptor {
    const cleanUri = uri.trim();
    const desc: NativeScannedPluginInfo = {
      id: `wam2-ext-${Date.now().toString(36)}`,
      name: name.trim() || 'External WAM2',
      vendor: 'External WAM2 URL',
      format: 'wam2',
      category: 'effect',
      uriOrPath: cleanUri,
      version: '2.0',
      compatible: true,
    };
    this.externalWam2 = [desc, ...this.externalWam2];
    return desc;
  }

  async addCustomFolder(folderPath: string): Promise<string[]> {
    const clean = folderPath.trim();
    if (!clean) return this.customFolders;
    if (isTauriEnv()) {
      try {
        this.customFolders = await invokeTauriCommand<string[]>('vst_add_custom_folder', {
          folderPath: clean,
        });
        return this.customFolders;
      } catch {
        // fallback locally
      }
    }
    if (!this.customFolders.includes(clean)) {
      this.customFolders.push(clean);
    }
    return [...this.customFolders];
  }

  async scanPlugins(): Promise<NativeScannedPluginInfo[]> {
    const builtin: NativeScannedPluginInfo[] = BUILTIN_WAM2_MODULES.map((m) => ({
      id: m.id,
      name: m.name,
      vendor: m.vendor,
      format: 'wam2',
      category: m.category,
      uriOrPath: `builtin://${m.id}`,
      version: '1.0.0',
      arch: 'x64',
      compatible: true,
    }));

    if (isTauriEnv()) {
      try {
        const scanned = await invokeTauriCommand<
          Array<{
            id: string;
            name: string;
            vendor: string;
            version: string;
            format: string;
            category: string;
            arch: string;
            compatible: boolean;
            path: string;
          }>
        >('vst_scan_plugins');
        this.nativeCatalog = scanned.map((s) => ({
          id: s.id,
          name: s.name,
          vendor: s.vendor,
          version: s.version,
          format: s.format === 'clap' ? 'clap' : 'vst3',
          category: s.category === 'instrument' ? 'instrument' : 'effect',
          uriOrPath: s.path,
          arch: (s.arch as NativeScannedPluginInfo['arch']) ?? 'unknown',
          compatible: s.compatible,
        }));
      } catch {
        this.nativeCatalog = [];
      }
    }

    return [...builtin, ...this.externalWam2, ...this.nativeCatalog];
  }

  async loadPlugin(descriptorId: string): Promise<PluginInstanceHandle> {
    const all = await this.scanPlugins();
    const desc = all.find((d) => d.id === descriptorId);
    if (!desc) {
      throw new Error(`Plugin descriptor "${descriptorId}" not found.`);
    }
    if (desc.compatible === false) {
      throw new Error(`Plugin "${desc.name}" is 32-bit (x86) and blocked on 64-bit host.`);
    }

    if (desc.format !== 'wam2' && isTauriEnv()) {
      await invokeTauriCommand('vst_load_plugin', { pluginId: desc.id });
    }

    const builtinDef = BUILTIN_WAM2_MODULES.find((m) => m.id === desc.id);
    const params: PluginParameterInfo[] = builtinDef
      ? structuredClone(builtinDef.params)
      : [{ id: 'mix', name: 'Mix', min: 0, max: 1, value: 0.5 }];

    const instanceId = `inst-${desc.id}-${Date.now().toString(36)}`;

    const handle: PluginInstanceHandle = {
      instanceId,
      descriptor: desc,
      getParameters: async () => structuredClone(this.instances.get(instanceId)?.params ?? []),
      setParameter: async (paramId: string, value: number) => {
        const entry = this.instances.get(instanceId);
        if (!entry) return;
        const p = entry.params.find((x) => x.id === paramId);
        if (p) {
          p.value = Math.max(p.min, Math.min(p.max, value));
        }
        if (desc.format !== 'wam2' && isTauriEnv()) {
          await invokeTauriCommand('vst_set_parameter', {
            slotId: `slot-${desc.id}`,
            paramId,
            value,
          });
        }
        this.onParamChange?.(instanceId, desc.id, structuredClone(entry.params), entry.bypassed);
      },
      setBypass: async (bypassed: boolean) => {
        const entry = this.instances.get(instanceId);
        if (!entry) return;
        entry.bypassed = bypassed;
        this.onParamChange?.(instanceId, desc.id, structuredClone(entry.params), entry.bypassed);
      },
      dispose: async () => {
        await this.unloadPlugin(instanceId);
      },
    };

    this.instances.set(instanceId, { descriptor: desc, params, bypassed: false, handle });
    this.onParamChange?.(instanceId, desc.id, structuredClone(params), false);
    return handle;
  }

  async unloadPlugin(instanceId: string): Promise<void> {
    const entry = this.instances.get(instanceId);
    if (!entry) return;
    if (entry.descriptor.format !== 'wam2' && isTauriEnv()) {
      await invokeTauriCommand('vst_unload_plugin', { slotId: `slot-${entry.descriptor.id}` });
    }
    this.instances.delete(instanceId);
    this.onParamChange?.(instanceId, entry.descriptor.id, [], true);
  }

  getLoadedInstances(): PluginInstanceHandle[] {
    return Array.from(this.instances.values()).map((e) => e.handle);
  }
}
