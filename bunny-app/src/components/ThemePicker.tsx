import React, { useEffect, useRef, useState } from "react";
import type { BgKind } from "../lib/themes";

/** One row in the theme picker preview — tiny canvas that mimics the real bg. */
function MiniPreview({ kind, colors }: { kind: BgKind; colors: string[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const W = (c.width = 72);
    const H = (c.height = 44);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, colors[0]);
    g.addColorStop(1, colors[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const dot = (x: number, y: number, r: number, col: string) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
    };
    switch (kind) {
      case "stars":
        dot(14, 12, 1.5, "#fff"); dot(40, 26, 1, "#fff"); dot(58, 10, 1.4, "#fff"); dot(30, 34, 1, "#fff");
        break;
      case "hearts":
        ctx.font = "9px serif"; ctx.fillStyle = colors[2];
        ctx.fillText("♥", 16, 20); ctx.fillText("♥", 44, 30); ctx.fillText("♥", 30, 12);
        break;
      case "petals":
        ctx.fillStyle = colors[2];
        [[12, 14, 0.6], [38, 22, -0.4], [56, 32, 0.2]].forEach(([x, y, r]) => {
          ctx.save(); ctx.translate(x, y); ctx.rotate(r);
          ctx.beginPath(); ctx.ellipse(0, 0, 6, 3, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        });
        break;
      case "bubbles":
        ctx.strokeStyle = colors[2];
        ctx.beginPath(); ctx.arc(20, 16, 7, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(50, 30, 5, 0, Math.PI * 2); ctx.stroke();
        break;
      case "snow":
        dot(18, 14, 2, "#fff"); dot(44, 26, 1.6, "#fff"); dot(30, 32, 1.8, "#fff");
        break;
      case "waves":
        ctx.strokeStyle = colors[2]; ctx.lineWidth = 1.4;
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          for (let x = 0; x <= W; x += 4) {
            const y = 14 + k * 10 + Math.sin(x * 0.1 + k) * 4;
            x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        break;
      case "grid":
        ctx.strokeStyle = colors[2]; ctx.globalAlpha = 0.5;
        for (let x = 0; x <= W; x += 12) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
        for (let y = 0; y <= H; y += 12) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
        ctx.globalAlpha = 1;
        break;
      case "orbs":
        dot(22, 18, 9, colors[2] + "55"); dot(52, 30, 6, colors[3] + "44");
        break;
      case "shootingStars":
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(54, 8); ctx.lineTo(30, 24); ctx.stroke();
        dot(28, 25, 1.6, "#fff");
        break;
      case "fireflies":
        dot(20, 18, 2, colors[2]); dot(46, 14, 1.5, colors[3]); dot(34, 32, 2.2, colors[2]);
        break;
      default:
        dot(16, 14, 2, colors[2]); dot(40, 28, 1.6, colors[3]); dot(58, 16, 1.2, colors[2]); dot(30, 34, 1.4, colors[3]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, colors.join("|")]);
  return <canvas ref={ref} className="w-full h-full rounded-xl" />;
}

interface Props {
  themes: {
    id: string;
    name: string;
    emoji: string;
    kind: BgKind;
    palette: { bgTop: string; bgBottom: string; particle: string[] };
  }[];
  selectedId: string;
  onSelect: (id: string) => void;
}

export default function ThemePicker({ themes, selectedId, onSelect }: Props) {
  const [q, setQ] = useState("");
  const filtered = themes.filter(
    (t) => !q || t.name.toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <div className="text-xs uppercase tracking-widest text-white/60">
          Background · {themes.length} themes
        </div>
      </div>
      <input
        type="text"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search themes…"
        className="w-full mb-3 text-sm"
        style={{ padding: "8px 12px" }}
      />
      <div className="grid grid-cols-3 xs:grid-cols-4 sm:grid-cols-5 gap-2 max-h-60 overflow-y-auto scrollbar-thin pr-1">
        {filtered.map((t) => {
          const active = t.id === selectedId;
          return (
            <button
              key={t.id}
              onClick={() => onSelect(t.id)}
              title={t.name}
              className={`group relative rounded-xl overflow-hidden border transition-all duration-200 ${
                active
                  ? "border-white/80 scale-[1.04] shadow-glow"
                  : "border-white/10 hover:border-white/40 hover:scale-[1.03]"
              }`}
            >
              <div className="aspect-[72/44]">
                <MiniPreview
                  kind={t.kind}
                  colors={[t.palette.bgTop, t.palette.bgBottom, ...t.palette.particle]}
                />
              </div>
              <div className="absolute inset-x-0 bottom-0 bg-black/45 backdrop-blur-[2px] px-1 py-0.5">
                <div className="text-[9px] leading-tight truncate text-white/90 text-center">
                  {t.emoji} {t.name}
                </div>
              </div>
              {active && (
                <span className="absolute top-1 right-1 w-3.5 h-3.5 rounded-full bg-white text-[8px] flex items-center justify-center text-black font-bold">
                  ✓
                </span>
              )}
            </button>
          );
        })}
        {!filtered.length && (
          <div className="col-span-full text-center text-white/40 text-xs py-6">
            No themes match "{q}"
          </div>
        )}
      </div>
    </div>
  );
}
