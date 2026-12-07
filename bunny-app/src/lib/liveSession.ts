import { buildSystemPrompt, makeClient } from "./api";
import { AudioStreamer, base64ToArrayBuffer } from "./audio";
import { extractName } from "./utils";
import { LIVE_TOOLS } from "./tools";

export interface LiveSessionCallbacks {
  onState?: (state: "connecting" | "listening" | "speaking" | "disconnected") => void;
  onUserTranscript?: (text: string, final: boolean) => void;
  onModelTranscript?: (text: string, final: boolean) => void;
  /** The model finished its reply, or the user barged in. */
  onTurnComplete?: () => void;
  onToolCall?: (name: string, args: any) => Promise<any>;
  onName?: (name: string) => void;
  onError?: (err: string) => void;
}

const MODEL = "gemini-3.1-flash-live-preview";

export class LiveSession {
  private client: ReturnType<typeof makeClient>;
  private audio: AudioStreamer;
  private cb: LiveSessionCallbacks;
  private session: any = null;
  private closed = false;
  private userTurn = "";

  constructor(apiKey: string, audio: AudioStreamer, cb: LiveSessionCallbacks) {
    this.client = makeClient(apiKey);
    this.audio = audio;
    this.cb = cb;
  }

  async connect(
    sassiness: "low" | "balanced" | "extreme",
    userName?: string | null,
    language = "hinglish"
  ): Promise<void> {
    if (this.session) return;
    this.closed = false;
    this.cb.onState?.("connecting");
    try {
      this.session = await this.client.live.connect({
        model: MODEL,
        config: {
          responseModalities: ["AUDIO" as any],
          systemInstruction: buildSystemPrompt(sassiness, userName, language),
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } },
          },
          tools: LIVE_TOOLS,
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
        callbacks: {
          onopen: () => {
            this.cb.onState?.("listening");
          },
          onmessage: (msg: any) => this.handleMessage(msg),
          onerror: (e: any) => {
            console.warn("live error", e);
            this.cb.onError?.(typeof e?.message === "string" ? e.message : "Live connection error");
          },
          onclose: (e: any) => {
            const wasOpen = !this.closed;
            this.teardown();
            if (wasOpen && e?.code && e.code !== 1000 && e.reason) {
              this.cb.onError?.(`Bunny disconnected: ${e.reason}`);
            }
            this.cb.onState?.("disconnected");
          },
        },
      });
      if (this.closed) {
        // disconnect() was called while we were still connecting
        this.session?.close?.();
        this.session = null;
        return;
      }
      await this.audio.startMic((pcm) => {
        try {
          this.session?.sendRealtimeInput({
            audio: { data: bytesToB64(new Uint8Array(pcm)), mimeType: "audio/pcm;rate=16000" },
          });
        } catch {}
      });
    } catch (e: any) {
      this.teardown();
      const msg = String(e?.message || e || "");
      this.cb.onError?.(
        /permission|denied|notallowed/i.test(msg)
          ? "Microphone blocked — allow mic access for this site 🎙️"
          : msg || "Failed to connect to Live API"
      );
      this.cb.onState?.("disconnected");
    }
  }

  private async handleMessage(msg: any): Promise<void> {
    try {
      const sc = msg?.serverContent;
      const tIn = sc?.inputTranscription?.text ?? msg?.inputTranscription?.text;
      const tOut = sc?.outputTranscription?.text ?? msg?.outputTranscription?.text;

      if (tIn) {
        this.userTurn += tIn;
        this.cb.onUserTranscript?.(tIn, false);
        const guess = extractName(this.userTurn);
        if (guess) this.cb.onName?.(guess);
      }
      if (tOut) this.cb.onModelTranscript?.(tOut, false);

      const parts = sc?.modelTurn?.parts;
      if (Array.isArray(parts)) {
        for (const part of parts) {
          if (part?.inlineData?.data) {
            this.audio.playPcm(base64ToArrayBuffer(part.inlineData.data), 24000);
            this.cb.onState?.("speaking");
          }
        }
      }
      if (sc?.interrupted) {
        // User barged in — cut Bunny off immediately
        this.audio.stopPlayback();
      }
      if (sc?.turnComplete || sc?.interrupted) {
        this.userTurn = "";
        this.cb.onTurnComplete?.();
        this.cb.onState?.("listening");
      }

      const calls = msg?.toolCall?.functionCalls;
      if (calls?.length) {
        const responses: any[] = [];
        for (const fc of calls) {
          let result: any = { ok: true };
          try {
            if (this.cb.onToolCall) result = await this.cb.onToolCall(fc.name, fc.args || {});
          } catch (e: any) {
            result = { ok: false, error: String(e?.message || e) };
          }
          responses.push({ id: fc.id, name: fc.name, response: result });
        }
        try {
          this.session?.sendToolResponse({ functionResponses: responses });
        } catch {}
      }
    } catch (e) {
      console.warn("live onmessage error", e);
    }
  }

  /** Typed message from the text box, answered in the same voice session. */
  sendText(text: string): boolean {
    if (!this.session || this.closed) return false;
    try {
      this.session.sendClientContent({ turns: [{ role: "user", parts: [{ text }] }], turnComplete: true });
      return true;
    } catch {
      return false;
    }
  }

  private teardown() {
    this.closed = true;
    this.audio.stopMic();
    this.audio.stopPlayback();
  }

  async disconnect(): Promise<void> {
    const s = this.session;
    this.session = null;
    this.teardown();
    try {
      await s?.close?.();
    } catch {}
    this.cb.onState?.("disconnected");
  }
}

function bytesToB64(u8: Uint8Array): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < u8.length; i += chunk) {
    bin += String.fromCharCode.apply(null, Array.from(u8.subarray(i, i + chunk)));
  }
  return btoa(bin);
}
