import React, { useState } from "react";
import { useApp } from "../lib/state";
import { uid } from "../lib/utils";
import AnimatedBackground from "./AnimatedBackground";
import BunnyAvatar from "./BunnyAvatar";
import type { ApiKey } from "../types";

export default function AuthGate() {
  const { setKeys, setActiveKeyIndex, unlock, setToast, outfit, theme } = useApp();
  const [pw, setPw] = useState("");
  const [picked, setPicked] = useState<string[]>([""]);

  const addSlot = () => {
    if (picked.length >= 10) return;
    setPicked([...picked, ""]);
  };
  const removeSlot = (i: number) => {
    setPicked(picked.filter((_, idx) => idx !== i));
  };
  const setSlot = (i: number, v: string) => {
    const next = [...picked];
    next[i] = v;
    setPicked(next);
  };

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (pw !== "2004") {
      setToast("Wrong password Sir.");
      return;
    }
    const cleaned = Array.from(new Set(picked.map((s) => s.trim()).filter(Boolean)));
    if (cleaned.length === 0) {
      setToast("Please paste at least one Gemini API key.");
      return;
    }
    const apiKeys: ApiKey[] = cleaned.map((k, i) => ({ id: uid(), label: `Key ${i + 1}`, key: k }));
    setKeys(apiKeys);
    setActiveKeyIndex(0);
    unlock();
  };

  return (
    <div className="min-h-full w-full relative flex items-center justify-center p-4 sm:p-8 overflow-y-auto bg-[#060114]">
      <div className="fixed inset-0 z-0">
        <AnimatedBackground themeId={theme.id} sassiness="balanced" />
      </div>

      <form
        onSubmit={submit}
        className="relative z-10 w-full max-w-md glass-strong neon-border rounded-[36px] px-6 sm:px-8 pb-8 pt-4 shadow-glow"
      >
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-44 sm:w-52 -mb-2">
            <BunnyAvatar state="idle" outfit={outfit} accent={theme.palette.accent} compact />
          </div>
          <h1 className="font-display text-4xl font-semibold tracking-[0.2em] glow-text gradient-text">BUNNY</h1>
          <p className="text-white/55 text-[11px] uppercase tracking-[0.3em] mt-2">Voice Intelligence System</p>
        </div>

        <div className="space-y-6">
          <div>
            <label htmlFor="bunny-pw" className="block text-[10px] uppercase tracking-widest text-white/70 mb-2 font-semibold pl-1">
              Access Code
            </label>
            <input
              id="bunny-pw"
              type="password"
              inputMode="numeric"
              autoComplete="current-password"
              placeholder="••••"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              className="w-full py-4 text-2xl tracking-[0.5em] text-center"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-[10px] uppercase tracking-widest text-white/70 mb-2 font-semibold px-1">
              <span>Gemini API Keys</span>
              <button
                type="button"
                onClick={addSlot}
                disabled={picked.length >= 10}
                className="accent-text hover:text-white transition-colors disabled:opacity-40"
              >
                + Add key
              </button>
            </div>

            <div className="space-y-3">
              {picked.map((val, i) => (
                <div key={i} className="flex items-center gap-3 bg-black/25 border border-white/10 rounded-2xl p-2 transition-colors focus-within:border-white/40">
                  <span className="text-white/40 font-mono text-[10px] w-8 text-center bg-white/5 rounded py-1">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <input
                    type="password"
                    autoComplete="off"
                    placeholder="AIzaSy..."
                    value={val}
                    onChange={(e) => setSlot(i, e.target.value)}
                    className="bare flex-1 min-w-0 text-sm font-mono"
                  />
                  {picked.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeSlot(i)}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-white/30 hover:text-white hover:bg-white/10 transition-colors"
                      aria-label={`Remove key ${i + 1}`}
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        <button type="submit" className="btn btn-primary w-full mt-8 py-4 rounded-2xl font-bold tracking-wider">
          WAKE BUNNY UP
        </button>
      </form>
    </div>
  );
}
