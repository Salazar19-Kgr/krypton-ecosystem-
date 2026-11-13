"use client";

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

type Phase = "ask" | "goal" | "way" | "result";

const KEY = "krypton-guide-off";

export default function ModuleGuide() {
  const [ready, setReady] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [phase, setPhase] = useState<Phase>("ask");
  const [goal, setGoal] = useState<Goal | null>(null);
  const [way, setWay] = useState<Way | null>(null);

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
    setGoal(null);
    setWay(null);
    setPhase("ask");
    setHidden(false);
  };
  const again = () => {
    setGoal(null);
    setWay(null);
    setPhase("goal");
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

  const mod = goal ? MODULES[goal] : null;
  const opt =
    "w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3.5 text-left transition hover:border-cyan-300/40 hover:bg-white/[0.08]";
  const main =
    "rounded-full bg-white px-6 py-3 text-sm font-medium text-black transition hover:bg-white/90";
  const ghost =
    "rounded-full border border-white/15 px-6 py-3 text-sm text-white/80 transition hover:border-white/30 hover:text-white";

  return (
    <div className="relative mt-8 overflow-hidden rounded-3xl border border-white/10 bg-[#101012]/90 p-5 text-white shadow-[0_0_60px_-20px_rgba(90,200,255,0.35)] sm:p-7">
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

      {phase === "ask" && (
        <div className="mt-4">
          <h2 className="text-xl font-medium leading-snug sm:text-2xl">¿Quieres que te orientemos por los módulos?</h2>
          <p className="mt-2 text-sm leading-6 text-white/65">
            Con 2 preguntas rápidas te decimos cuál te conviene según lo que necesitas.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" onClick={() => setPhase("goal")} className={main}>
              Sí, oriéntame
            </button>
            <button type="button" onClick={close} className={ghost}>
              Ya sé usar Krypton
            </button>
          </div>
        </div>
      )}

      {phase === "goal" && (
        <div className="mt-4">
          <p className="text-xs text-white/50">Paso 1 de 2</p>
          <h2 className="mt-1 text-xl font-medium">¿Qué quieres lograr?</h2>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {GOALS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  setGoal(g.id);
                  setPhase("way");
                }}
                className={opt}
              >
                <span className="block text-sm">{g.label}</span>
                <span className="mt-1 block text-xs text-white/50">{g.hint}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {phase === "way" && (
        <div className="mt-4">
          <p className="text-xs text-white/50">Paso 2 de 2</p>
          <h2 className="mt-1 text-xl font-medium">¿Cómo prefieres empezar?</h2>
          <div className="mt-4 grid gap-2.5">
            {WAYS.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => {
                  setWay(w.id);
                  setPhase("result");
                }}
                className={opt + " text-sm"}
              >
                {w.label}
              </button>
            ))}
          </div>
          <button type="button" onClick={again} className="mt-3 text-xs text-white/50 hover:text-white">
            ← Atrás
          </button>
        </div>
      )}

      {phase === "result" && mod && goal && way && (
        <div className="mt-4">
          <p className="text-xs text-white/50">Te recomendamos</p>
          <h2 className="mt-1 text-2xl font-medium">{mod.name}</h2>
          <p className="mt-2 text-sm leading-6 text-white/75">{mod.why}</p>
          <p className="mt-3 text-sm text-white/65">{tip(goal, way)}</p>
          <p className="mt-2 text-xs text-white/45">{mod.plan}</p>
          <p className="mt-3 text-xs text-cyan-200/80">Lo encuentras en la sección Módulos, justo debajo.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" onClick={close} className={main}>
              Entendido
            </button>
            <button type="button" onClick={again} className={ghost}>
              Otra consulta
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
