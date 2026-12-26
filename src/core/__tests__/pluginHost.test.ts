import { describe, expect, it } from 'vitest';
import { STARTER_PRESETS } from '../audio/PresetRegistry';
import { FREE_VST_CATALOG } from '../plugins/freeVstCatalog';
import { BUILTIN_WAM2_MODULES, HybridPluginHostAdapter } from '../plugins/WebPluginHost';

describe('HybridPluginHostAdapter (WAM2 + Native VST3/CLAP bridge)', () => {
  it('exposes 8 built-in WAM2 insert modules, 15 Free VST3 entries, and 100+ sound bank presets', async () => {
    const host = new HybridPluginHostAdapter();
    expect(BUILTIN_WAM2_MODULES).toHaveLength(8);
    expect(FREE_VST_CATALOG).toHaveLength(15);
    expect(STARTER_PRESETS.length).toBeGreaterThanOrEqual(105);
    expect(STARTER_PRESETS.filter((p) => p.isHdSample).length).toBeGreaterThanOrEqual(75);

    const list = await host.scanPlugins();
    expect(list.length).toBeGreaterThanOrEqual(8);
    expect(list.some((p) => p.id === 'wam2-metal-amp')).toBe(true);
    expect(list.some((p) => p.id === 'wam2-studio-eq3')).toBe(true);

    const ext = host.registerExternalWam2Url('Custom Reverb', 'https://example.com/wam2/reverb.js');
    expect(ext.format).toBe('wam2');
    const afterExt = await host.scanPlugins();
    expect(afterExt.some((p) => p.id === ext.id)).toBe(true);
  });

  it('loads, adjusts parameters, bypasses, and unloads WAM2 plugin instances cleanly', async () => {
    const host = new HybridPluginHostAdapter();
    let lastBypass: boolean | null = null;
    host.setParameterChangeCallback((_id, _desc, _params, bypassed) => {
      lastBypass = bypassed;
    });

    const handle = await host.loadPlugin('wam2-metal-amp');
    expect(host.getLoadedInstances()).toHaveLength(1);
    expect(lastBypass).toBe(false);

    await handle.setParameter('gain', 0.9);
    const params = await handle.getParameters();
    expect(params.find((p) => p.id === 'gain')?.value).toBeCloseTo(0.9, 5);

    await handle.setBypass(true);
    expect(lastBypass).toBe(true);

    await handle.dispose();
    expect(host.getLoadedInstances()).toHaveLength(0);
  });
});
