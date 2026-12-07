import React, { useEffect, useRef } from "react";
import { getTheme } from "../lib/themes";

interface P {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  a: number; // alpha
  color: string;
  seed: number;
  rot?: number;
  extra?: number;
}

interface Props {
  themeId: string;
  sassiness?: string;
}

/**
 * Bunny AnimatedBackground — renders the selected background theme.
 * Supported kinds: particles, stars, snow, bubbles, hearts, petals,
 * fireflies, grid, waves, orbs, shootingStars.
 */
export default function AnimatedBackground({ themeId, sassiness = "balanced" }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const theme = getTheme(themeId);
    const pal = theme.palette;
    const speedMul = theme.speed * (sassiness === "extreme" ? 1.4 : sassiness === "low" ? 0.8 : 1.1);

    let waves: { y: number; amp: number; freq: number; phase: number; speed: number }[] | null = null;
    // Size from the container, not the window: on phones the area grows when the
    // address bar hides without a reliable window resize event.
    const host = canvas.parentElement || document.body;
    let w = host.clientWidth || window.innerWidth;
    let h = host.clientHeight || window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      const nw = host.clientWidth || window.innerWidth;
      const nh = host.clientHeight || window.innerHeight;
      if (nw === w && nh === h && canvas.width) return;
      w = nw;
      h = nh;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      waves?.forEach((wv, i) => (wv.y = h * (0.45 + i * 0.14)));
    };
    canvas.width = 0;
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    window.addEventListener("resize", resize);

    const count = Math.round(
      Math.min(180, 50 * theme.density) * (w < 768 ? 0.55 : 1)
    );
    // Glow is the most expensive canvas op — keep it soft on phones / dense themes
    const glow = w < 768 || count > 90 ? 0 : 10;
    const rand = (a: number, b: number) => a + Math.random() * (b - a);
    const pick = () => pal.particle[Math.floor(Math.random() * pal.particle.length)];

    const makeParticle = (): P => ({
      x: rand(0, w),
      y: rand(0, h),
      vx: rand(-0.6, 0.6),
      vy: rand(-0.6, 0.6),
      r: rand(1, 3),
      a: rand(0.35, 0.9),
      color: pick(),
      seed: Math.random() * 1000,
      rot: Math.random() * Math.PI * 2,
      extra: rand(0.5, 1.5),
    });

    const parts: P[] = Array.from({ length: count }, makeParticle);
    waves = Array.from({ length: 4 }, (_, i) => ({
      y: h * (0.45 + i * 0.14),
      amp: rand(18, 42),
      freq: rand(0.004, 0.009),
      phase: Math.random() * Math.PI * 2,
      speed: rand(0.2, 0.7),
    }));

    let mouseX = -9999;
    let mouseY = -9999;
    const onMouse = (e: MouseEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
    };
    window.addEventListener("mousemove", onMouse);

    let t = 0;
    let raf = 0;
    let running = true;

    const shape = (p: P) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot ?? 0);
      ctx.globalAlpha = p.a;
      ctx.fillStyle = p.color;
      ctx.shadowBlur = glow;
      ctx.shadowColor = p.color;
      const s = p.r * 3;
      switch (theme.kind) {
        case "hearts": {
          ctx.beginPath();
          ctx.moveTo(0, s * 0.35);
          ctx.bezierCurveTo(-s, -s * 0.5, -s * 0.4, -s * 1.1, 0, -s * 0.4);
          ctx.bezierCurveTo(s * 0.4, -s * 1.1, s, -s * 0.5, 0, s * 0.35);
          ctx.fill();
          break;
        }
        case "petals": {
          ctx.beginPath();
          ctx.ellipse(0, 0, s, s * 0.5, 0, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case "snow": {
          ctx.shadowBlur = 6;
          ctx.beginPath();
          ctx.arc(0, 0, s * 0.55, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case "bubbles": {
          ctx.globalAlpha = p.a * 0.6;
          ctx.beginPath();
          ctx.arc(0, 0, s * 1.6, 0, Math.PI * 2);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(-s * 0.4, -s * 0.4, s * 0.35, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case "stars": {
          ctx.beginPath();
          for (let i = 0; i < 4; i++) {
            ctx.rotate(Math.PI / 2);
            ctx.moveTo(0, 0);
            ctx.lineTo(0, -s);
            ctx.lineTo(s * 0.22, -s * 0.32);
          }
          ctx.fill();
          break;
        }
        default: {
          ctx.beginPath();
          ctx.arc(0, 0, s * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    };

    const step = () => {
      if (!running) return;
      t += 0.016 * speedMul;

      // Theme-specific tinted wash (skip trail-clear for gradient kinds)
      ctx.clearRect(0, 0, w, h);
      const wash = ctx.createLinearGradient(0, 0, 0, h);
      wash.addColorStop(0, pal.bgTop);
      wash.addColorStop(1, pal.bgBottom);
      ctx.globalAlpha = theme.kind === "grid" ? 0.9 : 0.28;
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;

      // ═ Waves ═
      if (theme.kind === "waves" || theme.kind === "grid") {
        for (const wv of waves!) {
          ctx.beginPath();
          for (let x = 0; x <= w; x += 8) {
            const y =
              wv.y + Math.sin(x * wv.freq + t * (0.6 + wv.speed) + wv.phase) * wv.amp;
            x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
          }
          ctx.strokeStyle = pal.particle[0];
          ctx.globalAlpha = theme.kind === "grid" ? 0.16 : 0.1;
          ctx.lineWidth = theme.kind === "grid" ? 1 : 2;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        if (theme.kind === "grid") {
          const gap = Math.max(36, w / 26);
          ctx.globalAlpha = 0.07;
          ctx.strokeStyle = pal.particle[1];
          ctx.lineWidth = 1;
          for (let x = (t * 14) % gap; x <= w; x += gap) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
          }
          for (let y = (t * 9) % gap; y <= h; y += gap) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
      }

      // ═ Particles ═
      for (const p of parts) {
        switch (theme.kind) {
          case "stars":
          case "shootingStars": {
            p.a = 0.4 + Math.sin(t * 3 + p.seed) * 0.35;
            break;
          }
          case "snow": {
            p.vy = 0.4 + p.extra! * 0.5;
            p.vx = Math.sin(t * 1.4 + p.seed) * 0.5;
            break;
          }
          case "bubbles": {
            p.vy = -(0.25 + p.extra! * 0.4);
            p.vx = Math.sin(t + p.seed) * 0.3;
            break;
          }
          case "hearts":
          case "petals": {
            p.vy = 0.3 + p.extra! * 0.35;
            p.vx = Math.sin(t * 1.5 + p.seed) * 0.55;
            p.rot = (p.rot ?? 0) + 0.015;
            break;
          }
          case "fireflies": {
            p.vx += Math.sin(t * 1.3 + p.seed * 2) * 0.012;
            p.vy += Math.cos(t * 1.1 + p.seed * 3) * 0.012;
            p.vx = Math.max(-0.5, Math.min(0.5, p.vx));
            p.vy = Math.max(-0.5, Math.min(0.5, p.vy));
            p.a = 0.25 + Math.abs(Math.sin(t * (1 + p.extra!) + p.seed)) * 0.7;
            break;
          }
          case "orbs": {
            p.r = Math.max(2.5, Math.min(9, p.r + Math.sin(t + p.seed) * 0.02));
            p.a = 0.14 + Math.sin(t * 0.8 + p.seed) * 0.1 + 0.1;
            break;
          }
        }
        p.x += p.vx * speedMul;
        p.y += p.vy * speedMul;

        // mouse repel
        const dx = p.x - mouseX;
        const dy = p.y - mouseY;
        const d2 = dx * dx + dy * dy;
        if (d2 < 14400 && d2 > 0.01) {
          const d = Math.sqrt(d2);
          p.x += (dx / d) * ((144 - d) / 144) * 3;
          p.y += (dy / d) * ((144 - d) / 144) * 3;
        }

        // wrap
        if (p.x < -30) p.x = w + 30;
        if (p.x > w + 30) p.x = -30;
        if (p.y < -40) p.y = h + 30;
        if (p.y > h + 40) p.y = -40;
        shape(p);
      }

      // ═ Shooting stars ═
      if (theme.kind === "shootingStars" && Math.random() < 0.02) {
        const sx = rand(w * 0.2, w);
        const sy = rand(0, h * 0.4);
        const len = rand(90, 190);
        const ang = Math.PI * 0.72;
        ctx.save();
        ctx.globalAlpha = 0.85;
        const grad = ctx.createLinearGradient(sx, sy, sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
        grad.addColorStop(0, "#ffffff");
        grad.addColorStop(1, "transparent");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
        ctx.stroke();
        ctx.restore();
      }

      // ═ Connect particles (constellation for particles/stars) ═
      if (theme.kind === "particles" || theme.kind === "stars") {
        ctx.shadowBlur = 0;
        for (let i = 0; i < parts.length; i++) {
          for (let j = i + 1; j < parts.length; j++) {
            const dx = parts[i].x - parts[j].x;
            const dy = parts[i].y - parts[j].y;
            const d2 = dx * dx + dy * dy;
            if (d2 < 9000) {
              ctx.beginPath();
              ctx.strokeStyle = parts[i].color;
              ctx.globalAlpha = (1 - d2 / 9000) * 0.22;
              ctx.lineWidth = 0.6;
              ctx.moveTo(parts[i].x, parts[i].y);
              ctx.lineTo(parts[j].x, parts[j].y);
              ctx.stroke();
            }
          }
        }
        ctx.globalAlpha = 1;
      }

      raf = requestAnimationFrame(step);
    };
    step();

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMouse);
    };
  }, [themeId, sassiness]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
      style={{ opacity: 0.9 }}
    />
  );
}
