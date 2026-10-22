import React, { useEffect, useState } from "react";

interface Item {
  title: string;
  source: string;
  ts: string;
}

const FALLBACK_INDIA: Item[] = [
  { title: "Cabinet clears India-first Digital Public Infrastructure push for 2026", source: "PIB", ts: "2h" },
  { title: "RBI keeps repo rate unchanged; signals consumer-friendly festive outlook", source: "RBI Wire", ts: "4h" },
  { title: "ISRO launches next-gen NavIC satellite cluster from Sriharikota", source: "ISRO", ts: "7h" },
  { title: "Mumbai Metro Line-12 Phase-1 opens to public with record ridership", source: "MMRDA", ts: "9h" },
  { title: "Supreme Court frames new data-protection guidelines for minors", source: "LiveLaw", ts: "12h" },
];

const FALLBACK_GLOBAL: Item[] = [
  { title: "Global AI Safety Summit concludes with first-mover transparency pact", source: "Reuters", ts: "1h" },
  { title: "UN climate finance fund crosses USD 400B milestone", source: "UN News", ts: "3h" },
  { title: "Eurozone inflation eases to 2.1%, lowest in three years", source: "ECB", ts: "5h" },
  { title: "Japan unveils next-gen maglev freight corridor", source: "NHK", ts: "8h" },
  { title: "WHO declares progress on malaria vaccine rollout across Africa", source: "WHO", ts: "11h" },
];

function timeAgo(date: string | undefined): string {
  const t = date ? Date.parse(date) : NaN; // RFC 822, e.g. "Fri, 23 Oct 2026 02:10:00 GMT"
  if (Number.isNaN(t)) return "now";
  const mins = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (mins < 60) return `${mins}m`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)}h`;
  return `${Math.round(mins / 1440)}d`;
}

export default function CurrentAffairs() {
  const [tab, setTab] = useState<"local" | "global">("local");
  const [items, setItems] = useState<Item[]>(FALLBACK_INDIA);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    // Google News RSS through our own origin (/news-rss → news.google.com/rss, see
    // vite.config.ts and vercel.json); static headlines if it's unavailable.
    const query = tab === "local" ? "hl=en-IN&gl=IN&ceid=IN:en" : "hl=en-US&gl=US&ceid=US:en";
    fetch(`/news-rss?${query}`)
      .then((r) => (r.ok ? r.text() : ""))
      .then((xml) => {
        if (cancelled) return;
        const doc = new DOMParser().parseFromString(xml, "text/xml");
        const list: Item[] = Array.from(doc.querySelectorAll("item"))
          .slice(0, 6)
          .map((it) => {
            const title = it.querySelector("title")?.textContent?.trim() || "";
            const source = it.querySelector("source")?.textContent?.trim();
            // Google News titles end with " - Source"
            const cut = source ? title.lastIndexOf(` - ${source}`) : -1;
            return {
              title: cut > 0 ? title.slice(0, cut) : title,
              source: source || (tab === "local" ? "India" : "World"),
              ts: timeAgo(it.querySelector("pubDate")?.textContent || undefined),
            };
          })
          .filter((x) => x.title.length > 8);
        setItems(list.length ? list : tab === "local" ? FALLBACK_INDIA : FALLBACK_GLOBAL);
      })
      .catch(() => {
        if (!cancelled) setItems(tab === "local" ? FALLBACK_INDIA : FALLBACK_GLOBAL);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [tab]);

  return (
    <div className="glass-strong neon-border rounded-2xl p-4 flex flex-col h-full overflow-hidden">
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