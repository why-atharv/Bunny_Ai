import React, { useEffect } from "react";
import { useApp } from "../lib/state";
import { BACKGROUND_THEMES } from "../lib/themes";
import { AUTO_OUTFIT, OUTFITS, resolveOutfit } from "../lib/outfits";
import ThemePicker from "./ThemePicker";

export default function SettingsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const {
    voiceMode, setVoiceMode,
    sassiness, setSassiness,
    keys, activeKeyIndex, setActiveKeyIndex,
    lock,
    themeId, setThemeId,
    outfitChoice, setOutfitChoice,
    connState,
  } = useApp();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  const autoOutfit = resolveOutfit(AUTO_OUTFIT, themeId);
  const busy = connState !== "idle" && connState !== "disconnected";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      {/* The neon border lives on a non-scrolling wrapper, otherwise it scrolls away with the content */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        className="glass-strong neon-border w-full max-w-lg rounded-3xl panel-in overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
      <div className="p-5 sm:p-6 space-y-5 max-h-[88vh] overflow-y-auto overflow-x-hidden scrollbar-thin">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg glow-text">Settings</h3>
          <button onClick={onClose} className="text-white/60 hover:text-white text-xl" aria-label="Close settings">✕</button>
        </div>

        <div>
          <div className="text-xs uppercase tracking-widest text-white/60 mb-2">Bunny's Outfit</div>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            <OutfitChip
              active={outfitChoice === AUTO_OUTFIT}
              onClick={() => setOutfitChoice(AUTO_OUTFIT)}
              emoji="✨"
              name="Match theme"
              sub={autoOutfit.name}
              swatch={[autoOutfit.colors.main, autoOutfit.colors.accent]}
            />
            {OUTFITS.map((o) => (
              <OutfitChip
                key={o.id}
                active={outfitChoice === o.id}
                onClick={() => setOutfitChoice(o.id)}
                emoji={o.emoji}
                name={o.name}
                sub={o.vibe}
                swatch={[o.colors.main, o.colors.accent]}
              />
            ))}
          </div>
        </div>

        <ThemePicker
          themes={BACKGROUND_THEMES}
          selectedId={themeId}
          onSelect={(id) => setThemeId(id)}
        />

        <div>
          <div className="text-xs uppercase tracking-widest text-white/60 mb-2">
            Voice Mode {busy && <span className="normal-case tracking-normal text-white/40">· applies next time you tap the mic</span>}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(["live", "tts"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setVoiceMode(m)}
                className={`btn ${voiceMode === m ? "btn-primary" : "btn-ghost"}`}
              >
                {m === "live" ? "Live (Gemini 3.1)" : "TTS (Speech Rec)"}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs uppercase tracking-widest text-white/60 mb-2">Sassiness</div>
          <div className="grid grid-cols-3 gap-2">
            {(["low", "balanced", "extreme"] as const).map((s) => (
              <button
                key={s}
                onClick={() => setSassiness(s)}
                className={`btn ${sassiness === s ? "btn-primary" : "btn-ghost"} capitalize`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {keys.length > 1 && (
          <div>
            <div className="text-xs uppercase tracking-widest text-white/60 mb-2">Active Key</div>
            <select
              value={activeKeyIndex}
              onChange={(e) => setActiveKeyIndex(parseInt(e.target.value, 10))}
              className="w-full"
            >
              {keys.map((k, i) => (
                <option key={k.id} value={i}>
                  {k.label} · {k.key.slice(0, 6)}…
                </option>
              ))}
            </select>
          </div>
        )}

        <button onClick={lock} className="btn btn-ghost w-full text-white/70">
          Lock & Clear Keys
        </button>
      </div>
      </div>
    </div>
  );
}

function OutfitChip({
  active, onClick, emoji, name, sub, swatch,
}: { active: boolean; onClick: () => void; emoji: string; name: string; sub: string; swatch: [string, string] }) {
  return (
    <button
      onClick={onClick}
      title={sub}
      className={`relative text-left rounded-2xl p-2.5 border transition-all duration-200 ${
        active ? "border-white/80 bg-white/15 shadow-glow scale-[1.02]" : "border-white/10 bg-white/5 hover:border-white/40 hover:bg-white/10"
      }`}
    >
      <div className="flex items-center gap-1.5">
        <span className="text-lg leading-none">{emoji}</span>
        <span className="ml-auto flex -space-x-1">
          <span className="w-3 h-3 rounded-full border border-white/40" style={{ background: swatch[0] }} />
          <span className="w-3 h-3 rounded-full border border-white/40" style={{ background: swatch[1] }} />
        </span>
      </div>
      <div className="text-[11px] font-medium mt-1.5 leading-tight truncate">{name}</div>
      <div className="text-[9px] text-white/45 leading-tight truncate">{sub}</div>
    </button>
  );
}
