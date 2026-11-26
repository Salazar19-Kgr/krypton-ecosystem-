"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { canUse } from "@/lib/access";

const CHIPS = ["Lecciones", "Pruebas", "Exámenes", "Encuestas", "Repaso", "Tus PDF y fotos"];

const CSS = `
.mr-grid{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.07) 1px,transparent 1px);background-size:32px 32px}
.mr-modal{animation:mr-pop .35s cubic-bezier(.2,.9,.25,1.15) both}
@keyframes mr-pop{from{opacity:0;transform:translateY(18px) scale(.96)}to{opacity:1;transform:none}}
.mr-opt{animation:mr-fill 2.8s ease-in-out infinite}
.mr-opt:nth-child(2){animation-delay:.25s}
.mr-opt:nth-child(3){animation-delay:.5s}
.mr-opt:nth-child(4){animation-delay:.75s}
@keyframes mr-fill{0%{opacity:.25}40%,80%{opacity:1}100%{opacity:.25}}
.mr-check{stroke-dasharray:30;stroke-dashoffset:30;animation:mr-draw 2.8s ease-in-out infinite}
@keyframes mr-draw{0%,30%{stroke-dashoffset:30}55%,85%{stroke-dashoffset:0}100%{stroke-dashoffset:30}}
`;

export default function MarusaCard() {
  const [open, setOpen] = useState(false);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    fetch("/api/plan")
      .then((r) => r.json())
      .then((d) => {
        const plan = String(d?.plan ?? "free");
        setLocked(!canUse(plan, "marusa"));
      })
      .catch(() => {});
  }, []);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="k-glass-card block w-full rounded-3xl p-6 text-left">
        <div className="flex items-center justify-between">
          <p className="krypton-eyebrow">KRYPTON MARUSA</p>
          <span className="kbadge kb-know rounded-full px-3 py-1 text-[10px] tracking-wide">Conocimiento</span>
        </div>
        <h3 className="mt-4 text-lg font-medium">Tu profesor virtual</h3>
        <p className="mt-2 text-sm leading-6 text-white/75">
          Aprende con lecciones, pruebas, exámenes y encuestas interactivas que de verdad te ayudan a estudiar.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {CHIPS.map((c) => (
            <span key={c} className="rounded-full bg-white/10 px-3 py-1 text-[11px]">{c}</span>
          ))}
        </div>
        <p className="mt-5 text-xs text-white/70">Abrir →</p>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: "rgba(0,0,0,.6)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)" }}
          onClick={() => setOpen(false)}
        >
          <style>{CSS}</style>
          <div
            onClick={(e) => e.stopPropagation()}
            className="mr-modal relative w-full max-w-md overflow-hidden rounded-[2rem] p-6 text-white"
            style={{ background: "linear-gradient(150deg,#5b21b6 0%,#9d2bb5 55%,#d6336c 100%)", border: "1px solid rgba(255,255,255,.35)" }}
          >
            <div className="mr-grid" aria-hidden />
            <p className="relative text-xs tracking-[.3em] text-white/70">KRYPTON MARUSA</p>
            <h2 className="relative mt-2 text-3xl font-semibold">Tu profesor virtual</h2>
            <svg viewBox="0 0 240 108" className="relative mt-4 h-28 w-full" aria-hidden>
              <rect x="16" y="6" width="150" height="7" rx="3.5" fill="rgba(255,255,255,.85)" />
              <g fill="rgba(255,255,255,.14)" stroke="rgba(255,255,255,.55)" strokeWidth="1.2">
                <rect className="mr-opt" x="16" y="22" width="208" height="16" rx="8" />
                <rect className="mr-opt" x="16" y="44" width="208" height="16" rx="8" />
                <rect className="mr-opt" x="16" y="66" width="208" height="16" rx="8" />
                <rect className="mr-opt" x="16" y="88" width="208" height="16" rx="8" />
              </g>
              <path className="mr-check" d="M200 52 l6 6 l11 -12" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <p className="relative mt-3 text-base leading-7">
              Te explica paso a paso, te hace practicar y te evalúa con pruebas, exámenes y encuestas.
            </p>
            <p className="relative mt-2 text-sm leading-6 text-white/70">
              Es una IA educativa: ayuda a entender, no a copiar. Revisa siempre lo importante.
            </p>
            {locked && (
              <p className="relative mt-3 rounded-2xl bg-black/25 px-4 py-3 text-sm">
                Disponible desde el plan Básico ($5.99 al mes).
              </p>
            )}
            <div className="relative mt-6 flex gap-3">
              <Link
                href={locked ? "/plans" : "/marusa"}
                className="flex-1 rounded-full bg-white px-5 py-3 text-center text-sm font-medium text-fuchsia-900"
              >
                {locked ? "Ver planes" : "Entrar"}
              </Link>
              <button type="button" onClick={() => setOpen(false)} className="rounded-full border border-white/45 px-6 py-3 text-sm">
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
