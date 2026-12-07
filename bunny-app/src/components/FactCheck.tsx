import React, { useState } from "react";
import Card from "./Card";
import { useApp } from "../lib/state";
import { factCheck, friendlyError, type FactCheckResult } from "../lib/ai";
import { scamFlags } from "../lib/scam";

const VERDICT_STYLE: Record<string, string> = {
  "Likely true": "bg-emerald-400/20 border-emerald-400 text-emerald-200",
  Misleading: "bg-amber-400/20 border-amber-400 text-amber-200",
  "Likely false": "bg-rose-400/20 border-rose-400 text-rose-200",
  "Likely scam": "bg-rose-500/25 border-rose-500 text-rose-100",
  Unverified: "bg-white/10 border-white/30 text-white/80",
};

export default function FactCheck() {
  const { activeKey, setToast, language } = useApp();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<FactCheckResult | null>(null);
  const [error, setError] = useState("");
  const flags = scamFlags(text);

  const check = async () => {
    if (!text.trim()) return;
    const key = activeKey();
    if (!key) return setToast("Add a Gemini API key in Settings to search the web. Red flags still work offline.");
    setBusy(true);
    setError("");
    setResult(null);
    try {
      setResult(await factCheck(key, text, language));
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card icon="🕵️" title="Fake News & Scam Check" subtitle="Paste a forward, SMS or link">
      <textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setResult(null);
        }}
        placeholder='e.g. "Your SBI account will be blocked today. Update KYC at bit.ly/…"'
        aria-label="Message to check"
        className="w-full h-24 text-xs resize-none"
      />
      {flags.length > 0 && (
        <div className="mt-2 p-2.5 rounded-xl border border-rose-400/60 bg-rose-500/15" role="alert">
          <div className="text-[11px] font-semibold text-rose-200 mb-1">⚠️ {flags.length} red flag{flags.length > 1 ? "s" : ""} found</div>
          <ul className="text-[11px] text-rose-100/90 space-y-0.5">
            {flags.map((f) => (
              <li key={f}>• {f}</li>
            ))}
          </ul>
        </div>
      )}
      <button onClick={check} disabled={busy || !text.trim()} className="btn btn-primary text-sm mt-2 disabled:opacity-50">
        {busy ? "Searching the web…" : "🔎 Check with Google Search"}
      </button>
      {error && <div className="text-xs text-rose-300 mt-2">{error}</div>}
      {result && (
        <div className="mt-3 space-y-2">
          <div className={`inline-block text-xs font-semibold px-3 py-1 rounded-full border ${VERDICT_STYLE[result.verdict]}`}>{result.verdict}</div>
          {result.summary && <p className="text-xs leading-relaxed">{result.summary}</p>}
          {result.reasons.length > 0 && (
            <ul className="text-xs text-white/80 space-y-1">
              {result.reasons.map((r, i) => (
                <li key={i}>• {r}</li>
              ))}
            </ul>
          )}
          {result.safety && <p className="text-[11px] text-amber-200">🛡️ {result.safety}</p>}
          {result.sources.length > 0 && (
            <div>
              <div className="text-[10px] uppercase tracking-widest text-white/50 mb-1">Sources</div>
              <ul className="space-y-0.5">
                {result.sources.map((s) => (
                  <li key={s.uri} className="text-[11px] truncate">
                    <a href={s.uri} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 text-sky-300">
                      {s.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      <p className="text-[10px] text-white/40 mt-3">Never share an OTP, UPI PIN or password with anyone. Report fraud at cybercrime.gov.in or call 1930.</p>
    </Card>
  );
}
