import {
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  FileAudio,
  FolderPlus,
  Package,
  Plug,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FREE_VST_CATALOG, type FreeVstCategory } from '../../core/plugins/freeVstCatalog';
import { SOUND_HUB_CATALOG } from '../../core/storage/soundHubCatalog';
import { isTauriEnv, openExternalUrl, saveBinaryFile } from '../../core/storage/TauriStorageAdapter';
import { ACCENT_THEMES, useProfileStore } from '../../store/useProfileStore';
import { useStudioStore } from '../../store/useStudioStore';

export function SoundHubView() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'packs' | 'import' | 'plugins'>('packs');
  const [vstCategoryFilter, setVstCategoryFilter] = useState<'all' | FreeVstCategory>('all');
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [customFolder, setCustomFolder] = useState('');
  const [extWamName, setExtWamName] = useState('');
  const [extWamUrl, setExtWamUrl] = useState('');

  const snap = useStudioStore((s) => s.snapshot);
  const devUnlockAll = useStudioStore((s) => s.devUnlockAll);
  const installSoundHubPack = useStudioStore((s) => s.installSoundHubPack);
  const loadSoundFont = useStudioStore((s) => s.loadSoundFont);
  const activateSoundFont = useStudioStore((s) => s.activateSoundFont);
  const setActiveSection = useStudioStore((s) => s.setActiveSection);
  const loadMicSampleFile = useStudioStore((s) => s.loadMicSampleFile);
  const importUserAudioToSoundBank = useStudioStore((s) => s.importUserAudioToSoundBank);
  const enableMicChromaticMode = useStudioStore((s) => s.enableMicChromaticMode);
  const scanHostPlugins = useStudioStore((s) => s.scanHostPlugins);
  const addPluginScanFolder = useStudioStore((s) => s.addPluginScanFolder);
  const registerExternalWam2 = useStudioStore((s) => s.registerExternalWam2);
  const loadHostPlugin = useStudioStore((s) => s.loadHostPlugin);
  const unloadHostPlugin = useStudioStore((s) => s.unloadHostPlugin);
  const setHostPluginParam = useStudioStore((s) => s.setHostPluginParam);
  const setHostPluginBypass = useStudioStore((s) => s.setHostPluginBypass);
  const exportMyBbsPack = useStudioStore((s) => s.exportMyBbsPack);
  const importBbsPackJson = useStudioStore((s) => s.importBbsPackJson);

  const activeProfile = useProfileStore(
    (s) => s.profiles.find((p) => p.id === s.activeProfileId) ?? s.profiles[0]!
  );
  const theme = ACCENT_THEMES[activeProfile.accent];

  const handleDropOrSelectFile = async (file: File) => {
    setImportStatus(null);
    if (file.name.toLowerCase().endsWith('.bbspack')) {
      const text = await file.text();
      const res = await importBbsPackJson(text);
      setImportStatus(
        res
          ? t('soundhub.bbsPackImported', { patches: res.importedPatches, songs: res.importedSongs })
          : t('soundhub.bbsPackInvalid')
      );
      return;
    }

    const buffer = await file.arrayBuffer();
    if (file.name.toLowerCase().endsWith('.sf2')) {
      const meta = await loadSoundFont(file.name, buffer);
      setImportStatus(
        meta.isValidSf2
          ? t('soundhub.sf2Loaded', { name: meta.bankName })
          : t('soundhub.sf2Invalid')
      );
      return;
    }

    const [ok, imported] = await Promise.all([
      loadMicSampleFile(file.name, buffer.slice(0)),
      importUserAudioToSoundBank(file.name, buffer),
    ]);
    if (ok || imported) {
      enableMicChromaticMode(true);
      setImportStatus(t('soundhub.audioLoaded', { name: imported?.name ?? file.name }));
    } else {
      setImportStatus(t('soundhub.audioError'));
    }
  };

  return (
    <div className="mx-auto max-w-[1600px] space-y-4 p-4">
      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('packs')}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-black uppercase ${
              tab === 'packs'
                ? `${theme.buttonClass} border-transparent`
                : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
            }`}
          >
            <Package className="h-3.5 w-3.5" />
            <span>{t('soundhub.tabs.packs')}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('import')}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-black uppercase ${
              tab === 'import'
                ? `${theme.buttonClass} border-transparent`
                : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{t('soundhub.tabs.import')}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('plugins')}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-black uppercase ${
              tab === 'plugins'
                ? `${theme.buttonClass} border-transparent`
                : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
            }`}
          >
            <Plug className="h-3.5 w-3.5" />
            <span>{t('soundhub.tabs.plugins')}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const blob = exportMyBbsPack(`${activeProfile.name}-pack`);
              void saveBinaryFile(`${activeProfile.name.toLowerCase()}-sounds.bbspack`, blob);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-500/40 bg-fuchsia-500/15 px-2.5 py-1 text-[11px] font-bold text-fuchsia-200 hover:bg-fuchsia-500/25"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t('soundhub.exportBbsPack')}</span>
          </button>
          <span className="text-xs text-zinc-400">
            {t('soundhub.installedCount', { count: snap.installedPackIds.length })}
          </span>
        </div>
      </div>

      {/* TAB 1: CC0/MIT Expansion Packs Catalog */}
      {tab === 'packs' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {SOUND_HUB_CATALOG.map((pack) => {
            const installed = snap.installedPackIds.includes(pack.id);
            return (
              <div
                key={pack.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`rounded-md border px-2 py-0.5 text-[10px] font-black uppercase ${theme.badgeClass}`}>
                      {pack.license} • {pack.sizeLabel}
                    </span>
                    <span className="text-[11px] font-bold text-zinc-400">
                      +{pack.presets.length} {t('soundhub.soundsUnit')}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-black text-white">{t(pack.nameKey)}</h3>
                  <p className="mt-1 text-xs text-zinc-400">{t(pack.descKey)}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {pack.presets.map((p) => (
                      <span
                        key={p.id}
                        className="rounded bg-zinc-950 px-2 py-0.5 text-[10px] font-semibold text-zinc-300"
                      >
                        {p.name}
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={installed}
                  onClick={() => void installSoundHubPack(pack.id)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-black uppercase transition ${
                    installed
                      ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : theme.buttonClass
                  }`}
                >
                  {installed ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{t('soundhub.installed')}</span>
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4" />
                      <span>{t('soundhub.installPack')}</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: Drag & Drop .sf2 / .wav / .ogg / .mp3 Import */}
      {tab === 'import' && (
        <div className="space-y-4">
          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files[0];
              if (file) void handleDropOrSelectFile(file);
            }}
            className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-zinc-700 bg-zinc-900/60 p-10 text-center transition hover:border-cyan-400"
          >
            <FileAudio className={`h-10 w-10 ${theme.textClass}`} />
            <div className="text-sm font-black text-zinc-100">{t('soundhub.dropZoneTitle')}</div>
            <div className="text-xs text-zinc-400">{t('soundhub.dropZoneDesc')}</div>
            <input
              type="file"
              accept=".sf2,.bbspack,.wav,.mp3,.ogg,audio/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleDropOrSelectFile(file);
              }}
            />
          </label>

          {importStatus && (
            <div className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-2.5 text-xs font-bold text-cyan-200">
              {importStatus}
            </div>
          )}

          {/* Loaded SoundFonts list */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
            <h3 className="mb-2 text-xs font-black uppercase tracking-wider text-zinc-300">
              {t('soundhub.loadedSf2Title')} ({snap.loadedSoundFonts.length})
            </h3>
            {snap.loadedSoundFonts.length === 0 ? (
              <p className="text-xs text-zinc-500">{t('soundhub.noSf2Loaded')}</p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {snap.loadedSoundFonts.map((sf) => (
                  <li
                    key={sf.id}
                    className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2"
                  >
                    <span className="font-bold text-zinc-100">{sf.bankName}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-zinc-400">
                        {sf.soundEngine} • {(sf.sizeBytes / 1024).toFixed(0)} KB
                        {sf.sampleCount ? ` • ${sf.sampleCount} smp` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          void activateSoundFont(sf.id, 0).then((ok) => {
                            if (ok) setActiveSection('play');
                          });
                        }}
                        className="rounded-md bg-cyan-500/20 px-2 py-0.5 text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/30"
                      >
                        {t('soundhub.playSf2')}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Real WAM2 Insert Engine & Native Windows VST3/CLAP PRO Bridge */}
      {tab === 'plugins' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: Built-in WAM2 Insert FX & Active Slots */}
          <section className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-zinc-100">
                <Plug className={`h-4 w-4 ${theme.textClass}`} />
                <span>{t('soundhub.wam2Title')}</span>
              </h3>
              <button
                type="button"
                onClick={() => void scanHostPlugins()}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-[11px] font-bold text-zinc-200 hover:border-cyan-400"
              >
                <RefreshCw className="h-3 w-3 text-cyan-400" />
                <span>{t('soundhub.scanPlugins')}</span>
              </button>
            </div>

            {/* Available WAM2 / Scanned Catalog */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {snap.scannedPlugins.map((plugin) => {
                const loadedSlot = snap.activeInsertPlugins.find(
                  (s) => s.descriptorId === plugin.id
                );
                return (
                  <div
                    key={plugin.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-2.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-zinc-100">{plugin.name}</div>
                      <div className="text-[10px] text-zinc-500">
                        {plugin.format.toUpperCase()} • {plugin.vendor}
                        {plugin.arch ? ` • ${plugin.arch}` : ''}
                      </div>
                    </div>
                    {loadedSlot ? (
                      <button
                        type="button"
                        onClick={() => void unloadHostPlugin(loadedSlot.instanceId)}
                        className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-2 py-1 text-[10px] font-black text-rose-200"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={plugin.compatible === false}
                        onClick={() => void loadHostPlugin(plugin.id)}
                        className={`rounded-lg px-2.5 py-1 text-[10px] font-black uppercase disabled:opacity-35 ${theme.buttonClass}`}
                      >
                        {t('soundhub.loadPlugin')}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Active Insert Slots with Live Parameters */}
            {snap.activeInsertPlugins.length > 0 && (
              <div className="space-y-2 border-t border-zinc-800 pt-3">
                <div className="text-[10px] font-black uppercase tracking-wider text-cyan-300">
                  {t('soundhub.activeSlots')} ({snap.activeInsertPlugins.length})
                </div>
                {snap.activeInsertPlugins.map((slot) => (
                  <div
                    key={slot.instanceId}
                    className="space-y-2 rounded-xl border border-cyan-500/30 bg-zinc-950/90 p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-zinc-100">{slot.name}</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void setHostPluginBypass(slot.instanceId, !slot.bypassed)}
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            slot.bypassed
                              ? 'bg-zinc-800 text-zinc-500'
                              : 'bg-emerald-500/20 text-emerald-300'
                          }`}
                        >
                          {slot.bypassed ? t('play.off') : t('play.on')}
                        </button>
                        <button
                          type="button"
                          onClick={() => void unloadHostPlugin(slot.instanceId)}
                          className="rounded bg-zinc-900 p-1 text-zinc-400 hover:text-rose-400"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      {slot.params.map((p) => (
                        <label
                          key={p.id}
                          className="flex items-center gap-1.5 text-[11px] text-zinc-400"
                        >
                          <span>{p.name}</span>
                          <input
                            type="range"
                            min={p.min}
                            max={p.max}
                            step={0.02}
                            value={p.value}
                            onChange={(e) =>
                              void setHostPluginParam(
                                slot.instanceId,
                                p.id,
                                Number(e.target.value)
                              )
                            }
                            className="w-20 accent-cyan-400"
                          />
                          <span className="font-mono text-[10px] text-zinc-200">
                            {Math.round(p.value * 100)}%
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* External WAM2 URL Registration */}
            <div className="flex flex-wrap gap-2 border-t border-zinc-800 pt-3">
              <input
                type="text"
                value={extWamName}
                onChange={(e) => setExtWamName(e.target.value)}
                placeholder={t('soundhub.wamNamePlaceholder')}
                className="w-36 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
              />
              <input
                type="url"
                value={extWamUrl}
                onChange={(e) => setExtWamUrl(e.target.value)}
                placeholder="https://.../index.js"
                className="min-w-[160px] flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
              />
              <button
                type="button"
                onClick={() => {
                  if (!extWamUrl.trim()) return;
                  registerExternalWam2(extWamName, extWamUrl);
                  setExtWamName('');
                  setExtWamUrl('');
                }}
                className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
              >
                + WAM2 URL
              </button>
            </div>
          </section>

          {/* Right: Native Windows VST3 / CLAP Rust Bridge */}
          <section className="space-y-3 rounded-2xl border border-amber-500/35 bg-gradient-to-br from-amber-950/25 via-zinc-900 to-zinc-950 p-4 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-200">
                <Cpu className="h-4 w-4 text-amber-400" />
                <span>{t('soundhub.vstTitle')}</span>
              </h3>
              <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-zinc-950">
                {isTauriEnv() ? 'TAURI DESKTOP' : 'BBS PRO'}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-zinc-300">{t('soundhub.vstDesc')}</p>

            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-[10px] text-zinc-400">
              {snap.pluginScanDirs.map((dir) => (
                <div key={dir} className="truncate">
                  {dir}
                </div>
              ))}
            </div>

            <div className="flex gap-1.5">
              <input
                type="text"
                value={customFolder}
                onChange={(e) => setCustomFolder(e.target.value)}
                placeholder="D:\AudioPlugins\VST3"
                className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-100"
              />
              <button
                type="button"
                onClick={() => {
                  if (!customFolder.trim()) return;
                  void addPluginScanFolder(customFolder);
                  setCustomFolder('');
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-black text-zinc-950 hover:bg-amber-300"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                <span>{t('soundhub.addFolder')}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
              <span>{devUnlockAll ? t('profile.devUnlocked') : t('soundhub.vstProHint')}</span>
            </div>
          </section>

          {/* Full-Width Curated Directory of Top 15 100% FREE VST3 / CLAP Plugins */}
          <section className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4 lg:col-span-12">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black uppercase tracking-wider text-white">
                  {t('soundhub.freeVstDirectoryTitle')} ({FREE_VST_CATALOG.length})
                </h3>
                <p className="mt-0.5 text-xs text-zinc-400">{t('soundhub.freeVstDirectoryDesc')}</p>
              </div>
              <div className="flex flex-wrap gap-1">
                {(['all', 'synth', 'guitar-amp', 'orchestra-piano', 'drums-sampler', 'fx'] as const).map(
                  (cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setVstCategoryFilter(cat)}
                      className={`rounded-md border px-2.5 py-1 text-[10px] font-bold transition ${
                        vstCategoryFilter === cat
                          ? theme.badgeClass
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {t(`soundhub.vstCategories.${cat}`)}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
              {FREE_VST_CATALOG.filter(
                (p) => vstCategoryFilter === 'all' || p.category === vstCategoryFilter
              ).map((vst) => (
                <div
                  key={vst.id}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950/90 p-3 transition hover:border-zinc-600"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-black text-zinc-100">{vst.name}</span>
                      <div className="flex shrink-0 items-center gap-1">
                        {vst.formats.map((f) => (
                          <span
                            key={f}
                            className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-cyan-300"
                          >
                            {f}
                          </span>
                        ))}
                        <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-black text-emerald-300">
                          FREE
                        </span>
                      </div>
                    </div>
                    <div className="mt-0.5 text-[10px] text-zinc-500">
                      {vst.vendor} • {vst.license}
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-300">
                      {t(vst.descKey)}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[10px] font-bold text-zinc-500">
                      {t(`soundhub.vstCategories.${vst.category}`)}
                    </span>
                    <a
                      href={vst.officialUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => {
                        e.preventDefault();
                        void openExternalUrl(vst.officialUrl);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-[10px] font-black uppercase text-cyan-200 transition hover:bg-cyan-500/25"
                    >
                      <span>{t('soundhub.downloadOfficial')}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
