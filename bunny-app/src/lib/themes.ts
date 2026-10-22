/**
 * Bunny — Background & Theme catalog.
 * 32 animated backgrounds, each with a matching color theme.
 * `init` tells the canvas renderer how to spawn particles; `palette`
 * drives UI accents, avatar halo and the page tint.
 */

export interface ThemePalette {
  primary: string; // main accent (glow text, active buttons)
  secondary: string;
  accent: string; // halo / ring color
  bgTop: string;
  bgBottom: string;
  particle: string[];
}

export type BgKind =
  | "particles"
  | "stars"
  | "snow"
  | "bubbles"
  | "hearts"
  | "petals"
  | "fireflies"
  | "grid"
  | "waves"
  | "orbs"
  | "shootingStars";

export interface BackgroundTheme {
  id: string;
  name: string;
  emoji: string;
  kind: BgKind;
  density: number; // particle count factor
  speed: number;
  palette: ThemePalette;
}

const mk = (
  id: string,
  name: string,
  emoji: string,
  kind: BgKind,
  density: number,
  speed: number,
  p: [string, string, string, string, string, string[]]
): BackgroundTheme => ({
  id,
  name,
  emoji,
  kind,
  density,
  speed,
  palette: {
    primary: p[0],
    secondary: p[1],
    accent: p[2],
    bgTop: p[3],
    bgBottom: p[4],
    particle: p[5],
  },
});

export const BACKGROUND_THEMES: BackgroundTheme[] = [
  // ── Pink / romantic family (Bunny's signature) ─────────────────────────
  mk("aurora-rose", "Aurora Rose", "🌸", "particles", 1.0, 1.0, [
    "#ff5ec4", "#3aa8ff", "#ffb6c1", "#2a0a3e", "#060114", ["#ff5ec4", "#ffb6c1", "#a1c4fd"],
  ]),
  mk("sakura-drift", "Sakura Drift", "🌸", "petals", 1.2, 0.8, [
    "#ff85b3", "#ff5ec4", "#ffd1e3", "#33142e", "#0a0514", ["#ffb7d5", "#ff85b3", "#ffe0ef"],
  ]),
  mk("candy-burst", "Candy Burst", "🍬", "bubbles", 1.1, 1.3, [
    "#ff6fae", "#7c4dff", "#ffd166", "#2b0f3a", "#080312", ["#ff6fae", "#ffd166", "#7ee8fa"],
  ]),
  mk("bubblegum-float", "Bubblegum Float", "🫧", "bubbles", 0.9, 0.6, [
    "#ff9ecd", "#c0a3ff", "#8be9fd", "#301b45", "#0a0616", ["#ffc4e1", "#d0b3ff", "#b6f3ff"],
  ]),
  mk("heart-throb", "Heart Throb", "💗", "hearts", 1.0, 0.9, [
    "#ff4d94", "#ff85c2", "#ffc2d4", "#36041c", "#12030d", ["#ff6ea9", "#ffb3d9", "#ff2e88"],
  ]),
  mk("velvet-valentine", "Velvet Valentine", "🌹", "petals", 0.8, 0.5, [
    "#e63980", "#b76bff", "#ff9ec1", "#3a0a24", "#10030d", ["#ff74a4", "#c77dff", "#ffd6e7"],
  ]),

  // ── Night sky family ────────────────────────────────────────────────────
  mk("galaxy-twirl", "Galaxy Twirl", "🌌", "stars", 1.3, 1.0, [
    "#a78bfa", "#60a5fa", "#f0abfc", "#160a3e", "#03000d", ["#c4b5fd", "#93c5fd", "#f5d0fe"],
  ]),
  mk("starlight", "Starlight", "✨", "stars", 1.5, 0.4, [
    "#fcd34d", "#a5b4fc", "#e0e7ff", "#101a3e", "#040614", ["#fef08a", "#bfdbfe", "#ffffff"],
  ]),
  mk("shooting-night", "Shooting Night", "🌠", "shootingStars", 0.7, 1.6, [
    "#7dd3fc", "#c4b5fd", "#fde68a", "#0a1233", "#02040f", ["#bae6fd", "#ddd6fe", "#fef3c7"],
  ]),
  mk("moonlit-silk", "Moonlit Silk", "🌙", "waves", 0.6, 0.7, [
    "#93c5fd", "#c7d2fe", "#f8fafc", "#0e1a38", "#030614", ["#bfdbfe", "#e0e7ff", "#f1f5f9"],
  ]),
  mk("deep-nebula", "Deep Nebula", "🪐", "orbs", 0.8, 0.6, [
    "#8b5cf6", "#06b6d4", "#f472b6", "#100838", "#040112", ["#a78bfa", "#67e8f9", "#f9a8d4"],
  ]),
  mk("neon-nova", "Neon Nova", "💥", "particles", 1.2, 1.8, [
    "#22d3ee", "#a3e635", "#fb7185", "#08122e", "#02040e", ["#67e8f9", "#bef264", "#fda4af"],
  ]),

  // ── Cool blue / cyber family ────────────────────────────────────────────
  mk("cyber-grid", "Cyber Grid", "🕸️", "grid", 1.0, 1.0, [
    "#00e5ff", "#7c4dff", "#ff2e88", "#041228", "#010009", ["#00e5ff", "#7c4dff", "#ff2e88"],
  ]),
  mk("electric-ice", "Electric Ice", "🧊", "grid", 0.9, 0.8, [
    "#38bdf8", "#a5f3fc", "#818cf8", "#0a1e33", "#02060f", ["#7dd3fc", "#a5f3fc", "#c7d2fe"],
  ]),
  mk("matrix-rain", "Matrix Rain", "🟩", "particles", 1.4, 2.0, [
    "#22c55e", "#4ade80", "#a3e635", "#031a08", "#000000", ["#22c55e", "#86efac", "#d9f99d"],
  ]),
  mk("digital-dream", "Digital Dream", "💠", "waves", 1.0, 1.1, [
    "#818cf8", "#22d3ee", "#e879f9", "#0c1030", "#03040a", ["#a5b4fc", "#67e8f9", "#f0abfc"],
  ]),
  mk("holo-prism", "Holo Prism", "🔮", "orbs", 0.9, 0.9, [
    "#e879f9", "#38bdf8", "#fbbf24", "#160c32", "#050310", ["#f0abfc", "#7dd3fc", "#fde68a"],
  ]),
  mk("synthwave", "Synthwave", "🕶️", "grid", 1.1, 1.2, [
    "#ff2e88", "#7c3aed", "#00e5ff", "#1a0533", "#08020f", ["#ff5ec4", "#a78bfa", "#67e8f9"],
  ]),

  // ── Warm / cozy family ──────────────────────────────────────────────────
  mk("firefly-glow", "Firefly Glow", "🪔", "fireflies", 0.8, 0.5, [
    "#fbbf24", "#fb923c", "#fde68a", "#2b1a05", "#0d0702", ["#fcd34d", "#fdba74", "#fef3c7"],
  ]),
  mk("sunset-blush", "Sunset Blush", "🌇", "waves", 0.9, 0.7, [
    "#fb7185", "#f59e0b", "#fda4af", "#33110a", "#0f0402", ["#fda4af", "#fdba74", "#fecdd3"],
  ]),
  mk("golden-hour", "Golden Hour", "🌅", "particles", 1.0, 0.8, [
    "#f59e0b", "#f97316", "#fde047", "#33200a", "#100801", ["#fbbf24", "#fb923c", "#fef08a"],
  ]),
  mk("peach-fizz", "Peach Fizz", "🍑", "bubbles", 1.0, 1.0, [
    "#fda4af", "#fbbf24", "#fecaca", "#332014", "#0f0906", ["#fecdd3", "#fde68a", "#ef4444"],
  ]),
  mk("cocoa-warmth", "Cocoa Warmth", "☕", "fireflies", 0.7, 0.6, [
    "#d97706", "#92400e", "#fbbf24", "#2a1608", "#0c0601", ["#f59e0b", "#fcd34d", "#fde68a"],
  ]),
  mk("marshmallow", "Marshmallow", "🍡", "snow", 1.1, 0.5, [
    "#fbcfe8", "#ddd6fe", "#fde68a", "#2e2038", "#0d0a14", ["#fbcfe8", "#e9d5ff", "#fef9c3"],
  ]),

  // ── Winter / fresh family ───────────────────────────────────────────────
  mk("snowfall", "Snowfall", "❄️", "snow", 1.3, 0.6, [
    "#bae6fd", "#e0f2fe", "#a5b4fc", "#0c1e33", "#030a14", ["#e0f2fe", "#f8fafc", "#bfdbfe"],
  ]),
  mk("frost-mint", "Frost Mint", "🌿", "particles", 1.0, 0.9, [
    "#34d399", "#2dd4bf", "#a7f3d0", "#06251c", "#01100a", ["#6ee7b7", "#5eead4", "#d1fae5"],
  ]),
  mk("glacier-air", "Glacier Air", "🏔️", "waves", 0.7, 0.5, [
    "#93c5fd", "#e2e8f0", "#c4b5fd", "#101c30", "#04070f", ["#bfdbfe", "#e2e8f0", "#ddd6fe"],
  ]),
  mk("winter-sparkle", "Winter Sparkle", "🧊", "stars", 1.4, 0.5, [
    "#a5f3fc", "#e0f2fe", "#c4b5fd", "#0b1626", "#02060d", ["#cffafe", "#f0f9ff", "#ddd6fe"],
  ]),
  mk("petal-storm", "Petal Storm", "🌪️", "petals", 1.5, 1.6, [
    "#f472b6", "#f9a8d4", "#fbcfe8", "#2d1226", "#0a0410", ["#f9a8d4", "#fbcfe8", "#fdf2f8"],
  ]),
  mk("aurora-north", "Aurora North", "🌈", "waves", 1.0, 1.0, [
    "#34d399", "#60a5fa", "#c084fc", "#071c1c", "#01090c", ["#6ee7b7", "#93c5fd", "#d8b4fe"],
  ]),

  // ── Exotic / fun family ────────────────────────────────────────────────
  mk("jellyfish-dream", "Jellyfish Dream", "🪼", "orbs", 0.8, 0.4, [
    "#67e8f9", "#c4b5fd", "#f9a8d4", "#081831", "#02060f", ["#a5f3fc", "#c4b5fd", "#fbcfe8"],
  ]),
  mk("plush-clouds", "Plush Clouds", "☁️", "orbs", 0.9, 0.5, [
    "#e0e7ff", "#fbcfe8", "#f5f3ff", "#1e2340", "#080a16", ["#cbd5ff", "#fbcfe8", "#f5f3ff"],
  ]),
  mk("confetti-pop", "Confetti Pop", "🎉", "particles", 1.6, 2.2, [
    "#f43f5e", "#facc15", "#4ade80", "#2b0a2e", "#0a0210", ["#fb7185", "#fde047", "#86efac"],
  ]),
  mk("disco-fever", "Disco Fever", "🪩", "orbs", 1.2, 1.8, [
    "#e879f9", "#facc15", "#38bdf8", "#20063a", "#070110", ["#f0abfc", "#fde047", "#7dd3fc"],
  ]),
];

export const DEFAULT_THEME_ID = "aurora-rose";

export function getTheme(id: string): BackgroundTheme {
  return (
    BACKGROUND_THEMES.find((t) => t.id === id) ||
    BACKGROUND_THEMES.find((t) => t.id === DEFAULT_THEME_ID)!
  );
}
