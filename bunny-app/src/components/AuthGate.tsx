import React, { useEffect, useState } from "react";
import { useApp } from "../lib/state";
import { uid } from "../lib/utils";
import { accountsEnabled, currentUser, sendLoginCode, verifyLoginCode } from "../lib/supabase";
import AnimatedBackground from "./AnimatedBackground";
import BunnyAvatar from "./BunnyAvatar";
import type { ApiKey } from "../types";

// shortcut: without a backend the access code is checked in the browser, so it's a convenience lock, not security; set up Supabase accounts for real sign-in.
const LOCAL_ACCESS_CODE = "2004";

export default function AuthGate() {
  const { keys, setKeys, setActiveKeyIndex, unlock, setToast, outfit, theme, rememberKeys, setRememberKeys } = useApp();
  const useAccounts = accountsEnabled();
  const [pw, setPw] = useState("");
  const [picked, setPicked] = useState<string[]>([""]);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [stage, setStage] = useState<"checking" | "email" | "code" | "signed-in">(useAccounts ? "checking" : "signed-in");
  const [busy, setBusy] = useState(false);
  const savedKeys = keys.length > 0; // restored from this device (opt-in)

  // Accounts: a saved session skips the email step; with a remembered key too, open straight away
  useEffect(() => {
    if (!useAccounts) return;
    currentUser().then((u) => {
      if (!u) return setStage("email");
      setEmail(u.email || "");
      setStage("signed-in");
      if (keys.length) unlock();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addSlot = () => picked.length < 10 && setPicked([...picked, ""]);
  const removeSlot = (i: number) => setPicked(picked.filter((_, idx) => idx !== i));
  const setSlot = (i: number, v: string) => setPicked(picked.map((p, idx) => (idx === i ? v : p)));

  const sendCode = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setToast("Enter a valid email address.");
    setBusy(true);
    try {
      await sendLoginCode(email.trim());
      setStage("code");
      setToast("Check your email for a 6-digit code 📬");
    } catch (e: any) {
      setToast(e?.message || "Couldn't send the code. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    setBusy(true);
    try {
      await verifyLoginCode(email.trim(), code.trim());
      setStage("signed-in");
    } catch {
      setToast("That code didn't work. Check it, or send a new one.");
    } finally {
      setBusy(false);
    }
  };

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (stage === "email") return sendCode();
    if (stage === "code") return verify();
    if (!useAccounts && pw !== LOCAL_ACCESS_CODE) return setToast("Wrong access code, Sir.");
    const cleaned = Array.from(new Set(picked.map((s) => s.trim()).filter(Boolean)));
    if (!cleaned.length) {
      if (savedKeys) return unlock();
      return setToast("Please paste at least one Gemini API key.");
    }
    const apiKeys: ApiKey[] = cleaned.map((k, i) => ({ id: uid(), label: `Key ${i + 1}`, key: k }));
    setKeys(apiKeys);
    setActiveKeyIndex(0);
    unlock();
  };

  const label = "block text-[10px] uppercase tracking-widest text-white/70 mb-2 font-semibold pl-1";

  return (
    <div className="min-h-full w-full relative flex items-center justify-center p-4 sm:p-8 overflow-y-auto bg-[#060114]">
      <div className="fixed inset-0 z-0">
        <AnimatedBackground themeId={theme.id} sassiness="balanced" />
      </div>

      <form onSubmit={submit} className="relative z-10 w-full max-w-md glass-strong neon-border rounded-[36px] px-6 sm:px-8 pb-8 pt-4 shadow-glow">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-40 sm:w-52 mb-3">
            <BunnyAvatar state="idle" outfit={outfit} accent={theme.palette.accent} compact />
          </div>
          <h1 className="font-display text-4xl font-semibold tracking-[0.2em] glow-text gradient-text">BUNNY</h1>
          <p className="text-white/55 text-[11px] uppercase tracking-[0.3em] mt-2">Voice Intelligence System</p>
        </div>

        {stage === "checking" && <div className="text-center text-white/60 text-sm py-6">Checking your account…</div>}

        {stage === "email" && (
          <div>
            <label htmlFor="bunny-email" className={label}>
              Sign in with email
            </label>
            <input id="bunny-email" type="email" autoComplete="email" inputMode="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full py-3 text-base" />
            <p className="text-[11px] text-white/45 mt-2 pl-1">We'll email you a one-time code. No password needed.</p>
          </div>
        )}

        {stage === "code" && (
          <div>
            <label htmlFor="bunny-code" className={label}>
              Code sent to {email}
            </label>
            <input id="bunny-code" inputMode="numeric" autoComplete="one-time-code" placeholder="123456" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))} className="w-full py-4 text-2xl tracking-[0.4em] text-center" />
            <button type="button" onClick={() => setStage("email")} className="text-[11px] text-white/60 underline mt-2 pl-1">
              Use a different email
            </button>
          </div>
        )}

        {stage === "signed-in" && (
          <div className="space-y-6">
            {useAccounts ? (
              <div className="text-sm text-white/70 text-center">
                Signed in as <b>{email}</b>
              </div>
            ) : (
              <div>
                <label htmlFor="bunny-pw" className={label}>
                  Access Code
                </label>
                <input id="bunny-pw" type="password" inputMode="numeric" autoComplete="current-password" placeholder="••••" value={pw} onChange={(e) => setPw(e.target.value)} className="w-full py-4 text-2xl tracking-[0.5em] text-center" />
              </div>
            )}

            <div>
              <div className="flex items-center justify-between text-[10px] uppercase tracking-widest text-white/70 mb-2 font-semibold px-1">
                <span>Gemini API Keys</span>
                <button type="button" onClick={addSlot} disabled={picked.length >= 10} className="accent-text hover:text-white transition-colors disabled:opacity-40">
                  + Add key
                </button>
              </div>
              {savedKeys && (
                <div className="text-[11px] text-emerald-200/90 mb-2 pl-1">
                  ✓ Using your saved key ({keys[0].key.slice(0, 6)}…). Paste a new one to replace it.
                </div>
              )}
              <div className="space-y-3">
                {picked.map((val, i) => (
                  <div key={i} className="flex items-center gap-3 bg-black/25 border border-white/10 rounded-2xl p-2 transition-colors focus-within:border-white/40">
                    <span className="text-white/40 font-mono text-[10px] w-8 text-center bg-white/5 rounded py-1">{String(i + 1).padStart(2, "0")}</span>
                    <input type="password" autoComplete="off" placeholder="AIzaSy..." aria-label={`Gemini API key ${i + 1}`} value={val} onChange={(e) => setSlot(i, e.target.value)} className="bare flex-1 min-w-0 text-sm font-mono" />
                    {picked.length > 1 && (
                      <button type="button" onClick={() => removeSlot(i)} className="w-8 h-8 rounded-full flex items-center justify-center text-white/30 hover:text-white hover:bg-white/10 transition-colors" aria-label={`Remove key ${i + 1}`}>
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <label className="flex items-center gap-2 mt-3 pl-1 text-[12px] text-white/70 cursor-pointer">
                <input type="checkbox" checked={rememberKeys} onChange={(e) => setRememberKeys(e.target.checked)} className="w-4 h-4" />
                Remember my key on this device
              </label>
            </div>
          </div>
        )}

        {stage !== "checking" && (
          <button type="submit" disabled={busy} className="btn btn-primary w-full mt-8 py-4 rounded-2xl font-bold tracking-wider disabled:opacity-60">
            {busy ? "Please wait…" : stage === "email" ? "SEND CODE" : stage === "code" ? "VERIFY" : "WAKE BUNNY UP"}
          </button>
        )}
      </form>
    </div>
  );
}
