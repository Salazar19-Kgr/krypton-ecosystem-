"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FAMILIES, rankBranches, suggestFamilies, type Family } from "@/lib/krypton/careers";

const AREA_COLOR: Record<string, string> = {
  "Ingeniería y tecnología": "#d97757",
  Salud: "#8fb996",
  Ciencias: "#7fa6c9",
  "Sociales y humanidades": "#b49bd0",
  "Economía y negocios": "#d9b968",
  "Arte y diseño": "#d98fa0",
  Educación: "#7fc4bd",
};

type ChipProps = { label: string; color?: string; on: boolean; delay: number; onClick: () => void };

function Chip({ label, color, on, delay, onClick }: ChipProps) {
  return (
    <button type="button" onClick={onClick} style={{ animationDelay: delay + "ms" }} className={"kc-chip" + (on ? " kc-on" : "")} aria-pressed={on}>
      {color && <span className="kc-dot" style={{ background: color }} />}
      <span>{label}</span>
      {on && (
        <svg className="kc-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      )}
    </button>
  );
}

type Props = { message: string; last?: string | null; guess?: string | null; onDone: (label: string | null) => void };

/** Encuesta instantánea (sin IA): ¿estudias una carrera? -> carrera -> rama. Solo muestra opciones relacionadas con la pregunta. */
export default function CareerSurvey({ message, last, guess, onDone }: Props) {
  const [step, setStep] = useState(0);
  const [fam, setFam] = useState<Family | null>(null);
  const [allFam, setAllFam] = useState(false);
  const [allBr, setAllBr] = useState(false);
  const [picked, setPicked] = useState("");
  const timer = useRef(0);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const related = useMemo(() => suggestFamilies(message, 6), [message]);
  const fams = allFam ? FAMILIES : related;
  const br = useMemo(() => (fam ? rankBranches(fam, message, 8) : null), [fam, message]);

  function finish(label: string | null) {
    if (picked) return;
    setPicked(label ?? "__none__");
    timer.current = window.setTimeout(() => onDone(label), 520);
  }

  const back = () => {
    setStep((s) => Math.max(0, s - 1));
    setAllBr(false);
  };

  return (
    <div className="kc-card w-full max-w-[min(34rem,94%)] rounded-3xl border border-white/10 bg-white/[0.04] p-5" role="group" aria-label="Encuesta de carrera">
      <div className="flex items-center justify-between">
        <p className="krypton-eyebrow flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#d97757]" />
          TU CARRERA
        </p>
        <div className="flex gap-1.5" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span key={i} className={"kc-bar" + (i <= step ? " kc-bar-on" : "")} />
          ))}
        </div>
      </div>

      {step === 0 && (
        <div key="s0" className="kc-step">
          <h3 className="mt-4 text-xl leading-snug" style={{ fontFamily: "'Source Serif 4', serif" }}>
            ¿Estás estudiando una carrera?
          </h3>
          <p className="mt-2 text-sm leading-6 text-white/65">Así adapto la respuesta a tu materia y a la forma en que te la piden.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {guess && <Chip label={"Sí, " + guess} on={picked === guess} delay={0} onClick={() => finish(guess)} />}
            {last && last !== guess && <Chip label={"Misma de antes: " + last} on={picked === last} delay={30} onClick={() => finish(last)} />}
            <Chip label={guess ? "Sí, otra carrera" : "Sí, estoy estudiando"} on={false} delay={60} onClick={() => setStep(1)} />
            <Chip label="No, es solo una consulta" on={picked === "__none__"} delay={120} onClick={() => finish(null)} />
          </div>
        </div>
      )}

      {step === 1 && (
        <div key="s1" className="kc-step">
          <h3 className="mt-4 text-xl leading-snug" style={{ fontFamily: "'Source Serif 4', serif" }}>
            ¿Cuál es tu carrera?
          </h3>
          <p className="mt-2 text-sm leading-6 text-white/65">{allFam ? "Todas las carreras." : "Las más relacionadas con lo que preguntaste."}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {fams.map((f, i) => (
              <Chip
                key={f.id}
                label={f.name}
                color={AREA_COLOR[f.area]}
                on={fam?.id === f.id}
                delay={Math.min(i, 12) * 40}
                onClick={() => {
                  setFam(f);
                  setAllBr(false);
                  setStep(2);
                }}
              />
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between text-sm">
            <button type="button" onClick={back} className="text-white/60 underline-offset-4 hover:text-white hover:underline">
              Atrás
            </button>
            <button type="button" onClick={() => setAllFam((v) => !v)} className="text-[#d97757] underline-offset-4 hover:underline">
              {allFam ? "Ver solo las relacionadas" : "Ver todas las carreras"}
            </button>
          </div>
        </div>
      )}

      {step === 2 && fam && br && (
        <div key="s2" className="kc-step">
          <h3 className="mt-4 text-xl leading-snug" style={{ fontFamily: "'Source Serif 4', serif" }}>
            ¿Qué rama o especialidad?
          </h3>
          <p className="mt-2 text-sm leading-6 text-white/65">
            <span className="text-[#d97757]">{fam.name}</span> · {allBr ? "todas las ramas" : "las que mejor encajan contigo"}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {(allBr ? br.all : br.top).map((b, i) => {
              const label = fam.name + " › " + b.name;
              return <Chip key={b.name} label={b.name} color={AREA_COLOR[fam.area]} on={picked === label} delay={Math.min(i, 12) * 40} onClick={() => finish(label)} />;
            })}
            <Chip label="General (sin rama)" on={picked === fam.name} delay={Math.min((allBr ? br.all : br.top).length, 12) * 40} onClick={() => finish(fam.name)} />
          </div>
          <div className="mt-4 flex items-center justify-between text-sm">
            <button type="button" onClick={back} className="text-white/60 underline-offset-4 hover:text-white hover:underline">
              Atrás
            </button>
            {br.all.length > br.top.length && (
              <button type="button" onClick={() => setAllBr((v) => !v)} className="text-[#d97757] underline-offset-4 hover:underline">
                {allBr ? "Ver solo las relacionadas" : "Ver las " + br.all.length + " ramas"}
              </button>
            )}
          </div>
        </div>
      )}

      <div className="mt-4 border-t border-white/10 pt-3 text-right">
        <button type="button" onClick={() => finish(null)} className="text-xs text-white/50 underline-offset-4 hover:text-white/80 hover:underline">
          Omitir y responder
        </button>
      </div>
    </div>
  );
}
