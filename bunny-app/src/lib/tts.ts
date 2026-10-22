import { buildSystemPrompt, makeClient } from "./api";
import { base64ToArrayBuffer, type AudioStreamer } from "./audio";
import { extractName } from "./utils";

const TTS_MODEL = "gemini-2.5-flash-preview-tts";
const TEXT_MODEL = "gemini-2.5-flash";

export interface TTSSessionOptions {
  apiKey: string;
  audio: AudioStreamer;
  sassiness: "low" | "balanced" | "extreme";
  voice?: "Kore" | "Aoede" | "Leda" | "Puck" | "Charon" | "Fenrir" | "Orus";
  systemOverride?: string;
  userName?: string | null;
  onAssistantText?: (text: string) => void;
  onState?: (s: "listening" | "speaking") => void;
  onName?: (name: string) => void;
}

/**
 * TTS mode: SpeechRecognition (browser STT) -> Gemini text -> Gemini TTS.
 * Fixed: recognition is fully muted while Bunny speaks, so she can never
 * hear/transcribe her own TTS and repeat herself (the double-talk bug).
 */
export class TTSSession {
  private client: ReturnType<typeof makeClient>;
  private audio: AudioStreamer;
  private opts: TTSSessionOptions;
  private history: { role: "user" | "model"; text: string }[] = [];
  private rec: any = null;
  private running = false;
  private speaking = false;
  private mutedUntil = 0;
  private processing = false;
  private lastReply = "";
  private lastUserText = "";

  constructor(opts: TTSSessionOptions) {
    this.opts = opts;
    this.client = makeClient(opts.apiKey);
    this.audio = opts.audio;
  }

  isActive(): boolean {
    return this.running;
  }

  isSpeaking(): boolean {
    return this.speaking;
  }

  start(): void {
    if (this.running) return;
    const SR = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
    if (!SR) {
      this.opts.onAssistantText?.("This browser doesn't support Speech Recognition. Try Chrome!");
      return;
    }
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-IN";

    // While muted: stop & restart quickly so Bunny never hears herself.
    let restarting = false;
    rec.onresult = (e: any) => {
      // Drop everything captured while Bunny speaks or right after she stops
      if (this.speaking || Date.now() < this.mutedUntil || this.processing) return;

      let final = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) final += r[0].transcript;
      }
      final = final.trim();
      if (final && final !== this.lastUserText) {
        this.lastUserText = final;
        this.handleUserTurn(final);
      }
    };
    rec.onerror = (e: any) => {
      if (e?.error === "not-allowed" || e?.error === "service-not-allowed") {
        this.running = false;
        this.opts.onAssistantText?.("Microphone blocked — allow mic access for this site 🎙️");
      }
    };
    rec.onend = () => {
      if (this.running && !restarting) {
        restarting = true;
        setTimeout(() => {
          restarting = false;
          if (this.running) {
            try { rec.start(); } catch {}
          }
        }, 250);
      }
    };

    this.rec = rec;
    this.running = true;
    try { rec.start(); } catch {}
  }

  stop(): void {
    this.running = false;
    try { this.rec?.abort?.() ?? this.rec?.stop(); } catch {}
    this.rec = null;
    this.audio.stopPlayback();
    this.speaking = false;
    this.processing = false;
  }

  private pushHistory(role: "user" | "model", text: string) {
    this.history.push({ role, text });
    if (this.history.length > 16) this.history.splice(0, this.history.length - 16);
  }

  private async handleUserTurn(text: string): Promise<void> {
    if (this.processing || !this.running) return;
    this.processing = true;
    this.audio.stopPlayback();
    this.speaking = false;

    const name = extractName(text);
    if (name && name !== this.opts.userName) this.opts.onName?.(name);

    this.pushHistory("user", text);

    try {
      const res = await this.client.models.generateContent({
        model: TEXT_MODEL,
        contents: this.history.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
        config: {
          systemInstruction:
            this.opts.systemOverride || buildSystemPrompt(this.opts.sassiness, this.opts.userName),
        },
      });
      if (!this.running) return;
      const reply = (res.text || "").trim();
      if (!reply || reply === this.lastReply) return;
      this.lastReply = reply;
      this.pushHistory("model", reply);
      this.opts.onAssistantText?.(reply);
      await this.speak(reply);
    } catch (e: any) {
      if (this.running) this.opts.onAssistantText?.(`Aww, something glitched. Try again?`);
    } finally {
      this.processing = false;
    }
  }

  /** Public entry for typed input from the UI. */
  async ask(text: string): Promise<void> {
    await this.handleUserTurn(text);
  }

  private async speak(text: string): Promise<void> {
    this.speaking = true;
    this.opts.onState?.("speaking");
    try {
      const res = await this.client.models.generateContent({
        model: TTS_MODEL,
        contents: [{ role: "user", parts: [{ text }] }],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: this.opts.voice || "Kore" } },
          },
        },
      });
      const b64 = res.candidates?.[0]?.content?.parts?.find((p: any) => p?.inlineData?.data)?.inlineData?.data;
      if (!b64 || !this.running) return;
      const seconds = this.audio.playPcm(base64ToArrayBuffer(b64), 24000);
      // Wait for playback to finish (or for stop()/barge-in to cut it short)
      const until = Date.now() + Math.max(400, seconds * 1000 + 150);
      while (this.running && Date.now() < until && this.audio.isPlaying()) {
        await new Promise((r) => setTimeout(r, 100));
      }
    } catch (e: any) {
      if (this.running) this.opts.onAssistantText?.(`TTS hiccup — try that again?`);
    } finally {
      this.speaking = false;
      // Grace period: ignore the mic hearing the tail of Bunny's own voice
      this.mutedUntil = Date.now() + 600;
      if (this.running) this.opts.onState?.("listening");
    }
  }
}
