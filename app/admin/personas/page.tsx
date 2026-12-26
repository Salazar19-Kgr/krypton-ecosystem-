"use client";

import { useEffect, useState } from "react";
import KryptonShell from "@/components/layout/KryptonShell";

type Person = {
  id: string; email: string | null; name: string | null; created_at: string; last_sign_in_at: string | null;
  plan: string; chats: number; messages: number; usage: Record<string, number>;
  apps: { app: string; times: number; last: string }[];
};
type Data = { summary: { total: number; new7: number; active7: number }; people: Person[] };

const day = (v: string | null) => (v ? new Date(v).toLocaleDateString("es-VE") : "nunca");

export default function PeoplePage() {
  const [data, setData] = useState<Data | null>(null);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("Cargando…");

  useEffect(() => {
    fetch("/api/admin/people", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) {
          setData(d);
          setMsg("");
        } else setMsg("No autorizado.");
      })
      .catch(() => setMsg("Sin conexión."));
  }, []);

  const list = (data?.people ?? []).filter((p) => `${p.email} ${p.name}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <KryptonShell>
      <section className="mx-auto max-w-3xl px-1 pb-12 pt-4">
        <p className="krypton-eyebrow">KRYPTON DEVELOPER</p>
        <h1 className="mt-1 text-2xl font-light">Usuarios y actividad</h1>
        {msg && <p className="mt-4 text-sm text-white/60">{msg}</p>}
        {data && (
          <>
            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              {[["Registrados", data.summary.total], ["Nuevos (7 días)", data.summary.new7], ["Activos (7 días)", data.summary.active7]].map(([t, n]) => (
                <div key={t} className="k-glass-card rounded-2xl p-4">
                  <p className="text-2xl font-light">{n}</p>
                  <p className="mt-1 text-xs text-white/60">{t}</p>
                </div>
              ))}
            </div>
            <input className="mt-4 w-full rounded-2xl border border-white/20 bg-black/30 px-4 py-3 text-sm" placeholder="Buscar por nombre o correo" value={q} onChange={(e) => setQ(e.target.value)} />
            <ul className="mt-4 space-y-3">
              {list.map((p) => (
                <li key={p.id} className="k-glass-card rounded-2xl p-4 text-xs text-white/65">
                  <p className="text-sm font-medium text-white">{p.name || "Sin nombre"} · {p.plan}</p>
                  <p className="break-all">{p.email}</p>
                  <p className="mt-2">Registro: {day(p.created_at)} · Último ingreso: {day(p.last_sign_in_at)}</p>
                  <p>Conversaciones: {p.chats} · Mensajes: {p.messages}</p>
                  {Object.keys(p.usage).length > 0 && <p>Uso: {Object.entries(p.usage).map(([k, n]) => `${k} ${n}`).join(" · ")}</p>}
                  {p.apps.map((a) => (
                    <p key={a.app}>{a.app}: {a.times} accesos, último {day(a.last)}</p>
                  ))}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </KryptonShell>
  );
}
