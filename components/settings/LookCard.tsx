"use client";

import { useEffect, useState, type CSSProperties } from "react";
import InstallButton from "@/components/app/InstallButton";
import { createClient } from "@/lib/supabase/client";
import { applyColor, readColor } from "@/lib/ui/motion";

type Info = { version: string; apk: string; apkSizeMB: number };

type Look = "glass" | "core";

const LOOK_KEY = "krypton-look2";

function readLook(): Look {
  return document.documentElement.getAttribute("data-look") === "glass" ? "glass" : "core";
}

/** La apariencia es de la cuenta: se guarda en el usuario y, como copia rápida, en este dispositivo. */
async function applyLook(l: Look) {
  document.documentElement.setAttribute("data-look", l);
  try {
    const sb = createClient();
    const { data } = await sb.auth.getUser();
    const u = data.user;
    if (!u) return;
    try {
      localStorage.setItem("krypton-look-uid", u.id);
      localStorage.setItem(LOOK_KEY + ":" + u.id, l);
    } catch {
      /* sin almacenamiento */
    }
    await sb.auth.updateUser({ data: { look: l } });
  } catch {
    /* sin conexión: queda aplicada en este dispositivo */
  }
}

const LOOKS: { id: Look; name: string; hint: string; bg: string; dot: string }[] = [
  { id: "core", name: "Core", hint: "Cálida y sobria", bg: "#1b1a18", dot: "#d97757" },
  { id: "glass", name: "Sistema", hint: "Carbón y vidrio líquido", bg: "radial-gradient(70% 80% at 12% 10%,rgba(255,255,255,.30),transparent 70%), radial-gradient(60% 70% at 95% 90%,rgba(217,119,87,.28),transparent 70%), #1b1a18", dot: "#8fd3df" },
];

/** Tarjetas de Configuración: volumen de color de los fondos y descarga de la app. */
export default function LookCard() {
  const [color, setColor] = useState(90);
  const [info, setInfo] = useState<Info | null>(null);
  const [look, setLook] = useState<Look>("core");

  useEffect(() => {
    setColor(readColor());
    setLook(readLook());
    fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" })
      .then((res) => res.json())
      .then(setInfo)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onLook = () => setLook(readLook());
    window.addEventListener("krypton-look", onLook);
    return () => window.removeEventListener("krypton-look", onLook);
  }, []);

  function change(next: number) {
    setColor(next);
    applyColor(next);
  }

  const fill = { "--fill": `${((color - 40) / 80) * 100}%` } as CSSProperties;

  return (
    <>
      <div className="k-glass-card rounded-3xl p-6">
        <p className="krypton-eyebrow">APARIENCIA</p>
        <p className="mt-3 text-sm leading-6 text-white/75">
          Elige cómo quieres ver Krypton. El cambio se guarda en tu cuenta.
        </p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          {LOOKS.map((o) => (
            <button
              key={o.id}
              type="button"
              aria-pressed={look === o.id}
              onClick={() => {
                setLook(o.id);
                applyLook(o.id);
              }}
              className={"rounded-2xl border p-3 text-left transition " + (look === o.id ? "border-white/80" : "border-white/15 hover:border-white/40")}
            >
              <span className="relative block h-16 overflow-hidden rounded-xl" style={{ background: o.bg }}>
                <span className="absolute left-3 top-3 h-2 w-2 rounded-full" style={{ background: o.dot }} />
                <span className="absolute bottom-3 left-3 h-1.5 w-12 rounded-full bg-white/25" />
              </span>
              <span className="mt-3 block text-sm font-medium">{o.name}</span>
              <span className="mt-0.5 block text-xs text-white/60">{o.hint}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="k-glass-card rounded-3xl p-6">
        <p className="krypton-eyebrow">COLOR</p>
        <p className="mt-3 text-sm leading-6 text-white/75">
          Ajusta qué tan intenso se ve el color de los fondos. Un valor medio se ve sereno y profesional.
        </p>

        <div className="mt-5">
          <div className="flex items-center justify-between text-sm">
            <span>Volumen de color</span>
            <span className="text-white/80">{color}%</span>
          </div>
          <input
            type="range"
            min={40}
            max={120}
            step={1}
            value={color}
            onChange={(e) => change(Number(e.target.value))}
            className="krypton-range mt-3"
            style={fill}
            aria-label="Volumen de color"
          />
          <div className="mt-2 flex justify-between text-xs text-white/65">
            <span>Suave</span>
            <span>Vivo</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => change(90)}
          className="k-glass-button mt-6 rounded-full px-5 py-2.5 text-sm"
        >
          Restablecer
        </button>
      </div>

      <div className="k-glass-card rounded-3xl p-6">
        <p className="krypton-eyebrow">APLICACIÓN</p>
        <h2 className="mt-3 text-lg font-medium">Instala Krypton</h2>
        <p className="mt-2 text-sm leading-6 text-white/75">
          Ábrelo como una app desde tu pantalla de inicio, sin ir a ninguna tienda.
        </p>
        <div className="mt-5">
          <InstallButton />
        </div>
      </div>
    </>
  );
}
