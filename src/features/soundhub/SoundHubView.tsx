import {
  CheckCircle2,
  Cpu,
  Download,
  FileAudio,
  Package,
  Plug,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  INITIAL_WEB_PLUGIN_SLOTS,
  SOUND_HUB_CATALOG,
  type WebPluginSlot,
} from '../../core/storage/soundHubCatalog';
import { ACCENT_THEMES, useProfileStore } from '../../store/useProfileStore';
import { useStudioStore } from '../../store/useStudioStore';

export function SoundHubView() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'packs' | 'import' | 'plugins'>('packs');
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [webPlugins, setWebPlugins] = useState<WebPluginSlot[]>([...INITIAL_WEB_PLUGIN_SLOTS]);

  const snap = useStudioStore((s) => s.snapshot);
  const devUnlockAll = useStudioStore((s) => s.devUnlockAll);
  const installSoundHubPack = useStudioStore((s) => s.installSoundHubPack);
  const loadSoundFont = useStudioStore((s) => s.loadSoundFont);
  const activateSoundFont = useStudioStore((s) => s.activateSoundFont);
  const setActiveSection = useStudioStore((s) => s.setActiveSection);
  const loadMicSampleFile = useStudioStore((s) => s.loadMicSampleFile);
  const enableMicChromaticMode = useStudioStore((s) => s.enableMicChromaticMode);

  const activeProfile = useProfileStore(
    (s) => s.profiles.find((p) => p.id === s.activeProfileId) ?? s.profiles[0]!
  );
  const theme = ACCENT_THEMES[activeProfile.accent];

  const handleDropOrSelectFile = async (file: File) => {
    setImportStatus(null);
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

    const ok = await loadMicSampleFile(file.name, buffer);
    if (ok) {
      enableMicChromaticMode(true);
      setImportStatus(t('soundhub.audioLoaded', { name: file.name }));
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

        <span className="text-xs text-zinc-400">
          {t('soundhub.installedCount', { count: snap.installedPackIds.length })}
        </span>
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
              accept=".sf2,.wav,.mp3,.ogg,audio/*"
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

      {/* TAB 3: WAM2 Web Plugins & Native Windows VST3/CLAP PRO Bridge */}
      {tab === 'plugins' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* WAM2 Slots */}
          <section className="rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4">
            <h3 className="mb-3 flex items-center gap-2 text-xs font-black uppercase tracking-wider text-zinc-100">
              <Plug className={`h-4 w-4 ${theme.textClass}`} />
              <span>{t('soundhub.wam2Title')}</span>
            </h3>
            <div className="space-y-2.5">
              {webPlugins.map((slot) => (
                <div
                  key={slot.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950 p-3"
                >
                  <div>
                    <div className="text-xs font-bold text-zinc-100">{slot.name}</div>
                    <div className="text-[10px] text-zinc-500">
                      {slot.vendor} • {slot.format}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={slot.mix}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setWebPlugins((list) =>
                          list.map((it) => (it.id === slot.id ? { ...it, mix: val } : it))
                        );
                      }}
                      className="w-20 accent-cyan-400"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setWebPlugins((list) =>
                          list.map((it) =>
                            it.id === slot.id ? { ...it, enabled: !it.enabled } : it
                          )
                        )
                      }
                      className={`rounded-lg px-2.5 py-1 text-[10px] font-black uppercase ${
                        slot.enabled
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-zinc-800 text-zinc-400'
                      }`}
                    >
                      {slot.enabled ? t('play.on') : t('play.off')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Native Windows VST3 / CLAP Host (Phase 5 PRO Desktop) */}
          <section className="rounded-2xl border border-amber-500/35 bg-gradient-to-br from-amber-950/25 via-zinc-900 to-zinc-950 p-4">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-200">
                <Cpu className="h-4 w-4 text-amber-400" />
                <span>{t('soundhub.vstTitle')}</span>
              </h3>
              <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-zinc-950">
                BBS PRO
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-zinc-300">{t('soundhub.vstDesc')}</p>
            <div className="mt-3 rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-[11px] text-zinc-400">
              <div>C:\Program Files\VSTplugins</div>
              <div>C:\Program Files\Common Files\VST3</div>
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
              <span>{devUnlockAll ? t('profile.devUnlocked') : t('soundhub.vstProHint')}</span>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
