import React, { useCallback, useEffect, useRef, useState } from "react";
import BunnyAvatar, { type AudioLevels } from "./BunnyAvatar";
import { useApp } from "../lib/state";
import { AudioStreamer } from "../lib/audio";
import { LiveSession } from "../lib/liveSession";
import { TTSSession } from "../lib/tts";
import { createSession, saveMessage } from "../lib/supabase";
import { dedupTranscript } from "../lib/utils";
import type { ConnState } from "../types";

/**
 * Assistant View — voice-first.
 *   live : Gemini Live API, real-time audio-in / audio-out
 *   tts  : browser SpeechRecognition -> Gemini text -> Gemini TTS
 */

const openedWindows = new Map<string, Window>();

/** Open a tab we can close later. `noopener` would make window.open return null. */
function openTab(key: string, url: string): boolean {
  const win = window.open(url, "_blank");
  if (!win) return false;
  try {
    win.opener = null;
  } catch {}
  openedWindows.set(key, win);
  return true;
}

const POPUP_BLOCKED = {
  ok: false,
  error: "The browser blocked the popup. Ask the user to allow popups for this site, then try again.",
};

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

  useEffect(() => {
    if (sessionIdRef.current) return;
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

  const save = (role: "user" | "assistant", text: string) => {
    const sid = sessionIdRef.current;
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

  const onToolCall = async (name: string, args: any) => {
    try {
      if (name === "openWebsite") {
        let url: string = String(args?.url || "").trim();
        if (!url) return { ok: false, error: "missing url" };
        if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
        let host = url;
        try {
          host = new URL(url).hostname.replace(/^www\./, "");
        } catch {}
        if (!openTab(host.toLowerCase(), url)) {
          setToast("Allow popups so Bunny can open tabs 🪟");
          return POPUP_BLOCKED;
        }
        return { ok: true, opened: url };
      }
      if (name === "closeTab") {
        const target = String(args?.targetName || "").toLowerCase().trim();
        let closed = 0;
        for (const [k, win] of openedWindows.entries()) {
          if (win.closed) {
            openedWindows.delete(k);
            continue;
          }
          if (!target || k.includes(target) || target.includes(k.split(".")[0])) {
            win.close();
            openedWindows.delete(k);
            closed++;
          }
        }
        return closed ? { ok: true, closed } : { ok: false, error: "No matching tab that Bunny opened." };
      }
      if (name === "playYouTubeVideo") {
        const q: string = String(args?.searchQuery || "").trim();
        if (!q) return { ok: false, error: "empty query" };
        if (!openTab("youtube", `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`)) {
          setToast("Allow popups so Bunny can open tabs 🪟");
          return POPUP_BLOCKED;
        }
        return { ok: true, note: `Opened YouTube results for "${q}".` };
      }
      if (name === "searchWeb") {
        const q: string = String(args?.query || "").trim();
        if (!q) return { ok: false, error: "empty query" };
        if (!openTab(`google:${q.slice(0, 20).toLowerCase()}`, `https://www.google.com/search?q=${encodeURIComponent(q)}`)) {
          setToast("Allow popups so Bunny can open tabs 🪟");
          return POPUP_BLOCKED;
        }
        return {
          ok: true,
          note:
            "Opened a Google results tab for the user. You did not receive the page contents: answer only from what you confidently know and point the user to the tab for details.",
        };
      }
      return { ok: false, error: "unknown tool" };
    } catch (e: any) {
      return { ok: false, error: String(e?.message || e) };
    }
  };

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
            const text = assistantBuf.current.trim();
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
        await session.connect(sassiness, userName);
      } else {
        const tts = new TTSSession({
          apiKey: key,
          audio,
          sassiness,
          voice: "Kore",
          userName,
          onAssistantText: (txt) => {
            save("assistant", txt);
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

  const isLive = connState === "listening" || connState === "speaking" || connState === "connecting";
  const shownState: ConnState = !isLive ? connState : playing ? "speaking" : connState === "speaking" ? "listening" : connState;
  const { primary, secondary } = theme.palette;

  return (
    <div className="relative min-h-full w-full flex flex-col items-center justify-start gap-3 px-4 pb-36 pt-2 sm:pt-4">
      <div className="w-full max-w-[min(420px,52vh)] sm:max-w-[min(460px,56vh)] mb-10">
        <BunnyAvatar
          state={shownState}
          outfit={outfit}
          accent={theme.palette.accent}
          userName={userName}
          getLevels={getLevels}
        />
      </div>

      {/* Transcript strip */}
      <div className="w-full max-w-xl mx-auto space-y-2 text-center px-1">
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
        {!interimAssistant && !interimUser && connState === "idle" && (
          <div className="text-white/60 text-sm">
            Tap the mic — Bunny's all ears {voiceMode === "live" ? "🐰✨" : "🎧"}
            <div className="text-[11px] text-white/35 mt-1">psst… you can boop her 💕</div>
          </div>
        )}
        {connState === "connecting" && (
          <div className="text-sm animate-pulse" style={{ color: primary }}>
            Bunny is waking up…
          </div>
        )}
      </div>

      {/* Bottom controls */}
      <div className="fixed inset-x-0 bottom-4 sm:bottom-6 flex justify-center z-30 px-4 pointer-events-none">
        <div className="pointer-events-auto glass-strong neon-border rounded-full px-4 sm:px-5 py-3 flex items-center gap-3 sm:gap-4 shadow-glow max-w-full">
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
          <div className="flex flex-col text-xs leading-tight min-w-0">
            <span className="uppercase tracking-widest text-white/50 truncate">
              {voiceMode === "live" ? "LIVE" : "TTS"} · {sassiness}
            </span>
            <span className="font-display text-sm whitespace-nowrap">
              {shownState === "speaking"
                ? "Speaking…"
                : connState === "listening"
                ? "Listening…"
                : connState === "connecting"
                ? "Connecting…"
                : "Tap to talk"}
            </span>
          </div>
          <LevelBars getLevels={getLevels} color={primary} active={isLive} />
        </div>
      </div>
    </div>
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
