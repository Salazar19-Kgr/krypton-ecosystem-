"use client";

import { useEffect, useState } from "react";

type Goal = "core" | "marusa" | "health" | "code";

const GOALS: { id: Goal; label: string; hint: string; match: string }[] = [
  { id: "core", label: "Conversar, redactar y crear documentos", hint: "Preguntas, ideas, textos, planificaciones, PDF y Word", match: "krypton core" },
  { id: "marusa", label: "Estudiar y aprender", hint: "Explicaciones, pruebas, exámenes y planes de estudio", match: "krypton marusa" },
  { id: "health", label: "Cuidar mi salud", hint: "Entender síntomas, medicamentos y estudios", match: "krypton health" },
  { id: "code", label: "Programar y crear proyectos", hint: "Código completo, apps, páginas web y depurar errores", match: "krypton code" },
];

const KEY = "krypton-guide-off";

function goTo(match: string) {
  const all = Array.from(document.querySelectorAll<HTMLElement>("body *"));
  const el = all.find((n) => n.children.length === 0 && (n.textContent || "").trim().toLowerCase() === match);
  if (!el) return;
  let card: HTMLElement | null = el;
  while (card && !/k-glass|rounded/.test(card.className?.toString() ?? "")) card = card.parentElement;
  const target = card ?? el;
  target.scrollIntoView({ behavior: "smooth", block: "center" });
  const prev = target.style.boxShadow;
  target.style.transition = "box-shadow 0.4s";
  target.style.boxShadow = "0 0 0 2px rgba(103,232,249,0.7), 0 0 40px rgba(90,200,255,0.45)";
  setTimeout(() => {
    target.style.boxShadow = prev;
  }, 2800);
}

export default function ModuleGuide() {
  const [ready, setReady] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [asking, setAsking] = useState(true);

  useEffect(() => {
    try {
      setHidden(localStorage.getItem(KEY) === "1");
    } catch {
      /* sin almacenamiento: se muestra igual */
    }
    setReady(true);
  }, []);

  const close = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      /* nada */
    }
    setHidden(true);
  };
  const reopen = () => {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* nada */
    }
    setAsking(true);
    setHidden(false);
  };
  const pick = (g: (typeof GOALS)[number]) => {
    setHidden(true);
    setTimeout(() => goTo(g.match), 120);
  };

  if (!ready) return null;

  if (hidden) {
    return (
      <div className="mt-6">
        <button
          type="button"
          onClick={reopen}
          className="rounded-full border border-white/10 px-4 py-2 text-xs text-white/60 transition hover:border-cyan-300/40 hover:text-white"
        >
          ¿Necesitas orientación? Abrir guía
        </button>
      </div>
    );
  }

  const opt =
    "w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3.5 text-left transition hover:border-cyan-300/40 hover:bg-white/[0.08]";
  const main = "rounded-full bg-white px-6 py-3 text-sm font-medium text-black transition hover:bg-white/90";
  const ghost = "rounded-full border border-white/15 px-6 py-3 text-sm text-white/80 transition hover:border-white/30 hover:text-white";

  return (
    <div className="relative mt-8 overflow-hidden rounded-3xl border border-white/10 kguide bg-[#101012]/90 p-5 text-white shadow-[0_0_60px_-20px_rgba(90,200,255,0.35)] sm:p-7">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/70 to-transparent" />
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 text-[11px] tracking-[0.28em] text-white/60">
          <span className="h-2 w-2 animate-pulse rounded-full bg-cyan-300" />
          ORIENTACIÓN
        </p>
        <button type="button" onClick={close} aria-label="Cerrar guía" className="px-2 text-lg leading-none text-white/50 hover:text-white">
          ×
        </button>
      </div>

      {asking ? (
        <div className="mt-4">
          <h2 className="text-xl font-medium leading-snug sm:text-2xl">¿Quieres que te orientemos por los módulos?</h2>
          <p className="mt-2 text-sm leading-6 text-white/65">Dinos qué quieres lograr y te llevamos directo al módulo indicado.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" onClick={() => setAsking(false)} className={main}>
              Sí, oriéntame
            </button>
            <button type="button" onClick={close} className={ghost}>
              Ya sé usar Krypton
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4">
          <h2 className="text-xl font-medium">¿Qué quieres lograr?</h2>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {GOALS.map((g) => (
              <button key={g.id} type="button" onClick={() => pick(g)} className={opt}>
                <span className="block text-sm">{g.label}</span>
                <span className="mt-1 block text-xs text-white/50">{g.hint}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
