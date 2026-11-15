"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import KryptonShell from "@/components/layout/KryptonShell";
import { createClient } from "@/lib/supabase/client";

const PREFIX = "Code · ";
const SERIF = 'Georgia, "Times New Roman", serif';
const C = { card: "#2b2a28", line: "#3d3b37", ink: "#ece9e1", mute: "#a39e93", bad: "#d9695f", accent: "#d97757" };

type Conv = { id: string; title: string | null; updated_at: string };
type Dialog = { kind: "menu" | "rename" | "delete"; item: Conv } | null;

const clean = (t: string | null) => (t ?? "").replace(/^Code · /, "") || "Proyecto sin título";

export default function CodeHistoryPage() {
  const [items, setItems] = useState<Conv[] | null>(null);
  const [problem, setProblem] = useState("");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [mounted, setMounted] = useState(false);
  const timer = useRef<number | null>(null);
  const fired = useRef(false);
  const origin = useRef({ x: 0, y: 0 });

  useEffect(() => {
    setMounted(true);
    createClient()
      .from("conversations")
      .select("id,title,updated_at")
      .like("title", "Code%")
      .order("updated_at", { ascending: false })
      .limit(100)
      .then(({ data, error }) => {
        if (error) setProblem("No se pudo cargar el historial.");
        setItems((data ?? []) as Conv[]);
      });
  }, []);

  function cancelPress() {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
  }
  function press(item: Conv, e: React.PointerEvent<HTMLDivElement>) {
    fired.current = false;
    origin.current = { x: e.clientX, y: e.clientY };
    cancelPress();
    timer.current = window.setTimeout(() => {
      fired.current = true;
      setDialog({ kind: "menu", item });
    }, 450);
  }
  function moved(e: React.PointerEvent<HTMLDivElement>) {
    if (Math.abs(e.clientX - origin.current.x) > 10 || Math.abs(e.clientY - origin.current.y) > 10) cancelPress();
  }

  async function saveName(item: Conv) {
    const base = name.trim().slice(0, 70);
    if (!base || busy) return;
    const title = PREFIX + base;
    setBusy(true);
    const { error } = await createClient().from("conversations").update({ title }).eq("id", item.id);
    setBusy(false);
    if (error) {
      setProblem("No pude cambiar el nombre.");
    } else {
      setItems((cur) => (cur ?? []).map((c) => (c.id === item.id ? { ...c, title } : c)));
    }
    setDialog(null);
  }

  async function confirmDelete(item: Conv) {
    if (busy) return;
    setBusy(true);
    const db = createClient();
    await db.from("messages").delete().eq("conversation_id", item.id);
    const { error } = await db.from("conversations").delete().eq("id", item.id);
    setBusy(false);
    if (error) {
      setProblem("No pude eliminar el proyecto.");
    } else {
      setItems((cur) => (cur ?? []).filter((c) => c.id !== item.id));
    }
    setDialog(null);
  }

  const btn: React.CSSProperties = { display: "block", width: "100%", textAlign: "left", padding: "12px 4px", fontSize: 15, color: C.ink };

  return (
    <>
      <div className="marusa-bg" aria-hidden />
      <KryptonShell className="marusa-shell">
        <section className="mx-auto max-w-3xl py-6">
          <p className="krypton-eyebrow">KRYPTON CODE</p>
          <h1 className="mt-3 text-4xl font-light" style={{ fontFamily: SERIF }}>
            Tus proyectos
          </h1>
          <p className="mt-3 text-sm leading-7" style={{ color: C.mute }}>
            Aquí quedan tus proyectos y consultas con Krypton Code. Mantén presionada una para ver sus opciones.
          </p>

          <Link
            href="/code"
            className="mt-6 flex w-full items-center justify-between rounded-full px-6 py-4 text-sm"
            style={{ background: C.card, border: "1px solid " + C.line, color: C.ink }}
          >
            Nuevo proyecto <span>→</span>
          </Link>

          {problem && <p className="mt-4 text-sm" style={{ color: C.bad }}>{problem}</p>}
          {items === null && <p className="mt-6 text-sm" style={{ color: C.mute }}>Cargando…</p>}
          {items !== null && items.length === 0 && (
            <p className="mt-6 text-sm" style={{ color: C.mute }}>
              Aún no tienes proyectos con Krypton Code. Empieza uno nuevo.
            </p>
          )}

          <div className="mt-5 space-y-3">
            {(items ?? []).map((item) => (
              <div
                key={item.id}
                className="select-none"
                style={{ WebkitTouchCallout: "none" }}
                onPointerDown={(e) => press(item, e)}
                onPointerMove={moved}
                onPointerUp={cancelPress}
                onPointerCancel={cancelPress}
                onContextMenu={(e) => {
                  e.preventDefault();
                  cancelPress();
                  fired.current = true;
                  setDialog({ kind: "menu", item });
                }}
              >
                <a
                  href={"/code?c=" + item.id}
                  draggable={false}
                  className="block min-w-0 rounded-3xl px-5 py-4"
                  style={{ background: C.card, border: "1px solid " + C.line, color: C.ink }}
                  onClick={(e) => {
                    if (fired.current) {
                      e.preventDefault();
                      fired.current = false;
                    }
                  }}
                >
                  <p className="truncate text-sm font-medium">{clean(item.title)}</p>
                  <p className="mt-1 text-xs" style={{ color: C.mute }}>
                    {new Date(item.updated_at).toLocaleString("es")}
                  </p>
                </a>
              </div>
            ))}
          </div>
        </section>
      </KryptonShell>

      {mounted && dialog &&
        createPortal(
          <div
            onClick={() => setDialog(null)}
            style={{ position: "fixed", inset: 0, zIndex: 2147483000, userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", background: "rgba(0,0,0,.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ width: "min(92vw, 22rem)", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", background: C.card, border: "1px solid " + C.line, borderRadius: 24, padding: 20, color: C.ink }}
            >
              <p className="truncate" style={{ fontFamily: SERIF, fontSize: 18 }}>{clean(dialog.item.title)}</p>

              {dialog.kind === "menu" && (
                <div style={{ marginTop: 10 }}>
                  <button type="button" style={btn} onClick={() => { setName(clean(dialog.item.title)); setDialog({ kind: "rename", item: dialog.item }); }}>
                    Cambiar nombre
                  </button>
                  <button type="button" style={{ ...btn, color: C.bad }} onClick={() => setDialog({ kind: "delete", item: dialog.item })}>
                    Eliminar
                  </button>
                  <button type="button" style={{ ...btn, color: C.mute }} onClick={() => setDialog(null)}>
                    Cancelar
                  </button>
                </div>
              )}

              {dialog.kind === "rename" && (
                <div style={{ marginTop: 12 }}>
                  <input
                    autoFocus
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={70}
                    className="select-text"
                    style={{ width: "100%", background: "#232221", border: "1px solid " + C.line, borderRadius: 14, padding: "10px 12px", color: C.ink, fontSize: 15, userSelect: "text" }}
                  />
                  <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
                    <button type="button" onClick={() => saveName(dialog.item)} style={{ background: C.accent, color: "#1f1e1d", borderRadius: 999, padding: "10px 20px", fontSize: 14, fontWeight: 600 }}>
                      Guardar
                    </button>
                    <button type="button" onClick={() => setDialog(null)} style={{ border: "1px solid " + C.line, color: C.ink, borderRadius: 999, padding: "10px 20px", fontSize: 14 }}>
                      Cancelar
                    </button>
                  </div>
                </div>
              )}

              {dialog.kind === "delete" && (
                <div style={{ marginTop: 12 }}>
                  <p style={{ color: C.mute, fontSize: 14, lineHeight: 1.5 }}>
                    Se eliminará este proyecto con todos sus mensajes. No se puede deshacer.
                  </p>
                  <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
                    <button type="button" onClick={() => confirmDelete(dialog.item)} style={{ background: C.bad, color: "#1f1e1d", borderRadius: 999, padding: "10px 20px", fontSize: 14, fontWeight: 600 }}>
                      Eliminar
                    </button>
                    <button type="button" onClick={() => setDialog(null)} style={{ border: "1px solid " + C.line, color: C.ink, borderRadius: 999, padding: "10px 20px", fontSize: 14 }}>
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
