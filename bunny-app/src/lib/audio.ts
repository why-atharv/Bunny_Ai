/**
 * AudioStreamer — microphone capture (16 kHz PCM) and gapless PCM playback
 * through the Web Audio API.
 *
 * Mic and playback use separate AudioContexts: capture runs at the device's
 * native rate (Firefox refuses to connect a mic to a context at another rate)
 * and playback runs at 24 kHz to match Gemini's output.
 *
 * Both paths go through an AnalyserNode so the avatar can lip-sync and react
 * to the user's voice via getOutputLevel() / getMicLevel().
 */
export class AudioStreamer {
  private ctx: AudioContext | null = null;
  private outGain: GainNode | null = null;
  private outAnalyser: AnalyserNode | null = null;
  private sources = new Set<AudioBufferSourceNode>();
  private nextStartTime = 0;

  private micCtx: AudioContext | null = null;
  private micStream: MediaStream | null = null;
  private micNode: AudioWorkletNode | ScriptProcessorNode | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micAnalyser: AnalyserNode | null = null;

  private levelBuf = new Uint8Array(512);

  private static AC(): typeof AudioContext {
    return (window.AudioContext || (window as any).webkitAudioContext) as typeof AudioContext;
  }

  private ensureCtx(): AudioContext {
    if (!this.ctx) {
      const AC = AudioStreamer.AC();
      try {
        this.ctx = new AC({ sampleRate: 24000 });
      } catch {
        this.ctx = new AC();
      }
      this.outAnalyser = this.ctx.createAnalyser();
      this.outAnalyser.fftSize = 512;
      this.outGain = this.ctx.createGain();
      this.outGain.connect(this.outAnalyser);
      this.outAnalyser.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  /** Call from a user gesture so later (async) playback isn't autoplay-blocked. */
  prime(): void {
    this.ensureCtx();
  }

  async startMic(onPcm: (buf: ArrayBuffer) => void): Promise<void> {
    if (this.micStream) return;
    const AC = AudioStreamer.AC();
    const ctx = (this.micCtx = new AC());
    if (ctx.state === "suspended") await ctx.resume().catch(() => {});

    this.micStream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    // stop() may have been called while the permission prompt was open
    if (this.micCtx !== ctx) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
      return;
    }

    this.micSource = ctx.createMediaStreamSource(this.micStream);
    this.micAnalyser = ctx.createAnalyser();
    this.micAnalyser.fftSize = 512;
    this.micSource.connect(this.micAnalyser);

    const ratio = ctx.sampleRate / 16000;
    const url = URL.createObjectURL(new Blob([WORKLET], { type: "application/javascript" }));
    try {
      await ctx.audioWorklet.addModule(url);
      const node = new AudioWorkletNode(ctx, "pcm-downsampler", { processorOptions: { ratio } });
      node.port.onmessage = (e: MessageEvent) => {
        if (e.data instanceof ArrayBuffer) onPcm(e.data);
      };
      this.micSource.connect(node);
      this.micNode = node;
    } catch {
      // Older browsers: ScriptProcessor fallback, ~100 ms chunks
      const proc = ctx.createScriptProcessor(4096, 1, 1);
      const down = new Downsampler(ratio, onPcm);
      proc.onaudioprocess = (e) => down.push(e.inputBuffer.getChannelData(0));
      this.micSource.connect(proc);
      proc.connect(ctx.destination); // required for onaudioprocess to fire in Chrome
      this.micNode = proc;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  private rms(an: AnalyserNode | null): number {
    if (!an) return 0;
    an.getByteTimeDomainData(this.levelBuf);
    let sum = 0;
    for (let i = 0; i < this.levelBuf.length; i++) {
      const v = (this.levelBuf[i] - 128) / 128;
      sum += v * v;
    }
    return Math.min(1, Math.sqrt(sum / this.levelBuf.length) * 3);
  }

  getOutputLevel(): number {
    return this.sources.size ? this.rms(this.outAnalyser) : 0;
  }

  getMicLevel(): number {
    return this.rms(this.micAnalyser);
  }

  stopMic(): void {
    try {
      this.micNode?.disconnect();
    } catch {}
    try {
      this.micSource?.disconnect();
    } catch {}
    this.micStream?.getTracks().forEach((t) => t.stop());
    this.micCtx?.close().catch(() => {});
    this.micNode = null;
    this.micSource = null;
    this.micStream = null;
    this.micAnalyser = null;
    this.micCtx = null;
  }

  /** Queue a chunk of 16-bit PCM for gapless playback. Returns its duration in seconds. */
  playPcm(pcm16: ArrayBuffer, sampleRate = 24000): number {
    const ctx = this.ensureCtx();
    const int16 = new Int16Array(pcm16, 0, Math.floor(pcm16.byteLength / 2));
    if (!int16.length) return 0;
    const f32 = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i++) f32[i] = int16[i] / 0x8000;

    const buf = ctx.createBuffer(1, f32.length, sampleRate);
    buf.copyToChannel(f32, 0);

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.outGain!);
    const start = Math.max(ctx.currentTime + 0.02, this.nextStartTime);
    src.start(start);
    this.nextStartTime = start + buf.duration;
    this.sources.add(src);
    src.onended = () => this.sources.delete(src);
    return buf.duration;
  }

  /** Immediately silence everything queued (used for barge-in / stop). */
  stopPlayback(): void {
    this.sources.forEach((s) => {
      try {
        s.stop();
      } catch {}
    });
    this.sources.clear();
    this.nextStartTime = 0;
  }

  isPlaying(): boolean {
    return this.sources.size > 0;
  }

  /** Release the mic and both AudioContexts (browsers cap how many can exist). */
  stop(): void {
    this.stopMic();
    this.stopPlayback();
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.outGain = null;
    this.outAnalyser = null;
  }
}

/** Decimates float audio to 16 kHz Int16, emitting ~100 ms chunks. */
class Downsampler {
  private pos = 0;
  private out = new Int16Array(1600);
  private len = 0;
  constructor(private ratio: number, private emit: (buf: ArrayBuffer) => void) {}
  push(ch: Float32Array) {
    while (this.pos < ch.length) {
      const s = Math.max(-1, Math.min(1, ch[Math.floor(this.pos)]));
      this.out[this.len++] = s < 0 ? s * 0x8000 : s * 0x7fff;
      if (this.len === this.out.length) {
        this.emit(this.out.slice().buffer);
        this.len = 0;
      }
      this.pos += this.ratio;
    }
    this.pos -= ch.length;
  }
}

const WORKLET = `
class PCMDown extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.ratio = (options.processorOptions && options.processorOptions.ratio) || 1;
    this.pos = 0;
    this.out = new Int16Array(1600);
    this.len = 0;
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    while (this.pos < ch.length) {
      let s = ch[Math.floor(this.pos)];
      s = s < -1 ? -1 : s > 1 ? 1 : s;
      this.out[this.len++] = s < 0 ? s * 0x8000 : s * 0x7fff;
      if (this.len === this.out.length) {
        const chunk = this.out.slice().buffer;
        this.port.postMessage(chunk, [chunk]);
        this.len = 0;
      }
      this.pos += this.ratio;
    }
    this.pos -= ch.length;
    return true;
  }
}
registerProcessor('pcm-downsampler', PCMDown);
`;

export function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}
