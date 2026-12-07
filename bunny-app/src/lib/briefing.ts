import { fetchHeadlines, type Headline } from "./news";
import { focus, formatDue, rupees, sameDay, spendingSummary, tasks } from "./life";

export interface Weather {
  place?: string;
  tempNow: number;
  max: number;
  min: number;
  rainChance: number;
  summary: string;
}

export interface Briefing {
  greeting: string;
  date: string;
  weather: Weather | null;
  weatherNote?: string;
  headlines: Headline[];
  dueToday: { text: string; when: string }[];
  overdue: number;
  openTasks: number;
  spentToday: number;
  spentMonth: number;
  focusSessions: number;
}

// WMO weather codes used by Open-Meteo
const WMO: [number[], string][] = [
  [[0], "clear sky"],
  [[1, 2], "partly cloudy"],
  [[3], "overcast"],
  [[45, 48], "foggy"],
  [[51, 53, 55, 56, 57], "drizzle"],
  [[61, 63, 65, 66, 67, 80, 81, 82], "rain"],
  [[71, 73, 75, 77, 85, 86], "snow"],
  [[95, 96, 99], "thunderstorms"],
];
const describe = (code: number) => WMO.find(([c]) => c.includes(code))?.[1] ?? "mixed weather";

const GEO_KEY = "bunny.geo.v1";

function position(): Promise<{ lat: number; lon: number }> {
  try {
    const saved = JSON.parse(localStorage.getItem(GEO_KEY) || "null");
    if (saved && Date.now() - saved.at < 6 * 3600_000) return Promise.resolve(saved);
  } catch {}
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error("no geolocation"));
    navigator.geolocation.getCurrentPosition(
      (p) => {
        // ~1 km precision is plenty for weather and keeps the exact location private
        const v = { lat: +p.coords.latitude.toFixed(2), lon: +p.coords.longitude.toFixed(2), at: Date.now() };
        try {
          localStorage.setItem(GEO_KEY, JSON.stringify(v));
        } catch {}
        res(v);
      },
      (e) => rej(e),
      { timeout: 10_000, maximumAge: 3600_000, enableHighAccuracy: false }
    );
  });
}

export async function fetchWeather(): Promise<Weather> {
  const { lat, lon } = await position();
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=1`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`weather ${r.status}`);
  const j = await r.json();
  return {
    tempNow: Math.round(j.current.temperature_2m),
    max: Math.round(j.daily.temperature_2m_max[0]),
    min: Math.round(j.daily.temperature_2m_min[0]),
    rainChance: Math.round(j.daily.precipitation_probability_max?.[0] ?? 0),
    summary: describe(j.current.weather_code),
  };
}

/** The parts that are on this device: instant, no network. */
export function localBriefing(): Briefing {
  const now = new Date();
  const h = now.getHours();
  const all = tasks.get().filter((t) => !t.done);
  const f = focus.get();
  return {
    greeting: h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening",
    date: now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }),
    weather: null,
    headlines: [],
    dueToday: all
      .filter((t) => t.dueAt && sameDay(t.dueAt))
      .sort((a, b) => a.dueAt! - b.dueAt!)
      .map((t) => ({ text: t.text, when: formatDue(t.dueAt!) })),
    overdue: all.filter((t) => t.dueAt && t.dueAt < Date.now() && !sameDay(t.dueAt)).length,
    openTasks: all.length,
    spentToday: spendingSummary("today").total,
    spentMonth: spendingSummary("month").total,
    focusSessions: f.day === now.toDateString() ? f.sessionsToday : 0,
  };
}

export function weatherProblem(reason: unknown): string {
  const code = (reason as GeolocationPositionError)?.code;
  if (code === 1) return "Allow location to see your weather.";
  if (code === 2 || code === 3) return "Couldn't find your location. Is Location turned on?";
  return "Weather unavailable right now.";
}

/** Full briefing, including weather and news (used by the voice tool). */
export async function buildBriefing(): Promise<Briefing> {
  const b = localBriefing();
  const [weather, news] = await Promise.allSettled([fetchWeather(), fetchHeadlines("india", 3)]);
  return {
    ...b,
    weather: weather.status === "fulfilled" ? weather.value : null,
    weatherNote: weather.status === "rejected" ? weatherProblem(weather.reason) : undefined,
    headlines: news.status === "fulfilled" ? news.value : [],
  };
}

/** Plain-English version for reading aloud or handing to the voice model. */
export function briefingText(b: Briefing, name = "Sir"): string {
  const parts = [`${b.greeting}, ${name}! It's ${b.date}.`];
  if (b.weather)
    parts.push(
      `It's ${b.weather.tempNow} degrees with ${b.weather.summary}; today ranges ${b.weather.min} to ${b.weather.max}` +
        (b.weather.rainChance >= 40 ? `, with a ${b.weather.rainChance} percent chance of rain, so carry an umbrella.` : ".")
    );
  if (b.dueToday.length) parts.push(`You have ${b.dueToday.length} thing${b.dueToday.length > 1 ? "s" : ""} due today: ${b.dueToday.map((t) => `${t.text} ${t.when}`).join("; ")}.`);
  else if (b.openTasks) parts.push(`Nothing is due today, and you have ${b.openTasks} open task${b.openTasks > 1 ? "s" : ""}.`);
  else parts.push("Your to-do list is clear.");
  if (b.overdue) parts.push(`${b.overdue} task${b.overdue > 1 ? "s are" : " is"} overdue.`);
  if (b.spentMonth) parts.push(`You've spent ${rupees(b.spentToday)} today and ${rupees(b.spentMonth)} this month.`);
  if (b.headlines.length) parts.push(`Top news: ${b.headlines.map((x) => x.title).join(". ")}.`);
  return parts.join(" ");
}
