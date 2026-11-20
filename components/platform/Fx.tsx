"use client";
import { useEffect, useRef } from "react";

type C2 = CanvasRenderingContext2D;

function animate(
  cv: HTMLCanvasElement,
  init: (w: number, h: number) => void,
  frame: (c: C2, w: number, h: number, t: number, dt: number) => void
) {
  const ctx = cv.getContext("2d");
  if (!ctx) return () => {};
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let w = 0, h = 0, raf = 0, last = performance.now(), seen = true, alive = true;
  const fit = () => {
    const r = cv.getBoundingClientRect();
    const d = Math.min(window.devicePixelRatio || 1, 2);
    w = r.width; h = r.height;
    cv.width = Math.max(1, Math.round(w * d));
    cv.height = Math.max(1, Math.round(h * d));
    ctx.setTransform(d, 0, 0, d, 0, 0);
    init(w, h);
    if (reduce) frame(ctx, w, h, 1, 0);
  };
  const tick = (now: number) => {
    if (!alive) return;
    raf = requestAnimationFrame(tick);
    if (!seen || document.hidden) { last = now; return; }
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    ctx.clearRect(0, 0, w, h);
    frame(ctx, w, h, now / 1000, dt);
  };
  fit();
  const ro = new ResizeObserver(fit); ro.observe(cv);
  const io = new IntersectionObserver((e) => { seen = e[0]?.isIntersecting ?? true; }); io.observe(cv);
  if (!reduce) raf = requestAnimationFrame(tick);
  return () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
}

function glowSprite(hue: number) {
  const s = document.createElement("canvas");
  s.width = s.height = 64;
  const g = s.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, `hsla(${hue},95%,86%,1)`);
  r.addColorStop(0.3, `hsla(${hue},90%,68%,.45)`);
  r.addColorStop(1, `hsla(${hue},90%,60%,0)`);
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return s;
}

/* Red viva: nodos que flotan, se enlazan y mandan pulsos de luz */
export function Constellation({
  className = "", count, link = 120, hue = 232, hubs = 3, intensity = 1,
}: { className?: string; count?: number; link?: number; hue?: number; hubs?: number; intensity?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    type N = { x: number; y: number; vx: number; vy: number; r: number; p: number; f: number };
    let ns: N[] = [];
    const pulses: { a: number; b: number; t: number; v: number }[] = [];
    const glow = glowSprite(hue);
    let next = 0;
    return animate(
      cv,
      (w, h) => {
        const n = count ?? Math.max(14, Math.min(64, Math.round((w * h) / 16000)));
        ns = Array.from({ length: n }, (_, i) => ({
          x: Math.random() * w, y: Math.random() * h,
          vx: (Math.random() - 0.5) * 14, vy: (Math.random() - 0.5) * 14,
          r: i < hubs ? 4.2 : 1.4 + Math.random() * 1.6,
          p: Math.random() * 6.28, f: 0.6 + Math.random() * 1.2,
        }));
        pulses.length = 0;
      },
      (c, w, h, t, dt) => {
        for (const n of ns) {
          n.x += (n.vx + Math.sin(t * 0.4 + n.p) * 6) * dt;
          n.y += (n.vy + Math.cos(t * 0.35 + n.p) * 6) * dt;
          if (n.x < 0) { n.x = 0; n.vx = Math.abs(n.vx); } else if (n.x > w) { n.x = w; n.vx = -Math.abs(n.vx); }
          if (n.y < 0) { n.y = 0; n.vy = Math.abs(n.vy); } else if (n.y > h) { n.y = h; n.vy = -Math.abs(n.vy); }
        }
        c.lineWidth = 1;
        for (let i = 0; i < ns.length; i++) {
          for (let j = i + 1; j < ns.length; j++) {
            const d = Math.hypot(ns[i].x - ns[j].x, ns[i].y - ns[j].y);
            if (d < link) {
              c.strokeStyle = `hsla(${hue},85%,78%,${(1 - d / link) * 0.34 * intensity})`;
              c.beginPath(); c.moveTo(ns[i].x, ns[i].y); c.lineTo(ns[j].x, ns[j].y); c.stroke();
            }
          }
        }
        if (dt > 0 && t > next && pulses.length < 6 && ns.length) {
          const a = (Math.random() * ns.length) | 0;
          const nb: number[] = [];
          for (let j = 0; j < ns.length; j++)
            if (j !== a && Math.hypot(ns[a].x - ns[j].x, ns[a].y - ns[j].y) < link) nb.push(j);
          if (nb.length) pulses.push({ a, b: nb[(Math.random() * nb.length) | 0], t: 0, v: 0.45 + Math.random() * 0.5 });
          next = t + 0.4 + Math.random();
        }
        c.globalCompositeOperation = "lighter";
        for (let k = pulses.length - 1; k >= 0; k--) {
          const p = pulses[k];
          p.t += p.v * dt * 1.6;
          if (p.t >= 1) { pulses.splice(k, 1); continue; }
          const A = ns[p.a], B = ns[p.b];
          const x = A.x + (B.x - A.x) * p.t, y = A.y + (B.y - A.y) * p.t;
          c.globalAlpha = Math.sin(Math.PI * p.t) * intensity;
          c.drawImage(glow, x - 10, y - 10, 20, 20);
        }
        for (const n of ns) {
          const tw = 0.6 + 0.4 * Math.sin(t * n.f + n.p);
          const s = n.r * 7;
          c.globalAlpha = tw * intensity;
          c.drawImage(glow, n.x - s / 2, n.y - s / 2, s, s);
          c.globalAlpha = Math.min(1, tw + 0.2) * intensity;
          c.fillStyle = "#fff";
          c.beginPath(); c.arc(n.x, n.y, Math.max(0.8, n.r * 0.35), 0, 6.283); c.fill();
        }
        c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
      }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <canvas ref={ref} className={className} aria-hidden />;
}

/* Diamantes con profundidad: lejos = chicos y lentos, cerca = grandes y rapidos */
export function GemRain({ className = "", count = 12 }: { className?: string; count?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    type G = { x: number; y: number; z: number; rot: number; rv: number; p: number };
    type S = { x: number; y: number; p: number; f: number };
    let gs: G[] = [];
    let ss: S[] = [];
    const glow = glowSprite(200);
    const spawn = (w: number, h: number, anywhere: boolean): G => ({
      x: Math.random() * w, y: anywhere ? Math.random() * h : h + 30,
      z: 0.35 + Math.random() * 0.65, rot: Math.random() * 6.28,
      rv: (Math.random() - 0.5) * 2.2, p: Math.random() * 6.28,
    });
    const gem = (c: C2, x: number, y: number, s: number, flip: number, a: number) => {
      c.save(); c.translate(x, y); c.scale(flip, 1); c.globalAlpha = a;
      const w = s, h = s * 0.9;
      const g1 = c.createLinearGradient(0, -h / 2, 0, -h * 0.15);
      g1.addColorStop(0, "#e6f9ff"); g1.addColorStop(1, "#7dd3fc");
      c.fillStyle = g1;
      c.beginPath(); c.moveTo(-w * 0.5, -h * 0.15); c.lineTo(-w * 0.3, -h * 0.5); c.lineTo(w * 0.3, -h * 0.5); c.lineTo(w * 0.5, -h * 0.15); c.closePath(); c.fill();
      const g2 = c.createLinearGradient(0, -h * 0.15, 0, h * 0.5);
      g2.addColorStop(0, "#38bdf8"); g2.addColorStop(1, "#1d4ed8");
      c.fillStyle = g2;
      c.beginPath(); c.moveTo(-w * 0.5, -h * 0.15); c.lineTo(w * 0.5, -h * 0.15); c.lineTo(0, h * 0.5); c.closePath(); c.fill();
      c.fillStyle = "rgba(255,255,255,.38)";
      c.beginPath(); c.moveTo(-w * 0.5, -h * 0.15); c.lineTo(-w * 0.3, -h * 0.5); c.lineTo(-w * 0.05, -h * 0.15); c.closePath(); c.fill();
      c.strokeStyle = "rgba(255,255,255,.65)"; c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(-w * 0.5, -h * 0.15); c.lineTo(-w * 0.3, -h * 0.5); c.lineTo(w * 0.3, -h * 0.5); c.lineTo(w * 0.5, -h * 0.15); c.lineTo(0, h * 0.5); c.closePath();
      c.moveTo(-w * 0.5, -h * 0.15); c.lineTo(w * 0.5, -h * 0.15); c.moveTo(-w * 0.05, -h * 0.15); c.lineTo(0, h * 0.5);
      c.stroke();
      c.restore();
    };
    return animate(
      cv,
      (w, h) => {
        gs = Array.from({ length: count }, () => spawn(w, h, true)).sort((a, b) => a.z - b.z);
        ss = Array.from({ length: 14 }, () => ({ x: Math.random() * w, y: Math.random() * h, p: Math.random() * 6.28, f: 0.8 + Math.random() * 1.6 }));
      },
      (c, w, h, t, dt) => {
        for (const s of ss) {
          const v = Math.sin(t * s.f + s.p);
          if (v > 0.82) {
            const r = (v - 0.82) * 28;
            c.globalAlpha = (v - 0.82) * 5; c.strokeStyle = "#e0f2fe"; c.lineWidth = 1;
            c.beginPath(); c.moveTo(s.x - r, s.y); c.lineTo(s.x + r, s.y); c.moveTo(s.x, s.y - r); c.lineTo(s.x, s.y + r); c.stroke();
          }
        }
        for (let i = 0; i < gs.length; i++) {
          const g = gs[i];
          g.y -= (10 + g.z * 26) * dt;
          g.x += Math.sin(t * 0.8 + g.p) * 8 * dt;
          g.rot += g.rv * dt;
          const size = 10 + g.z * 20;
          if (g.y < -size) gs[i] = spawn(w, h, false);
          const a = 0.3 + g.z * 0.7;
          c.globalCompositeOperation = "lighter";
          c.globalAlpha = a * 0.7;
          c.drawImage(glow, g.x - size * 1.3, g.y - size * 1.3, size * 2.6, size * 2.6);
          c.globalCompositeOperation = "source-over";
          const f = Math.cos(g.rot);
          gem(c, g.x, g.y, size, Math.sign(f || 1) * Math.max(0.22, Math.abs(f)), a);
        }
        c.globalAlpha = 1;
      }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <canvas ref={ref} className={className} aria-hidden />;
}

/* Fondo de la pagina Platform */
export function PlatformBackdrop() {
  return (
    <div aria-hidden className="pf-bg pointer-events-none fixed inset-0 -z-10">
      <div className="absolute inset-0" style={{ background: "radial-gradient(60% 40% at 50% 8%, rgba(99,102,241,.16), transparent 70%)" }} />
      <Constellation className="h-full w-full" link={130} hue={225} intensity={0.8} />
    </div>
  );
}

export default Constellation;
