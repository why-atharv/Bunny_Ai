import React, { useEffect, useMemo, useRef, useState } from "react";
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
import DailyBriefing from "./components/DailyBriefing";
import FocusTimer from "./components/FocusTimer";
import ExpenseTracker from "./components/ExpenseTracker";
import StudyHelper from "./components/StudyHelper";
import FactCheck from "./components/FactCheck";
import { countMemories } from "./lib/supabase";
import { startScheduler } from "./lib/scheduler";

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
  const { unlocked, theme, setToast, saveHistory } = useApp();
  // Home-screen shortcuts open /?view=dashboard
  const [view, setView] = useState<"assistant" | "dashboard">(() =>
    new URLSearchParams(location.search).get("view") === "dashboard" ? "dashboard" : "assistant"
  );
  const [settings, setSettings] = useState(false);
  const [memCount, setMemCount] = useState<number>(0);
  const headerRef = useRef<HTMLDivElement>(null);
  const [headerH, setHeaderH] = useState(96);
  useThemeVars();

  // Reminders and focus alerts run on every screen once Bunny is unlocked
  useEffect(() => (unlocked ? startScheduler(setToast) : undefined), [unlocked]);

  // Pad the content by the header's real height (it changes with screen width and font size)
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeaderH(Math.ceil(el.getBoundingClientRect().height)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [unlocked]);

  useEffect(() => {
    if (!unlocked) return;
    countMemories().then(setMemCount).catch(() => {});
  }, [unlocked, view, saveHistory]);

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
      <div ref={headerRef} className="fixed top-0 inset-x-0 z-40">
        <div className="glass border-b border-white/10 safe-top">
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
                <div className="text-[10px] uppercase tracking-widest text-white/50">Voice AI{memCount > 0 && ` · ${memCount} memories`}</div>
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
      <main className="relative z-10 h-full overflow-y-auto scrollbar-thin" style={{ paddingTop: headerH }}>
        {view === "assistant" && <AssistantView />}
        {view === "dashboard" && (
          <div className="max-w-7xl mx-auto p-3 sm:p-4 pb-10 safe-bottom grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
            <DailyBriefing />
            <FocusTimer />
            <div className="h-[380px] flex">
              <ProductivityHub />
            </div>
            <ExpenseTracker />
            <StudyHelper />
            <FactCheck />
            <div className="h-[420px] flex">
              <CurrentAffairs />
            </div>
            <CurrencyConverter />
            <StockAnalyzer />
          </div>
        )}
      </main>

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
