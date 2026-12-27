import { describe, expect, it } from 'vitest';
import { createDemoStudioProjects } from '../audio/StudioEngine';
import {
  exportStudioProjectToJson,
  exportStudioProjectToMidi,
  importMidiToStudioProject,
  parseStudioProjectJson,
} from '../audio/studioMidiIo';
import { FACTORY_FRANKEN_PATCHES } from '../frankensound/factoryPatches';
import {
  exportFrankenPatchToJson,
  exportFrankenPatchToMidi,
  importFrankenPatchFromText,
} from '../frankensound/frankenIo';

describe('Studio & Frankensound Multi-Format Import/Export', () => {
  it('round-trips Studio project to Standard MIDI (.mid) and back into editable clips', async () => {
    const demo = createDemoStudioProjects()[0]!;
    const midiBlob = exportStudioProjectToMidi(demo, 1);
    expect(midiBlob.size).toBeGreaterThan(40);

    const bytes = new Uint8Array(await midiBlob.arrayBuffer());
    // Standard MIDI header: "MThd"
    expect(String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!)).toBe('MThd');

    const imported = importMidiToStudioProject('TestSong.mid', bytes.buffer);
    expect(imported.name).toBe('TestSong');
    const totalImportedNotes = imported.tracks.reduce(
      (sum, tr) => sum + tr.clips.reduce((cSum, cl) => cSum + cl.notes.length, 0),
      0
    );
    expect(totalImportedNotes).toBeGreaterThan(0);
  });

  it('round-trips Studio project to .bbsproj JSON and rejects corrupted JSON', async () => {
    const demo = createDemoStudioProjects()[0]!;
    const jsonBlob = exportStudioProjectToJson(demo);
    const text = await jsonBlob.text();
    const parsed = parseStudioProjectJson(text);
    expect(parsed).not.toBeNull();
    expect(parsed!.name).toBe(demo.name);
    expect(parsed!.tracks.length).toBe(demo.tracks.length);

    expect(parseStudioProjectJson('{not-valid-json')).toBeNull();
    expect(parseStudioProjectJson('{"hello":"world"}')).toBeNull();
  });

  it('round-trips Frankensound patch to .bbsfranken JSON and exports valid .mid riff', async () => {
    const patch = FACTORY_FRANKEN_PATCHES[0]!;
    const jsonBlob = exportFrankenPatchToJson(patch);
    const text = await jsonBlob.text();
    const imported = importFrankenPatchFromText(text);
    expect(imported).not.toBeNull();
    expect(imported!.chassis).toBe(patch.chassis);
    expect(imported!.name).toBe(patch.name);

    const midiBlob = exportFrankenPatchToMidi(patch);
    const bytes = new Uint8Array(await midiBlob.arrayBuffer());
    expect(String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!)).toBe('MThd');
    expect(bytes.length).toBeGreaterThan(30);
  });
});
