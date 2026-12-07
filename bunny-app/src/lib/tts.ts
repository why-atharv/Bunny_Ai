import type { Content } from "@google/genai";
import { buildSystemPrompt } from "./api";
import type { AudioStreamer } from "./audio";
import { chatWithTools, friendlyError, speak } from "./ai";
import { getLanguage } from "./languages";
import { TOOL_DECLS } from "./tools";
import { extractName } from "./utils";

export interface TTSSessionOptions {
  apiKey: string;
  audio: AudioStreamer;
  sassiness: "low" | "balanced" | "extreme";
  language?: string;
  userName?: string | null;
  onAssistantText?: (text: string) => void;
  onUserText?: (text: string) => void;
  onState?: (s: "listening" | "speaking") => void;
  onName?: (name: string) => void;
  runTool: (name: string, args: any) => Promise<any>;
}

/**
 * TTS mode: SpeechRecognition (browser STT) -> Gemini text (with tools) -> Gemini TTS.
 * Recognition results are ignored while Bunny speaks, so she never hears
 * and answers her own voice.
 */
export class TTSSession {
  private audio: AudioStreamer;
  private opts: TTSSessionOptions;
  private history: Content[] = [];
  private rec: any = null;
  private running = false;
  private speaking = false;
  private mutedUntil = 0;
  private processing = false;
  private lastUserText = "";

  constructor(opts: TTSSessionOptions) {
    this.opts = opts;
    this.audio = opts.audio;
  }

  isActive(): boolean {
    return this.running;
  }

  start(): void {
    if (this.running) return;
    const SR = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
    if (!SR) {
      this.opts.onAssistantText?.("This browser doesn't support speech recognition. Try Chrome, or type to me instead!");
      return;
    }
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = getLanguage(this.opts.language || "hinglish").speech;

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
            try {
              rec.start();
            } catch {}
          }
        }, 250);
      }
    };

    this.rec = rec;
    this.running = true;
    try {
      rec.start();
    } catch {}
  }

  stop(): void {
    this.running = false;
    try {
      this.rec?.abort?.() ?? this.rec?.stop();
    } catch {}
    this.rec = null;
    this.audio.stopPlayback();
    this.speaking = false;
    this.processing = false;
  }

  private pushHistory(role: "user" | "model", text: string) {
    this.history.push({ role, parts: [{ text }] });
    if (this.history.length > 16) this.history.splice(0, this.history.length - 16);
  }

  private async handleUserTurn(text: string): Promise<void> {
    if (this.processing || !this.running) return;
    this.processing = true;
    this.audio.stopPlayback();
    this.speaking = false;
    this.opts.onUserText?.(text);

    const name = extractName(text);
    if (name && name !== this.opts.userName) this.opts.onName?.(name);
    this.pushHistory("user", text);

    try {
      const reply = await chatWithTools(this.opts.apiKey, this.history, {
        system: buildSystemPrompt(this.opts.sassiness, this.opts.userName, this.opts.language),
        decls: TOOL_DECLS,
        run: this.opts.runTool,
      });
      if (!this.running || !reply) return;
      this.pushHistory("model", reply);
      this.opts.onAssistantText?.(reply);
      this.speaking = true;
      this.opts.onState?.("speaking");
      await speak(this.opts.apiKey, reply, this.audio, () => !this.running);
    } catch (e) {
      if (this.running) this.opts.onAssistantText?.(friendlyError(e));
    } finally {
      this.processing = false;
      if (this.speaking) {
        this.speaking = false;
        // Grace period: ignore the mic hearing the tail of Bunny's own voice
        this.mutedUntil = Date.now() + 600;
        if (this.running) this.opts.onState?.("listening");
      }
    }
  }

  /** Typed input from the text box. */
  async ask(text: string): Promise<void> {
    await this.handleUserTurn(text);
  }
}
