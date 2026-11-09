"use client";

import { useState } from "react";
import Link from "next/link";
import SentinelChat from "./SentinelChat";
import dynamic from "next/dynamic";
const SentinelFlights = dynamic(() => import("./SentinelFlights"), { ssr: false, loading: () => <p className="text-xs text-white/50">Cargando mapa…</p> });
import { Atom, Card, Cams, Flights, Globe, Ring, Row } from "./SentinelPanels";

const SECTIONS = [
  { id: "chat", t: "Chat Inteligente", s: "Asistente de IA" },
  { id: "geo", t: "Inteligencia Geoespacial", s: "Mapas y satélites" },
  { id: "vuelos", t: "Seguimiento de Vuelos", s: "En tiempo real" },
  { id: "camaras", t: "Cámaras Públicas", s: "Transmisiones abiertas" },
  { id: "osint", t: "OSINT y Reconocimiento", s: "Fuentes abiertas" },
  { id: "redes", t: "Análisis de Redes", s: "Infraestructura y datos" },
  { id: "lab", t: "Laboratorio Digital", s: "Análisis de archivos" },
  { id: "informes", t: "Informes y Reportes", s: "Resultados detallados" },
  { id: "panel", t: "Panel de Control", s: "Gestión y monitoreo" },
];

const SOON: Record<string, string> = {
  geo: "Mapas y satélites de fuentes públicas. Requiere conectar un proveedor de mapas.",
  vuelos: "Seguimiento de vuelos públicos. Requiere conectar un proveedor de datos aeronáuticos.",
  camaras: "Solo transmisiones que sus dueños publican abiertamente. Requiere conectar fuentes públicas.",
  osint: "Reconocimiento sobre fuentes abiertas y activos propios. Por ahora usa el Chat con búsqueda y fuentes.",
  redes: "Análisis de infraestructura de dominios propios. Necesita un servidor aislado con verificación de propiedad.",
  lab: "El análisis profundo de archivos llegará aquí. Hoy ya puedes adjuntar fotos, PDF, texto y video en el Chat Inteligente.",
  informes: "Biblioteca de informes guardados. Hoy puedes pedirle al Chat un informe con objetivo, fuentes, hallazgos y confianza.",
  panel: "Gestión y monitoreo de tu cuenta Sentinel.",
};

function SentinelMenu({ sel, onPick, onClose }: { sel: string; onPick: (id: string) => void; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70" onClick={onClose}>
      <div className="h-full w-full max-w-sm overflow-y-auto border-l border-white/15 bg-black p-4" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm font-medium tracking-wide text-white/80">SECCIONES</p>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 text-lg">×</button>
        </div>
        <div className="space-y-1.5">
          {SECTIONS.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => { onPick(n.id); onClose(); }}
              className={"block w-full rounded-2xl border px-4 py-3 text-left " + (sel === n.id ? "border-white/60 bg-white/10" : "border-white/10 hover:bg-white/5")}
            >
              <span className="block text-sm font-medium">{n.t}</span>
              <span className="block text-[11px] text-white/50">{n.s}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function SentinelDashboard({ onState }: { onState: () => void }) {
  const [sel, setSel] = useState("chat");
  const [menuOpen, setMenuOpen] = useState(false);
  const cur = SECTIONS.find((n) => n.id === sel);

  return (
    <main className="min-h-screen bg-black text-white">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <Link href="/dashboard" className="flex items-center gap-1.5 text-sm text-white/75 hover:text-white">
          <span aria-hidden>←</span> Volver al ecosistema
        </Link>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-amber-200/50 px-2.5 py-1 text-[10px] text-amber-100">Plan Max</span>
          <button type="button" onClick={() => setMenuOpen(true)} aria-label="Abrir secciones" className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20">
            <span aria-hidden>☰</span>
          </button>
        </div>
      </div>

      <div className="mx-auto max-w-2xl px-4 py-5">
        <div className="k-glass-card flex items-center justify-between gap-3 overflow-hidden rounded-3xl p-5">
          <div>
            <h2 className="text-3xl font-semibold italic leading-none sm:text-4xl">KRYPTON</h2>
            <h2 className="text-4xl font-bold italic leading-none sm:text-5xl">SENTINEL</h2>
            <p className="mt-3 text-xs text-white/70">Investiga • Analiza • Descubre • Protege</p>
          </div>
          <Atom size={78} />
        </div>

        <div className="mt-5">
          {sel === "chat" && <SentinelChat onState={onState} />}

          {sel !== "chat" && (
            <div className="space-y-4">
              <div className="k-glass-card rounded-3xl p-6">
                <p className="krypton-eyebrow">PRÓXIMAMENTE</p>
                <p className="mt-3 text-lg">{cur?.t}</p>
                <p className="mt-2 text-sm leading-6 text-white/70">{SOON[sel]}</p>
                <button type="button" onClick={() => setSel("chat")} className="mt-5 rounded-full bg-white px-5 py-2 text-sm font-medium text-black">Ir al chat</button>
              </div>

              {sel === "geo" && <Card title="Vista Global" badge="Vista previa"><Globe /></Card>}
              {sel === "vuelos" && (
                <Card title="Seguimiento de Vuelos" badge="En vivo">
                  <SentinelFlights />
                </Card>
              )}
              {sel === "camaras" && (
                <Card title="Cámaras Públicas" badge="Vista previa">
                  <Cams />
                  <div className="mt-2 space-y-1"><Row a="Ubicación" /><Row a="Tráfico" /></div>
                </Card>
              )}
              {sel === "osint" && (
                <Card title="Análisis OSINT" badge="Vista previa">
                  <div className="space-y-2"><Row a="Fuentes consultadas" /><Row a="Coincidencias" /><Row a="Nivel de confianza" /></div>
                </Card>
              )}
              {sel === "redes" && (
                <Card title="Inteligencia de Redes" badge="Vista previa">
                  <div className="space-y-2"><Row a="IPs analizadas" /><Row a="Dominios" /><Row a="Amenazas" /></div>
                </Card>
              )}
              {sel === "lab" && (
                <Card title="Laboratorio Digital" badge="Vista previa">
                  <Ring label="Adjunta archivos en el Chat para analizarlos" />
                </Card>
              )}
              {sel === "informes" && (
                <Card title="Reportes y Estadísticas" badge="Vista previa">
                  <div className="space-y-2"><Row a="Informes completados" /><Row a="Análisis realizados" /><Row a="Consultas OSINT" /></div>
                </Card>
              )}
              {sel === "panel" && (
                <Card title="Sesión">
                  <p className="text-xs text-white/60">Plan Max verificado, clave propia y conexión cifrada.</p>
                </Card>
              )}
            </div>
          )}
        </div>

        <div className="k-glass-card mt-4 flex flex-wrap items-center justify-between gap-2 rounded-full px-5 py-3 text-[11px] text-white/70">
          <span>KRYTON SENTINEL v1.0</span>
          <span className="text-emerald-300">Conexión segura (TLS)</span>
        </div>
      </div>

      {menuOpen && <SentinelMenu sel={sel} onPick={setSel} onClose={() => setMenuOpen(false)} />}
    </main>
  );
}
