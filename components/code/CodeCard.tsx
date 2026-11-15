"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";

const CHIPS = ["Proyectos", "Depurar", "Explicaciones", "Archivos y capturas"];
const LINES = [
  { w: "46%", c: "rgba(143,231,255,0.9)" },
  { w: "72%", c: "rgba(255,255,255,0.28)" },
  { w: "58%", c: "rgba(255,255,255,0.2)" },
  { w: "84%", c: "rgba(255,255,255,0.28)" },
  { w: "36%", c: "rgba(143,231,255,0.55)" },
];

export default function CodeCard() {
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
          <p className="krypton-eyebrow">KRYPTON CODE</p>
          <span className="kbadge kb-dev rounded-full px-3 py-1 text-[10px] tracking-wide">Developer</span>
        </div>
        <h3 className="mt-4 text-lg font-medium">Tu desarrollador digital</h3>
        <p className="mt-2 text-sm leading-6 text-white/75">
          Crea proyectos, escribe código completo, depúralo y entiende cada paso.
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
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-[2rem] p-7 text-white"
              style={{
                background:
                  "linear-gradient(rgba(143,231,255,0.05) 1px, transparent 1px) 0 0 / 100% 36px, linear-gradient(90deg, rgba(143,231,255,0.05) 1px, transparent 1px) 0 0 / 36px 100%, linear-gradient(150deg, #10303d 0%, #0b141c 55%, #0a0f14 100%)",
                border: "1px solid rgba(143,231,255,0.35)",
                boxShadow: "0 0 60px -20px rgba(34,211,238,0.35)",
              }}
            >
              <p className="text-xs uppercase tracking-[0.3em] text-white/60">KRYPTON CODE</p>
              <h2 className="mt-3 text-3xl font-light" style={{ fontFamily: '"Source Serif 4", Georgia, serif' }}>
                Tu desarrollador digital
              </h2>

              <div className="mt-6 space-y-2.5 rounded-2xl border border-white/10 bg-black/30 p-4">
                {LINES.map((l, i) => (
                  <div key={i} className="h-2 rounded-full" style={{ width: l.w, background: l.c }} />
                ))}
                <div className="h-3.5 w-2 animate-pulse rounded-sm bg-cyan-200/80" />
              </div>

              <p className="mt-6 text-[15px] leading-7 text-white/90">
                Entiende lo que quieres crear, escribe el código completo, lo depura y te explica cada paso.
              </p>
              <p className="mt-3 text-sm leading-6 text-white/60">
                Es una IA y puede cometer errores. Prueba y revisa siempre el código antes de usarlo.
              </p>

              <div className="mt-7 flex gap-3">
                <Link href="/code" className="flex-1 rounded-full bg-white px-6 py-4 text-center text-sm font-medium text-black">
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
