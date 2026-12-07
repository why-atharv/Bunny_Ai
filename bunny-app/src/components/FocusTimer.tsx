import React, { useEffect, useState } from "react";
import Card from "./Card";
import { focus, pauseFocus, resumeFocus, startFocus, stopFocus } from "../lib/life";
import { ensureNotifyPermission } from "../lib/notify";
import { useApp } from "../lib/state";

const PRESETS = [
  { focus: 15, brk: 3, label: "15 / 3" },
  { focus: 25, brk: 5, label: "25 / 5" },
  { focus: 50, brk: 10, label: "50 / 10" },
];

export default function FocusTimer() {
  const f = focus.use();
  const { setToast, theme } = useApp();
  const [, tick] = useState(0);

  useEffect(() => {
    if (f.phase === "idle" || f.paused) return;
    const id = setInterval(() => tick((n) => n + 1), 500);
    return () => clearInterval(id);
  }, [f.phase, f.paused]);

  const totalMs = (f.phase === "break" ? f.breakMin : f.focusMin) * 60_000;
  const leftMs = f.phase === "idle" ? f.focusMin * 60_000 : f.paused ? f.remainingMs : Math.max(0, f.endsAt - Date.now());
  const progress = f.phase === "idle" ? 0 : 1 - leftMs / totalMs;
  const mm = Math.floor(leftMs / 60_000);
  const ss = Math.floor((leftMs % 60_000) / 1000);
  const R = 52;
  const C = 2 * Math.PI * R;

  const start = async (fm?: number, bm?: number) => {
    startFocus(fm, bm);
    if (!(await ensureNotifyPermission())) setToast("Turn on notifications so Bunny can tell you when time's up 🔔");
  };

  return (
    <Card icon="🎯" title="Focus Mode" subtitle={`${f.day === new Date().toDateString() ? f.sessionsToday : 0} sessions today`}>
      <div className="flex items-center gap-4">
        <div className="relative w-32 h-32 shrink-0">
          <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90" aria-hidden>
            <circle cx="60" cy="60" r={R} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="8" />
            <circle
              cx="60"
              cy="60"
              r={R}
              fill="none"
              stroke={f.phase === "break" ? "#34d399" : theme.palette.primary}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - progress)}
              style={{ transition: "stroke-dashoffset 0.5s linear" }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center" role="timer" aria-live="off">
            <div className="font-display text-2xl tabular-nums">
              {String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}
            </div>
            <div className="text-[10px] uppercase tracking-widest text-white/50">
              {f.phase === "idle" ? "ready" : f.paused ? "paused" : f.phase === "break" ? "break ☕" : "focus"}
            </div>
          </div>
        </div>
        <div className="flex-1 space-y-2 min-w-0">
          {f.phase === "idle" ? (
            <>
              <div className="grid grid-cols-3 gap-1.5">
                {PRESETS.map((p) => (
                  <button key={p.label} onClick={() => start(p.focus, p.brk)} className={`btn text-[11px] px-1 py-2 ${f.focusMin === p.focus ? "btn-primary" : "btn-ghost"}`}>
                    {p.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-white/50 leading-snug">Pick a session. Bunny pings you for a break, then back to work. Phone away! 📵</p>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-1.5">
              <button onClick={() => (f.paused ? resumeFocus() : pauseFocus())} className="btn btn-primary text-xs py-2">
                {f.paused ? "Resume" : "Pause"}
              </button>
              <button onClick={stopFocus} className="btn btn-ghost text-xs py-2">
                Stop
              </button>
            </div>
          )}
          <p className="text-[11px] text-white/40">Tip: say "Bunny, start a 25 minute focus session".</p>
        </div>
      </div>
    </Card>
  );
}
