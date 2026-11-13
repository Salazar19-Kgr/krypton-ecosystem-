"use client";

import HealthCard from "@/components/health/HealthCard";
import ToolsCard from "@/components/tools/ToolsCard";
import MarusaCard from "@/components/marusa/MarusaCard";
import Link from "next/link";
import KryptonShell from "@/components/layout/KryptonShell";
import ModuleGuide from "@/components/home/ModuleGuide";

const TOOLS = ["Contador de palabras","Limpieza de texto","Comparador de textos","Resumir","Corregir","Traducir","Reescribir","Extraer datos","Texto a tabla","Redactar","Explicar fácil"];

function Soon() {
  return (
    <span className="rounded-full bg-white/15 px-3 py-1 text-[10px] tracking-wide">
      Próximamente
    </span>
  );
}

export default function DashboardPage() {
  return (
    <KryptonShell>
      <section className="mx-auto max-w-5xl py-10">
        <p className="krypton-eyebrow">KRYPTON ECOSYSTEM</p>
        <h1 className="mt-5 text-4xl font-light sm:text-6xl">
          Tu espacio inteligente.
        </h1>
        <p className="mt-5 max-w-2xl text-sm leading-7 text-white/75 sm:text-base">
          Conversa, analiza, busca información y trabaja con Krypton desde un
          único espacio.
        </p>
        <ModuleGuide />

        <div className="k-glass-panel mt-8 rounded-[2rem] p-6 sm:p-8">
          <p className="krypton-eyebrow">ESPACIO DE TRABAJO</p>
          <h2 className="mt-4 text-xl font-semibold">¿Qué quieres hacer?</h2>
          <p className="mt-2 text-sm text-white/75">
            Explícale directamente a Krypton lo que necesitas.
          </p>
          <Link
            href="/chat"
            className="k-glass-button mt-6 flex w-full items-center justify-center rounded-full px-6 py-4 text-sm"
          >
            Nueva conversación <span className="ml-2">→</span>
          </Link>
        </div>

        <div className="mt-10">
          <p className="krypton-eyebrow">TU ECOSISTEMA</p>
          <h2 className="mt-3 text-2xl font-semibold">Módulos</h2>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4">
          <Link href="/chat" className="k-glass-card block rounded-3xl p-6">
            <div className="flex items-center justify-between">
              <p className="krypton-eyebrow">KRYPTON CORE</p>
              <span className="rounded-full bg-cyan-200/25 px-3 py-1 text-[10px] tracking-wide">
                Activo
              </span>
            </div>
            <h3 className="mt-4 text-lg font-medium">El cerebro de Krypton</h3>
            <p className="mt-2 text-sm leading-6 text-white/75">
              Conversa, analiza imágenes, genera imágenes, busca información,
              refrigeración y matemáticas.
            </p>
            <p className="mt-5 text-xs text-white/70">Abrir →</p>
          </Link>

          <HealthCard />

          <ToolsCard />

      <MarusaCard />

      <div className="k-glass-card rounded-3xl p-6">
        <div className="flex items-center justify-between">
          <p className="krypton-eyebrow">KRYPTON CODE</p>
          <Soon />
        </div>
        <h3 className="mt-4 text-lg font-medium">Programación</h3>
        <p className="mt-2 text-sm leading-6 text-white/75">
          Escribe, revisa y depura código con IA.
        </p>
      </div>

      <div className="k-glass-card rounded-3xl p-6">
        <div className="flex items-center justify-between">
          <p className="krypton-eyebrow">KRYPTON PLATFORM</p>
          <Soon />
        </div>
        <h3 className="mt-4 text-lg font-medium">Agentes y creaciones</h3>
        <p className="mt-2 text-sm leading-6 text-white/75">
          Un lugar para obtener agentes y descubrir nuevos proyectos de Krypton.
        </p>
      </div>
        </div>
      </section>
      <footer className="mx-auto max-w-5xl px-5 pb-12 pt-6">
        <nav
          aria-label="Enlaces legales"
          className="flex flex-wrap justify-center gap-x-5 gap-y-2 border-t border-white/10 pt-8 text-sm text-white/60"
        >
          <Link href="/terms" className="hover:text-white">
            Términos
          </Link>
          <Link href="/privacy" className="hover:text-white">
            Privacidad
          </Link>
          <Link href="/plans" className="hover:text-white">
            Planes
          </Link>
          <a href="mailto:krytonecosistema@gmail.com" className="hover:text-white">
            Contacto
          </a>
        </nav>
        <div className="mt-6 flex items-center justify-center gap-3 text-sm text-white/50">
          <svg
            viewBox="0 0 32 32"
            className="h-7 w-7 text-white/80"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
            aria-hidden="true"
          >
            <circle cx="16" cy="16" r="13" />
            <ellipse cx="16" cy="16" rx="5.5" ry="13" />
            <path d="M3.5 12h25M3.5 20h25" />
            <circle cx="16" cy="3.2" r="1.4" fill="currentColor" />
            <circle cx="9" cy="12" r="1.4" fill="currentColor" />
            <circle cx="23" cy="20" r="1.4" fill="currentColor" />
            <circle cx="16" cy="28.8" r="1.4" fill="currentColor" />
          </svg>
          <span>© 2026 Krypton Ecosystem</span>
        </div>
      </footer>
    </KryptonShell>
  );
}
