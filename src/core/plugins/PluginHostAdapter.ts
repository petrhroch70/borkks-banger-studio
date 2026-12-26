export type PluginFormat = 'wam2' | 'vst3' | 'clap';

export interface PluginDescriptor {
  id: string;
  name: string;
  vendor: string;
  format: PluginFormat;
  category: 'instrument' | 'effect';
  uriOrPath: string;
  version?: string;
}

export interface PluginParameterInfo {
  id: string;
  name: string;
  min: number;
  max: number;
  value: number;
}

export interface PluginInstanceHandle {
  readonly instanceId: string;
  readonly descriptor: PluginDescriptor;
  getParameters(): Promise<PluginParameterInfo[]>;
  setParameter(paramId: string, value: number): Promise<void>;
  setBypass(bypassed: boolean): Promise<void>;
  dispose(): Promise<void>;
}

export interface PluginHostCapabilities {
  supportsWam2: boolean;
  supportsNativeVst3: boolean;
  supportsNativeClap: boolean;
  scanDirectories: string[];
}

/**
 * Clean abstraction for Phase 4 (WAM2 web audio plugins) and Phase 5 (Tauri Rust VST3/CLAP host bridge).
 * UI and StudioRuntime talk exclusively to this interface without depending on WAM2 or Rust directly.
 */
export interface PluginHostAdapter {
  readonly id: string;
  getCapabilities(): PluginHostCapabilities;
  scanPlugins(): Promise<PluginDescriptor[]>;
  loadPlugin(descriptorId: string): Promise<PluginInstanceHandle>;
  unloadPlugin(instanceId: string): Promise<void>;
  getLoadedInstances(): PluginInstanceHandle[];
}

/**
 * Default Phase 1A no-op host adapter. Keeps Phase 4/5 integration points clean and type-safe.
 */
export class StubPluginHostAdapter implements PluginHostAdapter {
  readonly id = 'stub-plugin-host';

  getCapabilities(): PluginHostCapabilities {
    return {
      supportsWam2: false,
      supportsNativeVst3: false,
      supportsNativeClap: false,
      scanDirectories: [
        'C:\\Program Files\\VSTplugins',
        'C:\\Program Files\\Common Files\\VST3',
      ],
    };
  }

  async scanPlugins(): Promise<PluginDescriptor[]> {
    return [];
  }

  async loadPlugin(descriptorId: string): Promise<PluginInstanceHandle> {
    throw new Error(
      `Plugin loading (${descriptorId}) is scheduled for Phase 4 (WAM2) and Phase 5 (Tauri VST3/CLAP).`
    );
  }

  async unloadPlugin(_instanceId: string): Promise<void> {
    // no-op
  }

  getLoadedInstances(): PluginInstanceHandle[] {
    return [];
  }
}
