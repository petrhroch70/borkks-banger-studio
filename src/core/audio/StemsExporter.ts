import { createZipBlob, type ZipEntryInput } from '../storage/zipWriter';
import type { StudioProject } from './StudioEngine';
import { exportStudioProjectToWav, type OfflineSampleProvider } from './wavExporter';

function sanitizeFileSlug(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32) || 'Track';
}

/**
 * Renders the Master Mix (`00_MasterMix.wav`) plus each non-empty active track individually
 * as 16-bit PCM WAV stems, packaged into a single downloadable `.zip` archive.
 */
export async function exportStudioStemsZip(
  project: StudioProject,
  repeats = 2,
  sampleProvider?: OfflineSampleProvider
): Promise<Blob> {
  const entries: ZipEntryInput[] = [];

  // 1. Render Master Mix
  const masterWav = await exportStudioProjectToWav(project, repeats, sampleProvider);
  entries.push({
    name: '00_MasterMix.wav',
    data: new Uint8Array(await masterWav.arrayBuffer()),
  });

  // 2. Render each active non-empty track soloed
  for (const track of project.tracks) {
    if (track.muted || track.activeClipIndex === null) continue;
    const clip = track.clips[track.activeClipIndex];
    if (!clip || clip.notes.length === 0) continue;

    const soloProject: StudioProject = {
      ...structuredClone(project),
      tracks: project.tracks.map((tr) => ({
        ...structuredClone(tr),
        solo: tr.index === track.index,
        muted: tr.index !== track.index,
      })),
    };

    const stemBlob = await exportStudioProjectToWav(soloProject, repeats, sampleProvider);
    const num = String(track.index + 1).padStart(2, '0');
    const shortName = track.nameKey.split('.').pop() ?? `Track${num}`;
    entries.push({
      name: `${num}_${sanitizeFileSlug(shortName)}.wav`,
      data: new Uint8Array(await stemBlob.arrayBuffer()),
    });
  }

  return createZipBlob(entries);
}
