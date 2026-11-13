"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Goal = "core" | "marusa" | "health" | "tools";
type Way = "write" | "file" | "voice";

const GOALS: { id: Goal; label: string; hint: string }[] = [
  { id: "core", label: "Resolver dudas o conversar", hint: "Preguntas, ideas, textos y ayuda del día a día" },
  { id: "marusa", label: "Estudiar y aprender", hint: "Explicaciones, pruebas, exámenes y planes de estudio" },
  { id: "health", label: "Cuidar mi salud", hint: "Entender síntomas, medicamentos y estudios" },
  { id: "tools", label: "Crear o convertir documentos", hint: "PDF, Word y herramientas para tus archivos" },
];

const WAYS: { id: Way; label: string }[] = [
  { id: "write", label: "Escribiendo lo que necesito" },
  { id: "file", label: "Con una foto o un archivo" },
  { id: "voice", label: "Hablando, con una nota de voz" },
];

const MODULES: Record<Goal, { name: string; href: string; why: string; plan: string }> = {
  core: {
    name: "Krypton Core",
    href: "/chat",
    why: "Tu espacio para conversar con Krypton: resuelve dudas, redacta, explica y te ayuda a pensar.",
    plan: "Incluido desde el plan Free.",
  },
  marusa: {
    name: "Krypton Marusa",
    href: "/marusa",
    why: "Tu profesor virtual: explica con calma, te hace pruebas y exámenes y arma planes de estudio contigo.",
    plan: "Disponible desde el plan Básico.",
  },
  health: {
    name: "Krypton Health",
    href: "/health",
    why: "Te ayuda a entender tu situación de salud con información clara. No sustituye a un médico.",
    plan: "Incluido en el plan Free, con consultas diarias.",
  },
  tools: {
    name: "Krypton Tools",
    href: "/tools",
    why: "Crea y convierte documentos y archivos sin complicarte.",
    plan: "Incluido en el plan Free; los documentos descargables, desde el plan Básico.",
  },
};

function tip(goal: Goal, way: Way): string {
  if (way === "file") {
    return goal === "tools"
      ? "Sube tu archivo y cuéntale qué quieres hacer con él."
      : "Adjunta tu foto, PDF o apuntes y Krypton los lee contigo.";
  }
  if (way === "voice") {
    if (goal === "core") return "Toca el micrófono junto al botón de enviar y habla; Krypton te transcribe y responde.";
    if (goal === "health") return "En Krypton Health se escribe, para que tu consulta quede exacta en un tema delicado.";
    return "Cuéntale con tus palabras lo que necesitas; Krypton te hace las preguntas que falten.";
  }
  return "Empieza escribiendo con tus palabras, sin preocuparte por cómo decirlo.";
}

export default function ModuleGuide() {
  const [goal, setGoal] = useState<Goal | null>(null);
  const [way, setWay] = useState<Way | null>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = document.getElementById("guia");
    if (el && typeof IntersectionObserver !== "undefined") {
      const io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) setSeen(true);
        },
        { threshold: 0.2 }
      );
      io.observe(el);
      return () => io.disconnect();
    }
    setSeen(true);
    return undefined;
  }, []);

  const step = goal === null ? 0 : way === null ? 1 : 2;
  const mod = goal ? MODULES[goal] : null;
  const reset = () => {
    setGoal(null);
    setWay(null);
  };

  return (
    <>
      {!seen && (
        <button
          type="button"
          onClick={() => document.getElementById("guia")?.scrollIntoView({ behavior: "smooth", block: "start" })}
          className="k-glass-button fixed bottom-6 left-1/2 z-40 -translate-x-1/2 rounded-full px-5 py-3 text-xs"
        >
          Encuentra tu módulo ↓
        </button>
      )}

      <section id="guia" className="mx-auto w-full max-w-3xl px-1 pb-24 pt-10 text-white">
        <div className="k-glass-panel rounded-[2.2rem] p-6 sm:p-10">
          <p className="krypton-eyebrow">TU MÓDULO</p>
          <h2 className="mt-3 text-2xl font-semibold leading-tight sm:text-3xl">
            Te ayudamos a encontrar el indicado
          </h2>

          <div className="mt-5 flex items-center gap-2" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className={
                  "h-1.5 rounded-full transition-all " +
                  (i === step ? "w-8 bg-white/80" : i < step ? "w-4 bg-white/50" : "w-4 bg-white/20")
                }
              />
            ))}
          </div>

          {step === 0 && (
            <div className="mt-6">
              <p className="text-lg">¿Qué quieres lograr?</p>
              <div className="mt-4 grid gap-3">
                {GOALS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGoal(g.id)}
                    className="k-glass-button w-full rounded-2xl px-5 py-4 text-left"
                  >
                    <span className="block text-base">{g.label}</span>
                    <span className="mt-1 block text-xs text-white/60">{g.hint}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="mt-6">
              <p className="text-lg">¿Cómo prefieres empezar?</p>
              <div className="mt-4 grid gap-3">
                {WAYS.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setWay(w.id)}
                    className="k-glass-button w-full rounded-2xl px-5 py-4 text-left text-base"
                  >
                    {w.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={reset}
                className="mt-4 text-sm text-white/60 underline-offset-4 hover:underline"
              >
                ← Atrás
              </button>
            </div>
          )}

          {step === 2 && mod && goal && way && (
            <div className="mt-6">
              <p className="text-sm text-white/60">Tu mejor opción es</p>
              <h3 className="mt-1 text-3xl font-semibold">{mod.name}</h3>
              <p className="mt-3 text-white/80">{mod.why}</p>
              <p className="mt-4 text-sm text-white/70">{tip(goal, way)}</p>
              <p className="mt-2 text-xs text-white/50">{mod.plan}</p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link href={mod.href} className="k-glass-button rounded-full px-6 py-3 text-sm">
                  Entrar a {mod.name}
                </Link>
                <button
                  type="button"
                  onClick={reset}
                  className="rounded-full px-5 py-3 text-sm text-white/70 underline-offset-4 hover:underline"
                >
                  Empezar de nuevo
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
