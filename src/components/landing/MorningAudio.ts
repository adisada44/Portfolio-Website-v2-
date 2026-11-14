import { environmentConfig } from './environment';
const fadeSeconds = 1.25;
// Morning plays softly (~-38 LUFS), above the evening loop (~-48 LUFS).
// Evening uses the original recording's
// amplitude with unity playback gain (no normalization or boost).
const listeningVolume = 0.12;

/** One decoded, gapless loop; nothing is fetched or played before a user gesture. */
export default class MorningAudio {
  private context: AudioContext;
  private gain: GainNode;
  private source: AudioBufferSourceNode | null = null;
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private sourceUrl: string | null = null;
  private request = new AbortController();
  private generation = 0;
  private stopTimer: ReturnType<typeof setTimeout> | undefined;
  private disposed = false;

  constructor() {
    this.context = new AudioContext();
    this.gain = this.context.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(this.context.destination);
  }

  // Called directly by the sound button, inside its trusted click event.
  unlock() { return this.context.resume(); }

  async setActive(active: boolean, immediate = false, audioUrl = environmentConfig.audio.morning) {
    const generation = ++this.generation;
    clearTimeout(this.stopTimer);
    if (this.disposed) return;
    if (!active) {
      this.fadeTo(0, immediate ? 0 : fadeSeconds);
      const stop = () => {
        if (generation !== this.generation || this.disposed) return;
        // The wall-clock timer can lead the audio clock by one render quantum.
        // Pin silence before suspension so the next start always fades from zero.
        this.gain.gain.cancelScheduledValues(0);
        this.gain.gain.value = 0;
        this.source?.stop();
        this.source?.disconnect();
        this.source = null;
        void this.context.suspend();
      };
      if (immediate) stop();
      else this.stopTimer = setTimeout(stop, fadeSeconds * 1000);
      return;
    }

    if (!this.buffers.has(audioUrl)) this.buffers.set(audioUrl, fetch(audioUrl, { signal: this.request.signal })
      .then(response => {
        if (!response.ok) throw new Error('Notebook audio could not be loaded.');
        return response.arrayBuffer();
      })
      .then(bytes => this.context.decodeAudioData(bytes)));
    const buffer = await this.buffers.get(audioUrl)!;
    if (generation !== this.generation || this.disposed) return;
    await this.context.resume();
    if (generation !== this.generation || this.disposed) return;
    // Preserve the gesture-unlocked context across dusk/dawn. Fade the old
    // recording away before starting the new one; never overlap two ambiences.
    if (this.source && this.sourceUrl !== audioUrl) {
      this.fadeTo(0, fadeSeconds);
      await new Promise(resolve => setTimeout(resolve, fadeSeconds * 1000));
      if (generation !== this.generation || this.disposed) return;
      this.source.stop();
      this.source.disconnect();
      this.source = null;
    }
    if (!this.source) {
      this.source = this.context.createBufferSource();
      this.source.buffer = buffer;
      this.source.loop = true;
      this.source.connect(this.gain);
      this.source.start();
      this.sourceUrl = audioUrl;
    }
    this.fadeTo(audioUrl === environmentConfig.audio.evening ? 1 : listeningVolume, fadeSeconds);
  }

  private fadeTo(value: number, duration: number) {
    const now = this.context.currentTime;
    this.gain.gain.cancelAndHoldAtTime(now);
    this.gain.gain.linearRampToValueAtTime(value, now + duration);
  }

  dispose() {
    this.disposed = true;
    ++this.generation;
    clearTimeout(this.stopTimer);
    this.request.abort();
    this.source?.stop();
    this.source?.disconnect();
    void this.context.close();
  }
}
