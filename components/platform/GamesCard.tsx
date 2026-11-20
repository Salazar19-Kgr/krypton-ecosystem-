"use client";

import { GemRain } from "./Fx";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

const GAMES_URL = "https://nexora.prds33735435.workers.dev/#juegos";
const CHIPS = ["Catálogo de juegos", "Recarga de diamantes", "Productos digitales"];

const CSS = `
.gm-modal{animation:gm-pop .4s cubic-bezier(.2,.9,.25,1.15) both}
@keyframes gm-pop{from{opacity:0;transform:translateY(20px) scale(.95)}to{opacity:1;transform:none}}
.gm-grid{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.06) 1px,transparent 1px);background-size:30px 30px}
.gm-gem{position:absolute;animation:gm-float 5s ease-in-out infinite}
@keyframes gm-float{0%,100%{transform:translateY(0) rotate(-6deg)}50%{transform:translateY(-12px) rotate(6deg)}}
.gm-shine{animation:gm-shine 3.2s ease-in-out infinite}
@keyframes gm-shine{0%,100%{opacity:.55}50%{opacity:1}}
@media (prefers-reduced-motion: reduce){.gm-gem,.gm-shine,.gm-modal{animation:none}}
`;

function Gem({ id, size, style }: { id: string; size: number; style: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className="gm-gem" style={style} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a5f3fc" />
          <stop offset="0.55" stopColor="#38bdf8" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <polygon points="32,6 54,24 32,58 10,24" fill={`url(#${id})`} stroke="rgba(255,255,255,.85)" strokeWidth="1.5" strokeLinejoin="round" />
      <polyline points="10,24 54,24" fill="none" stroke="rgba(255,255,255,.7)" strokeWidth="1.2" />
      <polyline points="22,24 32,6 42,24 32,58 22,24" fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}

export default function GamesCard() {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="k-glass-card block w-full rounded-3xl p-6 text-left">
        <div className="flex items-center justify-between">
          <p className="krypton-eyebrow">NEXORA</p>
          <span className="kbadge kb-know rounded-full px-3 py-1 text-[10px] tracking-wide">Producto</span>
        </div>
        <h3 className="mt-4 text-lg font-medium">Nexora · Juegos y recargas</h3>
        <p className="mt-2 text-sm leading-6 text-white/75">
          Tu ecosistema gaming: catálogo de juegos, recargas de diamantes y productos digitales.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {CHIPS.map((c) => (
            <span key={c} className="rounded-full border border-white/15 px-3 py-1 text-xs text-white/75">
              {c}
            </span>
          ))}
        </div>
        <p className="mt-5 text-sm">Abrir →</p>
      </button>

      {mounted &&
        open &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            onClick={() => setOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label="Juegos y recargas"
          >
            <style>{CSS}</style>
            <div
              onClick={(e) => e.stopPropagation()}
              className="kx-modal gm-modal relative isolate w-full max-w-md overflow-hidden rounded-[2rem] p-7 text-white"
              style={{
                background: "linear-gradient(150deg, #2e1065 0%, #1e1b4b 50%, #0b1026 100%)",
                border: "1px solid rgba(167,139,250,0.45)",
                boxShadow: "0 0 70px -18px rgba(124,58,237,0.55)",
              }}
            >
              <div className="gm-grid -z-10" aria-hidden />
              <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
                <Gem id="gmA" size={46} style={{ right: "8%", top: "7%", animationDelay: "0s" }} />
                <Gem id="gmB" size={30} style={{ right: "26%", top: "20%", animationDelay: "1.2s" }} />
                <Gem id="gmC" size={38} style={{ right: "4%", top: "30%", animationDelay: "2.1s" }} />
              </div>

              <p className="text-xs uppercase tracking-[0.3em] text-white/65">KRYPTON PLATFORM · NEXORA</p>
              <h2 className="mt-3 text-3xl font-light" style={{ fontFamily: '"Source Serif 4", Georgia, serif' }}>
                Nexora
              </h2>
<div className="kx-fx relative mt-5 h-28 overflow-hidden rounded-2xl"><GemRain className="absolute inset-0 h-full w-full" count={12} /></div>

              <p className="mt-5 text-[15px] leading-7 text-white/90">
                Nexora es parte de los productos de Krypton Ecosystem: tu ecosistema gaming con catálogo de juegos, recarga de diamantes, productos digitales y herramientas de IA.
              </p>

              <div className="mt-4 rounded-2xl border border-white/15 bg-white/[0.06] p-4">
                <p className="gm-shine text-xs font-medium uppercase tracking-[0.2em] text-violet-200">Producto de Krypton</p>
                <p className="mt-2 text-sm leading-6 text-white/80">
                  Se abrirá en una pestaña nueva, con su propia plataforma. Las recargas y sus condiciones se gestionan allí: revisa los detalles antes de confirmar cualquier operación. Nexora no es afiliada oficial de los juegos mostrados.
                </p>
              </div>

              <div className="mt-7 flex gap-3">
                <a
                  href={GAMES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpen(false)}
                  className="flex-1 rounded-full bg-white px-6 py-4 text-center text-sm font-medium text-violet-950"
                >
                  Entrar
                </a>
                <button type="button" onClick={() => setOpen(false)} className="rounded-full border border-white/35 px-6 py-4 text-sm text-white/90">
                  Cerrar
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
