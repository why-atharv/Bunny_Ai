import React, { useEffect, useState } from "react";
import { useApp } from "../lib/state";
import { BACKGROUND_THEMES } from "../lib/themes";
import { AUTO_OUTFIT, OUTFITS, resolveOutfit } from "../lib/outfits";
import { LANGUAGES } from "../lib/languages";
import { wipeLocalData } from "../lib/life";
import { ensureNotifyPermission, notifySupported } from "../lib/notify";
import { canPromptInstall, installState, isStandalone, promptInstall } from "../lib/pwa";
import { accountsEnabled, currentUser, deleteMyHistory, signOut } from "../lib/supabase";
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
    language, setLanguage,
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

        <div>
          <div className="text-xs uppercase tracking-widest text-white/60 mb-2">Language</div>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {LANGUAGES.map((l) => (
              <button
                key={l.id}
                onClick={() => setLanguage(l.id)}
                className={`btn text-xs px-2 py-2 ${language === l.id ? "btn-primary" : "btn-ghost"}`}
                lang={l.speech.slice(0, 2)}
              >
                {l.label}
              </button>
            ))}
          </div>
          {busy && <div className="text-[11px] text-white/40 mt-1">Applies next time you tap the mic.</div>}
        </div>

        <AppAndPrivacy onLocked={onClose} lock={lock} />
      </div>
      </div>
    </div>
  );
}

function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex items-start gap-3 py-1.5 cursor-pointer">
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 w-4 h-4 shrink-0" />
      <span>
        <span className="block text-sm">{label}</span>
        {hint && <span className="block text-[11px] text-white/50 leading-snug">{hint}</span>}
      </span>
    </label>
  );
}

function AppAndPrivacy({ lock, onLocked }: { lock: () => void; onLocked: () => void }) {
  const { saveHistory, setSaveHistory, rememberKeys, setRememberKeys, setToast } = useApp();
  const install = installState.use();
  const [notif, setNotif] = useState(notifySupported() ? Notification.permission : "unsupported");
  const [signedIn, setSignedIn] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    currentUser().then((u) => setSignedIn(u?.email ?? null));
  }, []);

  const deleteAll = async () => {
    if (
      !window.confirm(
        "Delete ALL your Bunny data?\n\nThis permanently removes your tasks, reminders, expenses, notes, focus stats, settings and saved conversations" +
          (signedIn ? " (including the copies in your account)" : "") +
          ".\n\nThis cannot be undone."
      )
    )
      return;
    setBusy(true);
    try {
      await deleteMyHistory();
      wipeLocalData();
      await signOut();
      setToast("All your data has been deleted 🧹");
      lock();
      onLocked();
    } catch {
      setToast("Couldn't delete your online history. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div>
        <div className="text-xs uppercase tracking-widest text-white/60 mb-2">App</div>
        <div className="grid grid-cols-2 gap-2">
          <button
            className="btn btn-ghost text-xs"
            disabled={install === "installed" || isStandalone()}
            onClick={async () => {
              if (!canPromptInstall()) {
                setToast("Use your browser menu → \"Add to Home screen\" / \"Install app\" 📲");
                return;
              }
              if (await promptInstall()) setToast("Bunny is on your home screen 🐰");
            }}
          >
            {install === "installed" || isStandalone() ? "✅ Installed" : "📲 Install app"}
          </button>
          <button
            className="btn btn-ghost text-xs"
            disabled={notif === "granted" || notif === "unsupported"}
            onClick={async () => {
              const ok = await ensureNotifyPermission();
              setNotif(notifySupported() ? Notification.permission : "unsupported");
              if (!ok) setToast("Notifications are blocked. Allow them in your browser's site settings.");
            }}
          >
            {notif === "granted" ? "🔔 Notifications on" : notif === "unsupported" ? "🔕 Not supported" : "🔔 Turn on reminders"}
          </button>
        </div>
      </div>

      <div>
        <div className="text-xs uppercase tracking-widest text-white/60 mb-1">Privacy & data</div>
        {accountsEnabled() && (
          <div className="text-[11px] text-white/50 mb-1">{signedIn ? `Signed in as ${signedIn}` : "Not signed in: conversations stay on this device only."}</div>
        )}
        <Toggle
          on={saveHistory}
          onChange={setSaveHistory}
          label="Save my conversations"
          hint={accountsEnabled() ? "Stored in your private account so Bunny's memory count grows. Off = nothing is saved." : "Accounts aren't set up, so conversations are never stored."}
        />
        <Toggle
          on={rememberKeys}
          onChange={setRememberKeys}
          label="Remember my API key on this device"
          hint="Handy on your own phone. Don't turn this on for shared computers."
        />
        <div className="grid grid-cols-2 gap-2 mt-2">
          <button
            onClick={async () => {
              await signOut();
              lock();
              onLocked();
            }}
            className="btn btn-ghost text-xs text-white/80"
          >
            🔒 Lock & forget keys
          </button>
          <button onClick={deleteAll} disabled={busy} className="btn text-xs border border-rose-400/60 bg-rose-500/15 text-rose-100 hover:bg-rose-500/25">
            {busy ? "Deleting…" : "🗑️ Delete all my data"}
          </button>
        </div>
      </div>
    </>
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
