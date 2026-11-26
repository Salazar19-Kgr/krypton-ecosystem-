"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import CodeTyper from "./CodeTyper";
import { canUse } from "@/lib/access";

const CHIPS = ["Proyectos", "Depurar", "Explicaciones", "Archivos y capturas"];

export default function CodeCard() {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [locked, setLocked] = useState(false);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    fetch("/api/plan")
      .then((r) => r.json())
      .then((d) => setLocked(!canUse(String(d?.plan ?? "free"), "code")))
      .catch(() => {});
  }, []);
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
              className="relative isolate w-full max-w-md overflow-hidden rounded-[2rem] p-7 text-white"
              style={{
                background:
                  "linear-gradient(rgba(143,231,255,0.05) 1px, transparent 1px) 0 0 / 100% 36px, linear-gradient(90deg, rgba(143,231,255,0.05) 1px, transparent 1px) 0 0 / 36px 100%, linear-gradient(150deg, #10303d 0%, #0b141c 55%, #0a0f14 100%)",
                border: "1px solid rgba(143,231,255,0.35)",
                boxShadow: "0 0 60px -20px rgba(34,211,238,0.35)",
              }}
            >
              <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
                {["{ }", "</>", "=>", "01", ";", "( )", "[ ]", "//"].map((g, i) => (
                  <span key={i} className="kcode-float" style={{ left: `${6 + i * 12}%`, bottom: `${(i % 3) * 14}%`, animationDelay: `${i * 0.9}s`, animationDuration: `${6 + (i % 4)}s` }}>{g}</span>
                ))}
              </div>
              <p className="text-xs uppercase tracking-[0.3em] text-white/60">KRYPTON CODE</p>
              <h2 className="mt-3 text-3xl font-light" style={{ fontFamily: '"Source Serif 4", Georgia, serif' }}>
                Tu desarrollador digital
              </h2>

              <div className="mt-6"><CodeTyper /></div>

              <p className="mt-6 text-[15px] leading-7 text-white/90">
                Entiende lo que quieres crear, escribe el código completo, lo depura y te explica cada paso.
              </p>
              <p className="mt-3 text-sm leading-6 text-white/60">
                Es una IA y puede cometer errores. Prueba y revisa siempre el código antes de usarlo.
              </p>

              {locked && (
                <p className="mt-5 rounded-2xl bg-black/25 px-4 py-3 text-sm">Krypton Code es exclusivo del plan Max.</p>
              )}
              <div className="mt-7 flex gap-3">
                <Link href={locked ? "/plans" : "/code"} className="flex-1 rounded-full bg-white px-6 py-4 text-center text-sm font-medium text-black">
                  {locked ? "Ver planes" : "Entrar"}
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
