import { Cable, Cpu, Headphones, Minus, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useStudioStore } from '../store/useStudioStore';

export function MidiStatusBar() {
  const { t } = useTranslation();
  const devices = useStudioStore((s) => s.snapshot.devices);
  const webMidiSupported = useStudioStore((s) => s.snapshot.webMidiSupported);
  const virtualMidiEnabled = useStudioStore((s) => s.snapshot.virtualMidiEnabled);
  const virtualOctave = useStudioStore((s) => s.snapshot.virtualOctave);
  const setVirtualOctave = useStudioStore((s) => s.setVirtualOctave);
  const bluetoothNoticeDismissed = useStudioStore((s) => s.bluetoothNoticeDismissed);
  const dismissBluetoothNotice = useStudioStore((s) => s.dismissBluetoothNotice);

  const inputs = devices.filter((d) => d.direction === 'input');
  const physicalInputs = inputs.filter((d) => !d.isVirtual);

  return (
    <>
      <div className="border-b border-zinc-800/80 bg-zinc-900/60">
        <div className="mx-auto flex max-w-[1920px] flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-[11px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-400">
              <Cable className="h-3.5 w-3.5 text-cyan-400" />
              {t('midiBar.connectedDevices')}:
            </span>

            {inputs.length === 0 ? (
              <span className="text-zinc-500">
                {webMidiSupported ? t('midiBar.noHardware') : t('midiBar.webMidiUnsupported')}
              </span>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                {inputs.map((dev) => (
                  <span
                    key={`${dev.adapterId}-${dev.id}`}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-medium ${
                      dev.isVirtual
                        ? 'border-purple-500/30 bg-purple-500/10 text-purple-200'
                        : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        dev.isVirtual ? 'bg-purple-400' : 'bg-emerald-400'
                      }`}
                    />
                    <span>{dev.name}</span>
                  </span>
                ))}
              </div>
            )}

            {physicalInputs.length === 0 && inputs.length > 0 && (
              <span className="hidden text-[10px] text-zinc-500 lg:inline">
                ({webMidiSupported ? t('midiBar.noHardware') : t('midiBar.webMidiUnsupported')})
              </span>
            )}
          </div>

          {virtualMidiEnabled && (
            <div className="flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-950/70 px-2 py-0.5">
              <Cpu className="h-3 w-3 text-purple-400" />
              <span className="text-zinc-400">
                {t('midiBar.octave')}: <strong className="text-zinc-100">C{virtualOctave}</strong>
              </span>
              <button
                type="button"
                onClick={() => setVirtualOctave(virtualOctave - 1)}
                className="rounded bg-zinc-800 p-0.5 text-zinc-300 hover:bg-zinc-700"
                aria-label={t('midiBar.octaveDown')}
              >
                <Minus className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => setVirtualOctave(virtualOctave + 1)}
                className="rounded bg-zinc-800 p-0.5 text-zinc-300 hover:bg-zinc-700"
                aria-label={t('midiBar.octaveUp')}
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>
      </div>

      {!bluetoothNoticeDismissed && (
        <div className="border-b border-amber-500/20 bg-amber-500/10">
          <div className="mx-auto flex max-w-[1920px] flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-[11px] text-amber-200">
            <div className="flex items-center gap-2">
              <Headphones className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>
                <strong className="font-bold">{t('notice.btTitle')}</strong> {t('notice.btText')}
              </span>
            </div>
            <button
              type="button"
              onClick={dismissBluetoothNotice}
              className="rounded-md border border-amber-400/40 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-200 transition hover:bg-amber-400/25"
            >
              {t('notice.btDismiss')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
