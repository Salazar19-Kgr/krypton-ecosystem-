"use client";

import { useEffect, useState } from "react";

type Flight = { lat: number; lon: number; callsign: string; altitude: number; heading: number };

function project(lat: number, lon: number) {
  const x = (lon + 180) * (900 / 360);
  const y = (90 - lat) * (420 / 180);
  return { x, y };
}

export default function SentinelFlights() {
  const [flights, setFlights] = useState<Flight[]>([]);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [note, setNote] = useState("");

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const r = await fetch("/api/sentinel/flights");
        const d = await r.json();
        if (!alive) return;
        if (d.ok) {
          setFlights(d.flights);
          setState("ok");
          setNote(d.note ?? "");
        } else {
          setState("error");
          setNote(d.error ?? "Error");
        }
      } catch {
        if (alive) {
          setState("error");
          setNote("Sin conexión.");
        }
      }
    }
    load();
    const t = setInterval(load, 30000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  const avgAlt = flights.length ? Math.round(flights.reduce((a, f) => a + f.altitude, 0) / flights.length) : 0;

  return (
    <div>
      <svg viewBox="0 0 900 420" className="h-56 w-full rounded-xl bg-black">
        {Array.from({ length: 9 }).map((_, i) => (
          <line key={"v" + i} x1={(i * 900) / 8} y1={0} x2={(i * 900) / 8} y2={420} stroke="#ffffff12" />
        ))}
        {Array.from({ length: 5 }).map((_, i) => (
          <line key={"h" + i} x1={0} y1={(i * 420) / 4} x2={900} y2={(i * 420) / 4} stroke="#ffffff12" />
        ))}
        <line x1={450} y1={0} x2={450} y2={420} stroke="#ff8fc733" />
        <line x1={0} y1={210} x2={900} y2={210} stroke="#ff8fc733" />
        {state === "ok" &&
          flights.map((f, i) => {
            const p = project(f.lat, f.lon);
            return <circle key={i} cx={p.x} cy={p.y} r="1.6" fill="#ffd3ea" opacity="0.85" />;
          })}
      </svg>
      <div className="mt-2 space-y-1 text-xs text-white/70">
        <div className="flex justify-between"><span className="text-white/55">Vuelos activos</span><span>{state === "ok" ? flights.length : "—"}</span></div>
        <div className="flex justify-between"><span className="text-white/55">Altitud promedio</span><span>{state === "ok" && avgAlt ? avgAlt + " m" : "—"}</span></div>
        <div className="flex justify-between"><span className="text-white/55">Fuente</span><span>OpenSky Network</span></div>
      </div>
      {state === "loading" && <p className="mt-2 text-xs text-white/50">Cargando vuelos en vivo…</p>}
      {state === "error" && <p className="mt-2 text-xs text-amber-200">{note}</p>}
      {note && state === "ok" && <p className="mt-2 text-xs text-white/40">{note}</p>}
    </div>
  );
}
