export type FreeVstCategory =
  | 'synth'
  | 'guitar-amp'
  | 'orchestra-piano'
  | 'drums-sampler'
  | 'fx';

export interface FreeVstPluginEntry {
  id: string;
  name: string;
  vendor: string;
  category: FreeVstCategory;
  formats: ReadonlyArray<'VST3' | 'CLAP'>;
  license: 'Freeware' | 'Open Source (GPL/MIT)';
  descKey: string;
  officialUrl: string;
}

/**
 * Curated directory of the top 15 100% FREE studio-grade VST3 / CLAP plugins
 * compatible with BBS Desktop (Tauri v2 Windows VST3/CLAP scanner).
 */
export const FREE_VST_CATALOG: readonly FreeVstPluginEntry[] = [
  {
    id: 'vital',
    name: 'Vital',
    vendor: 'Matt Tytel',
    category: 'synth',
    formats: ['VST3', 'CLAP'],
    license: 'Freeware',
    descKey: 'soundhub.freeVst.vital',
    officialUrl: 'https://vital.audio/',
  },
  {
    id: 'surge-xt',
    name: 'Surge XT',
    vendor: 'Surge Synth Team',
    category: 'synth',
    formats: ['VST3', 'CLAP'],
    license: 'Open Source (GPL/MIT)',
    descKey: 'soundhub.freeVst.surgeXt',
    officialUrl: 'https://surge-synthesizer.github.io/',
  },
  {
    id: 'dexed',
    name: 'Dexed (Yamaha DX7)',
    vendor: 'Digital Suburban',
    category: 'synth',
    formats: ['VST3', 'CLAP'],
    license: 'Open Source (GPL/MIT)',
    descKey: 'soundhub.freeVst.dexed',
    officialUrl: 'https://asb2m10.github.io/dexed/',
  },
  {
    id: 'odin-2',
    name: 'Odin 2',
    vendor: 'TheWaveWarden',
    category: 'synth',
    formats: ['VST3', 'CLAP'],
    license: 'Open Source (GPL/MIT)',
    descKey: 'soundhub.freeVst.odin2',
    officialUrl: 'https://www.thewavewarden.com/odin2',
  },
  {
    id: 'helm',
    name: 'Helm',
    vendor: 'Matt Tytel',
    category: 'synth',
    formats: ['VST3'],
    license: 'Open Source (GPL/MIT)',
    descKey: 'soundhub.freeVst.helm',
    officialUrl: 'https://tytel.org/helm/',
  },
  {
    id: 'nam',
    name: 'Neural Amp Modeler (NAM)',
    vendor: 'Steven Atkinson',
    category: 'guitar-amp',
    formats: ['VST3'],
    license: 'Open Source (GPL/MIT)',
    descKey: 'soundhub.freeVst.nam',
    officialUrl: 'https://www.neuralampmodeler.com/',
  },
  {
    id: 'emissary',
    name: 'Emissary + NadIR Metal Bundle',
    vendor: 'Ignite Amps / STL',
    category: 'guitar-amp',
    formats: ['VST3'],
    license: 'Freeware',
    descKey: 'soundhub.freeVst.emissary',
    officialUrl: 'https://www.stltones.com/products/stl-ignite-emissary-plug-in-bundle',
  },
  {
    id: 'spitfire-labs',
    name: 'Spitfire LABS',
    vendor: 'Spitfire Audio',
    category: 'orchestra-piano',
    formats: ['VST3'],
    license: 'Freeware',
    descKey: 'soundhub.freeVst.labs',
    officialUrl: 'https://labs.spitfireaudio.com/',
  },
  {
    id: 'bbc-discover',
    name: 'BBC Symphony Orchestra Discover',
    vendor: 'Spitfire Audio',
    category: 'orchestra-piano',
    formats: ['VST3'],
    license: 'Freeware',
    descKey: 'soundhub.freeVst.bbcDiscover',
    officialUrl: 'https://www.spitfireaudio.com/bbc-symphony-orchestra-discover',
  },
  {
    id: 'decent-sampler',
    name: 'Decent Sampler',
    vendor: 'Decent Samples',
    category: 'drums-sampler',
    formats: ['VST3', 'CLAP'],
    license: 'Freeware',
    descKey: 'soundhub.freeVst.decentSampler',
    officialUrl: 'https://www.decentsamples.com/product/decent-sampler-plugin/',
  },
  {
    id: 'mt-power-drumkit',
    name: 'MT Power Drum Kit 2',
    vendor: 'MANDA AUDIO',
    category: 'drums-sampler',
    formats: ['VST3'],
    license: 'Freeware',
    descKey: 'soundhub.freeVst.mtPowerDrum',
    officialUrl: 'https://www.powerdrumkit.com/',
  },
  {
    id: 'valhalla-supermassive',
    name: 'Valhalla Supermassive',
    vendor: 'Valhalla DSP',
    category: 'fx',
    formats: ['VST3'],
    license: 'Freeware',
    descKey: 'soundhub.freeVst.supermassive',
    officialUrl: 'https://valhalladsp.com/shop/reverb/valhalla-supermassive/',
  },
  {
    id: 'tdr-nova',
    name: 'TDR Nova Dynamic EQ',
    vendor: 'Tokyo Dawn Labs',
    category: 'fx',
    formats: ['VST3'],
    license: 'Freeware',
    descKey: 'soundhub.freeVst.tdrNova',
    officialUrl: 'https://www.tokyodawn.net/tdr-nova/',
  },
  {
    id: 'xfer-ott',
    name: 'Xfer OTT Multiband',
    vendor: 'Xfer Records',
    category: 'fx',
    formats: ['VST3'],
    license: 'Freeware',
    descKey: 'soundhub.freeVst.ott',
    officialUrl: 'https://xferrecords.com/freeware',
  },
  {
    id: 'chow-tape',
    name: 'Chow Tape Model',
    vendor: 'Chowdhury DSP',
    category: 'fx',
    formats: ['VST3', 'CLAP'],
    license: 'Open Source (GPL/MIT)',
    descKey: 'soundhub.freeVst.chowTape',
    officialUrl: 'https://chowdsp.com/products.html',
  },
];
