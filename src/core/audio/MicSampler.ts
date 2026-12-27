import * as Tone from 'tone';

export interface MicSamplerState {
  hasSample: boolean;
  sampleName: string;
  durationSec: number;
  isRecording: boolean;
  errorKey: string | null;
  trimStart: number; // 0..0.95
  trimEnd: number; // 0.05..1
  reversed: boolean;
  pitchSemitones: number; // -12..+12
  drive: number; // 0..1
  reverb: number; // 0..1
  peaks: number[];
}

/**
 * Microphone & Audio File Sampler routed through AudioEngine's master bus (before Tone.Limiter(-1)).
 * Supports recording via getUserMedia, importing .wav/.mp3/.ogg, trim/normalize/reverse/pitch/FX,
 * chromatic playback across 61 keys, pad triggering, and exporting processed buffer to Frankensound STITCH.
 */
export class MicSampler {
  private rawBuffer: AudioBuffer | null = null;
  private processedBuffer: AudioBuffer | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private mediaStream: MediaStream | null = null;
  private preferredInputDeviceId: string | null = null;
  private chunks: Blob[] = [];

  private outputNode: Tone.Gain | null = null;
  private driveNode: Tone.Distortion | null = null;
  private reverbNode: Tone.Freeverb | null = null;
  private player: Tone.Player | null = null;
  private chromaticSampler: Tone.Sampler | null = null;

  private state: MicSamplerState = {
    hasSample: false,
    sampleName: '',
    durationSec: 0,
    isRecording: false,
    errorKey: null,
    trimStart: 0,
    trimEnd: 1,
    reversed: false,
    pitchSemitones: 0,
    drive: 0.1,
    reverb: 0.18,
    peaks: [],
  };

  private listeners = new Set<(state: MicSamplerState) => void>();

  connectToDestination(destination: Tone.ToneAudioNode): void {
    if (this.outputNode) return;
    this.outputNode = new Tone.Gain(0.9).connect(destination);
    this.reverbNode = new Tone.Freeverb({ roomSize: 0.55, wet: this.state.reverb }).connect(
      this.outputNode
    );
    this.driveNode = new Tone.Distortion({ distortion: 0.35, wet: this.state.drive }).connect(
      this.reverbNode
    );
  }

  getState(): MicSamplerState {
    return { ...this.state, peaks: [...this.state.peaks] };
  }

  getProcessedBuffer(): AudioBuffer | null {
    return this.processedBuffer;
  }

  subscribe(listener: (state: MicSamplerState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  setPreferredInputDeviceId(deviceId: string | null): void {
    this.preferredInputDeviceId = deviceId && deviceId.trim() ? deviceId.trim() : null;
  }

  async startRecording(): Promise<void> {
    if (this.state.isRecording) return;
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      this.state.errorKey = 'studio.sampler.micUnavailable';
      this.emit();
      return;
    }

    try {
      this.state.errorKey = null;
      const audioConstraints: boolean | MediaTrackConstraints = this.preferredInputDeviceId
        ? { deviceId: { exact: this.preferredInputDeviceId } }
        : true;
      this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
      this.chunks = [];
      this.mediaRecorder = new MediaRecorder(this.mediaStream);
      this.mediaRecorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) this.chunks.push(ev.data);
      };
      this.mediaRecorder.onstop = () => {
        const blob = new Blob(this.chunks, { type: this.mediaRecorder?.mimeType || 'audio/webm' });
        void blob.arrayBuffer().then((buf) => this.loadFromArrayBuffer('Mic Recording', buf));
        this.stopMediaTracks();
      };
      this.mediaRecorder.start();
      this.state.isRecording = true;
      this.emit();
    } catch {
      this.state.errorKey = 'studio.sampler.micDenied';
      this.stopMediaTracks();
      this.emit();
    }
  }

  stopRecording(): void {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
    this.state.isRecording = false;
    this.emit();
  }

  async loadFromArrayBuffer(name: string, arrayBuffer: ArrayBuffer): Promise<boolean> {
    try {
      const ctx = Tone.getContext().rawContext;
      const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
      this.rawBuffer = decoded;
      this.state.hasSample = true;
      this.state.sampleName = name;
      this.state.durationSec = decoded.duration;
      this.state.trimStart = 0;
      this.state.trimEnd = 1;
      this.state.reversed = false;
      this.state.errorKey = null;
      this.rebuildProcessedBuffer();
      this.emit();
      return true;
    } catch {
      this.state.errorKey = 'studio.sampler.decodeError';
      this.emit();
      return false;
    }
  }

  setTrim(trimStart: number, trimEnd: number): void {
    const start = Math.max(0, Math.min(0.92, trimStart));
    const end = Math.max(start + 0.05, Math.min(1, trimEnd));
    this.state.trimStart = start;
    this.state.trimEnd = end;
    this.rebuildProcessedBuffer();
    this.emit();
  }

  normalize(): void {
    if (!this.rawBuffer) return;
    let peak = 0;
    for (let ch = 0; ch < this.rawBuffer.numberOfChannels; ch += 1) {
      const data = this.rawBuffer.getChannelData(ch);
      for (let i = 0; i < data.length; i += 1) {
        const abs = Math.abs(data[i] ?? 0);
        if (abs > peak) peak = abs;
      }
    }
    if (peak > 0.001) {
      const gain = 0.92 / peak;
      for (let ch = 0; ch < this.rawBuffer.numberOfChannels; ch += 1) {
        const data = this.rawBuffer.getChannelData(ch);
        for (let i = 0; i < data.length; i += 1) {
          data[i] = Math.max(-1, Math.min(1, (data[i] ?? 0) * gain));
        }
      }
    }
    this.rebuildProcessedBuffer();
    this.emit();
  }

  toggleReverse(): void {
    if (!this.rawBuffer) return;
    this.state.reversed = !this.state.reversed;
    this.rebuildProcessedBuffer();
    this.emit();
  }

  setPitchSemitones(semitones: number): void {
    this.state.pitchSemitones = Math.max(-12, Math.min(12, Math.round(semitones)));
    this.emit();
  }

  setFx(drive: number, reverb: number): void {
    this.state.drive = Math.max(0, Math.min(1, drive));
    this.state.reverb = Math.max(0, Math.min(1, reverb));
    if (this.driveNode) {
      this.driveNode.distortion = 0.1 + this.state.drive * 0.9;
      this.driveNode.wet.rampTo(this.state.drive, 0.02);
    }
    if (this.reverbNode) {
      this.reverbNode.wet.rampTo(this.state.reverb * 0.75, 0.02);
    }
    this.emit();
  }

  previewOneShot(): void {
    if (!this.processedBuffer || !this.driveNode) return;
    if (this.player) {
      this.player.stop();
      this.player.dispose();
    }
    const toneBuf = new Tone.ToneAudioBuffer(this.processedBuffer);
    this.player = new Tone.Player(toneBuf).connect(this.driveNode);
    this.player.playbackRate = Math.pow(2, this.state.pitchSemitones / 12);
    this.player.start();
  }

  playChromaticNote(midiNote: number, velocity = 0.85): void {
    if (!this.chromaticSampler) return;
    const shifted = Math.max(24, Math.min(108, midiNote + this.state.pitchSemitones));
    const freq = Tone.Frequency(shifted, 'midi').toFrequency();
    this.chromaticSampler.triggerAttack(freq, Tone.now(), velocity);
  }

  releaseChromaticNote(midiNote: number): void {
    if (!this.chromaticSampler) return;
    const shifted = Math.max(24, Math.min(108, midiNote + this.state.pitchSemitones));
    const freq = Tone.Frequency(shifted, 'midi').toFrequency();
    this.chromaticSampler.triggerRelease(freq, Tone.now());
  }

  dispose(): void {
    this.stopMediaTracks();
    this.player?.dispose();
    this.chromaticSampler?.dispose();
    this.driveNode?.dispose();
    this.reverbNode?.dispose();
    this.outputNode?.dispose();
    this.rawBuffer = null;
    this.processedBuffer = null;
  }

  private rebuildProcessedBuffer(): void {
    if (!this.rawBuffer) return;
    const ctx = Tone.getContext().rawContext;
    const totalFrames = this.rawBuffer.length;
    const startFrame = Math.floor(this.state.trimStart * totalFrames);
    const endFrame = Math.max(startFrame + 256, Math.floor(this.state.trimEnd * totalFrames));
    const sliceLen = Math.min(totalFrames - startFrame, endFrame - startFrame);
    if (sliceLen <= 0) return;

    const out = ctx.createBuffer(
      this.rawBuffer.numberOfChannels,
      sliceLen,
      this.rawBuffer.sampleRate
    );

    for (let ch = 0; ch < this.rawBuffer.numberOfChannels; ch += 1) {
      const src = this.rawBuffer.getChannelData(ch);
      const dst = out.getChannelData(ch);
      for (let i = 0; i < sliceLen; i += 1) {
        const srcIdx = this.state.reversed ? startFrame + sliceLen - 1 - i : startFrame + i;
        dst[i] = src[srcIdx] ?? 0;
      }
    }

    this.processedBuffer = out;
    this.state.durationSec = out.duration;
    this.state.peaks = this.computePeaks(this.rawBuffer, 96);

    // Rebuild chromatic sampler for 61-key playing
    if (this.chromaticSampler) {
      this.chromaticSampler.releaseAll();
      this.chromaticSampler.dispose();
      this.chromaticSampler = null;
    }
    if (this.driveNode) {
      const toneBuf = new Tone.ToneAudioBuffer(out);
      this.chromaticSampler = new Tone.Sampler({ urls: { C4: toneBuf } }).connect(this.driveNode);
    }
  }

  private computePeaks(buffer: AudioBuffer, bars: number): number[] {
    const data = buffer.getChannelData(0);
    const blockSize = Math.max(1, Math.floor(data.length / bars));
    const peaks: number[] = [];
    for (let i = 0; i < bars; i += 1) {
      let max = 0;
      const start = i * blockSize;
      const end = Math.min(data.length, start + blockSize);
      for (let j = start; j < end; j += 1) {
        const a = Math.abs(data[j] ?? 0);
        if (a > max) max = a;
      }
      peaks.push(max);
    }
    return peaks;
  }

  private stopMediaTracks(): void {
    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) {
        track.stop();
      }
      this.mediaStream = null;
    }
  }

  private emit(): void {
    const snap = this.getState();
    for (const fn of this.listeners) fn(snap);
  }
}
