export interface Headline {
  title: string;
  source: string;
  ts: string; // "3h" style age
}

export function timeAgo(date: string | undefined, now = Date.now()): string {
  const t = date ? Date.parse(date) : NaN; // RFC 822, e.g. "Fri, 23 Oct 2026 02:10:00 GMT"
  if (Number.isNaN(t)) return "now";
  const mins = Math.max(0, Math.round((now - t) / 60000));
  if (mins < 60) return `${mins}m`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)}h`;
  return `${Math.round(mins / 1440)}d`;
}

/**
 * Google News RSS through our own origin (/news-rss → news.google.com/rss,
 * see vite.config.ts and vercel.json). Throws when the feed is unavailable.
 */
export async function fetchHeadlines(region: "india" | "world", limit = 6): Promise<Headline[]> {
  const query = region === "india" ? "hl=en-IN&gl=IN&ceid=IN:en" : "hl=en-US&gl=US&ceid=US:en";
  // One quiet retry: the feed occasionally drops a request on mobile networks
  let r: Response;
  try {
    r = await fetch(`/news-rss?${query}`);
    if (!r.ok) throw new Error(`news ${r.status}`);
  } catch {
    await new Promise((res) => setTimeout(res, 1200));
    r = await fetch(`/news-rss?${query}`);
  }
  if (!r.ok) throw new Error(`news ${r.status}`);
  const doc = new DOMParser().parseFromString(await r.text(), "text/xml");
  const list = Array.from(doc.querySelectorAll("item"))
    .map((it) => {
      const title = it.querySelector("title")?.textContent?.trim() || "";
      const source = it.querySelector("source")?.textContent?.trim();
      // Google News titles end with " - Source"
      const cut = source ? title.lastIndexOf(` - ${source}`) : -1;
      return {
        title: cut > 0 ? title.slice(0, cut) : title,
        source: source || (region === "india" ? "India" : "World"),
        ts: timeAgo(it.querySelector("pubDate")?.textContent || undefined),
      };
    })
    .filter((x) => x.title.length > 8)
    .slice(0, limit);
  if (!list.length) throw new Error("no headlines");
  return list;
}
