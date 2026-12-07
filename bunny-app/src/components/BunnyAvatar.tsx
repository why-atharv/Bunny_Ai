import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import type { ConnState } from "../types";
import type { Outfit } from "../lib/outfits";
import { outfitArt, TORSO } from "./BunnyOutfit";

export interface AudioLevels {
  speak: number; // 0..1 — Bunny's voice output
  mic: number; // 0..1 — user's microphone
}

interface Props {
  state: ConnState;
  outfit: Outfit;
  accent?: string;
  userName?: string | null;
  /** Polled every animation frame — keeps audio levels out of React state. */
  getLevels?: () => AudioLevels;
  /** Hide the status pill (used on the lock screen). */
  compact?: boolean;
}

type Pt = [number, number];

const LINE = "#e29ab7";
const EYE_DARK = "#3a1230";
const EYES: Pt[] = [
  [194, 314],
  [306, 314],
];
// Ear rest pose: base point, angle (rad, 0 = straight up), bend at the middle.
const EAR_REST = [
  { base: [200, 206] as Pt, a: -0.24, b: -0.06 },
  { base: [300, 206] as Pt, a: 0.3, b: 0.55 }, // the cute floppy one
];
const EAR_LEN = 188;
const EAR_W = 76;

const HEAD =
  "M 250 178 C 330 178 380 225 380 292 C 380 340 372 378 330 396 C 300 410 275 412 250 412 " +
  "C 225 412 200 410 170 396 C 128 378 120 340 120 292 C 120 225 170 178 250 178 Z";

/** Bezier outline for a bendable ear from its spine (base → middle → tip). */
function earGeometry(base: Pt, a: number, b: number, len: number, w: number) {
  const dir = (t: number): Pt => [Math.sin(t), -Math.cos(t)];
  const perp = (t: number): Pt => [Math.cos(t), Math.sin(t)];
  const add = (p: Pt, v: Pt, k: number): Pt => [p[0] + v[0] * k, p[1] + v[1] * k];
  const a1 = a + b / 2;
  const a2 = a + b;
  const mid = add(base, dir(a), len * 0.5);
  const tip = add(mid, dir(a2), len * 0.5);
  const w0 = (w * 0.62) / 2;
  const w1 = w / 2;
  const L0 = add(base, perp(a), -w0);
  const R0 = add(base, perp(a), w0);
  const L1 = add(mid, perp(a1), -w1);
  const R1 = add(mid, perp(a1), w1);
  const tl = add(add(tip, perp(a2), -w1), dir(a2), w * 0.14);
  const tr = add(add(tip, perp(a2), w1), dir(a2), w * 0.14);
  const f = (p: Pt) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
  const d =
    `M ${f(L0)} C ${f(add(L0, dir(a), len * 0.18))} ${f(add(L1, dir(a1), -len * 0.16))} ${f(L1)} ` +
    `C ${f(add(L1, dir(a1), len * 0.2))} ${f(tl)} ${f(tip)} ` +
    `C ${f(tr)} ${f(add(R1, dir(a1), len * 0.2))} ${f(R1)} ` +
    `C ${f(add(R1, dir(a1), -len * 0.16))} ${f(add(R0, dir(a), len * 0.18))} ${f(R0)} Z`;
  return { d, mid, angle: (a1 * 180) / Math.PI };
}

export default function BunnyAvatar({ state, outfit, accent = "#ff5ec4", userName, getLevels, compact }: Props) {
  const uid = "bn" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const bodyRef = useRef<SVGGElement>(null);
  const headRef = useRef<SVGGElement>(null);
  const earOuter = [useRef<SVGPathElement>(null), useRef<SVGPathElement>(null)];
  const earInner = [useRef<SVGPathElement>(null), useRef<SVGPathElement>(null)];
  const earAcc = [useRef<SVGGElement>(null), useRef<SVGGElement>(null)];
  const eyeOpen = [useRef<SVGGElement>(null), useRef<SVGGElement>(null)];
  const iris = [useRef<SVGGElement>(null), useRef<SVGGElement>(null)];
  const happyRef = useRef<SVGGElement>(null);
  const browsRef = useRef<SVGGElement>(null);
  const mouthIdle = useRef<SVGGElement>(null);
  const mouthOpen = useRef<SVGPathElement>(null);
  const tongue = useRef<SVGEllipseElement>(null);
  const blushRef = useRef<SVGGElement>(null);
  const haloRef = useRef<SVGCircleElement>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const levelsRef = useRef(getLevels);
  levelsRef.current = getLevels;
  const boopRef = useRef({ at: -10, pending: false });

  const [hearts, setHearts] = useState<{ id: number; x: number; r: number }[]>([]);
  const [popKey, setPopKey] = useState(0);
  useEffect(() => setPopKey((k) => k + 1), [outfit.id]);

  const art = useMemo(() => outfitArt(outfit.id, outfit.colors, uid), [outfit, uid]);

  // Single persistent animation loop — reads props through refs, writes SVG attributes directly.
  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const amp = reduce ? 0.3 : 1;
    const clamp = (v: number, lo = -1, hi = 1) => Math.max(lo, Math.min(hi, v));

    let ptrX = 0;
    let ptrY = 0;
    let lastPtr = -1e9;
    const onPtr = (e: PointerEvent) => {
      const r = wrapRef.current?.getBoundingClientRect();
      if (!r) return;
      ptrX = clamp((e.clientX - (r.left + r.width / 2)) / (r.width * 0.8));
      ptrY = clamp((e.clientY - (r.top + r.height * 0.6)) / (r.height * 0.8));
      lastPtr = performance.now();
    };
    window.addEventListener("pointermove", onPtr, { passive: true });

    let raf = 0;
    let last = performance.now();
    let t = 0;
    let gx = 0, gy = 0, idleGX = 0, idleGY = 0, nextSaccade = 0;
    let speak = 0, mic = 0, mouth = 0;
    let tilt = 0, prevTilt = 0, bob = 0, perk = 0, brow = 0;
    let blinkAt = -1, nextBlink = 1.2, dbl = false;
    let happy = 0, happyUntil = 0, nextHappy = 2;
    let nextTwitch = 2.5;
    const ears = [
      { a: 0, va: 0, b: 0, vb: 0 },
      { a: 0, va: 0, b: 0, vb: 0 },
    ];

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      const wall = now / 1000;
      const st = stateRef.current;
      const speaking = st === "speaking";
      const listening = st === "listening";
      const connecting = st === "connecting";

      const lv = levelsRef.current?.() ?? { speak: 0, mic: 0 };
      speak += (lv.speak - speak) * (lv.speak > speak ? 0.55 : 0.2);
      mic += (lv.mic - mic) * 0.2;

      // Boop (tap) reaction
      const boop = boopRef.current;
      if (boop.pending) {
        boop.pending = false;
        boop.at = wall;
        happyUntil = t + 1.3;
        ears[0].va -= 3;
        ears[1].va += 3;
        ears[1].vb -= 5;
      }
      const boopAge = wall - boop.at;
      const squash = boopAge < 0.7 ? Math.sin((boopAge / 0.7) * Math.PI) * Math.exp(-boopAge * 3) : 0;

      // Gaze: follow the pointer, otherwise glance around
      let tgx: number, tgy: number;
      if (now - lastPtr < 2500) {
        tgx = ptrX;
        tgy = ptrY;
      } else {
        if (t > nextSaccade) {
          const centre = Math.random() < 0.4;
          idleGX = centre ? 0 : (Math.random() * 2 - 1) * 0.75;
          idleGY = centre ? 0 : (Math.random() * 2 - 1) * 0.45;
          nextSaccade = t + 1.4 + Math.random() * 2.6;
        }
        tgx = idleGX;
        tgy = idleGY;
      }
      if (speaking) {
        tgx *= 0.35;
        tgy *= 0.35;
      }
      const gk = Math.min(1, dt * 12);
      gx += (tgx - gx) * gk;
      gy += (tgy - gy) * gk;

      // Head & body
      const breathe = Math.sin(t * 1.7);
      const targetTilt =
        (gx * 4 + Math.sin(t * 0.65) * 1.8 + (listening ? 6 : 0) + (speaking ? Math.sin(t * 2.2) * 2.4 : 0)) * amp;
      prevTilt = tilt;
      tilt += (targetTilt - tilt) * Math.min(1, dt * 3);
      const tiltVel = (tilt - prevTilt) / Math.max(dt, 0.001);
      const targetBob = (breathe * 2.2 - speak * 6 - mic * 2.5) * amp;
      bob += (targetBob - bob) * Math.min(1, dt * 10);

      const sx = 1 + squash * 0.06;
      const sy = 1 - squash * 0.08;
      headRef.current?.setAttribute(
        "transform",
        `translate(${(gx * 6 * amp).toFixed(2)} ${bob.toFixed(2)}) rotate(${tilt.toFixed(2)} 250 360) ` +
          `translate(250 410) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(-250 -410)`
      );
      bodyRef.current?.setAttribute(
        "transform",
        `rotate(${(-tilt * 0.22).toFixed(2)} 250 520) translate(250 500) scale(${(1 + breathe * 0.006 * amp).toFixed(4)} ${(1 + breathe * 0.014 * amp).toFixed(4)}) translate(-250 -500)`
      );

      // Ears: damped springs, perk up when listening, droop when sleepy
      const perkTarget = listening ? 1 : speaking ? 0.35 + speak * 0.6 : connecting ? -0.7 : 0;
      perk += (perkTarget - perk) * Math.min(1, dt * 4);
      if (t > nextTwitch && !reduce) {
        const e = ears[Math.random() < 0.5 ? 0 : 1];
        e.va += (Math.random() < 0.5 ? -1 : 1) * 2.4;
        e.vb += 3;
        nextTwitch = t + 2.5 + Math.random() * 4.5;
      }
      ears.forEach((e, i) => {
        const side = i === 0 ? -1 : 1;
        const ta =
          side * -perk * 0.1 + Math.sin(t * 1.3 + i * 2) * 0.03 * amp + side * speak * Math.sin(t * 10 + i) * 0.05 - tiltVel * 0.0025;
        const tb = i === 1 ? -perk * 0.42 : -perk * 0.06 + Math.max(0, -perk) * 0.25 * side;
        e.va += ((ta - e.a) * 70 - e.va * 9) * dt;
        e.vb += ((tb - e.b) * 55 - e.vb * 7) * dt;
        e.a += e.va * dt;
        e.b += e.vb * dt;
        const rest = EAR_REST[i];
        const outer = earGeometry(rest.base, rest.a + e.a, rest.b + e.b, EAR_LEN, EAR_W);
        const innerBase: Pt = [
          rest.base[0] + Math.sin(rest.a + e.a) * 16,
          rest.base[1] - Math.cos(rest.a + e.a) * 16,
        ];
        const inner = earGeometry(innerBase, rest.a + e.a, rest.b + e.b, EAR_LEN * 0.8, EAR_W * 0.5);
        earOuter[i].current?.setAttribute("d", outer.d);
        earInner[i].current?.setAttribute("d", inner.d);
        earAcc[i].current?.setAttribute(
          "transform",
          `translate(${outer.mid[0].toFixed(1)} ${outer.mid[1].toFixed(1)}) rotate(${outer.angle.toFixed(1)})`
        );
      });

      // Blink (with the occasional double blink)
      if (t > nextBlink && blinkAt < 0) {
        blinkAt = t;
        dbl = Math.random() < 0.25;
        nextBlink = t + 2.2 + Math.random() * 3.4;
      }
      let lid = 1;
      if (blinkAt >= 0) {
        const bt = t - blinkAt;
        const dur = 0.15;
        if (bt < dur) lid = 1 - Math.sin((bt / dur) * Math.PI);
        else if (dbl && bt > 0.24 && bt < 0.24 + dur) lid = 1 - Math.sin(((bt - 0.24) / dur) * Math.PI);
        else if (bt > (dbl ? 0.24 + dur : dur)) blinkAt = -1;
      }
      if (connecting) lid = Math.min(lid, 0.5 + Math.sin(t * 2.4) * 0.12);

      // Happy ^^ eyes: on boop, and now and then while chatting
      if (speaking && t > nextHappy && speak > 0.25) {
        happyUntil = t + 1.1;
        nextHappy = t + 3.5 + Math.random() * 4;
      }
      happy += ((t < happyUntil ? 1 : 0) - happy) * Math.min(1, dt * 14);

      const eyeScale = Math.max(0.06, lid) * (1 - happy * 0.94);
      EYES.forEach(([cx, cy], i) => {
        eyeOpen[i].current?.setAttribute(
          "transform",
          `translate(${cx} ${cy}) scale(1 ${eyeScale.toFixed(3)}) translate(${-cx} ${-cy})`
        );
        eyeOpen[i].current?.setAttribute("opacity", (1 - happy).toFixed(2));
        iris[i].current?.setAttribute("transform", `translate(${(gx * 8).toFixed(2)} ${(gy * 6).toFixed(2)})`);
      });
      happyRef.current?.setAttribute("opacity", happy.toFixed(2));

      const browTarget = listening ? -6 : connecting ? 3 : speaking ? -speak * 5 : 0;
      brow += (browTarget - brow) * Math.min(1, dt * 8);
      browsRef.current?.setAttribute("transform", `translate(0 ${brow.toFixed(2)})`);

      // Lip-sync
      const mTarget = speaking ? clamp(speak * 1.5, 0, 1) : boopAge < 0.9 ? 0.35 : 0;
      mouth += (mTarget - mouth) * 0.4;
      if (mouthOpen.current && tongue.current && mouthIdle.current) {
        const m = mouth;
        const wob = Math.sin(t * 15) * m * 1.6;
        const w = 9 + 9 * m + wob;
        const h = 3 + 17 * m;
        const cy = 354;
        mouthOpen.current.setAttribute(
          "d",
          `M ${250 - w} ${cy} Q 250 ${cy - 2 - m * 3} ${250 + w} ${cy} Q ${250 + w * 0.9} ${cy + h} 250 ${cy + h} Q ${250 - w * 0.9} ${cy + h} ${250 - w} ${cy} Z`
        );
        tongue.current.setAttribute("cy", (cy + h * 0.74).toFixed(1));
        tongue.current.setAttribute("rx", (w * 0.55).toFixed(1));
        tongue.current.setAttribute("ry", Math.max(0.5, h * 0.3).toFixed(1));
        const open = m > 0.05 ? 1 : 0;
        mouthOpen.current.parentElement?.setAttribute("opacity", String(open));
        mouthIdle.current.setAttribute("opacity", String(1 - open));
      }

      blushRef.current?.setAttribute("opacity", (0.55 + happy * 0.35 + (listening ? 0.1 : 0)).toFixed(2));
      haloRef.current?.setAttribute("r", (204 + speak * 10).toFixed(1));
      svgRef.current?.style.setProperty("--lvl", speak.toFixed(3));

      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPtr);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onBoop = () => {
    boopRef.current.pending = true;
    const batch = Array.from({ length: 4 }, (_, i) => ({
      id: Date.now() + i + Math.random(),
      x: 30 + Math.random() * 40,
      r: Math.random() * 40 - 20,
    }));
    setHearts((h) => [...h, ...batch].slice(-16));
    const ids = new Set(batch.map((b) => b.id));
    setTimeout(() => setHearts((h) => h.filter((x) => !ids.has(x.id))), 1500);
  };

  const c = outfit.colors;
  const id = (s: string) => `${uid}-${s}`;
  const label =
    state === "listening"
      ? `Listening${userName ? `, ${userName} Sir` : ", Sir"}…`
      : state === "speaking"
      ? "Speaking"
      : state === "connecting"
      ? "Waking up…"
      : `Tap the mic · Hi Sir~`;

  return (
    <div ref={wrapRef} className="relative w-full mx-auto aspect-square max-w-[420px] select-none">
      <svg
        ref={svgRef}
        viewBox="0 0 500 500"
        className="relative w-full h-full overflow-visible cursor-pointer"
        style={{ filter: `drop-shadow(0 18px 36px ${accent}55)` }}
        onPointerDown={onBoop}
        role="img"
        aria-label={`Bunny wearing ${outfit.name}`}
      >
        <defs>
          <radialGradient id={id("fur")} gradientUnits="userSpaceOnUse" cx="250" cy="250" r="280">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="45%" stopColor="#fff2f7" />
            <stop offset="80%" stopColor="#ffdbe8" />
            <stop offset="100%" stopColor="#ffc4da" />
          </radialGradient>
          <linearGradient id={id("inner")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffa9c8" />
            <stop offset="100%" stopColor="#ffd3e2" />
          </linearGradient>
          <linearGradient id={id("iris")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1d0718" />
            <stop offset="35%" stopColor={c.iris[1]} />
            <stop offset="100%" stopColor={c.iris[0]} />
          </linearGradient>
          {EYES.map(([cx, cy], i) => (
            <clipPath key={i} id={id(`eye${i}`)}>
              <ellipse cx={cx} cy={cy} rx="28" ry="34" />
            </clipPath>
          ))}
          <filter id={id("soft")} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
        </defs>

        {/* Halo */}
        <circle ref={haloRef} cx="250" cy="270" r="204" fill="none" stroke={accent} strokeWidth="6" opacity="0.55"
          style={{ filter: `drop-shadow(0 0 14px ${accent})`, transition: "stroke 0.6s" }} />
        <circle cx="250" cy="270" r="196" fill="none" stroke="#ffffff" strokeWidth="1.5" opacity="0.5" />
        {state === "speaking" && (
          <circle cx="250" cy="270" r="190" fill="none" stroke={accent} strokeWidth="2.5" opacity="0.7" className="arc-pulse" />
        )}
        {[[70, 110, 9], [430, 150, 7], [452, 360, 6], [48, 330, 5]].map(([x, y, r], i) => (
          <path key={i} className="twinkle" style={{ animationDelay: `${i * 0.6}s` }}
            transform={`translate(${x} ${y})`}
            d={`M 0 ${-r} Q ${r * 0.18} ${-r * 0.18} ${r} 0 Q ${r * 0.18} ${r * 0.18} 0 ${r} Q ${-r * 0.18} ${r * 0.18} ${-r} 0 Q ${-r * 0.18} ${-r * 0.18} 0 ${-r} Z`}
            fill={i % 2 ? accent : "#fff"} />
        ))}

        {/* Body + outfit */}
        <g ref={bodyRef}>
          <path d={TORSO} fill={`url(#${id("fur")})`} stroke={LINE} strokeWidth="2" />
          <g key={`b${popKey}`} className="outfit-pop">{art.body}</g>
        </g>

        {/* Head (ears live inside so they never detach when she tilts) */}
        <g ref={headRef}>
          {[0, 1].map((i) => (
            <g key={i}>
              <path ref={earOuter[i]} fill={`url(#${id("fur")})`} stroke={LINE} strokeWidth="2.5" strokeLinejoin="round" />
              <path ref={earInner[i]} fill={`url(#${id("inner")})`} />
              <g ref={earAcc[i]}>
                <g key={`e${popKey}`} className="outfit-pop">{i === 0 ? art.earL : art.earR}</g>
              </g>
            </g>
          ))}

          {/* Little tuft + a curly ahoge, and soft cheek fluff peeking from behind */}
          <path d="M 230 192 C 226 166 244 160 250 176 C 256 158 276 166 270 192 Z" fill={`url(#${id("fur")})`} stroke={LINE} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M 132 312 Q 112 318 118 328 Q 106 338 122 342 Q 116 354 136 352 Z" fill={`url(#${id("fur")})`} stroke={LINE} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M 368 312 Q 388 318 382 328 Q 394 338 378 342 Q 384 354 364 352 Z" fill={`url(#${id("fur")})`} stroke={LINE} strokeWidth="2.5" strokeLinejoin="round" />

          <path d={HEAD} fill={`url(#${id("fur")})`} stroke={LINE} strokeWidth="2.5" />
          <path d="M 250 186 C 246 168 258 156 268 162 C 276 167 270 178 262 175" stroke={LINE} strokeWidth="3" strokeLinecap="round" fill="none" />
          {/* Soft forehead shine */}
          <ellipse cx="226" cy="222" rx="34" ry="16" fill="#fff" opacity="0.55" transform="rotate(-12 226 222)" />

          {/* Blush — big, round and close under the eyes */}
          <g ref={blushRef} opacity="0.6">
            <ellipse cx="166" cy="352" rx="27" ry="17" fill="#ff7aa8" filter={`url(#${id("soft")})`} />
            <ellipse cx="334" cy="352" rx="27" ry="17" fill="#ff7aa8" filter={`url(#${id("soft")})`} />
            <path d="M 158 347 l -4 8 M 167 347 l -4 8 M 176 347 l -4 8 M 326 347 l -4 8 M 335 347 l -4 8 M 344 347 l -4 8"
              stroke="#ff5c95" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
            <circle cx="152" cy="343" r="2.4" fill="#fff" />
            <circle cx="320" cy="343" r="2.4" fill="#fff" />
          </g>

          {/* Brows — thin, high and innocent */}
          <g ref={browsRef} stroke="#eaa3c0" strokeWidth="3" strokeLinecap="round" fill="none">
            <path d="M 178 262 Q 192 255 206 259" />
            <path d="M 294 259 Q 308 255 322 262" />
          </g>

          {/* Eyes — big, round, glossy */}
          {EYES.map(([cx, cy], i) => {
            const outer = i === 0 ? -1 : 1;
            return (
              <g key={i} ref={eyeOpen[i]}>
                <ellipse cx={cx} cy={cy} rx="31" ry="37" fill={EYE_DARK} />
                <g clipPath={`url(#${id(`eye${i}`)})`}>
                  <g ref={iris[i]}>
                    <ellipse cx={cx} cy={cy + 3} rx="27" ry="32" fill={`url(#${id("iris")})`} />
                    <ellipse cx={cx} cy={cy + 14} rx="20" ry="14" fill={c.iris[0]} opacity="0.55" />
                    <ellipse cx={cx} cy={cy + 2} rx="10" ry="13" fill="#1d0718" />
                    <ellipse cx={cx - 10} cy={cy - 13} rx="12" ry="14" fill="#fff" />
                    <circle cx={cx + 11} cy={cy + 14} r="5.5" fill="#fff" opacity="0.9" />
                    <circle cx={cx + 3} cy={cy + 21} r="2.4" fill="#fff" opacity="0.8" />
                    <path d={`M ${cx + 11} ${cy - 16} l 1.8 4.6 l 4.6 1.8 l -4.6 1.8 l -1.8 4.6 l -1.8 -4.6 l -4.6 -1.8 l 4.6 -1.8 Z`} fill="#fff" />
                  </g>
                </g>
                {/* Soft upper lash line with two tiny curled lashes */}
                <path d={`M ${cx - 31} ${cy - 6} Q ${cx} ${cy - 56} ${cx + 31} ${cy - 6}`}
                  stroke={EYE_DARK} strokeWidth="4.5" strokeLinecap="round" fill="none" />
                <path d={`M ${cx + outer * 27} ${cy - 20} q ${outer * 7} -2 ${outer * 9} -8 M ${cx + outer * 30} ${cy - 11} q ${outer * 7} 0 ${outer * 10} -4`}
                  stroke={EYE_DARK} strokeWidth="3" strokeLinecap="round" fill="none" />
              </g>
            );
          })}
          <g ref={happyRef} opacity="0" stroke={EYE_DARK} strokeWidth="5.5" strokeLinecap="round" fill="none">
            {EYES.map(([cx, cy], i) => (
              <path key={i} d={`M ${cx - 24} ${cy + 6} Q ${cx} ${cy - 22} ${cx + 24} ${cy + 6}`} />
            ))}
          </g>

          {/* Tiny nose + little open smile */}
          <path d="M 246 341 Q 250 338 254 341 Q 251 346 250 346 Q 249 346 246 341 Z" fill="#ff7fab" />
          <g ref={mouthIdle}>
            <path d="M 241 353 Q 250 352 259 353 Q 257 364 250 364 Q 243 364 241 353 Z" fill="#a8285a" stroke="#c2416f" strokeWidth="1.5" strokeLinejoin="round" />
            <ellipse cx="250" cy="360" rx="4.6" ry="2.6" fill="#ff8fb3" />
          </g>
          <g opacity="0">
            <path ref={mouthOpen} fill="#8e1f4c" stroke="#c2416f" strokeWidth="2" strokeLinejoin="round" />
            <ellipse ref={tongue} cx="250" cy="360" rx="5" ry="2" fill="#ff7fa8" />
          </g>

          <g key={`h${popKey}`} className="outfit-pop">{art.head}</g>
        </g>
      </svg>

      {/* Boop hearts */}
      <div className="pointer-events-none absolute inset-0 overflow-visible">
        {hearts.map((h) => (
          <svg key={h.id} viewBox="-10 -10 20 16" className="heart-rise absolute w-6 h-6"
            style={{ left: `${h.x}%`, top: "38%", ["--r" as any]: `${h.r}deg` }}>
            <path d="M 0 4 C -7 -1 -8 -7 -4 -8 C -2 -8.5 -0.5 -7 0 -5.5 C 0.5 -7 2 -8.5 4 -8 C 8 -7 7 -1 0 4 Z" fill={accent} />
          </svg>
        ))}
      </div>

      {!compact && (
        <div className="absolute top-full mt-1 left-1/2 -translate-x-1/2 glass-strong px-4 py-1.5 rounded-full text-[11px] uppercase tracking-[0.22em] flex items-center gap-2 text-white whitespace-nowrap">
          <span className="w-2 h-2 rounded-full" style={{ background: accent, boxShadow: `0 0 10px ${accent}` }} />
          {label}
          <span className="text-white/50 normal-case tracking-normal">· {outfit.emoji}</span>
        </div>
      )}
    </div>
  );
}
