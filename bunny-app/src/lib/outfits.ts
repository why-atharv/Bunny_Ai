/**
 * Bunny — wardrobe catalog.
 * Each outfit is a trending aesthetic with its own colour story; the avatar
 * art for each lives in components/BunnyOutfit.tsx. Themes pick a matching
 * outfit automatically unless the user chooses one in Settings.
 */

export type OutfitId =
  | "coquette"
  | "y2k"
  | "cottagecore"
  | "academia"
  | "cyber"
  | "cozy"
  | "ballet"
  | "mermaid"
  | "moon"
  | "street"
  | "gala"
  | "snow";

export interface OutfitColors {
  main: string; // primary garment colour
  dark: string; // shading / outlines
  trim: string; // collars, lace, highlights
  accent: string; // bows, clips, jewellery
  iris: [string, string]; // eye colour light → dark
}

export interface Outfit {
  id: OutfitId;
  name: string;
  emoji: string;
  vibe: string;
  colors: OutfitColors;
}

const o = (
  id: OutfitId,
  name: string,
  emoji: string,
  vibe: string,
  colors: OutfitColors
): Outfit => ({ id, name, emoji, vibe, colors });

export const OUTFITS: Outfit[] = [
  o("coquette", "Coquette Bow", "🎀", "Lace collar, satin bow, blush pink", {
    main: "#ffb3cf", dark: "#e9729f", trim: "#fff6f9", accent: "#ff4f8b", iris: ["#ff9cc6", "#9c2463"],
  }),
  o("ballet", "Balletcore", "🩰", "Wrap cardigan, pearls, ribbon ties", {
    main: "#ffd9e3", dark: "#e7a3b7", trim: "#ffffff", accent: "#f4a6bd", iris: ["#ffb3c9", "#86375a"],
  }),
  o("y2k", "Y2K Pop Star", "💿", "Cropped puffer, butterfly clips", {
    main: "#c9b6ff", dark: "#8a66f5", trim: "#9ef0ff", accent: "#ff7ad9", iris: ["#bba2ff", "#45238f"],
  }),
  o("street", "Street Hoodie", "🧢", "Oversized hoodie, logo headband", {
    main: "#f5f0ea", dark: "#c7bdb1", trim: "#ff5ea8", accent: "#25232b", iris: ["#ff8ec6", "#7a1f50"],
  }),
  o("cyber", "Cyber Idol", "🎧", "Techwear, neon trims, glow cans", {
    main: "#1e1836", dark: "#0d0a1a", trim: "#00f0ff", accent: "#ff2e88", iris: ["#6cf6ff", "#0b4a7c"],
  }),
  o("moon", "Moon Princess", "🌙", "Starry hoodie, crescent clip", {
    main: "#2e2c72", dark: "#1a1847", trim: "#ffe68a", accent: "#b9b4ff", iris: ["#aab6ff", "#27307d"],
  }),
  o("gala", "Golden Gala", "👑", "Sequin gown, tiara, diamonds", {
    main: "#f3c460", dark: "#b6852a", trim: "#fff4d1", accent: "#ff6fa5", iris: ["#ffd27a", "#7a4a0a"],
  }),
  o("cottagecore", "Cottagecore", "🌼", "Puff sleeves, pinafore, daisy crown", {
    main: "#b5d6a4", dark: "#6c985b", trim: "#fffbea", accent: "#ffd23f", iris: ["#a3d98c", "#2f5d2a"],
  }),
  o("academia", "Dark Academia", "📚", "Tweed blazer, beret, ribbon tie", {
    main: "#7a4a33", dark: "#4a2a1c", trim: "#fbf3e2", accent: "#8c1c2c", iris: ["#e8a85a", "#6b3a12"],
  }),
  o("cozy", "Cozy Knit", "☕", "Cable-knit sweater, chunky scarf", {
    main: "#f4e4d0", dark: "#d2b591", trim: "#c9775a", accent: "#8b5e3c", iris: ["#cf9a6a", "#4e2c14"],
  }),
  o("mermaid", "Mermaidcore", "🐚", "Iridescent scales, pearls, starfish", {
    main: "#7fe3d8", dark: "#2b9f99", trim: "#fbefff", accent: "#c79bff", iris: ["#8ff0ff", "#1b5e7a"],
  }),
  o("snow", "Snow Bunny", "❄️", "Puffer coat, faux-fur collar", {
    main: "#dceeff", dark: "#9cc0e6", trim: "#ffffff", accent: "#7fb2ff", iris: ["#9fd0ff", "#21507a"],
  }),
];

/** Outfit that best matches each background theme's mood. */
const THEME_OUTFIT: Record<string, OutfitId> = {
  "aurora-rose": "coquette",
  "sakura-drift": "ballet",
  "candy-burst": "y2k",
  "bubblegum-float": "y2k",
  "heart-throb": "coquette",
  "velvet-valentine": "gala",
  "galaxy-twirl": "moon",
  starlight: "gala",
  "shooting-night": "moon",
  "moonlit-silk": "moon",
  "deep-nebula": "cyber",
  "neon-nova": "cyber",
  "cyber-grid": "cyber",
  "electric-ice": "cyber",
  "matrix-rain": "cyber",
  "digital-dream": "y2k",
  "holo-prism": "y2k",
  synthwave: "street",
  "firefly-glow": "cottagecore",
  "sunset-blush": "street",
  "golden-hour": "gala",
  "peach-fizz": "cottagecore",
  "cocoa-warmth": "academia",
  marshmallow: "cozy",
  snowfall: "snow",
  "frost-mint": "cottagecore",
  "glacier-air": "snow",
  "winter-sparkle": "snow",
  "petal-storm": "ballet",
  "aurora-north": "cozy",
  "jellyfish-dream": "mermaid",
  "plush-clouds": "cozy",
  "confetti-pop": "street",
  "disco-fever": "y2k",
};

export const AUTO_OUTFIT = "auto";

export function getOutfit(id: string): Outfit {
  return OUTFITS.find((x) => x.id === id) || OUTFITS[0];
}

/** Resolve the user's choice ("auto" or an outfit id) against the active theme. */
export function resolveOutfit(choice: string, themeId: string): Outfit {
  if (choice && choice !== AUTO_OUTFIT) return getOutfit(choice);
  return getOutfit(THEME_OUTFIT[themeId] || "coquette");
}
