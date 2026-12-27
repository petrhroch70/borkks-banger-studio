import { Midi } from '@tonejs/midi';
import {
  createEmptyProject,
  type StudioClipNote,
  type StudioProject,
} from './StudioEngine';

/**
 * Exports a StudioProject's active clips as a Standard Multi-Track MIDI File (.mid)
 * compatible with FL Studio, Ableton Live, Cubase, Logic, GarageBand, and MuseScore.
 */
export function exportStudioProjectToMidi(project: StudioProject, repeats = 2): Blob {
  const midi = new Midi();
  midi.name = project.name || 'BBS Studio Session';
  midi.header.setTempo(Math.max(40, Math.min(240, project.bpm)));

  const stepSec = 60 / Math.max(40, project.bpm) / 4;
  const totalSteps = project.loopBars * 16;

  for (const track of project.tracks) {
    if (track.muted) continue;
    const clipIdx = track.activeClipIndex ?? 0;
    const clip = track.clips[clipIdx];
    if (!clip || clip.notes.length === 0) continue;

    const midiTrack = midi.addTrack();
    midiTrack.name = track.instrumentId || track.id;
    const isDrum = track.index === 0 || track.instrumentId.includes('kit');
    midiTrack.channel = isDrum ? 9 : Math.min(15, track.index % 15);

    for (let rep = 0; rep < repeats; rep += 1) {
      const baseSec = rep * totalSteps * stepSec;
      for (const n of clip.notes) {
        const startSec = baseSec + (n.startStep % totalSteps) * stepSec;
        const durationSec = Math.max(0.05, n.durationSteps * stepSec);
        midiTrack.addNote({
          midi: Math.max(0, Math.min(127, Math.round(n.midi))),
          time: startSec,
          duration: durationSec,
          velocity: Math.max(0.05, Math.min(1, n.velocity)),
        });
      }
    }
  }

  const raw = midi.toArray();
  const copy = new Uint8Array(raw.byteLength);
  copy.set(raw);
  return new Blob([copy.buffer], { type: 'audio/midi' });
}

/**
 * Imports any Standard MIDI File (.mid / .midi) directly into a playable, editable StudioProject:
 * - Reads BPM tempo
 * - Maps MIDI percussion channel 10 (index 9) to Track 0 (Drums)
 * - Maps melodic tracks to Tracks 1..7 (or up to 15) into Clip 1 ready for Mini Piano Roll editing!
 */
export function importMidiToStudioProject(
  fileName: string,
  buffer: ArrayBuffer
): StudioProject {
  const midi = new Midi(buffer);
  const bpm = Math.max(60, Math.min(220, Math.round(midi.header.tempos[0]?.bpm ?? 120)));
  const cleanName = fileName.replace(/\.(mid|midi)$/i, '').slice(0, 40) || 'Imported MIDI';
  const project = createEmptyProject(cleanName, bpm);

  const stepSec = 60 / bpm / 4;
  const nonEmptyTracks = midi.tracks.filter((tr) => tr.notes.length > 0);

  // Determine sensible loop bars (1, 2, 4, or 8)
  const maxEndSec = nonEmptyTracks.reduce(
    (acc, tr) =>
      Math.max(
        acc,
        tr.notes.reduce((m, n) => Math.max(m, n.time + n.duration), 0)
      ),
    0
  );
  const rawBars = Math.ceil(maxEndSec / (stepSec * 16));
  const loopBars: 1 | 2 | 4 | 8 =
    rawBars <= 1 ? 1 : rawBars <= 2 ? 2 : rawBars <= 4 ? 4 : 8;
  project.loopBars = loopBars;
  const maxSteps = loopBars * 16;

  let nextMelodicTrackIdx = 1;
  for (const tr of nonEmptyTracks) {
    const isDrum = tr.channel === 9 || tr.instrument.percussion;
    let targetIdx: number;
    if (isDrum) {
      targetIdx = 0;
    } else {
      if (nextMelodicTrackIdx >= project.tracks.length) break;
      targetIdx = nextMelodicTrackIdx;
      nextMelodicTrackIdx += 1;
    }

    const studioTrack = project.tracks[targetIdx];
    if (!studioTrack) continue;

    const notes: StudioClipNote[] = [];
    for (let i = 0; i < tr.notes.length; i += 1) {
      const n = tr.notes[i]!;
      const startStep = Math.round(n.time / stepSec);
      if (startStep >= maxSteps) continue;
      const durSteps = Math.max(1, Math.min(16, Math.round(n.duration / stepSec)));
      notes.push({
        id: `imp-${targetIdx}-${i}-${startStep}`,
        midi: Math.max(24, Math.min(108, n.midi)),
        startStep,
        durationSteps: durSteps,
        velocity: Math.max(0.1, Math.min(1, n.velocity || 0.82)),
      });
    }

    if (notes.length > 0) {
      studioTrack.activeClipIndex = 0;
      studioTrack.clips[0].lengthBars = loopBars;
      studioTrack.clips[0].notes = notes;
      studioTrack.clips[0].name = tr.name?.trim().slice(0, 18) || 'MIDI Clip';
    }
  }

  return project;
}

/** Exports an editable StudioProject as a portable `.bbsproj` JSON file. */
export function exportStudioProjectToJson(project: StudioProject): Blob {
  const payload = {
    format: 'bbs-studio-project',
    version: 1,
    exportedAt: new Date().toISOString(),
    project,
  };
  return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
}

/** Validates and imports a `.bbsproj` or raw StudioProject `.json` file. */
export function parseStudioProjectJson(text: string): StudioProject | null {
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    const candidate =
      parsed.format === 'bbs-studio-project' && parsed.project
        ? (parsed.project as Record<string, unknown>)
        : parsed;

    if (
      !candidate ||
      typeof candidate.name !== 'string' ||
      typeof candidate.bpm !== 'number' ||
      !Array.isArray(candidate.tracks) ||
      candidate.tracks.length === 0
    ) {
      return null;
    }

    return {
      ...(candidate as unknown as StudioProject),
      id: `imp-proj-${Date.now().toString(36)}`,
      updatedAt: Date.now(),
    };
  } catch {
    return null;
  }
}
