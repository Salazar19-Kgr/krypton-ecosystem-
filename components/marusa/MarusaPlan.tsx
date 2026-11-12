"use client";

import { useState } from "react";

type Sesion = { dia: number; hora: string; minutos: number; tema: string; tipo: string };
export type Plan = { titulo?: string; recordar: number; sesiones: Sesion[] };

const FENCE = /```marusa-plan\s*([\s\S]*?)```/;
const C = { card: "#262524", line: "#3d3b37", ink: "#ece9e1", mute: "#a39e93", accent: "#d97757", ok: "#5aa469" };
const SERIF = 'Georgia, "Times New Roman", serif';
const pad = (n: number) => String(n).padStart(2, "0");

function parsePlan(raw: string): Plan | null {
  try {
    const d = JSON.parse(raw) as { titulo?: unknown; recordar?: unknown; sesiones?: unknown };
    if (!Array.isArray(d.sesiones)) return null;
    const sesiones: Sesion[] = [];
    for (const x of d.sesiones.slice(0, 30) as Record<string, unknown>[]) {
      if (!x || typeof x !== "object") continue;
      const dia = Number(x.dia);
      const hora = typeof x.hora === "string" ? x.hora.trim() : "";
      const tema = typeof x.tema === "string" ? x.tema.trim() : "";
      if (!Number.isInteger(dia) || dia < 0 || dia > 120 || !/^\d{1,2}:\d{2}$/.test(hora) || !tema) continue;
      const min = Number(x.minutos);
      const t = String(x.tipo ?? "estudio").toLowerCase();
      sesiones.push({
        dia,
        hora: pad(Number(hora.split(":")[0])) + ":" + hora.split(":")[1],
        minutos: Number.isFinite(min) && min >= 10 && min <= 240 ? Math.round(min) : 45,
        tema,
        tipo: t === "repaso" || t === "prueba" ? t : "estudio",
      });
    }
    if (!sesiones.length) return null;
    sesiones.sort((a, b) => a.dia - b.dia || a.hora.localeCompare(b.hora));
    const r = Number(d.recordar);
    return { titulo: typeof d.titulo === "string" ? d.titulo : undefined, recordar: [5, 15, 30, 60].includes(r) ? r : 15, sesiones };
  } catch {
    return null;
  }
}

export function splitPlan(content: string) {
  const m = FENCE.exec(content);
  if (!m) return null;
  const plan = parsePlan(m[1].trim());
  if (!plan) return null;
  return { before: content.slice(0, m.index).trim(), plan, after: content.slice(m.index + m[0].length).trim() };
}

function startAt(base: string, s: Sesion) {
  const [y, mo, d] = base.split("-").map(Number);
  const [h, mi] = s.hora.split(":").map(Number);
  return new Date(y, mo - 1, d + s.dia, h, mi);
}
const fmt = (d: Date) => d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + "T" + pad(d.getHours()) + pad(d.getMinutes()) + "00";
const esc = (t: string) => t.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");

function buildIcs(plan: Plan, base: string, remind: number) {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Krypton Marusa//ES", "CALSCALE:GREGORIAN"];
  plan.sesiones.forEach((s, i) => {
    const st = startAt(base, s);
    const en = new Date(st.getTime() + s.minutos * 60000);
    const name = "MARUSA · " + (s.tipo === "prueba" ? "Prueba: " : s.tipo === "repaso" ? "Repaso: " : "Estudio: ") + s.tema;
    L.push(
      "BEGIN:VEVENT",
      "UID:marusa-" + stamp + "-" + i + "@krypton",
      "DTSTAMP:" + stamp,
      "DTSTART:" + fmt(st),
      "DTEND:" + fmt(en),
      "SUMMARY:" + esc(name),
      "DESCRIPTION:" + esc((plan.titulo ?? "Plan de estudio") + " · creado con Krypton Marusa"),
      "BEGIN:VALARM",
      "TRIGGER:-PT" + remind + "M",
      "ACTION:DISPLAY",
      "DESCRIPTION:" + esc("En " + remind + " min: " + name),
      "END:VALARM",
      "BEGIN:VALARM",
      "TRIGGER:PT0M",
      "ACTION:DISPLAY",
      "DESCRIPTION:" + esc("Es hora: " + name),
      "END:VALARM",
      "END:VEVENT"
    );
  });
  L.push("END:VCALENDAR");
  return L.join("\r\n");
}

export default function MarusaPlan({ plan }: { plan: Plan }) {
  const t = new Date();
  const [base, setBase] = useState(t.getFullYear() + "-" + pad(t.getMonth() + 1) + "-" + pad(t.getDate()));
  const [remind, setRemind] = useState(plan.recordar);
  const [saved, setSaved] = useState(false);

  function download() {
    const blob = new Blob([buildIcs(plan, base, remind)], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "plan-marusa.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    setSaved(true);
  }

  const total = plan.sesiones.reduce((n, s) => n + s.minutos, 0);
  const icon = (tp: string) => (tp === "prueba" ? "✎" : tp === "repaso" ? "↻" : "●");

  return (
    <div style={{ background: C.card, border: "1px solid " + C.line, borderRadius: 20, padding: 18, width: "min(92vw, 30rem)", color: C.ink }}>
      <p style={{ color: C.accent, fontSize: 11, letterSpacing: ".2em", textTransform: "uppercase" }}>Plan de estudio</p>
      <p style={{ fontFamily: SERIF, fontSize: 21, lineHeight: 1.3, marginTop: 6 }}>{plan.titulo ?? "Tu plan"}</p>
      <p style={{ color: C.mute, fontSize: 13, marginTop: 4 }}>
        {plan.sesiones.length} sesiones · {Math.round((total / 60) * 10) / 10} h en total
      </p>

      <div style={{ marginTop: 14 }}>
        {plan.sesiones.map((s, i) => {
          const d = startAt(base, s);
          return (
            <div key={i} style={{ display: "flex", gap: 10, padding: "10px 0", borderTop: i ? "1px solid " + C.line : "none" }}>
              <span style={{ color: s.tipo === "prueba" ? C.accent : s.tipo === "repaso" ? C.ok : C.mute, width: 16 }}>{icon(s.tipo)}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontSize: 14, lineHeight: 1.4 }}>{s.tema}</p>
                <p style={{ color: C.mute, fontSize: 12, marginTop: 2 }}>
                  {d.toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" })} · {s.hora} · {s.minutos} min
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ marginTop: 14, borderTop: "1px solid " + C.line, paddingTop: 14 }}>
        <label style={{ color: C.mute, fontSize: 12, display: "block" }}>Empezar el día</label>
        <input
          type="date"
          value={base}
          onChange={(e) => e.target.value && setBase(e.target.value)}
          style={{ marginTop: 6, width: "100%", background: "#2d2c2a", border: "1px solid " + C.line, borderRadius: 12, padding: "10px 12px", color: C.ink, fontSize: 15, colorScheme: "dark" }}
        />
        <label style={{ color: C.mute, fontSize: 12, display: "block", marginTop: 12 }}>Avisarme antes de cada sesión</label>
        <div style={{ display: "flex", gap: 8, marginTop: 6, flexWrap: "wrap" }}>
          {[5, 15, 30, 60].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setRemind(m)}
              style={{ border: "1px solid " + (remind === m ? C.accent : C.line), color: remind === m ? C.accent : C.ink, borderRadius: 999, padding: "6px 14px", fontSize: 13 }}
            >
              {m} min
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={download}
          style={{ marginTop: 14, background: C.accent, color: "#1f1e1d", borderRadius: 999, padding: "11px 22px", fontSize: 14, fontWeight: 600 }}
        >
          Agregar a mi calendario
        </button>
        {saved && (
          <p style={{ color: C.mute, fontSize: 12, marginTop: 8, lineHeight: 1.5 }}>
            Abre el archivo descargado con tu app de Calendario para importar las sesiones. Cada una avisa {remind} min antes y a la hora exacta.
          </p>
        )}
      </div>
    </div>
  );
}
