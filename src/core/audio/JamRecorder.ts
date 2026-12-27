/**
 * 1-Click Live Jam Audio Recorder (post-limiter MediaStream -> downloadable WebM audio).
 * Pure core module with zero React dependencies.
 */
export class JamRecorder {
  private recorder: MediaRecorder | null = null;
  private chunks: BlobPart[] = [];
  private recording = false;

  isRecording(): boolean {
    return this.recording;
  }

  start(stream: MediaStream | null): boolean {
    if (this.recording || !stream || typeof MediaRecorder === 'undefined') {
      return false;
    }
    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : '';

    this.chunks = [];
    const rec = mimeType
      ? new MediaRecorder(stream, { mimeType })
      : new MediaRecorder(stream);

    rec.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        this.chunks.push(ev.data);
      }
    };
    rec.start(250);
    this.recorder = rec;
    this.recording = true;
    return true;
  }

  stop(): Promise<Blob | null> {
    if (!this.recording || !this.recorder) {
      return Promise.resolve(null);
    }
    const rec = this.recorder;
    this.recording = false;
    this.recorder = null;

    return new Promise((resolve) => {
      rec.onstop = () => {
        const blob =
          this.chunks.length > 0
            ? new Blob(this.chunks, { type: rec.mimeType || 'audio/webm' })
            : null;
        this.chunks = [];
        resolve(blob);
      };
      try {
        rec.stop();
      } catch {
        resolve(null);
      }
    });
  }
}
