import React, { useEffect, useState } from "react";
import { fetchHeadlines, type Headline as Item } from "../lib/news";

export default function CurrentAffairs() {
  const [tab, setTab] = useState<"local" | "global">("local");
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    fetchHeadlines(tab === "local" ? "india" : "world")
      .then((list) => !cancelled && setItems(list))
      .catch(() => {
        if (cancelled) return;
        setItems([]);
        setFailed(true);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [tab, attempt]);

  return (
    <div className="glass-strong neon-border rounded-2xl p-4 flex flex-col h-full w-full overflow-hidden">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-md bg-gradient-to-br from-bunny-pink to-bunny-violet flex items-center justify-center">
            🇮🇳
          </div>
          <div>
            <div className="font-display text-sm tracking-widest text-white/80">CURRENT AFFAIRS</div>
            <div className="text-[10px] uppercase tracking-widest text-white/50">
              {tab === "local" ? "Local Headlines · India First" : "Global News"}
            </div>
          </div>
        </div>
        <div className="flex gap-1">
          <button
            onClick={() => setTab("local")}
            className={`btn text-[10px] px-2 py-1 ${
              tab === "local" ? "btn-primary" : "btn-ghost"
            }`}
          >
            INDIA
          </button>
          <button
            onClick={() => setTab("global")}
            className={`btn text-[10px] px-2 py-1 ${
              tab === "global" ? "btn-primary" : "btn-ghost"
            }`}
          >
            GLOBAL
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 space-y-2">
        {loading && <div className="text-white/40 text-xs">Syncing headlines…</div>}
        {failed && !loading && (
          <div className="text-white/50 text-xs p-3 rounded-xl bg-white/5 border border-white/10">
            Couldn't load headlines right now. Check your internet connection and try again.
            <button onClick={() => setAttempt((n) => n + 1)} className="btn btn-ghost text-[11px] px-3 py-1 mt-2 block">
              ↻ Retry
            </button>
          </div>
        )}
        {items.map((it, i) => (
          <div
            key={i}
            className="p-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition"
          >
            <div className="text-sm leading-snug">{it.title}</div>
            <div className="flex items-center gap-2 mt-1 text-[10px] uppercase tracking-widest text-white/40">
              <span>{it.source}</span>
              <span>·</span>
              <span>{it.ts}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}