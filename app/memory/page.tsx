"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import KryptonShell from "@/components/layout/KryptonShell";
import { createClient } from "@/lib/supabase/client";

type Conversation = { id: string; title: string; updated_at: string };
type Dialog =
  | { kind: "menu"; item: Conversation }
  | { kind: "rename"; item: Conversation }
  | { kind: "delete"; item: Conversation }
  | null;

export default function MemoryPage() {
  const [items, setItems] = useState<Conversation[] | null>(null);
  const [problem, setProblem] = useState("");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const timer = useRef<number | null>(null);
  const fired = useRef(false);
  const origin = useRef({ x: 0, y: 0 });

  useEffect(() => {
    createClient()
      .from("conversations")
      .select("id,title,updated_at")
      .not("title", "like", "Marusa%").not("title", "like", "Code%")
      .order("updated_at", { ascending: false })
      .limit(100)
      .then(({ data, error }) => {
        if (error) setProblem("No se pudo cargar el historial.");
        setItems((data ?? []) as Conversation[]);
      });
  }, []);

  function cancelPress() {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
  }

  function press(item: Conversation, event: React.PointerEvent<HTMLDivElement>) {
    fired.current = false;
    origin.current = { x: event.clientX, y: event.clientY };
    cancelPress();
    timer.current = window.setTimeout(() => {
      fired.current = true;
      setDialog({ kind: "menu", item });
    }, 450);
  }

  function moved(event: React.PointerEvent<HTMLDivElement>) {
    if (
      Math.abs(event.clientX - origin.current.x) > 10 ||
      Math.abs(event.clientY - origin.current.y) > 10
    ) {
      cancelPress();
    }
  }

  async function saveName(item: Conversation) {
    const title = name.trim().slice(0, 80);
    if (!title || busy) return;
    setBusy(true);
    const { error } = await createClient()
      .from("conversations")
      .update({ title })
      .eq("id", item.id);
    setBusy(false);
    if (error) {
      setProblem("No pude cambiar el nombre.");
    } else {
      setItems((current) =>
        (current ?? []).map((c) => (c.id === item.id ? { ...c, title } : c))
      );
    }
    setDialog(null);
  }

  async function confirmDelete(item: Conversation) {
    if (busy) return;
    setBusy(true);
    const db = createClient();
    await db.from("messages").delete().eq("conversation_id", item.id);
    const { error } = await db.from("conversations").delete().eq("id", item.id);
    setBusy(false);
    if (error) {
      setProblem("No pude eliminar la conversación.");
    } else {
      setItems((current) => (current ?? []).filter((c) => c.id !== item.id));
    }
    setDialog(null);
  }

  return (
    <KryptonShell>
      <section className="mx-auto max-w-3xl py-10">
        <p className="krypton-eyebrow">CONVERSACIONES</p>
        <h1 className="mt-4 text-4xl font-light sm:text-5xl">Tu historial.</h1>
        <p className="mt-4 max-w-xl text-sm leading-7 text-white/70">
          Conserva tus conversaciones y vuelve a ellas cuando quieras continuar
          un trabajo.
        </p>
        <p className="mt-2 text-xs text-white/50">
          Mantén presionada una conversación para ver sus opciones.
        </p>

        <Link
          href="/chat"
          className="k-glass-button mt-8 flex w-full items-center justify-between rounded-full px-6 py-4 text-sm"
        >
          Nueva conversación <span>→</span>
        </Link>

        <div className="mt-6 space-y-3">
          {problem && <p className="text-sm text-red-200">{problem}</p>}
          {items === null && <p className="text-sm text-white/60">Cargando…</p>}

          {items?.length === 0 && !problem && (
            <div className="k-glass-card rounded-3xl p-6">
              <p className="font-medium">Todavía no hay conversaciones</p>
              <p className="mt-2 text-sm text-white/70">
                Cuando empieces a utilizar Krypton, tus conversaciones
                aparecerán aquí.
              </p>
            </div>
          )}

          {items?.map((item) => (
            <div
              key={item.id}
              className="k-glass-card rounded-3xl p-4"
              style={{ WebkitTouchCallout: "none", userSelect: "none" }}
              onPointerDown={(e) => press(item, e)}
              onPointerMove={moved}
              onPointerUp={cancelPress}
              onPointerLeave={cancelPress}
              onPointerCancel={cancelPress}
              onContextMenu={(e) => {
                e.preventDefault();
                cancelPress();
                fired.current = true;
                setDialog({ kind: "menu", item });
              }}
            >
              <a
                href={`/chat?c=${item.id}`}
                className="block min-w-0"
                onClick={(e) => {
                  if (fired.current) {
                    e.preventDefault();
                    fired.current = false;
                  }
                }}
              >
                <p className="truncate text-sm font-medium">{item.title}</p>
                <p className="mt-1 text-xs text-white/60">
                  {new Date(item.updated_at).toLocaleString("es")}
                </p>
              </a>
            </div>
          ))}
        </div>
      </section>

      {dialog && (
        <div
          className="fixed inset-0 z-50 flex select-none items-center justify-center bg-black/60 p-4"
          onClick={() => !busy && setDialog(null)}
        >
          <div
            className="k-glass-panel w-full max-w-sm rounded-3xl p-5"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            {dialog.kind === "menu" && (
              <>
                <p className="truncate text-sm text-white/60">{dialog.item.title}</p>
                <button
                  type="button"
                  className="mt-3 block w-full rounded-2xl px-4 py-3 text-left text-sm hover:bg-white/10"
                  onClick={() => {
                    setName(dialog.item.title);
                    setDialog({ kind: "rename", item: dialog.item });
                  }}
                >
                  Cambiar nombre
                </button>
                <button
                  type="button"
                  className="block w-full rounded-2xl px-4 py-3 text-left text-sm text-red-300 hover:bg-white/10"
                  onClick={() => setDialog({ kind: "delete", item: dialog.item })}
                >
                  Eliminar
                </button>
              </>
            )}

            {dialog.kind === "rename" && (
              <>
                <p className="text-base font-medium">Cambiar nombre</p>
                <input
                  autoFocus
                  value={name}
                  maxLength={80}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveName(dialog.item);
                  }}
                  className="mt-4 w-full select-text rounded-2xl bg-white/10 px-4 py-3 text-sm outline-none"
                />
                <div className="mt-4 flex gap-3">
                  <button
                    type="button"
                    className="k-glass-button flex-1 rounded-full px-4 py-3 text-sm"
                    onClick={() => setDialog(null)}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={busy || !name.trim()}
                    className="flex-1 rounded-full bg-white px-4 py-3 text-sm font-medium text-black disabled:opacity-50"
                    onClick={() => saveName(dialog.item)}
                  >
                    Guardar
                  </button>
                </div>
              </>
            )}

            {dialog.kind === "delete" && (
              <>
                <p className="text-base font-medium">¿Eliminar conversación?</p>
                <p className="mt-2 text-sm text-white/70">
                  Esta acción no se puede deshacer.
                </p>
                <p className="mt-2 truncate text-xs text-white/50">{dialog.item.title}</p>
                <div className="mt-4 flex gap-3">
                  <button
                    type="button"
                    className="k-glass-button flex-1 rounded-full px-4 py-3 text-sm"
                    onClick={() => setDialog(null)}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    className="flex-1 rounded-full bg-red-500 px-4 py-3 text-sm font-medium text-white disabled:opacity-50"
                    onClick={() => confirmDelete(dialog.item)}
                  >
                    Eliminar
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </KryptonShell>
  );
}
