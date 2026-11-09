"use client";

import { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Tooltip, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";

type Flight = { lat: number; lon: number; callsign: string; altitude: number; heading: number };

function Watcher({ onMove }: { onMove: (lat: number, lon: number, dist: number) => void }) {
  const map = useMapEvents({
    moveend: () => {
      const c = map.getCenter();
      const bounds = map.getBounds();
      const distKm = c.distanceTo(bounds.getNorthEast()) / 1000;
      onMove(c.lat, c.lng, Math.min(250, Math.max(15, distKm * 0.54)));
    },
  });
  return null;
}

export default function SentinelFlights() {
  const [flights, setFlights] = useState<Flight[]>([]);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [source, setSource] = useState("");
  const [note, setNote] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function fetchArea(lat: number, lon: number, dist: number) {
    try {
      const r = await fetch(`/api/sentinel/flights?lat=${lat}&lon=${lon}&dist=${Math.round(dist)}`);
      const d = await r.json();
      if (d.ok) {
        setFlights(d.flights);
        setSource(d.source ?? "");
        setState("ok");
      } else {
        setState("error");
        setNote(d.error ?? "Error");
      }
    } catch {
      setState("error");
      setNote("Sin conexión.");
    }
  }

  useEffect(() => {
    fetchArea(10, -66, 180);
  }, []);

  function onMove(lat: number, lon: number, dist: number) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => fetchArea(lat, lon, dist), 400);
  }

  return (
    <div>
      <div className="h-64 w-full overflow-hidden rounded-xl border border-white/15">
        <MapContainer center={[10, -66]} zoom={6} className="h-full w-full" preferCanvas>
          <TileLayer
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            attribution="Esri World Imagery"
          />
          <Watcher onMove={onMove} />
          {flights.map((f, i) => (
            <CircleMarker key={i} center={[f.lat, f.lon]} radius={3.2} pathOptions={{ color: "#ffd3ea", fillColor: "#ff2d8a", fillOpacity: 0.9, weight: 1 }}>
              <Tooltip direction="top" offset={[0, -3]}>
                {f.callsign} · {f.altitude} m
              </Tooltip>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>
      <div className="mt-2 space-y-1 text-xs text-white/70">
        <div className="flex justify-between"><span className="text-white/55">Vuelos en esta zona</span><span>{state === "ok" ? flights.length : "—"}</span></div>
        <div className="flex justify-between"><span className="text-white/55">Fuente</span><span>{source || "—"}</span></div>
      </div>
      {state === "loading" && <p className="mt-2 text-xs text-white/50">Cargando vuelos en vivo…</p>}
      {state === "error" && <p className="mt-2 text-xs text-amber-200">{note}</p>}
      <p className="mt-2 text-[11px] text-white/40">Mueve y pellizca el mapa para explorar otras zonas.</p>
    </div>
  );
}
