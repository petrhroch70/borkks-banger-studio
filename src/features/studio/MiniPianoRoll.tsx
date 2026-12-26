import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useStudioStore } from '../../store/useStudioStore';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

function labelForMidi(midi: number): string {
  return `${NOTE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
}

export function MiniPianoRoll() {
  const { t } = useTranslation();
  const [noteLenSteps, setNoteLenSteps] = useState(2);

  const studio = useStudioStore((s) => s.snapshot.studio);
  const toggleNote = useStudioStore((s) => s.toggleStudioPianoRollNote);
  const clearClip = useStudioStore((s) => s.clearStudioClip);

  const track = studio.project.tracks[studio.selectedTrackIndex]!;
  const clip = track.clips[studio.selectedClipIndex]!;
  const totalSteps = Math.min(32, studio.project.loopBars * 16);

  // Show drum notes (35..51) for drum track, or 16 chromatic pitches around C3..D#4 / C4..D#5
  const isDrums = track.index === 0 || track.instrumentId.includes('kit');
  const pitchRows = isDrums
    ? [49, 46, 42, 40, 38, 36, 35]
    : Array.from({ length: 16 }, (_, i) => (track.index === 1 ? 52 : 74) - i);

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: track.colorHex }}
          />
          <h3 className="text-xs font-black uppercase tracking-wider text-zinc-100">
            {t('studio.pianoRollTitle')}: {t(track.nameKey)} — {clip.name}
          </h3>
          <span className="text-[10px] text-zinc-500">{t('studio.pianoRollHint')}</span>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <label className="flex items-center gap-1 text-[11px] text-zinc-400">
            <span>{t('studio.noteLength')}:</span>
            <select
              value={noteLenSteps}
              onChange={(e) => setNoteLenSteps(Number(e.target.value))}
              className="rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 text-zinc-100"
            >
              <option value={1}>1/16</option>
              <option value={2}>1/8</option>
              <option value={4}>1/4</option>
            </select>
          </label>
          <button
            type="button"
            onClick={() => clearClip(track.index, studio.selectedClipIndex)}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px] font-bold text-zinc-400 hover:text-rose-400"
          >
            <Trash2 className="h-3 w-3" />
            <span>{t('studio.clearClip')}</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950 p-1.5">
        <div className="min-w-[780px] space-y-[2px]">
          {pitchRows.map((midi) => (
            <div key={midi} className="flex items-center gap-1">
              <div className="w-11 shrink-0 font-mono text-[10px] font-bold text-zinc-400">
                {labelForMidi(midi)}
              </div>
              <div
                className="grid flex-1 gap-[2px]"
                style={{ gridTemplateColumns: `repeat(${totalSteps}, minmax(0, 1fr))` }}
              >
                {Array.from({ length: totalSteps }, (_, step) => {
                  const hasNote = clip.notes.some(
                    (n) => n.midi === midi && n.startStep === step
                  );
                  const covered = clip.notes.some(
                    (n) => n.midi === midi && step > n.startStep && step < n.startStep + n.durationSteps
                  );
                  const isPlayhead = studio.isPlaying && studio.currentStep % totalSteps === step;

                  return (
                    <button
                      key={step}
                      type="button"
                      onClick={() =>
                        void toggleNote(track.index, studio.selectedClipIndex, midi, step, noteLenSteps)
                      }
                      onContextMenu={(e) => {
                        e.preventDefault();
                        if (hasNote) {
                          void toggleNote(track.index, studio.selectedClipIndex, midi, step, noteLenSteps);
                        }
                      }}
                      className={`h-4 rounded-[2px] border transition ${
                        hasNote
                          ? 'border-white/40'
                          : covered
                            ? 'border-transparent opacity-60'
                            : isPlayhead
                              ? 'border-cyan-400/70 bg-cyan-500/20'
                              : step % 4 === 0
                                ? 'border-zinc-800 bg-zinc-900'
                                : 'border-zinc-900 bg-zinc-950 hover:bg-zinc-800'
                      }`}
                      style={
                        hasNote || covered
                          ? { backgroundColor: track.colorHex }
                          : undefined
                      }
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
