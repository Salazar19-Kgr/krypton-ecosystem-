"use client";

import { useEffect, useRef } from "react";

const CELL = 10;

/* Olas de cuadritos naranjas: una marea que sube y baja, con crestas que viajan y cuadritos que se mecen.
   El azar de cada celda cambia con el tiempo, asi que nunca se forma un patron fijo.
   Se pausa fuera de pantalla y queda quieto con "reducir movimiento". */
export default function ImageLoader({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = 0, h = 0, cols = 0, rows = 0, raf = 0, seen = true, alive = true;
    let seed = new Float32Array(0), phase = new Float32Array(0), speed = new Float32Array(0);

    const fit = () => {
      const r = cv.getBoundingClientRect();
      const d = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, r.width); h = Math.max(1, r.height);
      cv.width = Math.round(w * d); cv.height = Math.round(h * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      cols = Math.ceil(w / CELL); rows = Math.ceil(h / CELL);
      const n = cols * rows;
      seed = new Float32Array(n); phase = new Float32Array(n); speed = new Float32Array(n);
      for (let i = 0; i < n; i++) { seed[i] = Math.random(); phase[i] = Math.random() * 6.28; speed[i] = 0.6 + Math.random() * 1.8; }
      draw(1);
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      const tide = 0.5 + 0.22 * Math.sin(t * 0.55); // la marea sube y baja
      for (let i = 0; i < cols; i++) {
        const x = (i + 0.5) / cols;
        // dos trenes de olas que viajan en sentidos distintos
        const surface =
          tide +
          0.11 * Math.sin(x * 7 + t * 1.5) +
          0.07 * Math.sin(x * 13 - t * 2.1) +
          0.04 * Math.sin(x * 23 + t * 3.2);
        for (let j = 0; j < rows; j++) {
          const k = j * cols + i;
          const y = (j + 0.5) / rows;
          const d = y - surface; // negativo: sobre la ola; positivo: bajo la superficie
          const crest = Math.exp(-(d * d) / 0.006); // franja brillante en la cresta
          const body = d > 0 ? 0.42 * Math.exp(-d * 3.2) : 0; // el agua, que se apaga hacia el fondo
          const spray = d < 0 ? 0.3 * Math.exp(d * 14) : 0; // espuma que sube sobre la cresta
          const flick = 0.55 + 0.45 * Math.sin(t * speed[k] + phase[k]);
          const v = (crest + body + spray) * flick - seed[k] * 0.3;
          if (v <= 0.05) continue;
          const s = 1.5 + Math.min(1, v) * (CELL - 3);
          const px = i * CELL + CELL / 2 + Math.sin(t * 0.9 + phase[k]) * 1.2;
          const py = j * CELL + CELL / 2 + Math.sin(x * 9 + t * 2.4 + phase[k] * 0.3) * 3; // se mecen arriba y abajo
          ctx.globalAlpha = Math.min(1, v * 1.2);
          ctx.fillStyle = crest > 0.5 ? "#ffb066" : "#ff8a2b";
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
