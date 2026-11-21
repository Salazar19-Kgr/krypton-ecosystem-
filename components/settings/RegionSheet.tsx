"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

export type SheetItem = { id: string; label: string; sub?: string; group?: string };

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Hoja inferior para elegir una opción (país o idioma). */
export default function RegionSheet({
  title,
  items,
  value,
  onPick,
  onClose,
  search = false,
  note,
}: {
  title: string;
  items: SheetItem[];
  value: string;
  onPick: (id: string) => void;
  onClose: () => void;
  search?: boolean;
  note?: string;
}) {
  const [mounted, setMounted] = useState(false);
  const [q, setQ] = useState("");
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    setMounted(true);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", key);
    };
  }, []);

  const list = useMemo(() => {
    const f = norm(q.trim());
    return items.filter((i) => !f || norm(i.label).includes(f));
  }, [items, q]);

  if (!mounted) return null;

  let lastGroup = "";
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      className="fixed inset-0 z-[90] flex items-end justify-center bg-black/60 p-3 backdrop-blur-sm sm:items-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[80dvh] w-full max-w-md flex-col overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#1b1a18] text-white shadow-2xl"
        style={{ animation: "kx-rise .35s cubic-bezier(.16,1,.3,1)" }}
      >
        <div className="flex items-center justify-between px-6 pt-5">
          <h2 className="text-xl" style={{ fontFamily: "'Source Serif 4', serif" }}>{title}</h2>
          <button type="button" onClick={onClose} className="rounded-full border border-white/15 px-4 py-1.5 text-sm text-white/85 hover:border-white/40">
            Cerrar
          </button>
        </div>

        {search && (
          <div className="px-6 pt-4">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar"
              aria-label="Buscar"
              className="w-full rounded-2xl border border-white/15 bg-transparent px-4 py-3 text-sm outline-none placeholder:text-white/45 focus:border-white/40"
            />
          </div>
        )}

        <div className="mt-3 flex-1 overflow-y-auto px-3 pb-3">
          {list.map((i) => {
            const head = i.group && i.group !== lastGroup ? i.group : "";
            if (i.group) lastGroup = i.group;
            return (
              <div key={i.id}>
                {head && <p className="px-3 pb-1 pt-3 text-[11px] tracking-[0.18em] text-white/60">{head.toUpperCase()}</p>}
                <button
                  type="button"
                  aria-pressed={value === i.id}
                  onClick={() => {
                    onPick(i.id);
                    onClose();
                  }}
                  className={"flex w-full items-center justify-between rounded-xl px-3 py-3 text-left transition " + (value === i.id ? "bg-white/10" : "hover:bg-white/5")}
                >
                  <span>
                    <span className={"block text-[15px] " + (value === i.id ? "text-[#d97757]" : "")}>{i.label}</span>
                    {i.sub && <span className="block text-xs text-white/60">{i.sub}</span>}
                  </span>
                  <span aria-hidden="true" className={value === i.id ? "text-[#d97757]" : "text-white/40"}>
                    {value === i.id ? "●" : "○"}
                  </span>
                </button>
              </div>
            );
          })}
          {!list.length && <p className="px-3 py-6 text-sm text-white/60">No encontré ese país.</p>}
        </div>

        {note && <p className="border-t border-white/10 px-6 py-4 text-xs leading-5 text-white/60">{note}</p>}
      </div>
    </div>,
    document.body
  );
}
