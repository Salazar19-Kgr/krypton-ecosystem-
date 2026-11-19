"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";

const CHIPS = ["Laboratorio", "Nexora · Juegos", "Proyectos"];

export default function PlatformCard() {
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
          <p className="krypton-eyebrow">KRYPTON PLATFORM</p>
          <span className="kbadge kb-know rounded-full px-3 py-1 text-[10px] tracking-wide">Productos</span>
        </div>
        <h3 className="mt-4 text-lg font-medium">Agentes y creaciones</h3>
        <p className="mt-2 text-sm leading-6 text-white/75">
          Los productos y creaciones de Krypton en un solo lugar: desde el laboratorio hasta Nexora, el ecosistema gaming.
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
            aria-label="Krypton Platform"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative isolate w-full max-w-md overflow-hidden rounded-[2rem] p-7 text-white"
              style={{
                background: "linear-gradient(150deg, #1f2a44 0%, #141a2e 55%, #0b0f1c 100%)",
                border: "1px solid rgba(148,163,184,0.4)",
                boxShadow: "0 0 60px -20px rgba(99,102,241,0.4)",
              }}
            >
              <p className="text-xs uppercase tracking-[0.3em] text-white/60">KRYPTON PLATFORM</p>
              <h2 className="mt-3 text-3xl font-light" style={{ fontFamily: '"Source Serif 4", Georgia, serif' }}>
                Agentes y creaciones
              </h2>
              <p className="mt-5 text-[15px] leading-7 text-white/90">
                El espacio donde se reúnen los productos del ecosistema: las herramientas para probar y medir Krypton y nuevas creaciones, como Nexora, el ecosistema gaming de juegos y recargas.
              </p>
              <p className="mt-3 text-sm leading-6 text-white/60">
                Algunos productos se abren en su propia plataforma. Te avisaremos antes de salir.
              </p>
              <div className="mt-7 flex gap-3">
                <Link href="/platform" className="flex-1 rounded-full bg-white px-6 py-4 text-center text-sm font-medium text-black">
                  Entrar
                </Link>
                <button type="button" onClick={() => setOpen(false)} className="rounded-full border border-white/30 px-6 py-4 text-sm text-white/85">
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
