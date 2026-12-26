import { useEffect, useRef } from 'react';
import { Accidental, Formatter, Renderer, Stave, StaveNote, Voice } from 'vexflow';
import type { SongNoteEvent } from '../../assets/songs/types';

interface VexFlowStaffProps {
  notes: readonly SongNoteEvent[];
  currentBeat: number;
}

const PITCH_MAP = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'] as const;

function midiToVexKey(midi: number): { key: string; sharp: boolean } {
  const pc = ((midi % 12) + 12) % 12;
  const oct = Math.floor(midi / 12) - 1;
  const raw = PITCH_MAP[pc] ?? 'c';
  return {
    key: `${raw}/${oct}`,
    sharp: raw.includes('#'),
  };
}

/**
 * Synchronized VexFlow staff notation displaying the active 4-beat measure
 * (re-renders only when the measure index changes — zero impact on 60 FPS canvas).
 */
export function VexFlowStaff({ notes, currentBeat }: VexFlowStaffProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const measureIndex = Math.max(0, Math.floor(currentBeat / 4));

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.innerHTML = '';

    const measureStart = measureIndex * 4;
    const measureEnd = measureStart + 4;
    const measureNotes = notes.filter(
      (n) => n.hand === 'right' && n.startBeat >= measureStart && n.startBeat < measureEnd
    );

    const width = 520;
    const height = 104;

    try {
      const renderer = new Renderer(el, Renderer.Backends.SVG);
      renderer.resize(width, height);
      const ctx = renderer.getContext();
      ctx.setFillStyle('#e4e4e7');
      ctx.setStrokeStyle('#a1a1aa');

      const stave = new Stave(10, 8, width - 20);
      stave.addClef('treble').addTimeSignature('4/4');
      stave.setContext(ctx).draw();

      // Quantize up to 4 quarter-note slots for clean readable notation
      const staveNotes: StaveNote[] = [];
      for (let beatOffset = 0; beatOffset < 4; beatOffset += 1) {
        const slotNotes = measureNotes.filter(
          (n) => n.startBeat >= measureStart + beatOffset && n.startBeat < measureStart + beatOffset + 1
        );
        if (slotNotes.length === 0) {
          staveNotes.push(new StaveNote({ keys: ['b/4'], duration: 'qr' }));
        } else {
          const uniqueMidis = Array.from(new Set(slotNotes.map((n) => n.midi))).sort((a, b) => a - b).slice(0, 3);
          const mapped = uniqueMidis.map(midiToVexKey);
          const sn = new StaveNote({
            keys: mapped.map((m) => m.key),
            duration: 'q',
          });
          mapped.forEach((m, idx) => {
            if (m.sharp) {
              sn.addModifier(new Accidental('#'), idx);
            }
          });
          staveNotes.push(sn);
        }
      }

      const voice = new Voice({ numBeats: 4, beatValue: 4 });
      voice.setStrict(false);
      voice.addTickables(staveNotes);
      new Formatter().joinVoices([voice]).format([voice], width - 110);
      voice.draw(ctx, stave);
    } catch {
      // Fail gracefully if VexFlow encounters edge-case imported MIDI notation
    }
  }, [measureIndex, notes]);

  return (
    <div className="flex items-center justify-center overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950/90 px-2 py-1">
      <div ref={containerRef} className="[&_svg]:max-h-[104px]" />
    </div>
  );
}
