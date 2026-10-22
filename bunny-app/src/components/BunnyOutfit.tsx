import React from "react";
import type { OutfitColors, OutfitId } from "../lib/outfits";

/**
 * SVG art for each outfit, split into layers so BunnyAvatar can stack them
 * correctly:
 *   body  — drawn over the fur torso (moves with breathing)
 *   head  — drawn on top of the face (moves with the head)
 *   earL / earR — drawn in ear-local space: origin at the ear's middle,
 *                 "up" is -y, so they follow the ear physics.
 * Coordinates assume the 500×500 avatar viewBox: head centre (250,292),
 * rx 130 / ry 114, ear bases at (200,205) and (300,205).
 */

export interface OutfitArt {
  body: React.ReactNode;
  head?: React.ReactNode;
  earL?: React.ReactNode;
  earR?: React.ReactNode;
}

export const TORSO =
  "M 108 500 C 112 440 160 402 250 400 C 340 402 388 440 392 500 Z";

const Mirror = ({ children }: { children: React.ReactNode }) => (
  <g transform="translate(500 0) scale(-1 1)">{children}</g>
);

const Bow = ({
  x = 0, y = 0, s = 1, fill, stroke, tails = 1,
}: { x?: number; y?: number; s?: number; fill: string; stroke: string; tails?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} strokeLinejoin="round">
    <path
      d={`M -3 3 C -8 ${12 * tails} -13 ${22 * tails} -18 ${32 * tails} L -9 ${29 * tails} L -5 ${36 * tails} C -2 ${24 * tails} 0 ${12 * tails} 0 4 Z`}
      fill={fill} stroke={stroke} strokeWidth="2"
    />
    <path
      d={`M 3 3 C 8 ${12 * tails} 13 ${22 * tails} 18 ${32 * tails} L 9 ${29 * tails} L 5 ${36 * tails} C 2 ${24 * tails} 0 ${12 * tails} 0 4 Z`}
      fill={fill} stroke={stroke} strokeWidth="2"
    />
    <path d="M 0 0 C -6 -15 -31 -21 -33 -4 C -34 11 -12 13 0 0 Z" fill={fill} stroke={stroke} strokeWidth="2.2" />
    <path d="M 0 0 C 6 -15 31 -21 33 -4 C 34 11 12 13 0 0 Z" fill={fill} stroke={stroke} strokeWidth="2.2" />
    <path d="M -24 -8 C -18 -12 -10 -9 -6 -4 M 24 -8 C 18 -12 10 -9 6 -4" stroke="#fff" strokeOpacity="0.55" strokeWidth="2" fill="none" strokeLinecap="round" />
    <ellipse rx="6.5" ry="7.5" fill={fill} stroke={stroke} strokeWidth="2.2" />
  </g>
);

const Heart = ({ x, y, s = 1, fill }: { x: number; y: number; s?: number; fill: string }) => (
  <path
    transform={`translate(${x} ${y}) scale(${s})`}
    d="M 0 4 C -7 -1 -8 -7 -4 -8 C -2 -8.5 -0.5 -7 0 -5.5 C 0.5 -7 2 -8.5 4 -8 C 8 -7 7 -1 0 4 Z"
    fill={fill}
  />
);

const Star = ({ x, y, r = 6, fill, cls }: { x: number; y: number; r?: number; fill: string; cls?: string }) => (
  <path
    className={cls}
    transform={`translate(${x} ${y})`}
    d={`M 0 ${-r} Q ${r * 0.18} ${-r * 0.18} ${r} 0 Q ${r * 0.18} ${r * 0.18} 0 ${r} Q ${-r * 0.18} ${r * 0.18} ${-r} 0 Q ${-r * 0.18} ${-r * 0.18} 0 ${-r} Z`}
    fill={fill}
  />
);

const Daisy = ({ x, y, s = 1, petal, center }: { x: number; y: number; s?: number; petal: string; center: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
      <ellipse key={a} cx="0" cy="-7" rx="3.6" ry="7" fill={petal} stroke="#00000014" transform={`rotate(${a})`} />
    ))}
    <circle r="4.6" fill={center} />
    <circle r="1.6" cx="-1.4" cy="-1.4" fill="#fff" opacity="0.6" />
  </g>
);

const Butterfly = ({ x, y, s = 1, a, b }: { x: number; y: number; s?: number; a: string; b: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s}) rotate(-18)`}>
    <ellipse cx="-8" cy="-5" rx="9" ry="7" fill={a} transform="rotate(-25 -8 -5)" />
    <ellipse cx="8" cy="-5" rx="9" ry="7" fill={a} transform="rotate(25 8 -5)" />
    <ellipse cx="-6" cy="6" rx="5.5" ry="4.5" fill={b} />
    <ellipse cx="6" cy="6" rx="5.5" ry="4.5" fill={b} />
    <rect x="-1.4" y="-9" width="2.8" height="18" rx="1.4" fill="#2a1438" />
  </g>
);

const Shell = ({ x, y, s = 1, fill, line }: { x: number; y: number; s?: number; fill: string; line: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M 0 10 L -15 -4 Q -8 -16 0 -16 Q 8 -16 15 -4 Z" fill={fill} stroke={line} strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M 0 10 L -8 -13 M 0 10 L 0 -16 M 0 10 L 8 -13" stroke={line} strokeWidth="1.2" />
  </g>
);

const Pearls = ({ from, to, sag, n, fill }: { from: [number, number]; to: [number, number]; sag: number; n: number; fill: string }) => (
  <g>
    {Array.from({ length: n }, (_, i) => {
      const t = i / (n - 1);
      const x = from[0] + (to[0] - from[0]) * t;
      const y = from[1] + (to[1] - from[1]) * t + Math.sin(Math.PI * t) * sag;
      return (
        <g key={i}>
          <circle cx={x} cy={y} r="4.2" fill={fill} stroke="#00000022" strokeWidth="1" />
          <circle cx={x - 1.3} cy={y - 1.3} r="1.3" fill="#fff" />
        </g>
      );
    })}
  </g>
);

/** Arc of points over the top of the head, for crowns. */
const crownPoint = (deg: number, grow = 0): [number, number] => {
  const r = (deg * Math.PI) / 180;
  return [250 + (130 + grow) * Math.cos(r), 292 + (114 + grow) * Math.sin(r)];
};

const Snowflake = ({ x, y, s = 1, stroke }: { x: number; y: number; s?: number; stroke: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} stroke={stroke} strokeWidth="2.6" strokeLinecap="round">
    {[0, 60, 120].map((a) => (
      <g key={a} transform={`rotate(${a})`}>
        <path d="M 0 -12 L 0 12 M -4 -9 L 0 -6 L 4 -9 M -4 9 L 0 6 L 4 9" fill="none" />
      </g>
    ))}
  </g>
);

const Headband = ({ color, line, width = 12 }: { color: string; line?: string; width?: number }) => (
  <g fill="none" strokeLinecap="round">
    <path d="M 126 292 C 120 140 380 140 374 292" stroke={color} strokeWidth={width} />
    {line && <path d="M 126 292 C 120 140 380 140 374 292" stroke={line} strokeWidth="2.4" opacity="0.9" />}
  </g>
);

export function outfitArt(id: OutfitId, c: OutfitColors, uid: string): OutfitArt {
  switch (id) {
    case "coquette":
      return {
        body: (
          <g>
            <path d={TORSO} fill={c.main} />
            {[[180, 474], [318, 470], [250, 492], [212, 498], [290, 497], [148, 496], [354, 494]].map(([x, y], i) => (
              <Heart key={i} x={x} y={y} s={0.75} fill={c.trim} />
            ))}
            <ellipse cx="146" cy="468" rx="44" ry="38" fill={c.main} stroke={c.dark} strokeWidth="2" />
            <path d="M 120 452 Q 140 438 162 446" stroke="#fff" strokeOpacity="0.6" strokeWidth="3" fill="none" strokeLinecap="round" />
            <Mirror>
              <ellipse cx="146" cy="468" rx="44" ry="38" fill={c.main} stroke={c.dark} strokeWidth="2" />
              <path d="M 120 452 Q 140 438 162 446" stroke="#fff" strokeOpacity="0.6" strokeWidth="3" fill="none" strokeLinecap="round" />
            </Mirror>
            <path d="M 250 408 C 226 406 194 414 182 430 C 186 450 220 454 248 436 Z" fill={c.trim} stroke={c.dark} strokeWidth="1.6" />
            <Mirror>
              <path d="M 250 408 C 226 406 194 414 182 430 C 186 450 220 454 248 436 Z" fill={c.trim} stroke={c.dark} strokeWidth="1.6" />
            </Mirror>
            <path d="M 186 434 C 194 448 222 452 244 438 M 314 434 C 306 448 278 452 256 438" stroke={c.dark} strokeOpacity="0.45" strokeDasharray="1 5" strokeWidth="3.4" strokeLinecap="round" fill="none" />
            <Bow x={250} y={436} s={0.62} fill={c.accent} stroke={c.dark} />
          </g>
        ),
        earR: <Bow x={0} y={22} s={1.05} fill={c.accent} stroke={c.dark} />,
        head: (
          <g>
            <circle cx="170" cy="226" r="5" fill="#fff" stroke="#00000022" />
            <circle cx="183" cy="214" r="4.4" fill="#fff" stroke="#00000022" />
            <circle cx="197" cy="205" r="3.8" fill="#fff" stroke="#00000022" />
          </g>
        ),
      };

    case "ballet":
      return {
        body: (
          <g>
            <path d={TORSO} fill={c.main} />
            <path d="M 206 404 L 250 476 L 294 404 Z" fill={c.accent} opacity="0.75" />
            <path d="M 108 500 C 112 440 160 404 214 404 L 304 500 Z" fill={c.main} stroke={c.dark} strokeWidth="1.8" />
            <path d="M 392 500 C 388 440 340 404 286 404 L 196 500 Z" fill={c.main} stroke={c.dark} strokeWidth="1.8" />
            <path d="M 220 412 L 296 498 M 280 412 L 206 498" stroke="#fff" strokeOpacity="0.45" strokeWidth="2" fill="none" />
            <Bow x={330} y={470} s={0.5} fill={c.accent} stroke={c.dark} tails={1.4} />
            <Pearls from={[206, 410]} to={[294, 410]} sag={26} n={13} fill={c.trim} />
          </g>
        ),
        earL: <Bow x={0} y={24} s={0.78} fill={c.accent} stroke={c.dark} tails={1.8} />,
        earR: <Bow x={0} y={24} s={0.78} fill={c.accent} stroke={c.dark} tails={1.8} />,
      };

    case "y2k":
      return {
        body: (
          <g>
            <path d={TORSO} fill={c.main} />
            <path d="M 116 454 Q 250 438 384 454 M 110 480 Q 250 464 390 480" stroke={c.dark} strokeOpacity="0.45" strokeWidth="2.4" fill="none" />
            <path d="M 112 488 L 388 488 L 392 500 L 108 500 Z" fill={c.accent} />
            <path d="M 250 424 L 250 488" stroke={c.trim} strokeWidth="3" />
            <rect x="245" y="440" width="10" height="16" rx="3" fill={c.trim} />
            <path d="M 190 422 C 194 396 306 396 310 422 C 300 436 200 436 190 422 Z" fill={c.main} stroke={c.dark} strokeWidth="2" />
            <Star x={250} y={426} r={9} fill={c.trim} cls="twinkle" />
            <Star x={160} y={466} r={6} fill={c.accent} />
            <Star x={340} y={462} r={5} fill={c.trim} />
          </g>
        ),
        head: (
          <g>
            <Butterfly x={168} y={226} s={1} a={c.trim} b={c.accent} />
            <Butterfly x={194} y={204} s={0.75} a={c.accent} b={c.trim} />
            <Butterfly x={330} y={212} s={0.65} a={c.trim} b={c.main} />
          </g>
        ),
        earL: <Star x={0} y={20} r={13} fill={c.accent} cls="twinkle" />,
      };

    case "street":
      return {
        body: (
          <g>
            <path d={TORSO} fill={c.main} />
            <path d="M 160 500 L 162 470 M 340 500 L 338 470" stroke={c.dark} strokeWidth="2" />
            <Heart x={250} y={466} s={2.6} fill={c.trim} />
            <text x="250" y="497" textAnchor="middle" fontSize="13" fontWeight="700" letterSpacing="3" fill={c.accent} style={{ fontFamily: '"Space Grotesk", system-ui, sans-serif' }}>
              BUNNY
            </text>
            <path d="M 184 420 C 194 396 306 396 316 420 C 302 444 198 444 184 420 Z" fill={c.main} stroke={c.dark} strokeWidth="2" />
            <path d="M 230 432 L 226 470 M 270 432 L 274 474" stroke={c.trim} strokeWidth="3" strokeLinecap="round" />
            <rect x="222" y="468" width="8" height="10" rx="2" fill={c.accent} />
            <rect x="270" y="472" width="8" height="10" rx="2" fill={c.accent} />
          </g>
        ),
        head: (
          <g>
            <Headband color={c.accent} />
            <Heart x={250} y={182} s={1.2} fill={c.trim} />
          </g>
        ),
      };

    case "cyber":
      return {
        body: (
          <g>
            <path d={TORSO} fill={c.main} />
            <path d="M 150 444 Q 200 430 226 470 L 226 500 M 350 444 Q 300 430 274 470 L 274 500" stroke={c.trim} strokeWidth="2.4" fill="none" className="neon" />
            <path d="M 140 456 L 362 500" stroke={c.dark} strokeWidth="14" />
            <path d="M 140 456 L 362 500" stroke={c.accent} strokeWidth="2.2" className="neon" />
            <path d="M 194 420 C 196 396 304 396 306 420 L 298 438 C 270 428 230 428 202 438 Z" fill={c.dark} stroke={c.trim} strokeWidth="2" />
            <circle cx="310" cy="470" r="8" fill={c.accent} className="neon lvl-glow" />
          </g>
        ),
        head: (
          <g>
            <Headband color={c.dark} line={c.trim} width={13} />
            <rect x="102" y="258" width="38" height="70" rx="17" fill={c.dark} stroke={c.trim} strokeWidth="2.4" />
            <rect x="112" y="272" width="18" height="42" rx="9" fill={c.accent} className="neon lvl-glow" />
            <Mirror>
              <rect x="102" y="258" width="38" height="70" rx="17" fill={c.dark} stroke={c.trim} strokeWidth="2.4" />
              <rect x="112" y="272" width="18" height="42" rx="9" fill={c.accent} className="neon lvl-glow" />
            </Mirror>
          </g>
        ),
      };

    case "moon":
      return {
        body: (
          <g>
            <path d="M 156 432 C 146 392 190 376 250 378 C 310 376 354 392 344 432 Z" fill={c.dark} />
            <path d={TORSO} fill={c.main} />
            {[[150, 470, 6], [196, 452, 4.5], [306, 456, 5], [352, 482, 6], [272, 494, 4], [214, 490, 5], [128, 494, 4]].map(([x, y, r], i) => (
              <Star key={i} x={x} y={y} r={r} fill={c.trim} cls={i % 2 ? "twinkle" : undefined} />
            ))}
            <path d="M 192 500 L 202 480 L 298 480 L 308 500" stroke={c.dark} strokeWidth="2.4" fill="none" />
            <ellipse cx="250" cy="412" rx="44" ry="11" fill={c.dark} />
            <path d="M 232 418 L 226 462 M 268 418 L 274 466" stroke={c.trim} strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="226" cy="464" r="3.4" fill={c.accent} />
            <circle cx="274" cy="468" r="3.4" fill={c.accent} />
          </g>
        ),
        head: (
          <g>
            <path transform="translate(172 224) rotate(-20)" d="M 0 -13 A 13 13 0 1 0 0 13 A 10 10 0 1 1 0 -13 Z" fill={c.trim} stroke="#00000022" />
            <Star x={190} y={210} r={5.5} fill={c.trim} cls="twinkle" />
            <Star x={160} y={246} r={3.5} fill={c.accent} />
          </g>
        ),
      };

    case "gala":
      return {
        body: (
          <g>
            <path d="M 118 500 C 122 470 140 452 162 448 C 192 444 214 454 250 472 C 286 454 308 444 338 448 C 360 452 378 470 382 500 Z" fill={c.main} stroke={c.dark} strokeWidth="2" />
            {[[170, 470], [205, 482], [240, 492], [270, 488], [300, 474], [330, 466], [355, 486], [150, 490], [190, 498], [320, 496]].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r={i % 3 ? 2 : 2.8} fill={c.trim} className="twinkle" style={{ animationDelay: `${i * 0.23}s` }} />
            ))}
            <path d="M 204 410 Q 250 450 296 410" stroke={c.trim} strokeWidth="1.8" fill="none" />
            <path d="M 250 428 L 259 437 L 250 450 L 241 437 Z" fill="#eef9ff" stroke={c.accent} strokeWidth="1.5" />
            <Star x={256} y={434} r={3} fill="#fff" cls="twinkle" />
          </g>
        ),
        head: (
          <g>
            <path d="M 210 196 L 216 170 L 230 186 L 250 156 L 270 186 L 284 170 L 290 196 Q 250 184 210 196 Z" fill={c.main} stroke={c.dark} strokeWidth="2" strokeLinejoin="round" />
            <circle cx="250" cy="176" r="4.6" fill={c.accent} />
            <circle cx="218" cy="182" r="3" fill="#eef9ff" />
            <circle cx="282" cy="182" r="3" fill="#eef9ff" />
            <Star x={250} y={160} r={5} fill="#fff" cls="twinkle" />
          </g>
        ),
      };

    case "cottagecore": {
      const crown = [200, 214, 228, 243, 258, 272, 286, 300, 314, 328, 340];
      return {
        body: (
          <g>
            <path d={TORSO} fill={c.trim} />
            <ellipse cx="146" cy="466" rx="42" ry="36" fill={c.trim} stroke={c.dark} strokeOpacity="0.4" strokeWidth="2" />
            <Mirror>
              <ellipse cx="146" cy="466" rx="42" ry="36" fill={c.trim} stroke={c.dark} strokeOpacity="0.4" strokeWidth="2" />
            </Mirror>
            <path d="M 196 446 L 176 414 M 304 446 L 324 414" stroke={c.main} strokeWidth="9" strokeLinecap="round" />
            <path d="M 176 500 L 186 444 Q 250 430 314 444 L 324 500 Z" fill={c.main} stroke={c.dark} strokeWidth="2" />
            <path d="M 236 452 L 264 466 M 264 452 L 236 466 M 236 470 L 264 484 M 264 470 L 236 484" stroke={c.trim} strokeWidth="2" strokeLinecap="round" />
            <Daisy x={296} y={480} s={0.7} petal="#fff" center={c.accent} />
          </g>
        ),
        head: (
          <g>
            {crown.map((d, i) => {
              const [x, y] = crownPoint(d, -4);
              return <ellipse key={`l${i}`} cx={x} cy={y + 4} rx="7" ry="3.4" fill={c.dark} transform={`rotate(${d + 90} ${x} ${y + 4})`} />;
            })}
            {crown.map((d, i) => {
              const [x, y] = crownPoint(d, -2);
              return i % 3 === 1 ? (
                <circle key={i} cx={x} cy={y} r="5.5" fill="#ffb3c7" stroke="#e98aa5" />
              ) : (
                <Daisy key={i} x={x} y={y} s={i % 2 ? 0.8 : 1} petal="#fff" center={c.accent} />
              );
            })}
          </g>
        ),
      };
    }

    case "academia":
      return {
        body: (
          <g>
            <path d={TORSO} fill={c.main} />
            <path d="M 212 404 L 250 474 L 288 404 Z" fill={c.trim} />
            <path d="M 212 404 L 232 434 L 250 412 Z" fill={c.trim} stroke={c.dark} strokeOpacity="0.4" strokeWidth="1.5" />
            <path d="M 288 404 L 268 434 L 250 412 Z" fill={c.trim} stroke={c.dark} strokeOpacity="0.4" strokeWidth="1.5" />
            <path d="M 204 408 L 248 484 L 226 462 L 194 450 Z" fill={c.dark} />
            <path d="M 296 408 L 252 484 L 274 462 L 306 450 Z" fill={c.dark} />
            <path d="M 156 470 L 186 470 L 172 458 Z" fill={c.trim} />
            <path d="M 152 470 L 190 470" stroke={c.dark} strokeWidth="2" />
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <path key={i} d={`M ${120 + i * 50} 500 L ${150 + i * 50} 440`} stroke={c.dark} strokeOpacity="0.18" strokeWidth="2" />
            ))}
            <Bow x={250} y={440} s={0.55} fill={c.accent} stroke="#3b0a12" tails={1.3} />
          </g>
        ),
        head: (
          <g transform="rotate(14 304 196)">
            <ellipse cx="304" cy="198" rx="76" ry="30" fill={c.accent} stroke="#3b0a12" strokeWidth="2" />
            <ellipse cx="296" cy="188" rx="52" ry="12" fill="#fff" opacity="0.14" />
            <rect x="300" y="160" width="7" height="12" rx="3" fill={c.accent} stroke="#3b0a12" strokeWidth="1.5" />
          </g>
        ),
      };

    case "cozy": {
      const cozy = (
        <g>
          <rect x="-36" y="18" width="72" height="24" rx="9" fill={c.trim} stroke={c.accent} strokeOpacity="0.5" strokeWidth="1.5" />
          {[-28, -20, -12, -4, 4, 12, 20, 28].map((x) => (
            <path key={x} d={`M ${x} 22 L ${x} 38`} stroke={c.accent} strokeOpacity="0.35" strokeWidth="2" />
          ))}
        </g>
      );
      return {
        body: (
          <g>
            <path d={TORSO} fill={c.main} />
            {[176, 214, 286, 324].map((x) => (
              <path key={x} d={`M ${x} 436 q 7 8 0 16 q -7 8 0 16 q 7 8 0 16 q -7 8 0 16`} stroke={c.dark} strokeWidth="3" fill="none" strokeLinecap="round" />
            ))}
            <path d="M 166 420 C 198 394 302 394 334 420 C 338 436 332 446 320 448 C 290 432 210 432 180 448 C 168 446 162 436 166 420 Z" fill={c.trim} />
            <path d="M 180 412 C 210 402 290 402 320 412" stroke="#00000022" strokeWidth="2" fill="none" />
            <path d="M 186 438 L 172 500 L 208 500 L 214 442 Z" fill={c.trim} />
            <path d="M 180 462 L 210 464 M 177 480 L 208 482" stroke={c.main} strokeWidth="4" />
          </g>
        ),
        earL: cozy,
        earR: cozy,
      };
    }

    case "mermaid": {
      const clip = `${uid}-mer`;
      const grad = `${uid}-merg`;
      return {
        body: (
          <g>
            <defs>
              <linearGradient id={grad} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={c.main} />
                <stop offset="55%" stopColor={c.accent} />
                <stop offset="100%" stopColor={c.main} />
              </linearGradient>
              <clipPath id={clip}>
                <path d={TORSO} />
              </clipPath>
            </defs>
            <path d={TORSO} fill={`url(#${grad})`} className="shimmer-fill" />
            <g clipPath={`url(#${clip})`} stroke={c.trim} strokeOpacity="0.55" strokeWidth="1.8" fill="none">
              {[420, 436, 452, 468, 484, 500].map((y, row) =>
                Array.from({ length: 18 }, (_, i) => (
                  <path key={`${row}-${i}`} d={`M ${100 + i * 17 + (row % 2) * 8.5} ${y} a 8.5 8.5 0 0 0 17 0`} />
                ))
              )}
            </g>
            <Pearls from={[200, 414]} to={[300, 414]} sag={22} n={13} fill={c.trim} />
            <Pearls from={[214, 420]} to={[286, 420]} sag={30} n={10} fill={c.trim} />
            <Shell x={250} y={452} s={1} fill={c.trim} line={c.dark} />
          </g>
        ),
        head: (
          <g>
            <path transform="translate(170 226) rotate(-12) scale(0.9)" d="M 0 -15 L 4 -5 L 15 -5 L 6 2 L 10 13 L 0 6 L -10 13 L -6 2 L -15 -5 L -4 -5 Z" fill="#ffb38a" stroke="#e8875a" strokeWidth="1.5" strokeLinejoin="round" />
            <Shell x={250} y={182} s={1.05} fill={c.trim} line={c.dark} />
            <circle cx="226" cy="190" r="3.6" fill={c.trim} stroke="#00000022" />
            <circle cx="274" cy="190" r="3.6" fill={c.trim} stroke="#00000022" />
          </g>
        ),
      };
    }

    case "snow":
      return {
        body: (
          <g>
            <path d={TORSO} fill={c.main} />
            <path d="M 114 456 Q 250 440 386 456 M 110 482 Q 250 466 390 482" stroke={c.dark} strokeOpacity="0.55" strokeWidth="2.4" fill="none" />
            <path d="M 250 430 L 250 500" stroke={c.dark} strokeWidth="2.4" />
            {Array.from({ length: 10 }, (_, i) => {
              const t = i / 9;
              return <circle key={i} cx={176 + 148 * t} cy={418 + Math.sin(Math.PI * t) * 12} r="15" fill={c.trim} stroke={c.dark} strokeOpacity="0.25" />;
            })}
          </g>
        ),
        head: (
          <g>
            <Headband color={c.accent} width={10} />
            <circle cx="122" cy="296" r="28" fill={c.trim} stroke={c.dark} strokeOpacity="0.35" strokeWidth="2" />
            <circle cx="378" cy="296" r="28" fill={c.trim} stroke={c.dark} strokeOpacity="0.35" strokeWidth="2" />
            <circle cx="114" cy="286" r="8" fill="#fff" opacity="0.8" />
            <circle cx="370" cy="286" r="8" fill="#fff" opacity="0.8" />
          </g>
        ),
        earL: <Snowflake x={0} y={18} s={1.1} stroke={c.accent} />,
      };
  }
}
