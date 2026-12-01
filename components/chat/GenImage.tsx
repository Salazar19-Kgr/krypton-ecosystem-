"use client";

import { useEffect, useRef, useState, type PointerEvent as RPointerEvent, type WheelEvent as RWheelEvent } from "react";
import { createPortal } from "react-dom";

const ORANGE = "#ff8a2b";
const ICO = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const CIRCLE = "flex h-12 w-12 items-center justify-center rounded-full bg-[#2b2b2b] text-white transition active:scale-95";
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

/** Misma imagen pero entregada como PNG para descargar o compartir. */
const asPng = (src: string) => src.replace("/upload/f_auto,q_auto:best/", "/upload/f_png/");

function Viewer({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  const [t, setT] = useState({ s: 1, x: 0, y: 0 });
  const [menu, setMenu] = useState(false);
  const [flash, setFlash] = useState("");
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef({ d: 0, s: 1 });
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", key);
    };
  }, []);

  const say = (m: string) => {
    setFlash(m);
    window.setTimeout(() => setFlash(""), 1800);
  };
  const dist = () => {
    const [a, b] = Array.from(pts.current.values());
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const down = (e: RPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2) pinch.current = { d: dist(), s: t.s };
  };
  const move = (e: RPointerEvent<HTMLDivElement>) => {
    const p = pts.current.get(e.pointerId);
    if (!p) return;
    const next = { x: e.clientX, y: e.clientY };
    pts.current.set(e.pointerId, next);
    if (pts.current.size === 2) {
      if (!pinch.current.d) return;
      const s = clamp((pinch.current.s * dist()) / pinch.current.d, 1, 6);
      setT((v) => (s === 1 ? { s, x: 0, y: 0 } : { ...v, s }));
    } else if (pts.current.size === 1) {
      const dx = next.x - p.x;
      const dy = next.y - p.y;
      setT((v) => (v.s > 1 ? { ...v, x: v.x + dx, y: v.y + dy } : v));
    }
  };
  const up = (e: RPointerEvent<HTMLDivElement>) => {
    pts.current.delete(e.pointerId);
    pinch.current.d = 0;
  };
  const wheel = (e: RWheelEvent<HTMLDivElement>) => {
    const s = clamp(t.s * (e.deltaY < 0 ? 1.15 : 0.87), 1, 6);
    setT(s === 1 ? { s, x: 0, y: 0 } : { ...t, s });
  };
  const dbl = () => setT((v) => (v.s > 1 ? { s: 1, x: 0, y: 0 } : { s: 2.5, x: 0, y: 0 }));

  async function blob(): Promise<Blob> {
    const res = await fetch(asPng(src));
    if (!res.ok) throw new Error("fetch");
    return res.blob();
  }
  async function download() {
    try {
      const b = await blob();
      const url = URL.createObjectURL(b);
      const a = document.createElement("a");
      a.href = url;
      a.download = "krypton-imagen.png";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      say("Imagen guardada");
    } catch {
      window.open(asPng(src), "_blank", "noopener");
    }
  }
  async function share() {
    try {
      const b = await blob();
      const file = new File([b], "krypton-imagen.png", { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "Imagen de Krypton" });
      } else if (navigator.share) {
        await navigator.share({ url: src, title: "Imagen de Krypton" });
      } else {
        await download();
      }
    } catch {
      /* el usuario cerró el menú de compartir */
    }
  }
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(src);
      say("Enlace copiado");
    } catch {
      say("No se pudo copiar");
    }
  }

  const item = "block w-full px-4 py-3 text-left text-sm text-white hover:bg-white/10";

  return createPortal(
    <div className="fixed inset-0 z-[100] bg-black" role="dialog" aria-label="Imagen">
      <div
        className="flex h-full w-full touch-none select-none items-center justify-center overflow-hidden"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onWheel={wheel}
        onDoubleClick={dbl}
      >
        <img
          src={src}
          alt={alt}
          draggable={false}
          style={{ transform: "translate(" + t.x + "px," + t.y + "px) scale(" + t.s + ")" }}
          className="max-h-full max-w-full object-contain transition-transform duration-75"
        />
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-4 pb-3 pt-[max(env(safe-area-inset-top),16px)]">
        <button type="button" onClick={onClose} aria-label="Cerrar" className={CIRCLE + " pointer-events-auto"}>
          <svg {...ICO} className="h-6 w-6"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        <div className="pointer-events-auto relative flex items-center gap-3">
          <button type="button" onClick={() => setMenu((m) => !m)} aria-label="Más opciones" className={CIRCLE}>
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6">
              <circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" />
            </svg>
          </button>
          <button type="button" onClick={download} aria-label="Descargar" className={CIRCLE}>
            <svg {...ICO} className="h-6 w-6"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" /></svg>
          </button>
          <button type="button" onClick={share} className="rounded-full px-6 py-3 text-base font-medium text-black transition active:scale-95" style={{ background: ORANGE }}>
            Compartir
          </button>
          {menu && (
            <div className="absolute right-0 top-14 w-56 overflow-hidden rounded-2xl border border-white/10 bg-[#222] py-1 shadow-xl">
              <button type="button" className={item} onClick={() => { setMenu(false); void download(); }}>Descargar PNG</button>
              <button type="button" className={item} onClick={() => { setMenu(false); void copyLink(); }}>Copiar enlace</button>
              <button type="button" className={item} onClick={() => { setMenu(false); window.open(src, "_blank", "noopener"); }}>Abrir en el navegador</button>
            </div>
          )}
        </div>
      </div>

      {flash && (
        <div className="pointer-events-none absolute inset-x-0 bottom-10 flex justify-center">
          <span className="rounded-full px-4 py-2 text-sm text-black" style={{ background: ORANGE }}>{flash}</span>
        </div>
      )}
    </div>,
    document.body
  );
}

/** Imagen generada: se ve en el chat, y al tocarla se abre a pantalla completa con zoom. */
export default function GenImage({ src, alt }: { src?: string | Blob; alt?: string }) {
  const url = typeof src === "string" ? src : "";
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!url) return null;
  if (failed) return <span className="my-3 block text-sm text-white/55">No se pudo cargar la imagen.</span>;

  return (
    <span className="my-3 block">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Abrir imagen"
        className="relative block w-full max-w-md overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] text-left transition active:scale-[0.99]"
        style={{ aspectRatio: loaded ? undefined : "1 / 1" }}
      >
        {!loaded && <span className="absolute inset-0 animate-pulse" style={{ background: "rgba(255,138,43,0.08)" }} />}
        <img
          src={url}
          alt={alt ?? "Imagen"}
          loading="lazy"
          draggable={false}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className="block h-auto w-full"
        />
      </button>
      {open && <Viewer src={url} alt={alt ?? "Imagen"} onClose={() => setOpen(false)} />}
    </span>
  );
}
