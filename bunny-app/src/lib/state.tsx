import React, { createContext, useContext, useEffect, useState } from "react";
import type { ApiKey, ConnState, Sassiness, Tone, VoiceMode } from "../types";
import { detectTone } from "./utils";
import { DEFAULT_THEME_ID, getTheme } from "./themes";
import { AUTO_OUTFIT, resolveOutfit, type Outfit } from "./outfits";

interface AppState {
  // Auth
  unlocked: boolean;
  keys: ApiKey[];
  activeKeyIndex: number;
  setKeys: (k: ApiKey[]) => void;
  setActiveKeyIndex: (i: number) => void;
  unlock: () => void;
  lock: () => void;
  activeKey: () => string;

  // Voice config
  voiceMode: VoiceMode;
  setVoiceMode: (m: VoiceMode) => void;
  sassiness: Sassiness;
  setSassiness: (s: Sassiness) => void;

  // Session state
  connState: ConnState;
  setConnState: (s: ConnState) => void;

  // Tone / background
  tone: Tone;
  setToneFromText: (t: string) => void;

  // Current session
  sessionId: string | null;
  setSessionId: (id: string | null) => void;

  // Toasts
  toast: string | null;
  setToast: (s: string | null) => void;

  // Theme / background
  themeId: string;
  setThemeId: (id: string) => void;
  theme: ReturnType<typeof getTheme>;

  // Wardrobe: "auto" follows the theme, otherwise a fixed outfit id
  outfitChoice: string;
  setOutfitChoice: (id: string) => void;
  outfit: Outfit;

  // User name (Bunny asks on first connect)
  userName: string | null;
  setUserName: (n: string | null) => void;

  // Language Bunny speaks
  language: string;
  setLanguage: (id: string) => void;

  // Privacy & comfort
  saveHistory: boolean;
  setSaveHistory: (v: boolean) => void;
  quietMode: boolean; // typed chat answers in text only, no voice
  setQuietMode: (v: boolean) => void;
  rememberKeys: boolean; // keep API keys in this browser (opt-in)
  setRememberKeys: (v: boolean) => void;
}

const Ctx = createContext<AppState | null>(null);

/** API keys kept on this device when the user opts in. */
export const KEYS_STORE = "bunny-keys";

function load(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function save(key: string, v: string | null) {
  try {
    v == null ? localStorage.removeItem(key) : localStorage.setItem(key, v);
  } catch {}
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [unlocked, setUnlocked] = useState(false);
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [activeKeyIndex, setActiveKeyIndex] = useState(0);

  const [voiceMode, setVoiceMode] = useState<VoiceMode>("live");
  const [sassiness, setSassiness] = useState<Sassiness>("balanced");
  const [connState, setConnState] = useState<ConnState>("idle");
  const [tone, setTone] = useState<Tone>("calm");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [themeId, setThemeIdState] = useState<string>(() => load("bunny-theme") || DEFAULT_THEME_ID);
  const [outfitChoice, setOutfitState] = useState<string>(() => load("bunny-outfit") || AUTO_OUTFIT);
  // Bunny always knows her Sir
  const [userName, setUserName] = useState<string | null>("Atharv");
  const [language, setLanguageState] = useState<string>(() => load("bunny-language") || "hinglish");
  const [saveHistory, setSaveHistoryState] = useState<boolean>(() => load("bunny-save-history") !== "0");
  const [quietMode, setQuietModeState] = useState<boolean>(() => load("bunny-quiet") === "1");
  const [rememberKeys, setRememberKeysState] = useState<boolean>(() => !!load(KEYS_STORE));

  // Keys saved on this device (opt-in) come back after a reload
  useEffect(() => {
    try {
      const saved = JSON.parse(load(KEYS_STORE) || "null");
      if (saved?.keys?.length) {
        setKeys(saved.keys);
        setActiveKeyIndex(Math.min(saved.active || 0, saved.keys.length - 1));
      }
    } catch {}
  }, []);
  useEffect(() => {
    if (rememberKeys && keys.length) save(KEYS_STORE, JSON.stringify({ keys, active: activeKeyIndex }));
  }, [rememberKeys, keys, activeKeyIndex]);

  // Auto-clear toasts
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const value: AppState = {
    unlocked,
    keys,
    activeKeyIndex,
    setKeys,
    setActiveKeyIndex,
    unlock: () => setUnlocked(true),
    lock: () => {
      save(KEYS_STORE, null);
      setRememberKeysState(false);
      setKeys([]);
      setActiveKeyIndex(0);
      setConnState("idle");
      setUnlocked(false);
    },
    activeKey: () => keys[activeKeyIndex]?.key || "",
    voiceMode,
    setVoiceMode,
    sassiness,
    setSassiness,
    connState,
    setConnState,
    tone,
    setToneFromText: (t: string) => setTone(detectTone(t)),
    sessionId,
    setSessionId,
    toast,
    setToast,
    themeId,
    setThemeId: (id) => {
      setThemeIdState(id);
      save("bunny-theme", id);
    },
    theme: getTheme(themeId),
    outfitChoice,
    setOutfitChoice: (id) => {
      setOutfitState(id);
      save("bunny-outfit", id);
    },
    outfit: resolveOutfit(outfitChoice, themeId),
    userName,
    setUserName: (n) => {
      setUserName(n);
      save("bunny-user-name", n);
    },
    language,
    setLanguage: (id) => {
      setLanguageState(id);
      save("bunny-language", id);
    },
    saveHistory,
    setSaveHistory: (v) => {
      setSaveHistoryState(v);
      save("bunny-save-history", v ? "1" : "0");
    },
    quietMode,
    setQuietMode: (v) => {
      setQuietModeState(v);
      save("bunny-quiet", v ? "1" : "0");
    },
    rememberKeys,
    setRememberKeys: (v) => {
      setRememberKeysState(v);
      if (!v) save(KEYS_STORE, null);
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp must be used within AppProvider");
  return v;
}
