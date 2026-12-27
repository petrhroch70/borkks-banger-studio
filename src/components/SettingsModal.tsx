import {
  AlertOctagon,
  Cable,
  Check,
  Database,
  Download,
  FolderPlus,
  Gauge,
  Globe,
  HardDrive,
  MonitorDown,
  Palette,
  Plug,
  RefreshCw,
  RotateCcw,
  Settings,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type {
  AudioLatencyMode,
  ConcertPitchHz,
  MediaAudioDeviceOption,
  VelocityCurveMode,
} from '../core/config/appSettings';
import { WEB_APP_URL, WINDOWS_EXE_DOWNLOAD_URL } from '../core/config/distribution';
import { isTauriEnv, openExternalUrl, saveBinaryFile } from '../core/storage/TauriStorageAdapter';
import {
  ACCENT_THEMES,
  useProfileStore,
  type AccentThemeId,
} from '../store/useProfileStore';
import { useStudioStore, type KeyboardRangeMode } from '../store/useStudioStore';

type SettingsTabId = 'audio' | 'midi' | 'ui' | 'plugins' | 'data';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  onOpenCalibration: () => void;
}

const TAB_ITEMS: ReadonlyArray<{ id: SettingsTabId; labelKey: string; icon: typeof Volume2 }> = [
  { id: 'audio', labelKey: 'settings.tabs.audio', icon: Volume2 },
  { id: 'midi', labelKey: 'settings.tabs.midi', icon: Cable },
  { id: 'ui', labelKey: 'settings.tabs.ui', icon: Palette },
  { id: 'plugins', labelKey: 'settings.tabs.plugins', icon: Plug },
  { id: 'data', labelKey: 'settings.tabs.data', icon: Database },
];

const ACCENT_ORDER: readonly AccentThemeId[] = [
  'neon-cyan',
  'crimson-metal',
  'pixel-violet',
  'toxic-acid',
];

export function SettingsModal({ open, onClose, onOpenCalibration }: SettingsModalProps) {
  const { t, i18n } = useTranslation();
  const [activeTab, setActiveTab] = useState<SettingsTabId>('audio');
  const [audioOutputs, setAudioOutputs] = useState<MediaAudioDeviceOption[]>([]);
  const [audioInputs, setAudioInputs] = useState<MediaAudioDeviceOption[]>([]);
  const [sinkIdSupported, setSinkIdSupported] = useState(true);
  const [customFolder, setCustomFolder] = useState('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const snap = useStudioStore((s) => s.snapshot);
  const settings = snap.settings;
  const showEnStudioTerms = useStudioStore((s) => s.showEnStudioTerms);
  const keyboardRange = useStudioStore((s) => s.keyboardRange);
  const bluetoothNoticeDismissed = useStudioStore((s) => s.bluetoothNoticeDismissed);
  const storageBackend = useStudioStore((s) => s.storageBackend);

  const setShowEnStudioTerms = useStudioStore((s) => s.setShowEnStudioTerms);
  const setKeyboardRange = useStudioStore((s) => s.setKeyboardRange);
  const setBluetoothNoticeDismissed = useStudioStore((s) => s.setBluetoothNoticeDismissed);
  const setMasterVolume = useStudioStore((s) => s.setMasterVolume);
  const setVirtualMidiEnabled = useStudioStore((s) => s.setVirtualMidiEnabled);
  const setVirtualOctave = useStudioStore((s) => s.setVirtualOctave);
  const updateAppSettings = useStudioStore((s) => s.updateAppSettings);
  const resetAppSettings = useStudioStore((s) => s.resetAppSettings);
  const enumerateAudioDevices = useStudioStore((s) => s.enumerateAudioDevices);
  const setMidiDeviceEnabled = useStudioStore((s) => s.setMidiDeviceEnabled);
  const rescanMidiDevices = useStudioStore((s) => s.rescanMidiDevices);
  const clearAllMidiLearnMappings = useStudioStore((s) => s.clearAllMidiLearnMappings);
  const testLaunchpadRgb = useStudioStore((s) => s.testLaunchpadRgb);
  const resetLaunchpadLiveMode = useStudioStore((s) => s.resetLaunchpadLiveMode);
  const panicSilenceAll = useStudioStore((s) => s.panicSilenceAll);
  const playAudioTestTone = useStudioStore((s) => s.playAudioTestTone);
  const exportFullBackupJson = useStudioStore((s) => s.exportFullBackupJson);
  const importFullBackupJson = useStudioStore((s) => s.importFullBackupJson);
  const clearWebPwaCache = useStudioStore((s) => s.clearWebPwaCache);
  const scanHostPlugins = useStudioStore((s) => s.scanHostPlugins);
  const addPluginScanFolder = useStudioStore((s) => s.addPluginScanFolder);

  const profiles = useProfileStore((s) => s.profiles);
  const activeProfileId = useProfileStore((s) => s.activeProfileId);
  const updateActiveAccent = useProfileStore((s) => s.updateActiveAccent);
  const activeProfile = profiles.find((p) => p.id === activeProfileId) ?? profiles[0]!;
  const theme = ACCENT_THEMES[activeProfile.accent];
  const currentLang = i18n.language.startsWith('en') ? 'en' : 'cs';

  const flashNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((cur) => (cur === msg ? null : cur));
    }, 3500);
  }, []);

  const refreshAudioDeviceLists = useCallback(async () => {
    const res = await enumerateAudioDevices();
    setAudioOutputs(res.outputs);
    setAudioInputs(res.inputs);
    setSinkIdSupported(res.sinkIdSupported);
  }, [enumerateAudioDevices]);

  useEffect(() => {
    if (!open) return;
    setConfirmReset(false);
    void refreshAudioDeviceLists();
  }, [open, refreshAudioDeviceLists]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const midiInputs = snap.devices.filter((d) => d.direction === 'input');
  const midiOutputs = snap.devices.filter((d) => d.direction === 'output');

  const handleExportBackup = async () => {
    const blob = exportFullBackupJson();
    await saveBinaryFile(`bbs-backup-${new Date().toISOString().slice(0, 10)}.json`, blob);
    flashNotice(t('settings.data.backupExported'));
  };

  const handleImportBackup = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const ok = await importFullBackupJson(text);
    flashNotice(ok ? t('settings.data.backupImported') : t('settings.data.backupInvalid'));
  };

  const handleClearCache = async () => {
    await clearWebPwaCache();
    flashNotice(t('settings.data.cacheCleared'));
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-700/90 bg-zinc-950 shadow-2xl">
        {/* Top Modal Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900/90 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-950"
              style={{ color: theme.hex }}
            >
              <Settings className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-black uppercase tracking-wider text-zinc-100">
                {t('settings.title')}
              </h2>
              <p className="text-[11px] text-zinc-400">{t('settings.subtitle')}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden rounded-md border border-zinc-800 bg-zinc-950 px-2 py-0.5 font-mono text-[10px] text-zinc-400 sm:inline">
              Ctrl + ,
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('learn.cancel')}
              className="rounded-lg border border-zinc-700 bg-zinc-900 p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Status Toast inside Modal */}
        {statusNotice && (
          <div className="flex items-center gap-2 border-b border-emerald-500/30 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-200">
            <Check className="h-3.5 w-3.5 shrink-0" />
            <span>{statusNotice}</span>
          </div>
        )}

        {/* Body: Left Tabs + Right Content */}
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* Sidebar Tabs */}
          <nav className="flex shrink-0 gap-1 overflow-x-auto border-b border-zinc-800 bg-zinc-900/50 p-2 md:w-52 md:flex-col md:border-b-0 md:border-r">
            {TAB_ITEMS.map(({ id, labelKey, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-left text-xs font-bold transition ${
                    active
                      ? `${theme.buttonClass} shadow-sm`
                      : 'text-zinc-400 hover:bg-zinc-800/80 hover:text-zinc-100'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{t(labelKey)}</span>
                </button>
              );
            })}
          </nav>

          {/* Active Tab Content */}
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
            {/* TAB 1: AUDIO */}
            {activeTab === 'audio' && (
              <div className="space-y-4">
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-black uppercase tracking-wider text-zinc-200">
                      {t('settings.audio.devicesTitle')}
                    </h3>
                    <button
                      type="button"
                      onClick={() => void refreshAudioDeviceLists()}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px] font-bold text-zinc-300 hover:bg-zinc-800"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>{t('settings.audio.refreshDevices')}</span>
                    </button>
                  </div>

                  {/* Audio Output Device */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-zinc-300">
                      {t('settings.audio.outputLabel')}
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={settings.audioOutputDeviceId}
                        disabled={!sinkIdSupported}
                        onChange={(e) => {
                          void updateAppSettings({ audioOutputDeviceId: e.target.value }).then(() =>
                            flashNotice(t('settings.audio.outputUpdated'))
                          );
                        }}
                        className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 disabled:opacity-50"
                      >
                        <option value="">{t('settings.audio.systemDefault')}</option>
                        {audioOutputs.map((dev) => (
                          <option key={dev.deviceId} value={dev.deviceId}>
                            {dev.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => void playAudioTestTone()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>{t('settings.audio.testTone')}</span>
                      </button>
                    </div>
                    {!sinkIdSupported && (
                      <p className="text-[10px] text-amber-300/90">
                        {t('settings.audio.sinkIdUnsupported')}
                      </p>
                    )}
                  </div>

                  {/* Microphone Input Device */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-zinc-300">
                      {t('settings.audio.inputLabel')}
                    </label>
                    <select
                      value={settings.audioInputDeviceId}
                      onChange={(e) => void updateAppSettings({ audioInputDeviceId: e.target.value })}
                      className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                    >
                      <option value="">{t('settings.audio.systemDefault')}</option>
                      {audioInputs.map((dev) => (
                        <option key={dev.deviceId} value={dev.deviceId}>
                          {dev.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Performance, Calibration, Volume, Pitch & Panic */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
                    <label className="block text-[11px] font-bold text-zinc-300">
                      {t('settings.audio.latencyModeLabel')}
                    </label>
                    <select
                      value={settings.latencyMode}
                      onChange={(e) =>
                        void updateAppSettings({ latencyMode: e.target.value as AudioLatencyMode })
                      }
                      className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                    >
                      <option value="interactive">{t('settings.audio.latencyInteractive')}</option>
                      <option value="balanced">{t('settings.audio.latencyBalanced')}</option>
                      <option value="playback">{t('settings.audio.latencyPlayback')}</option>
                    </select>

                    <div className="flex items-center justify-between pt-2">
                      <div>
                        <div className="text-[11px] font-bold text-zinc-300">
                          {t('calibration.title')}
                        </div>
                        <div className="text-[10px] text-zinc-400">
                          {t('calibration.savedOffset')}:{' '}
                          <span className="font-mono text-cyan-300">
                            {activeProfile.latencyOffsetMs ?? 0} ms
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenCalibration();
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1.5 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25"
                      >
                        <Gauge className="h-3.5 w-3.5" />
                        <span>{t('settings.audio.openCalibration')}</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
                    <div>
                      <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-zinc-300">
                        <span>{t('play.masterVolume')}</span>
                        <span className="font-mono text-cyan-300">
                          {Math.round(snap.masterVolume * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1.5}
                        step={0.01}
                        value={snap.masterVolume}
                        onChange={(e) => setMasterVolume(Number(e.target.value))}
                        className="w-full accent-cyan-400"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-zinc-300">
                        {t('settings.audio.concertPitch')}
                      </span>
                      <div className="flex gap-1">
                        {([440, 432, 442] as const).map((hz) => (
                          <button
                            key={hz}
                            type="button"
                            onClick={() =>
                              void updateAppSettings({ concertPitchHz: hz as ConcertPitchHz })
                            }
                            className={`rounded-lg border px-2 py-1 font-mono text-[11px] font-bold ${
                              settings.concertPitchHz === hz
                                ? theme.badgeClass
                                : 'border-zinc-700 bg-zinc-950 text-zinc-400 hover:text-white'
                            }`}
                          >
                            {hz} Hz
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="flex cursor-pointer items-center justify-between gap-2 pt-1 text-[11px] text-zinc-300">
                      <span>{t('settings.audio.showBtNotice')}</span>
                      <input
                        type="checkbox"
                        checked={!bluetoothNoticeDismissed}
                        onChange={(e) => setBluetoothNoticeDismissed(!e.target.checked)}
                        className="h-4 w-4 accent-cyan-400"
                      />
                    </label>
                  </div>
                </div>

                {/* PANIC Button */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3">
                  <div>
                    <div className="text-xs font-black text-rose-200">
                      {t('settings.audio.panicTitle')}
                    </div>
                    <div className="text-[11px] text-rose-200/75">
                      {t('settings.audio.panicDesc')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      panicSilenceAll();
                      flashNotice(t('settings.audio.panicDone'));
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-3.5 py-2 text-xs font-black uppercase text-white shadow hover:bg-rose-400"
                  >
                    <AlertOctagon className="h-4 w-4" />
                    <span>{t('settings.audio.panicBtn')}</span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 2: MIDI & HARDWARE */}
            {activeTab === 'midi' && (
              <div className="space-y-4">
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-black uppercase tracking-wider text-zinc-200">
                      {t('settings.midi.devicesTitle')}
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        void rescanMidiDevices().then(() =>
                          flashNotice(t('settings.midi.rescanDone'))
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>{t('settings.midi.rescanBtn')}</span>
                    </button>
                  </div>

                  {/* MIDI Inputs */}
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      {t('settings.midi.inputsLabel')} ({midiInputs.length})
                    </div>
                    {midiInputs.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-zinc-800 p-2.5 text-xs text-zinc-500">
                        {t('midiBar.noHardware')}
                      </p>
                    ) : (
                      <div className="space-y-1">
                        {midiInputs.map((dev) => {
                          const enabled = !settings.disabledMidiDeviceIds.includes(dev.id);
                          return (
                            <label
                              key={`${dev.direction}-${dev.id}`}
                              className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950/80 px-3 py-2 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="truncate font-bold text-zinc-100">{dev.name}</div>
                                <div className="text-[10px] text-zinc-500">
                                  {dev.profileId} •{' '}
                                  {dev.isVirtual
                                    ? t('settings.midi.virtualBadge')
                                    : t('settings.midi.hardwareBadge')}
                                </div>
                              </div>
                              <input
                                type="checkbox"
                                checked={enabled}
                                onChange={(e) => void setMidiDeviceEnabled(dev.id, e.target.checked)}
                                className="h-4 w-4 accent-cyan-400"
                              />
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* MIDI Outputs */}
                  {midiOutputs.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        {t('settings.midi.outputsLabel')} ({midiOutputs.length})
                      </div>
                      <div className="space-y-1">
                        {midiOutputs.map((dev) => {
                          const enabled = !settings.disabledMidiDeviceIds.includes(dev.id);
                          return (
                            <label
                              key={`${dev.direction}-${dev.id}`}
                              className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950/80 px-3 py-2 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="truncate font-bold text-zinc-100">{dev.name}</div>
                                <div className="text-[10px] text-zinc-500">{dev.profileId}</div>
                              </div>
                              <input
                                type="checkbox"
                                checked={enabled}
                                onChange={(e) => void setMidiDeviceEnabled(dev.id, e.target.checked)}
                                className="h-4 w-4 accent-cyan-400"
                              />
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Velocity Curve, Transpose & Virtual MIDI */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-zinc-300">
                        {t('settings.midi.velocityCurve')}
                      </label>
                      <select
                        value={settings.velocityCurve}
                        onChange={(e) =>
                          void updateAppSettings({
                            velocityCurve: e.target.value as VelocityCurveMode,
                          })
                        }
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                      >
                        <option value="linear">{t('settings.midi.curves.linear')}</option>
                        <option value="soft">{t('settings.midi.curves.soft')}</option>
                        <option value="hard">{t('settings.midi.curves.hard')}</option>
                        <option value="fixed100">{t('settings.midi.curves.fixed100')}</option>
                      </select>
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-zinc-300">
                        <span>{t('settings.midi.globalTranspose')}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-cyan-300">
                            {settings.globalTranspose > 0
                              ? `+${settings.globalTranspose}`
                              : settings.globalTranspose}{' '}
                            st
                          </span>
                          {settings.globalTranspose !== 0 && (
                            <button
                              type="button"
                              onClick={() => void updateAppSettings({ globalTranspose: 0 })}
                              className="rounded border border-zinc-700 px-1.5 py-0.5 text-[10px] text-zinc-400 hover:text-white"
                            >
                              0
                            </button>
                          )}
                        </div>
                      </div>
                      <input
                        type="range"
                        min={-12}
                        max={12}
                        step={1}
                        value={settings.globalTranspose}
                        onChange={(e) =>
                          void updateAppSettings({ globalTranspose: Number(e.target.value) })
                        }
                        className="w-full accent-cyan-400"
                      />
                    </div>
                  </div>

                  <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
                    <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-zinc-200">
                      <span>{t('header.virtualMidi')}</span>
                      <input
                        type="checkbox"
                        checked={snap.virtualMidiEnabled}
                        onChange={(e) => setVirtualMidiEnabled(e.target.checked)}
                        className="h-4 w-4 accent-cyan-400"
                      />
                    </label>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-400">{t('midiBar.octave')}</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setVirtualOctave(snap.virtualOctave - 1)}
                          className="rounded border border-zinc-700 bg-zinc-950 px-2 py-0.5 font-bold text-zinc-200 hover:bg-zinc-800"
                        >
                          -
                        </button>
                        <span className="w-8 text-center font-mono font-bold text-cyan-300">
                          C{snap.virtualOctave}
                        </span>
                        <button
                          type="button"
                          onClick={() => setVirtualOctave(snap.virtualOctave + 1)}
                          className="rounded border border-zinc-700 bg-zinc-950 px-2 py-0.5 font-bold text-zinc-200 hover:bg-zinc-800"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 border-t border-zinc-800 pt-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          const ok = testLaunchpadRgb();
                          flashNotice(
                            ok ? t('settings.midi.lpTestSent') : t('settings.midi.lpNotConnected')
                          );
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-500/40 bg-fuchsia-500/15 px-2.5 py-1 text-[11px] font-bold text-fuchsia-200 hover:bg-fuchsia-500/25"
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>{t('settings.midi.lpTestRgb')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const ok = resetLaunchpadLiveMode();
                          flashNotice(
                            ok ? t('settings.midi.lpLiveSent') : t('settings.midi.lpNotConnected')
                          );
                        }}
                        className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-[11px] font-bold text-zinc-300 hover:bg-zinc-800"
                      >
                        {t('settings.midi.lpLiveMode')}
                      </button>
                      <button
                        type="button"
                        disabled={snap.midiLearnMappings.length === 0}
                        onClick={() => {
                          clearAllMidiLearnMappings();
                          flashNotice(t('settings.midi.learnCleared'));
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-[11px] font-bold text-zinc-300 hover:text-rose-300 disabled:opacity-40"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>
                          {t('settings.midi.clearLearn')} ({snap.midiLearnMappings.length})
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: UI & LANGUAGE */}
            {activeTab === 'ui' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-zinc-200">
                        {t('settings.ui.language')}
                      </span>
                      <div className="flex overflow-hidden rounded-lg border border-zinc-700 bg-zinc-950 text-xs font-bold">
                        <button
                          type="button"
                          onClick={() => void i18n.changeLanguage('cs')}
                          className={`px-3 py-1 ${
                            currentLang === 'cs' ? theme.buttonClass : 'text-zinc-400'
                          }`}
                        >
                          Čeština
                        </button>
                        <button
                          type="button"
                          onClick={() => void i18n.changeLanguage('en')}
                          className={`px-3 py-1 ${
                            currentLang === 'en' ? theme.buttonClass : 'text-zinc-400'
                          }`}
                        >
                          English
                        </button>
                      </div>
                    </div>

                    <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-zinc-300">
                      <span>{t('header.enTerms')}</span>
                      <input
                        type="checkbox"
                        checked={showEnStudioTerms}
                        onChange={(e) => setShowEnStudioTerms(e.target.checked)}
                        className="h-4 w-4 accent-cyan-400"
                      />
                    </label>

                    <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-zinc-300">
                      <span>{t('settings.ui.showTooltips')}</span>
                      <input
                        type="checkbox"
                        checked={settings.showTooltips}
                        onChange={(e) =>
                          void updateAppSettings({ showTooltips: e.target.checked })
                        }
                        className="h-4 w-4 accent-cyan-400"
                      />
                    </label>
                  </div>

                  <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-zinc-200">
                        {t('play.rangeLabel')}
                      </label>
                      <select
                        value={keyboardRange}
                        onChange={(e) => setKeyboardRange(e.target.value as KeyboardRangeMode)}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                      >
                        <option value="61">{t('play.ranges.61')}</option>
                        <option value="3oct">{t('play.ranges.3oct')}</option>
                        <option value="2oct">{t('play.ranges.2oct')}</option>
                      </select>
                    </div>

                    <div>
                      <div className="mb-1.5 text-xs font-bold text-zinc-200">
                        {t('profile.accentColor')}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {ACCENT_ORDER.map((accentId) => {
                          const cfg = ACCENT_THEMES[accentId];
                          const active = activeProfile.accent === accentId;
                          return (
                            <button
                              key={accentId}
                              type="button"
                              onClick={() => void updateActiveAccent(accentId)}
                              className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                                active
                                  ? 'border-white/70 bg-zinc-800 text-white'
                                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                              }`}
                            >
                              <span
                                className="h-3 w-3 rounded-full"
                                style={{ backgroundColor: cfg.hex }}
                              />
                              <span className="truncate">{cfg.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: PLUGINS & FOLDERS */}
            {activeTab === 'plugins' && (
              <div className="space-y-4">
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-black uppercase tracking-wider text-zinc-200">
                        {t('settings.plugins.title')}
                      </h3>
                      <p className="text-[11px] text-zinc-400">
                        {t('settings.plugins.summary', {
                          count: snap.scannedPlugins.length,
                          active: snap.activeInsertPlugins.length,
                        })}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void scanHostPlugins().then(() =>
                          flashNotice(t('settings.plugins.scanDone'))
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>{t('soundhub.scanPlugins')}</span>
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      {t('settings.plugins.foldersLabel')}
                    </div>
                    <div className="space-y-1">
                      {snap.pluginScanDirs.map((dir) => (
                        <div
                          key={dir}
                          className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 font-mono text-[11px] text-zinc-300"
                        >
                          {dir}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customFolder}
                      onChange={(e) => setCustomFolder(e.target.value)}
                      placeholder="C:\Program Files\Common Files\VST3"
                      className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-100 placeholder:text-zinc-600"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const clean = customFolder.trim();
                        if (!clean) return;
                        void addPluginScanFolder(clean).then(() => {
                          setCustomFolder('');
                          flashNotice(t('settings.plugins.folderAdded'));
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-bold text-zinc-200 hover:bg-zinc-800"
                    >
                      <FolderPlus className="h-3.5 w-3.5" />
                      <span>{t('soundhub.addFolder')}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: DATA, BACKUP & ABOUT */}
            {activeTab === 'data' && (
              <div className="space-y-4">
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-black text-zinc-100">
                        BORKK&apos;S BANGER STUDIO — {t('header.coreLabel')}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                        <HardDrive className="h-3.5 w-3.5" />
                        <span>
                          {isTauriEnv()
                            ? t('settings.data.modeDesktop')
                            : t('settings.data.modeWeb')}{' '}
                          ({storageBackend})
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void openExternalUrl(isTauriEnv() ? WEB_APP_URL : WINDOWS_EXE_DOWNLOAD_URL)
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
                    >
                      {isTauriEnv() ? (
                        <Globe className="h-3.5 w-3.5" />
                      ) : (
                        <MonitorDown className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {isTauriEnv() ? t('header.openWebVersion') : t('header.downloadExe')}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Backup Export / Import */}
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5 space-y-2.5">
                  <h3 className="text-xs font-black uppercase tracking-wider text-zinc-200">
                    {t('settings.data.backupTitle')}
                  </h3>
                  <p className="text-[11px] text-zinc-400">{t('settings.data.backupDesc')}</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleExportBackup()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{t('settings.data.exportBackup')}</span>
                    </button>
                    <input
                      ref={backupInputRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={(e) => {
                        void handleImportBackup(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => backupInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-bold text-zinc-200 hover:bg-zinc-800"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>{t('settings.data.importBackup')}</span>
                    </button>
                  </div>
                </div>

                {/* Maintenance: Reset Settings & Clear Web Cache */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
                  <div className="flex flex-wrap gap-2">
                    {!confirmReset ? (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/20"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>{t('settings.data.resetDefaults')}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          void resetAppSettings().then(() => {
                            setConfirmReset(false);
                            flashNotice(t('settings.data.resetDone'));
                          });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-black text-white hover:bg-rose-400"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>{t('settings.data.confirmReset')}</span>
                      </button>
                    )}

                    {!isTauriEnv() && (
                      <button
                        type="button"
                        onClick={() => void handleClearCache()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-bold text-zinc-300 hover:bg-zinc-800"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{t('settings.data.clearCache')}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
