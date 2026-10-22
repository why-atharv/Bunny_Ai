// Generic helpers used across the app.

export function uid(): string {
  return (
    Date.now().toString(36) +
    Math.random().toString(36).slice(2, 10)
  );
}

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function clamp(n: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, n));
}

/**
 * Detect the emotional tone of an AI reply so the background gradient
 * can shift accordingly. Uses a tiny lexicon - cheap and deterministic.
 */
export function detectTone(text: string): import("./../types").Tone {
  const t = text.toLowerCase();
  const playful = ["haha", "lol", "😄", "😉", "fun", "kidding", "tease", "silly", "cute"];
  const sassy = ["obviously", "duh", "please", "seriously?", "excuse me", "darling", "honestly"];
  const warm = ["love", "sweet", "sweetie", "care", "happy", "glad", "welcome", "💖", "🥰"];
  const calm = ["sure", "okay", "alright", "of course", "no worries", "calm", "breathe"];
  if (playful.some((w) => t.includes(w))) return "playful";
  if (sassy.some((w) => t.includes(w))) return "sassy";
  if (warm.some((w) => t.includes(w))) return "warm";
  if (calm.some((w) => t.includes(w))) return "calm";
  return "calm";
}

export function formatTime(d: Date): string {
  let h = d.getHours();
  const m = d.getMinutes();
  const s = d.getSeconds();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  const hh = String(h).padStart(2, "0");
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return `${hh}:${mm}:${ss} ${ampm}`;
}

export function formatDate(d: Date): string {
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${days[d.getDay()]}, ${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

/**
 * Merge a streamed transcript chunk into the running text. Live API chunks
 * are deltas that carry their own spacing, so they're concatenated as-is;
 * a chunk that repeats the tail of the text (re-sent overlap) is trimmed.
 */
export function dedupTranscript(prev: string, next: string): string {
  if (!prev) return next;
  if (!next) return prev;
  const max = Math.min(prev.length, next.length, 200);
  for (let i = max; i >= 10; i--) {
    if (prev.slice(-i) === next.slice(0, i)) return prev + next.slice(i);
  }
  return (prev + next).replace(/\s{2,}/g, " ");
}

const NOT_NAMES = new Set(
  ("bunny hey hi hello ok okay good fine great what who where when why how the a an you your doing here back " +
    "sorry just so very really not gonna going tired bored hungry sad happy busy ready sure alright cool done home " +
    "listening trying looking working talking feeling thinking from in on at with also still well better glad excited " +
    "nothing asking telling saying sleepy angry confused lost free new late early single").split(" ")
);

/**
 * Guess the user's name from what they said ("my name is X", "call me X",
 * "I'm X"). Deliberately conservative: false positives rename the user.
 */
export function extractName(text: string): string | null {
  const t = text.trim();
  if (!t || t.length > 80) return null;
  const strong = t.match(/\b(?:my name(?:'s| is)|call me|you can call me)\s+([a-zÀ-ɏ'-]{2,20}(?:\s+[a-zÀ-ɏ'-]{2,20})?)/i);
  const weak = !strong && t.split(/\s+/).length <= 4 ? t.match(/^(?:hi|hey|hello)?[,\s]*(?:i'm|i am|this is)\s+([a-zÀ-ɏ'-]{2,20})[.!]?$/i) : null;
  const m = strong || weak;
  if (!m) return null;
  const words = m[1]
    .split(/\s+/)
    .filter((w) => w && !/^(sir|ma'am|bro|and|but)$/i.test(w));
  if (!words.length || NOT_NAMES.has(words[0].toLowerCase())) return null;
  return words
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}
