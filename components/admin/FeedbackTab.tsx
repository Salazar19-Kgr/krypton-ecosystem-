"use client";

import { useEffect, useState } from "react";

type Item = { key: string; module?: string | null; vote: number; reply?: string | null; email?: string | null; created_at?: string | null };
type Filter = "all" | "down" | "up";

const ON = { boxShadow: "0 0 0 1px rgba(255,255,255,.9), 0 0 14px rgba(255,255,255,.35)" };

export default function FeedbackTab() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("down");
  const [mod, setMod] = useState("todos");
  const [open, setOpen] = useState<string>("");

  useEffect(() => {
    fetch("/api/admin/feedback")
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) setItems(d.items as Item[]);
        else setError(d.error || "No se pudo cargar.");
      })
      .catch(() => setError("Sin conexión."));
  }, []);

  if (error) return <p className="mt-4 text-sm text-red-200">{error}</p>;
  if (!items) return <p className="mt-4 text-sm text-white/60">Cargando…</p>;

  const mods = ["todos", ...Array.from(new Set(items.map((i) => i.module || "chat")))];
  const down = items.filter((i) => i.vote < 0).length;
  const up = items.filter((i) => i.vote > 0).length;
  const list = items.filter(
    (i) => (filter === "all" || (filter === "down" ? i.vote < 0 : i.vote > 0)) && (mod === "todos" || (i.module || "chat") === mod)
  );
  const chip = (id: Filter, label: string) => (
    <button key={id} type="button" onClick={() => setFilter(id)} className="k-glass-button flex-1 rounded-full px-3 py-2 text-xs" style={filter === id ? ON : undefined}>
      {label}
    </button>
  );

  return (
    <div className="mt-4">
      <div className="flex gap-2">
        {chip("down", "👎 No útiles (" + down + ")")}
        {chip("up", "👍 Útiles (" + up + ")")}
        {chip("all", "Todas")}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {mods.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMod(m)}
            className="rounded-full border border-white/20 px-3 py-1 text-[11px] text-white/75"
            style={mod === m ? { borderColor: "#d97757", color: "#d97757" } : undefined}
          >
            {m}
          </button>
        ))}
      </div>

      {list.length === 0 && <p className="mt-5 text-sm text-white/60">No hay opiniones con ese filtro.</p>}

      <div className="mt-4 space-y-3">
        {list.map((i, n) => {
          const id = i.key + ":" + n;
          const text = i.reply ?? "";
          const long = text.length > 280;
          const expanded = open === id;
          return (
            <div key={id} className="k-glass-card rounded-2xl px-4 py-3.5">
              <div className="flex items-center justify-between gap-2 text-[11px] text-white/55">
                <span style={{ color: i.vote < 0 ? "#e8857b" : "#8fd19e" }}>{i.vote < 0 ? "👎 No útil" : "👍 Útil"}</span>
                <span className="truncate">{(i.module || "chat") + (i.email ? " · " + i.email : "")}</span>
                <span className="shrink-0">{i.created_at ? new Date(i.created_at).toLocaleDateString("es") : ""}</span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-white/85">{expanded || !long ? text : text.slice(0, 280) + "…"}</p>
              {long && (
                <button type="button" onClick={() => setOpen(expanded ? "" : id)} className="mt-1 text-xs" style={{ color: "#d97757" }}>
                  {expanded ? "Ver menos" : "Ver completa"}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
