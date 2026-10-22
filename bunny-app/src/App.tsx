import React, { useEffect, useMemo, useState } from "react";
import { AppProvider, useApp } from "./lib/state";
import AuthGate from "./components/AuthGate";
import AssistantView from "./components/AssistantView";
import AnimatedBackground from "./components/AnimatedBackground";
import Clock from "./components/Clock";
import SettingsPanel from "./components/SettingsPanel";
import CurrentAffairs from "./components/CurrentAffairs";
import ProductivityHub from "./components/ProductivityHub";
import CurrencyConverter from "./components/CurrencyConverter";
import StockAnalyzer from "./components/StockAnalyzer";
import { countMemories } from "./lib/supabase";

/** Push the active theme into CSS variables so glass, buttons and glows match it. */
function useThemeVars() {
  const { theme } = useApp();
  useEffect(() => {
    const { primary, secondary, accent, bgTop, bgBottom } = theme.palette;
    const root = document.documentElement.style;
    root.setProperty("--c-primary", primary);
    root.setProperty("--c-secondary", secondary);
    root.setProperty("--c-accent", accent);
    root.setProperty("--c-bg-top", bgTop);
    root.setProperty("--c-bg-bottom", bgBottom);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", bgTop);
  }, [theme]);
}

function Backdrop({ themeId }: { themeId: string }) {
  const { theme, sassiness } = useApp();
  const tint = useMemo(() => {
    const { bgTop, bgBottom, accent, secondary } = theme.palette;
    return {
      background: `radial-gradient(ellipse at top, ${accent}40, transparent 60%), radial-gradient(ellipse at bottom, ${secondary}30, transparent 55%), linear-gradient(180deg, ${bgTop}, ${bgBottom})`,
      transition: "background 800ms ease",
    };
  }, [theme]);
  return (
    <div className="fixed inset-0 z-0" style={tint}>
      <AnimatedBackground themeId={themeId} sassiness={sassiness} />
    </div>
  );
}

function Shell() {
  const { unlocked, theme } = useApp();
  const [view, setView] = useState<"assistant" | "dashboard">("assistant");
  const [settings, setSettings] = useState(false);
  const [memCount, setMemCount] = useState<number>(0);
  useThemeVars();

  useEffect(() => {
    if (!unlocked) return;
    countMemories().then(setMemCount).catch(() => {});
  }, [unlocked, view]);

  if (!unlocked) return <AuthGate />;

  const tabs = (size: string) =>
    (["assistant", "dashboard"] as const).map((v) => (
      <button
        key={v}
        onClick={() => setView(v)}
        className={`${size} rounded-full capitalize transition ${view === v ? "text-white" : "text-white/60 hover:text-white"}`}
        style={view === v ? { background: `${theme.palette.primary}40` } : undefined}
      >
        {v}
      </button>
    ));

  return (
    <div className="relative h-full w-full overflow-hidden">
      <Backdrop themeId={theme.id} />

      {/* Top bar */}
      <div className="fixed top-0 inset-x-0 z-40">
        <div className="glass border-b border-white/10">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2 sm:py-3 flex items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-2 shrink-0">
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-sm shadow-glow"
                style={{ background: `linear-gradient(135deg, ${theme.palette.primary}, ${theme.palette.secondary})` }}
              >
                🐰
              </div>
              <div className="hidden sm:block">
                <div className="font-display text-sm tracking-widest leading-none glow-text">BUNNY</div>
                <div className="text-[10px] uppercase tracking-widest text-white/50">Voice AI · {memCount} memories</div>
              </div>
            </div>

            <div className="flex-1 flex justify-center min-w-0">
              <Clock />
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <div className="hidden md:flex glass rounded-full p-1 text-xs">{tabs("px-3 py-1.5")}</div>
              <button onClick={() => setSettings(true)} className="btn btn-ghost text-sm px-2.5 py-1.5" aria-label="Settings">
                ⚙
              </button>
            </div>
          </div>

          {/* Mobile tabs */}
          <div className="md:hidden flex justify-center gap-1 pb-2 text-xs">{tabs("px-3 py-1")}</div>
        </div>
      </div>

      {/* Content */}
      <div className="relative z-10 pt-[104px] sm:pt-[92px] md:pt-[76px] h-full overflow-y-auto scrollbar-thin">
        {view === "assistant" && <AssistantView />}
        {view === "dashboard" && (
          <div className="max-w-7xl mx-auto p-4 pb-10 grid grid-cols-1 md:grid-cols-2 gap-4 md:auto-rows-[minmax(340px,auto)]">
            <CurrentAffairs />
            <CurrencyConverter />
            <ProductivityHub />
            <StockAnalyzer />
          </div>
        )}
      </div>

      <SettingsPanel open={settings} onClose={() => setSettings(false)} />
    </div>
  );
}

function Toast() {
  const { toast } = useApp();
  if (!toast) return null;
  return (
    // Outer div centres; inner div floats — separate so the two transforms don't fight.
    <div className="fixed top-24 inset-x-0 z-[60] flex justify-center px-4 pointer-events-none" role="status">
      <div className="glass-strong neon-border px-4 py-2 rounded-full text-sm shadow-glow animate-floaty max-w-[92vw] text-center">
        {toast}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
      <Toast />
    </AppProvider>
  );
}
