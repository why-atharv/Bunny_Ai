import React, { useEffect, useRef, useState } from "react";
import Card from "./Card";
import { useApp } from "../lib/state";
import { briefingText, fetchWeather, localBriefing, weatherProblem, type Briefing } from "../lib/briefing";
import { fetchHeadlines } from "../lib/news";
import { expenses, focus, rupees, tasks } from "../lib/life";
import { friendlyError, speak } from "../lib/ai";
import { AudioStreamer } from "../lib/audio";

export default function DailyBriefing() {
  const { activeKey, setToast, userName } = useApp();
  // Tasks, spending and focus show instantly; weather and news fill in as they arrive
  tasks.use();
  expenses.use();
  focus.use();
  const [remote, setRemote] = useState<Pick<Briefing, "weather" | "weatherNote" | "headlines">>({ weather: null, headlines: [] });
  const [loading, setLoading] = useState(false);
  const [reading, setReading] = useState(false);
  const audio = useRef<AudioStreamer | null>(null);
  const cancelled = useRef(false);
  const b: Briefing = { ...localBriefing(), ...remote };

  const load = async () => {
    setLoading(true);
    setRemote((r) => ({ ...r, weatherNote: "Checking the weather…" }));
    const [weather, news] = await Promise.allSettled([fetchWeather(), fetchHeadlines("india", 3)]);
    setRemote({
      weather: weather.status === "fulfilled" ? weather.value : null,
      weatherNote: weather.status === "rejected" ? weatherProblem(weather.reason) : undefined,
      headlines: news.status === "fulfilled" ? news.value : [],
    });
    setLoading(false);
  };
  useEffect(() => {
    load();
    return () => {
      cancelled.current = true;
      audio.current?.stop();
    };
  }, []);

  const read = async () => {
    if (!b) return;
    if (reading) {
      cancelled.current = true;
      audio.current?.stopPlayback();
      speechSynthesis?.cancel();
      setReading(false);
      return;
    }
    const text = briefingText(b, `${userName || ""} Sir`.trim());
    cancelled.current = false;
    setReading(true);
    const key = activeKey();
    try {
      if (key) {
        audio.current ??= new AudioStreamer();
        audio.current.prime(); // inside the tap, so phones allow the sound
        await speak(key, text, audio.current, () => cancelled.current);
      } else if ("speechSynthesis" in window) {
        // No key: fall back to the phone's built-in voice
        await new Promise<void>((res) => {
          const u = new SpeechSynthesisUtterance(text);
          u.lang = "en-IN";
          u.onend = u.onerror = () => res();
          speechSynthesis.speak(u);
        });
      }
    } catch (e) {
      setToast(friendlyError(e));
    } finally {
      setReading(false);
    }
  };

  return (
    <Card
      icon="☀️"
      title="Daily Briefing"
      subtitle={b ? b.date : "Your day at a glance"}
      right={
        <>
          <button onClick={load} className="btn btn-ghost text-[10px] px-2 py-1" aria-label="Refresh briefing" disabled={loading}>
            ↻
          </button>
          <button onClick={read} className="btn btn-primary text-[10px] px-2 py-1" disabled={!b}>
            {reading ? "■ Stop" : "🔊 Read"}
          </button>
        </>
      }
    >
      {!b ? (
        <div className="text-white/50 text-xs">Getting your day ready…</div>
      ) : (
        <div className="space-y-3 text-sm">
          <div className="text-base font-display">{b.greeting}, {userName ? `${userName} Sir` : "Sir"}!</div>
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Weather" value={b.weather ? `${b.weather.tempNow}°C` : "—"} note={b.weather ? `${b.weather.summary} · ${b.weather.min}–${b.weather.max}°${b.weather.rainChance >= 40 ? ` · ${b.weather.rainChance}% rain ☔` : ""}` : b.weatherNote} />
            <Stat label="Due today" value={String(b.dueToday.length)} note={b.overdue ? `${b.overdue} overdue` : `${b.openTasks} open tasks`} warn={b.overdue > 0} />
            <Stat label="Spent today" value={rupees(b.spentToday)} note={`${rupees(b.spentMonth)} this month`} />
            <Stat label="Focus" value={String(b.focusSessions)} note="sessions today" />
          </div>
          {b.dueToday.length > 0 && (
            <ul className="space-y-1">
              {b.dueToday.slice(0, 4).map((t, i) => (
                <li key={i} className="text-xs flex justify-between gap-2 p-2 rounded-lg bg-white/5 border border-white/10">
                  <span className="truncate">{t.text}</span>
                  <span className="text-white/50 shrink-0">{t.when}</span>
                </li>
              ))}
            </ul>
          )}
          {b.headlines.length > 0 && (
            <div>
              <div className="text-[10px] uppercase tracking-widest text-white/50 mb-1">Top news</div>
              <ul className="space-y-1">
                {b.headlines.map((h, i) => (
                  <li key={i} className="text-xs text-white/80 leading-snug">
                    • {h.title} <span className="text-white/40">· {h.source}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function Stat({ label, value, note, warn }: { label: string; value: string; note?: string; warn?: boolean }) {
  return (
    <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 min-w-0">
      <div className="text-[10px] uppercase tracking-widest text-white/50">{label}</div>
      <div className="font-display text-lg leading-tight">{value}</div>
      {note && <div className={`text-[10px] leading-tight truncate ${warn ? "text-rose-300" : "text-white/50"}`}>{note}</div>}
    </div>
  );
}
