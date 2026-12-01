"use client";

import { useEffect, useRef } from "react";

const CELL = 11;
const BLOBS = 3;

/* Cuadritos naranjas que aparecen donde pasa la "luz": densos en unas zonas y casi ausentes en otras,
   siempre en movimiento y sin patron fijo. Se pausa fuera de pantalla y respeta "reducir movimiento". */
export default function ImageLoader({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = 0, h = 0, cols = 0, rows = 0, raf = 0, seen = true, alive = true;
    let seed: Float32Array, phase: Float32Array, speed: Float32Array, jx: Float32Array, jy: Float32Array;
    const blob = Array.from({ length: BLOBS }, (_, i) => ({
      fx: 0.13 + i * 0.07, fy: 0.11 + i * 0.05, px: i * 2.1, py: i * 1.3, r: 0.26 + i * 0.05,
    }));

    const fit = () => {
      const r = cv.getBoundingClientRect();
      const d = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, r.width); h = Math.max(1, r.height);
      cv.width = Math.round(w * d); cv.height = Math.round(h * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      cols = Math.ceil(w / CELL); rows = Math.ceil(h / CELL);
      const n = cols * rows;
      seed = new Float32Array(n); phase = new Float32Array(n); speed = new Float32Array(n);
      jx = new Float32Array(n); jy = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        seed[i] = Math.random(); phase[i] = Math.random() * 6.28; speed[i] = 0.5 + Math.random() * 1.6;
        jx[i] = (Math.random() - 0.5) * 4; jy[i] = (Math.random() - 0.5) * 4;
      }
      draw(1);
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const k = j * cols + i;
          const x = (i + 0.5) / cols, y = (j + 0.5) / rows;
          let dens = 0;
          for (const b of blob) {
            const cx = 0.5 + 0.55 * Math.sin(t * b.fx + b.px);
            const cy = 0.5 + 0.55 * Math.cos(t * b.fy + b.py);
            const dd = ((x - cx) * (x - cx) * 1.8 + (y - cy) * (y - cy)) / (b.r * b.r);
            dens += Math.exp(-dd);
          }
          // el ruido de cada celda cambia con el tiempo: nunca forma un patron repetido
          const noise = 0.5 + 0.5 * Math.sin(t * speed[k] + phase[k]);
          const v = dens * (0.55 + 0.45 * noise) - seed[k] * 0.35;
          if (v <= 0.04) continue;
          const a = Math.min(1, v * 1.25);
          const s = 1.5 + Math.min(1, v) * (CELL - 4);
          const px = i * CELL + CELL / 2 + jx[k] + Math.sin(t * 0.6 + phase[k]) * 1.4;
          const py = j * CELL + CELL / 2 + jy[k] + Math.cos(t * 0.5 + phase[k]) * 1.4;
          ctx.globalAlpha = a;
          ctx.fillStyle = "#ff8a2b";
          ctx.fillRect(px - s / 2, py - s / 2, s, s);
        }
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      if (!alive) return;
      raf = requestAnimationFrame(tick);
      if (!seen || document.hidden) return;
      draw(now / 1000);
    };

    fit();
    const ro = new ResizeObserver(fit); ro.observe(cv);
    const io = new IntersectionObserver((e) => { seen = e[0]?.isIntersecting ?? true; }); io.observe(cv);
    if (!reduce) raf = requestAnimationFrame(tick);
    return () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, []);

  return <canvas ref={ref} className={className} role="img" aria-label="Creando imagen" />;
}
