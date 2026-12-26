"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import KryptonShell from "@/components/layout/KryptonShell";

type App = { client_id: string; name: string; redirects: string[]; confidential: boolean; active: boolean };
const FIELD = "w-full rounded-2xl border border-white/20 bg-black/30 px-4 py-3 text-sm";

export default function DeveloperAppsPage() {
  const [apps, setApps] = useState<App[]>([]);
  const [name, setName] = useState("");
  const [redirect, setRedirect] = useState("");
  const [confidential, setConfidential] = useState(false);
  const [created, setCreated] = useState<{ client_id: string; client_secret: string | null } | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const d = await fetch("/api/admin/developer", { cache: "no-store" }).then((r) => r.json()).catch(() => null);
    if (d?.ok) setApps(d.apps);
    else setMsg(d?.error ?? "No se pudo cargar.");
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function post(body: Record<string, unknown>) {
    setBusy(true);
    setMsg("");
    const d = await fetch("/api/admin/developer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then((r) => r.json())
      .catch(() => null);
    setBusy(false);
    if (!d?.ok) {
      setMsg(d?.error ?? "No se pudo completar.");
      return null;
    }
    await load();
    return d;
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const d = await post({ action: "create", name, redirects: [redirect.trim()], confidential });
    if (d) {
      setCreated(d.created);
      setName("");
      setRedirect("");
    }
  }

  return (
    <KryptonShell>
      <section className="mx-auto max-w-3xl px-1 pb-12 pt-4">
        <p className="krypton-eyebrow">KRYPTON DEVELOPER</p>
        <h1 className="mt-1 text-2xl font-light">Apps y accesos</h1>
        <p className="mt-2 text-sm text-white/65">
          Inicio de sesión para tus juegos, apps y páginas. <Link href="/developers" className="underline">Cómo conectar</Link>
        </p>

        <form onSubmit={create} className="k-glass-card mt-5 space-y-3 rounded-3xl p-5">
          <input className={FIELD} placeholder="Nombre del producto" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={60} />
          <input className={FIELD} placeholder="Dirección de retorno (https://... o com.krypton.juego://)" value={redirect} onChange={(e) => setRedirect(e.target.value)} required />
          <label className="flex items-center gap-3 text-sm text-white/75">
            <input type="checkbox" checked={confidential} onChange={(e) => setConfidential(e.target.checked)} />
            Tiene servidor propio (generar Client Secret)
          </label>
          <button type="submit" disabled={busy} className="k-glass-button rounded-full px-5 py-2.5 text-sm">Crear acceso</button>
        </form>

        {msg && <p className="mt-3 text-sm text-red-200">{msg}</p>}

        {created && (
          <div className="k-glass-card mt-4 rounded-3xl p-5 text-sm">
            <p className="text-white/60">Client ID</p>
            <p className="break-all font-mono">{created.client_id}</p>
            {created.client_secret && (
              <>
                <p className="mt-3 text-white/60">Client Secret (se muestra solo esta vez)</p>
                <p className="break-all font-mono">{created.client_secret}</p>
              </>
            )}
          </div>
        )}

        <ul className="mt-5 space-y-3">
          {apps.map((a) => (
            <li key={a.client_id} className="k-glass-card flex items-center justify-between gap-3 rounded-2xl p-4">
              <span className="min-w-0">
                <span className="block text-sm font-medium">{a.name}</span>
                <span className="block break-all font-mono text-xs text-white/55">{a.client_id}</span>
                <span className="block break-all text-xs text-white/55">{a.redirects.join(", ")}</span>
              </span>
              <button type="button" disabled={busy} onClick={() => post({ action: "active", client_id: a.client_id, active: !a.active })} className="k-glass-button shrink-0 rounded-full px-4 py-2 text-xs">
                {a.active ? "Apagar" : "Encender"}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </KryptonShell>
  );
}
