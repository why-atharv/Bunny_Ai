import React, { useCallback, useEffect, useRef, useState } from "react";
import type { Content } from "@google/genai";
import BunnyAvatar, { type AudioLevels } from "./BunnyAvatar";
import { useApp } from "../lib/state";
import { AudioStreamer } from "../lib/audio";
import { LiveSession } from "../lib/liveSession";
import { TTSSession } from "../lib/tts";
import { createSession, saveMessage } from "../lib/supabase";
import { dedupTranscript } from "../lib/utils";
import { buildSystemPrompt } from "../lib/api";
import { chatWithTools, friendlyError, speak } from "../lib/ai";
import { runTool, TOOL_DECLS } from "../lib/tools";
import type { ConnState } from "../types";

/**
 * Assistant View — voice-first.
 *   live : Gemini Live API, real-time audio-in / audio-out
 *   tts  : browser SpeechRecognition -> Gemini text -> Gemini TTS
 */

export default function AssistantView() {
  const {
    voiceMode,
    sassiness,
    connState,
    setConnState,
    setToneFromText,
    sessionId,
    setSessionId,
    setToast,
    activeKey,
    theme,
    outfit,
    userName,
    setUserName,
    language,
    saveHistory,
    quietMode,
    setQuietMode,
  } = useApp();

  const audioRef = useRef<AudioStreamer | null>(null);
  const liveRef = useRef<LiveSession | null>(null);
  const ttsRef = useRef<TTSSession | null>(null);

  // Callbacks fire long after start() ran — read live values through refs.
  const sessionIdRef = useRef(sessionId);
  sessionIdRef.current = sessionId;
  const userNameRef = useRef(userName);
  userNameRef.current = userName;

  const userBuf = useRef("");
  const assistantBuf = useRef("");
  const userSaved = useRef(false);

  const [interimUser, setInterimUser] = useState("");
  const [interimAssistant, setInterimAssistant] = useState("");
  const [playing, setPlaying] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [captions, setCaptions] = useState<Caption[]>([]);
  const [showCaptions, setShowCaptions] = useState(false);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const chatHistory = useRef<Content[]>([]);
  const chatRun = useRef(0); // bumps to cancel an in-flight typed reply
  const captionsEnd = useRef<HTMLDivElement>(null);

  const addCaption = (role: Caption["role"], text: string) => {
    const t = text.trim();
    if (!t) return;
    setCaptions((c) => [...c, { id: Date.now() + Math.random(), role, text: t }].slice(-60));
  };
  useEffect(() => {
    captionsEnd.current?.scrollIntoView({ block: "end" });
  }, [captions, showCaptions]);

  useEffect(() => {
    if (sessionIdRef.current || !saveHistory) return;
    let cancelled = false;
    createSession(`Bunny · ${new Date().toLocaleString()}`).then((s) => {
      if (!cancelled && s) setSessionId(s.id);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Track real playback so "speaking" lasts exactly as long as her voice does.
  useEffect(() => {
    const id = setInterval(() => {
      const p = !!audioRef.current?.isPlaying();
      setPlaying((prev) => (prev === p ? prev : p));
    }, 120);
    return () => clearInterval(id);
  }, []);

  const getLevels = useCallback(
    (): AudioLevels => ({
      speak: audioRef.current?.getOutputLevel() ?? 0,
      mic: audioRef.current?.getMicLevel() ?? 0,
    }),
    []
  );

  const saveHistoryRef = useRef(saveHistory);
  saveHistoryRef.current = saveHistory;
  const save = (role: "user" | "assistant", text: string) => {
    const sid = sessionIdRef.current;
    if (!saveHistoryRef.current) return;
    if (sid && text.trim()) saveMessage(sid, role, text.trim()).catch(() => {});
  };

  const handleNameSpotted = (guess: string) => {
    const clean = guess.trim();
    if (!clean || clean.length > 30 || userNameRef.current) return;
    userNameRef.current = clean;
    setUserName(clean);
    setToast(`Bunny will remember you as ${clean} 💖`);
  };

  const flushUser = () => {
    if (!userSaved.current && userBuf.current.trim()) {
      save("user", userBuf.current);
      userSaved.current = true;
    }
  };

  const onToolCall = (name: string, args: any) => runTool(name, args, { apiKey: activeKey(), language, toast: setToast });

  const start = async () => {
    const key = activeKey();
    if (!key) {
      setToast("Add a Gemini API key in Settings first.");
      return;
    }
    audioRef.current?.stop(); // a server-side close leaves the old one around
    const audio = (audioRef.current = new AudioStreamer());
    audio.prime(); // inside the click gesture, so playback isn't autoplay-blocked
    userBuf.current = "";
    assistantBuf.current = "";
    setInterimUser("");
    setInterimAssistant("");

    try {
      if (voiceMode === "live") {
        const session = new LiveSession(key, audio, {
          onState: (s) => {
            if (liveRef.current !== session) return;
            setConnState(s === "disconnected" ? "idle" : s);
          },
          onUserTranscript: (t) => {
            if (!userBuf.current) {
              userSaved.current = false;
              setInterimAssistant("");
            }
            userBuf.current = dedupTranscript(userBuf.current, t);
            setInterimUser(userBuf.current.trim());
          },
          onModelTranscript: (t) => {
            flushUser();
            assistantBuf.current = dedupTranscript(assistantBuf.current, t);
            setInterimAssistant(assistantBuf.current.trim());
          },
          onTurnComplete: () => {
            flushUser();
            addCaption("user", userBuf.current);
            const text = assistantBuf.current.trim();
            addCaption("bunny", text);
            if (text) {
              save("assistant", text);
              setToneFromText(text);
            }
            assistantBuf.current = "";
            userBuf.current = "";
            setInterimUser("");
          },
          onToolCall,
          onName: handleNameSpotted,
          onError: (e) => setToast(e),
        });
        liveRef.current = session;
        await session.connect(sassiness, userName, language);
      } else {
        const tts = new TTSSession({
          apiKey: key,
          audio,
          sassiness,
          language,
          userName,
          runTool: onToolCall,
          onUserText: (txt) => {
            save("user", txt);
            addCaption("user", txt);
            setInterimUser(txt);
          },
          onAssistantText: (txt) => {
            save("assistant", txt);
            addCaption("bunny", txt);
            setToneFromText(txt);
            setInterimAssistant(txt);
          },
          onState: (s) => {
            if (ttsRef.current === tts) setConnState(s);
          },
          onName: handleNameSpotted,
        });
        ttsRef.current = tts;
        tts.start();
        setConnState(tts.isActive() ? "listening" : "idle");
      }
    } catch (e: any) {
      setToast(e?.message || "Failed to start");
      stop();
    }
  };

  const stop = () => {
    chatRun.current++;
    setThinking(false);
    const live = liveRef.current;
    const tts = ttsRef.current;
    const audio = audioRef.current;
    liveRef.current = null;
    ttsRef.current = null;
    audioRef.current = null;
    live?.disconnect().catch(() => {});
    tts?.stop();
    audio?.stop();
    setPlaying(false);
    setConnState("idle");
  };

  // Release mic + audio contexts when leaving the view
  useEffect(() => {
    return () => {
      liveRef.current?.disconnect().catch(() => {});
      ttsRef.current?.stop();
      audioRef.current?.stop();
      setConnState("idle");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onMicClick = () => {
    if (connState === "idle" || connState === "disconnected") start();
    else stop();
  };

  /** Typed message: goes into the live voice session if one is running, otherwise a text chat. */
  const sendTyped = async () => {
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    setInterimAssistant("");
    if (liveRef.current && (connState === "listening" || connState === "speaking")) {
      if (liveRef.current.sendText(text)) {
        addCaption("user", text);
        setInterimUser(text);
        save("user", text);
        return;
      }
    }
    if (ttsRef.current?.isActive()) {
      await ttsRef.current.ask(text); // TTS mode adds its own captions
      return;
    }
    const key = activeKey();
    if (!key) {
      setToast("Add a Gemini API key in Settings first.");
      return;
    }
    addCaption("user", text);
    setInterimUser(text);
    save("user", text);
    // Create/unlock audio now, while we're still inside the tap that sent the message
    const audio = quietMode ? null : (audioRef.current ??= new AudioStreamer());
    audio?.prime();
    const run = ++chatRun.current;
    setThinking(true);
    chatHistory.current = [...chatHistory.current, { role: "user", parts: [{ text }] }].slice(-16);
    try {
      const reply =
        (await chatWithTools(key, chatHistory.current, {
          system: buildSystemPrompt(sassiness, userName, language),
          decls: TOOL_DECLS,
          run: onToolCall,
        })) || "Hmm, I didn't catch that, Sir. Can you say it another way?";
      if (run !== chatRun.current) return;
      chatHistory.current = [...chatHistory.current, { role: "model" as const, parts: [{ text: reply }] }].slice(-16);
      setThinking(false);
      setInterimAssistant(reply);
      addCaption("bunny", reply);
      save("assistant", reply);
      setToneFromText(reply);
      if (audio) await speak(key, reply, audio, () => run !== chatRun.current);
    } catch (e) {
      if (run === chatRun.current) setInterimAssistant(friendlyError(e));
    } finally {
      if (run === chatRun.current) setThinking(false);
    }
  };

  const isLive = connState === "listening" || connState === "speaking" || connState === "connecting";
  const shownState: ConnState = playing
    ? "speaking"
    : thinking
    ? "listening"
    : !isLive
    ? connState
    : connState === "speaking"
    ? "listening"
    : connState;
  const { primary, secondary } = theme.palette;
  const statusText =
    shownState === "speaking"
      ? "Speaking…"
      : thinking
      ? "Thinking…"
      : connState === "listening"
      ? "Listening…"
      : connState === "connecting"
      ? "Connecting…"
      : "Tap to talk";

  return (
    <div className={`relative min-h-full w-full flex flex-col items-center justify-start gap-3 px-4 pt-2 sm:pt-4 ${typing ? "pb-56" : "pb-36"}`}>
      <div className="w-full max-w-[min(420px,52vh)] sm:max-w-[min(460px,56vh)] mb-10">
        <BunnyAvatar
          state={shownState}
          outfit={outfit}
          accent={theme.palette.accent}
          userName={userName}
          getLevels={getLevels}
        />
      </div>

      {showCaptions ? (
        /* Captions: the whole conversation as text (quiet places, hard of hearing) */
        <div className="w-full max-w-xl mx-auto glass-strong rounded-2xl p-3 max-h-[38vh] overflow-y-auto scrollbar-thin space-y-2" aria-live="polite">
          {captions.length === 0 && <div className="text-white/50 text-xs text-center py-4">Captions will appear here as you and Bunny talk.</div>}
          {captions.map((c) => (
            <div key={c.id} className={`text-sm leading-relaxed ${c.role === "user" ? "text-right text-white/80" : ""}`}>
              <span className="text-[10px] uppercase tracking-widest mr-2" style={{ color: c.role === "user" ? secondary : primary }}>
                {c.role === "user" ? userName || "You" : "Bunny"}
              </span>
              {c.text}
            </div>
          ))}
          {thinking && <div className="text-xs text-white/50 animate-pulse">Bunny is thinking…</div>}
          <div ref={captionsEnd} />
        </div>
      ) : (
        /* Transcript strip */
        <div className="w-full max-w-xl mx-auto space-y-2 text-center px-1" aria-live="polite">
          {interimAssistant && (
            <div className="glass-strong rounded-2xl px-4 py-2.5 text-sm leading-relaxed bubble-in">
              <span className="text-[10px] uppercase tracking-widest mr-2" style={{ color: primary }}>
                Bunny
              </span>
              {interimAssistant}
            </div>
          )}
          {interimUser && (
            <div className="glass rounded-2xl px-4 py-2 text-xs leading-relaxed text-white/85 bubble-in">
              <span className="text-[10px] uppercase tracking-widest mr-2" style={{ color: secondary }}>
                {userName || "You"}
              </span>
              {interimUser}
            </div>
          )}
          {thinking && (
            <div className="text-sm animate-pulse" style={{ color: primary }}>
              Bunny is thinking…
            </div>
          )}
          {!interimAssistant && !interimUser && !thinking && connState === "idle" && (
            <div className="text-white/60 text-sm">
              Tap the mic, Sir, or type to me ⌨️ {voiceMode === "live" ? "🐰✨" : "🎧"}
              <div className="text-[11px] text-white/35 mt-1">psst… you can boop her 💕</div>
            </div>
          )}
          {connState === "connecting" && (
            <div className="text-sm animate-pulse" style={{ color: primary }}>
              Bunny is waking up…
            </div>
          )}
        </div>
      )}

      {/* Bottom controls */}
      <div className="fixed inset-x-0 bottom-0 flex flex-col items-center gap-2 z-30 px-3 pointer-events-none safe-bottom">
        {typing && (
          <form
            className="pointer-events-auto w-full max-w-xl glass-strong neon-border rounded-2xl p-1.5 flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              sendTyped();
            }}
          >
            <input
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={isLive ? "Type to Bunny (she'll answer out loud)…" : quietMode ? "Type to Bunny (text replies)…" : "Type to Bunny…"}
              aria-label="Message Bunny"
              enterKeyHint="send"
              className="bare flex-1 min-w-0 text-sm px-3"
            />
            <button type="submit" disabled={!draft.trim()} className="btn btn-primary px-4 py-2 text-sm disabled:opacity-40" aria-label="Send">
              Send
            </button>
          </form>
        )}
        <div className="pointer-events-auto glass-strong neon-border rounded-full px-3 sm:px-5 py-2.5 sm:py-3 flex items-center gap-2.5 sm:gap-4 shadow-glow max-w-full">
          <button
            onClick={onMicClick}
            className={`relative w-14 h-14 sm:w-16 sm:h-16 shrink-0 rounded-full flex items-center justify-center text-2xl transition-all active:scale-95 ${
              isLive ? "shadow-glow" : "bg-white/10 hover:bg-white/20 border border-white/15"
            }`}
            style={isLive ? { background: `linear-gradient(135deg, ${primary}, ${secondary})` } : undefined}
            aria-label={isLive ? "Stop" : "Start talking to Bunny"}
          >
            {isLive && (
              <span className="absolute inset-0 rounded-full border-2 animate-pulseRing" style={{ borderColor: primary }} />
            )}
            {shownState === "speaking" ? "🔊" : connState === "listening" ? "🎙️" : connState === "connecting" ? "⏳" : "🎤"}
          </button>
          <div className="flex flex-col text-xs leading-tight min-w-0 w-[74px] sm:w-auto">
            <span className="uppercase tracking-widest text-white/50 truncate text-[10px] sm:text-xs">
              {voiceMode === "live" ? "LIVE" : "TTS"} · {sassiness}
            </span>
            <span className="font-display text-sm whitespace-nowrap">{statusText}</span>
          </div>
          <RoundToggle on={typing} onClick={() => setTyping((v) => !v)} label="Type a message" icon="⌨️" />
          <RoundToggle on={showCaptions} onClick={() => setShowCaptions((v) => !v)} label="Captions" icon="CC" />
          <RoundToggle
            on={quietMode}
            onClick={() => {
              setQuietMode(!quietMode);
              setToast(!quietMode ? "Quiet mode: typed replies stay silent 🤫" : "Bunny will read typed replies aloud 🔊");
            }}
            label="Quiet mode"
            icon={quietMode ? "🔇" : "🔈"}
          />
          <div className="hidden xs:flex">
            <LevelBars getLevels={getLevels} color={primary} active={isLive} />
          </div>
        </div>
      </div>
    </div>
  );
}

interface Caption {
  id: number;
  role: "user" | "bunny";
  text: string;
}

function RoundToggle({ on, onClick, label, icon }: { on: boolean; onClick: () => void; label: string; icon: string }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      aria-pressed={on}
      title={label}
      className={`w-9 h-9 shrink-0 rounded-full text-sm font-semibold flex items-center justify-center border transition ${
        on ? "bg-white/25 border-white/60 text-white" : "bg-white/5 border-white/15 text-white/70 hover:bg-white/15"
      }`}
    >
      {icon}
    </button>
  );
}

/** Six-bar meter driven straight from the audio analysers (no React re-renders). */
function LevelBars({ getLevels, color, active }: { getLevels: () => AudioLevels; color: string; active: boolean }) {
  const refs = useRef<(HTMLSpanElement | null)[]>([]);
  useEffect(() => {
    let raf = 0;
    const smooth = [0, 0, 0, 0, 0, 0];
    const tick = (now: number) => {
      const { speak, mic } = getLevels();
      const lv = Math.min(1, Math.max(speak, mic) * 1.8);
      refs.current.forEach((el, i) => {
        if (!el) return;
        const idle = active ? 0.18 + 0.12 * Math.sin(now / 260 + i) : 0.15;
        const target = Math.max(idle, lv * (0.55 + 0.45 * Math.abs(Math.sin(now / 90 + i * 1.7))));
        smooth[i] += (target - smooth[i]) * 0.35;
        el.style.transform = `scaleY(${smooth[i].toFixed(3)})`;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [getLevels, active]);

  return (
    <div className="flex items-center gap-0.5 h-7 w-10 sm:w-12 shrink-0" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <span
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          className="w-1 h-full rounded-full origin-center"
          style={{ background: color, transform: "scaleY(0.15)" }}
        />
      ))}
    </div>
  );
}
