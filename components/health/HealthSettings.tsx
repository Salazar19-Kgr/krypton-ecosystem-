"use client";

import { useEffect } from "react";

export type HealthSettings = {
  forWhom: "me" | "child" | "elder" | "pregnant";
  age: string;
  weight: string;
  detail: "short" | "normal" | "long";
};

export const DEFAULT_SETTINGS: HealthSettings = {
  forWhom: "me",
  age: "",
  weight: "",
  detail: "normal",
};

const KEY = "krypton-health-settings";

export function loadSettings(): HealthSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const j = JSON.parse(raw);
    return {
      forWhom: ["me", "child", "elder", "pregnant"].includes(j.forWhom) ? j.forWhom : "me",
      age: typeof j.age === "string" ? j.age.slice(0, 20) : "",
      weight: typeof j.weight === "string" ? j.weight.slice(0, 6) : "",
      detail: ["short", "normal", "long"].includes(j.detail) ? j.detail : "normal",
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(v: HealthSettings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(v));
  } catch {}
}

const WHOM = [
  { id: "me", label: "Para mí" },
  { id: "child", label: "Un niño" },
  { id: "elder", label: "Adulto mayor" },
  { id: "pregnant", label: "Embarazada" },
] as const;

const DETAIL = [
  { id: "short", label: "Breve" },
  { id: "normal", label: "Normal" },
  { id: "long", label: "Detallada" },
] as const;

export function settingsSummary(v: HealthSettings): string {
  const w = WHOM.find((o) => o.id === v.forWhom);
  return v.forWhom === "me" || !w ? "" : w.label;
}

export default function HealthSettingsPanel({
  open,
  onClose,
  value,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  value: HealthSettings;
  onChange: (v: HealthSettings) => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const pill = (on: boolean) =>
    "rounded-full border px-4 py-2 text-sm backdrop-blur-xl " +
    (on ? "border-white/70 bg-white/30" : "border-white/25 bg-white/5");

  const field =
    "w-full border-b border-white/40 bg-transparent py-2 text-base text-white outline-none placeholder:text-white/40";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Ajustes de la consulta"
        className="w-full max-w-xl rounded-t-3xl border-t border-white/25 bg-black/60 px-5 pb-8 pt-5 text-white backdrop-blur-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-1 flex items-center justify-between">
          <h2 className="text-lg font-medium">Ajustes</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-white/30 bg-white/10 px-4 py-1.5 text-sm"
          >
            Listo
          </button>
        </div>

        <div className="divide-y divide-white/15">
          <section className="py-4">
            <p className="mb-3 text-sm text-white/70">La consulta es para</p>
            <div className="flex flex-wrap gap-2">
              {WHOM.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => onChange({ ...value, forWhom: o.id })}
                  className={pill(value.forWhom === o.id)}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </section>

          <section className="py-4">
            <p className="mb-3 text-sm text-white/70">Edad y peso (opcional)</p>
            <div className="flex gap-4">
              <input
                value={value.age}
                maxLength={20}
                onChange={(e) => onChange({ ...value, age: e.target.value })}
                placeholder="Edad, ej.: 6 años"
                className={field}
              />
              <input
                value={value.weight}
                maxLength={6}
                inputMode="decimal"
                onChange={(e) => onChange({ ...value, weight: e.target.value })}
                placeholder="Peso en kg"
                className={field}
              />
            </div>
          </section>

          <section className="py-4">
            <p className="mb-3 text-sm text-white/70">Extensión de las respuestas</p>
            <div className="flex flex-wrap gap-2">
              {DETAIL.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => onChange({ ...value, detail: o.id })}
                  className={pill(value.detail === o.id)}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </section>
        </div>

        <p className="mt-2 text-xs text-white/60">
          Estos datos se guardan solo en este teléfono y se envían con tu consulta para orientarla mejor.
        </p>
      </div>
    </div>
  );
}
