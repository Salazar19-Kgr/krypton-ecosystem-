"use client";

import { useEffect, useState } from "react";
import PayForm from "./PayForm";

const WA = "584245095002";

type Plan = { id: string; name: string; price: string; tag: string; feats: string[]; soon?: string[] };

const PLANS: Plan[] = [
  { id: "free", name: "Free", price: "$0", tag: "Para conocer Krypton", feats: ["40 mensajes al día (hasta 10 por minuto)", "Core, Tools y Health (10 consultas al día)", "Lectura de fotos, PDF y archivos", "2 imágenes cada 12 horas", "10 notas de voz al día"] },
  { id: "basic", name: "Básico", price: "$4.99", tag: "Completo para el día a día", feats: ["300 mensajes al día (hasta 15 por minuto)", "Krypton Marusa: tu profesor virtual con pruebas y exámenes", "Marusa estudia contigo con tus fotos y PDF de clase", "Health con 60 consultas al día", "PDF y documentos descargables", "5 imágenes cada 12 horas", "60 notas de voz al día"] },
  { id: "pro", name: "Pro", price: "$9.99", tag: "Para estudiar y trabajar a diario", feats: ["1000 mensajes al día (hasta 20 por minuto)", "Ideal para estudiar con Marusa casi todo el día", "Health con 150 consultas al día", "10 imágenes cada 8 horas", "200 notas de voz al día"], soon: ["Prioridad en horas de alta demanda"] },
  { id: "max", name: "Max", price: "$14.99", tag: "Para jornadas largas y trabajo intenso", feats: ["3000 mensajes al día (hasta 30 por minuto): pensado para trabajar horas extra", "Health con 400 consultas al día", "20 imágenes cada 8 horas", "500 notas de voz al día", "Acceso anticipado a Krypton Code", "Acceso a Krypton Sentinel"], soon: ["Razonamiento profundo en tareas largas", "Ver y escuchar audios y videos"] },
];

const wa = (t: string) => "https://wa.me/" + WA + "?text=" + encodeURIComponent(t);

export default function PlansPanel() {
  const [plan, setPlan] = useState("free");

  useEffect(() => {
    fetch("/api/plan")
      .then((r) => r.json())
      .then((d) => d?.plan && setPlan(d.plan))
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-4">
      {PLANS.map((p) => (
        <div key={p.id} className="k-glass-card rounded-3xl p-6">
          <div className="flex items-center justify-between">
            <p className="krypton-eyebrow">{p.name.toUpperCase()}</p>
            {plan === p.id && <span className="rounded-full bg-cyan-200/25 px-3 py-1 text-[10px] tracking-wide">Tu plan</span>}
          </div>
          <p className="mt-3 text-3xl font-light">
            {p.price}
            <span className="ml-1 text-xs text-white/60">USD / mes</span>
          </p>
          <p className="mt-1 text-sm text-white/70">{p.tag}</p>
          <ul className="mt-4 space-y-1 text-sm text-white/90">
            {p.feats.map((f) => (
              <li key={f}>✓ {f}</li>
            ))}
            {p.soon?.map((f) => (
              <li key={f} className="text-white/50">◌ {f} · próximamente</li>
            ))}
          </ul>
          {p.id !== "free" && plan !== p.id && (
            <a
              href={wa("Hola, quiero el plan " + p.name + " de Krypton Ecosystem")}
              target="_blank"
              rel="noreferrer"
              className="k-glass-button mt-5 block w-full rounded-full px-4 py-3 text-center text-sm font-medium"
            >
              Solicitar plan {p.name} →
            </a>
          )}
        </div>
      ))}
      <div className="k-glass-card rounded-3xl p-6">
        <p className="krypton-eyebrow">PLAN ANUAL</p>
        <p className="mt-3 text-sm leading-6 text-white/80">
          ¿Prefieres pagar por año? Habla con el equipo de Krypton Ecosystem y te armamos una oferta.
        </p>
        <a
          href={wa("Hola, me interesa un plan anual de Krypton Ecosystem")}
          target="_blank"
          rel="noreferrer"
          className="k-glass-button mt-4 block w-full rounded-full px-4 py-3 text-center text-sm font-medium"
        >
          Hablar con el equipo →
        </a>
      </div>
      <PayForm />
    </div>
  );
}
