"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type App = { client_id: string; name: string; redirects: string[]; confidential: boolean; active: boolean; created_at: string; total: number; week: number; last: string | null };
type Panel = {
  apps: App[];
  series: { day: string; n: number }[];
  today: number;
  week: number;
  people: number;
  recent: { email: string; name: string | null; app: string; times: number; last: string }[];
};
type Traffic = { state: "ok" | "sin_token" | "error"; rows: { name: string; requests: number; errors: number }[] };
type Ping = { ok: boolean; ms: number };
type Tab = "resumen" | "productos" | "accesos" | "crear" | "conexion";

const TABS: { id: Tab; label: string; d: string }[] = [
  { id: "resumen", label: "Resumen", d: "M4 13h6V4H4v9Zm10 7h6V4h-6v16ZM4 20h6v-4H4v4Z" },
  { id: "productos", label: "Productos", d: "M12 3 4 7.5v9L12 21l8-4.500v-9L12 3Zm-8 4.5 8 4.5 8-4.5M12 12v9" },
  { id: "accesos", label: "Accesos", d: "M10 17l5-5-5-5M15 12H3M14 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5" },
  { id: "crear", label: "Crear", d: "M12 5v14M5 12h14" },
  { id: "conexion", label: "Conexión", d: "M12 3l7 3v5c0 4.5-3 8.300-7 10-4-1.7-7-5.500-7-10V6l7-3Zm-3 9 2 2 4-4" },
];

const when = (d: string | null) => (d ? new Date(d).toLocaleString("es-VE", { dateStyle: "short", timeStyle: "short" }) : "Nunca");
const originOf = (a: App) => {
  const u = a.redirects.find((r) => r.startsWith("https://"));
  return u ? new URL(u).origin : null;
};
const workerOf = (a: App) => {
  const o = originOf(a);
  return o && o.endsWith(".workers.dev") ? new URL(o).hostname.split(".")[0] : null;
};

function Copy({ value, label = "Copiar" }: { value: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="kd-btn shrink-0"
      onClick={() =>
        navigator.clipboard.writeText(value).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        })
      }
    >
      {done ? "Copiado" : label}
    </button>
  );
}

function Stat({ n, label }: { n: number | string; label: string }) {
  return (
    <div className="kd-glass p-4">
      <p className="text-3xl font-light">{n}</p>
      <p className="kd-dim mt-1 text-xs">{label}</p>
    </div>
  );
}

export default function DeveloperPage() {
  const [tab, setTab] = useState<Tab>("resumen");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [traffic, setTraffic] = useState<Traffic | null>(null);
  const [pings, setPings] = useState<Record<string, Ping>>({});
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [redirect, setRedirect] = useState("");
  const [confidential, setConfidential] = useState(false);
  const [created, setCreated] = useState<{ client_id: string; client_secret: string | null; redirect: string } | null>(null);
  const [check, setCheck] = useState("");
  const [origin, setOrigin] = useState("");

  // Comprueba desde el teléfono que cada producto responde y cuánto tarda
  const ping = useCallback((apps: App[]) => {
    apps.forEach(async (a) => {
      const o = originOf(a);
      if (!o) return;
      const t = performance.now();
      // Ruta de API: los archivos estáticos pueden bloquearse entre dominios (CORP)
      const ok = await fetch(o + "/api/ping", { mode: "no-cors", cache: "no-store", signal: AbortSignal.timeout(8000) })
        .then(() => true)
        .catch(() => false);
      setPings((p) => ({ ...p, [a.client_id]: { ok, ms: Math.round(performance.now() - t) } }));
    });
  }, []);

  const load = useCallback(async () => {
    const d = await fetch("/api/admin/developer", { cache: "no-store" }).then((r) => r.json()).catch(() => null);
    if (!d?.ok) return setMsg(d?.error ?? "No se pudo cargar el panel.");
    setMsg("");
    setPanel(d.panel);
    setTraffic(d.traffic);
    ping(d.panel.apps);
  }, [ping]);

  useEffect(() => {
    setOrigin(window.location.origin);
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
    const url = redirect.trim();
    const d = await post({ action: "create", name, redirects: [url], confidential });
    if (d) {
      setCreated({ ...d.created, redirect: url });
      setName("");
      setRedirect("");
    }
  }

  async function testConnection() {
    setCheck("Probando…");
    const d = await fetch("/.well-known/openid-configuration", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const keys = d ? await fetch("/.well-known/jwks.json", { cache: "no-store" }).then((r) => r.ok).catch(() => false) : false;
    setCheck(d?.issuer && keys ? "Todo responde: configuración y claves de firma." : "Hay un fallo en el inicio de sesión de KRYPTON.");
  }

  const apps = panel?.apps ?? [];
  const max = Math.max(1, ...(panel?.series.map((s) => s.n) ?? []));
  const maxReq = Math.max(1, ...(traffic?.rows.map((r) => r.requests) ?? []));

  const snippet = created
    ? `// 1) Envía a la persona a KRYPTON\n${origin}/oauth/authorize?response_type=code\n  &client_id=${created.client_id}\n  &redirect_uri=${encodeURIComponent(created.redirect)}\n  &scope=openid%20email%20profile\n  &state=ALEATORIO&code_challenge=HUELLA_PKCE\n  &code_challenge_method=S256\n\n// 2) Canjea el código en\nPOST ${origin}/oauth/token\n\n// 3) Lee quién es en\nGET ${origin}/oauth/userinfo`
    : "";

  return (
    <>
      <div className="kd-water" aria-hidden>
        <i />
        <i />
        <i />
      </div>

      <div className="kd-wrap">
        <header className="flex items-center justify-between gap-3">
          <div>
            <p className="kd-eyebrow">KRYPTON DEVELOPER</p>
            <h1 className="mt-1 text-2xl font-light">{TABS.find((t) => t.id === tab)?.label}</h1>
          </div>
          <div className="flex gap-2">
            <button type="button" className="kd-btn" onClick={load}>Actualizar</button>
            <Link href="/dashboard" className="kd-btn">Salir</Link>
          </div>
        </header>

        <div key={tab} className="kd-page">
        {msg && <p className="kd-glass mt-4 p-4 text-sm">{msg}</p>}
        {!panel && !msg && <p className="kd-dim mt-6 text-sm">Cargando datos…</p>}

        {panel && tab === "resumen" && (
          <div className="mt-5 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Stat n={`${apps.filter((a) => a.active).length}/${apps.length}`} label="Productos encendidos" />
              <Stat n={panel.today} label="Accesos hoy" />
              <Stat n={panel.week} label="Accesos en 7 días" />
              <Stat n={panel.people} label="Personas con KRYPTON" />
            </div>

            <div className="kd-glass p-5">
              <p className="kd-eyebrow">ACCESOS · 14 DÍAS</p>
              <div className="relative mt-4 flex h-28 items-end gap-1.5">
                {panel.series.map((s) => (
                  <div key={s.day} title={`${s.day}: ${s.n}`} className="kd-bar flex-1" style={{ height: `${(s.n / max) * 100}%` }} />
                ))}
              </div>
              <div className="kd-dim mt-2 flex justify-between text-[11px]">
                <span>{panel.series[0]?.day.slice(5)}</span>
                <span>{panel.week ? `Máximo diario: ${max}` : "Aún no hay accesos"}</span>
                <span>Hoy</span>
              </div>
            </div>

            <div className="kd-glass p-5">
              <p className="kd-eyebrow">TRÁFICO · 7 DÍAS</p>
              {traffic?.state === "ok" &&
                traffic.rows.map((r) => (
                  <div key={r.name} className="mt-3">
                    <div className="flex justify-between gap-3 text-sm">
                      <span className="truncate">{r.name}</span>
                      <span className="kd-dim shrink-0">{r.requests.toLocaleString("es-VE")} · {r.errors} errores</span>
                    </div>
                    <div className="kd-bar mt-1.5 h-1.5" style={{ width: `${(r.requests / maxReq) * 100}%` }} />
                  </div>
                ))}
              {traffic?.state === "sin_token" && (
                <p className="kd-dim mt-3 text-sm leading-6">
                  Falta conectar Cloudflare. Crea un token con permiso <b>Account Analytics: Read</b> y guárdalo en el worker como secreto <b>CF_ANALYTICS_TOKEN</b>.
                </p>
              )}
              {traffic?.state === "error" && <p className="kd-dim mt-3 text-sm">Cloudflare no respondió. Revisa el permiso del token.</p>}
            </div>
          </div>
        )}

        {panel && tab === "productos" && (
          <div className="mt-5 space-y-3">
            {apps.map((a) => {
              const p = pings[a.client_id];
              const t = traffic?.rows.find((r) => r.name === workerOf(a));
              const o = originOf(a);
              return (
                <article key={a.client_id} className="kd-glass p-5">
                  <div className="relative z-10">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="flex items-center gap-2 text-lg">
                        <span className={`kd-dot ${p ? (p.ok ? "kd-ok" : "kd-bad") : ""}`} />
                        {a.name}
                      </h2>
                      <span className="kd-dim text-xs">{a.active ? "Acceso encendido" : "Acceso apagado"}</span>
                    </div>
                    <p className="kd-dim mt-2 text-xs">
                      {!o ? "App sin dirección web" : !p ? "Comprobando…" : p.ok ? `Responde en ${p.ms} ms` : "No se pudo comprobar"}
                      {t ? ` · ${t.requests.toLocaleString("es-VE")} peticiones en 7 días` : ""}
                    </p>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                      <div><p className="text-xl font-light">{a.week}</p><p className="kd-dim">7 días</p></div>
                      <div><p className="text-xl font-light">{a.total}</p><p className="kd-dim">Total</p></div>
                      <div><p className="mt-1">{when(a.last)}</p><p className="kd-dim">Último</p></div>
                    </div>
                    <p className="kd-dim mt-3 break-all font-mono text-xs">{a.client_id}</p>
                    <p className="kd-dim break-all text-xs">{a.redirects.join(", ")}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Copy value={a.client_id} label="Copiar ID" />
                      {o && <a className="kd-btn" href={o} target="_blank" rel="noreferrer">Abrir</a>}
                      <button
                        type="button"
                        disabled={busy}
                        className="kd-btn"
                        onClick={() => {
                          if (a.active && !window.confirm(`¿Cortar el inicio de sesión de ${a.name}?`)) return;
                          post({ action: "active", client_id: a.client_id, active: !a.active });
                        }}
                      >
                        {a.active ? "Apagar acceso" : "Encender acceso"}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
            {!apps.length && <p className="kd-dim text-sm">Todavía no hay productos. Crea el primero.</p>}
          </div>
        )}

        {panel && tab === "accesos" && (
          <div className="mt-5 space-y-3">
            <p className="kd-dim text-sm">Solo quienes entraron a un producto con “Iniciar sesión con KRYPTON”.</p>
            {panel.recent.map((r) => (
              <div key={r.email + r.app} className="kd-glass p-4 text-sm">
                <p className="font-medium">{r.name ?? r.email}</p>
                <p className="kd-dim break-all text-xs">{r.email}</p>
                <p className="mt-2 text-xs">{r.app} · {r.times} {r.times === 1 ? "acceso" : "accesos"} · {when(r.last)}</p>
              </div>
            ))}
            {!panel.recent.length && <p className="kd-glass p-5 text-sm">Nadie ha entrado todavía con KRYPTON. Aquí aparecerá el primer acceso.</p>}
          </div>
        )}

        {tab === "crear" && (
          <div className="mt-5 space-y-3">
            <form onSubmit={create} className="kd-glass p-5">
              <div className="relative z-10 space-y-3">
                <p className="kd-eyebrow">NUEVO ACCESO</p>
                <input className="kd-field" placeholder="Nombre del producto" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={60} />
                <input className="kd-field" placeholder="Retorno: https://… o com.krypton.juego://" value={redirect} onChange={(e) => setRedirect(e.target.value)} required />
                <label className="flex items-center gap-3 text-sm">
                  <input type="checkbox" checked={confidential} onChange={(e) => setConfidential(e.target.checked)} />
                  Tiene servidor propio (generar Client Secret)
                </label>
                <button type="submit" disabled={busy} className="kd-btn kd-main">Crear acceso</button>
              </div>
            </form>
            {created && (
              <div className="kd-glass p-5">
                <div className="relative z-10 space-y-3 text-sm">
                  <p className="kd-eyebrow">LISTO PARA CONECTAR</p>
                  <div className="flex items-center justify-between gap-3">
                    <span className="break-all font-mono text-xs">{created.client_id}</span>
                    <Copy value={created.client_id} />
                  </div>
                  {created.client_secret && (
                    <>
                      <p className="kd-dim">Client Secret, se muestra solo esta vez:</p>
                      <div className="flex items-center justify-between gap-3">
                        <span className="break-all font-mono text-xs">{created.client_secret}</span>
                        <Copy value={created.client_secret} />
                      </div>
                    </>
                  )}
                  <code className="kd-code">{snippet}</code>
                  <Copy value={snippet} label="Copiar pasos" />
                </div>
              </div>
            )}
          </div>
        )}

        {tab === "conexion" && (
          <div className="mt-5 space-y-3">
            <div className="kd-glass p-5">
              <div className="relative z-10">
                <p className="kd-eyebrow">ESTADO DEL INICIO DE SESIÓN</p>
                <button type="button" className="kd-btn kd-main mt-3" onClick={testConnection}>Probar ahora</button>
                {check && <p className="mt-3 text-sm">{check}</p>}
              </div>
            </div>
            {[
              ["Emisor", origin],
              ["Autorización", `${origin}/oauth/authorize`],
              ["Token", `${origin}/oauth/token`],
              ["Usuario", `${origin}/oauth/userinfo`],
              ["Descubrimiento", `${origin}/.well-known/openid-configuration`],
            ].map(([label, url]) => (
              <div key={label} className="kd-glass flex items-center justify-between gap-3 p-4">
                <span className="min-w-0">
                  <span className="block text-sm">{label}</span>
                  <span className="kd-dim block break-all font-mono text-[11px]">{url}</span>
                </span>
                <span className="relative z-10"><Copy value={url} /></span>
              </div>
            ))}
            <div className="kd-glass p-5 text-sm leading-6">
              <p className="kd-eyebrow">PROTECCIÓN ACTIVA</p>
              <p className="mt-2">PKCE obligatorio, direcciones de retorno exactas, secreto guardado solo como huella y corte inmediato por producto.</p>
              <Link href="/developers" className="kd-btn mt-3 inline-block">Guía completa</Link>
            </div>
          </div>
        )}
        </div>
      </div>

      <nav className="kd-glass kd-tabs">
        <span className="kd-pill" style={{ transform: `translateX(${TABS.findIndex((t) => t.id === tab) * 100}%)` }} aria-hidden>
          <i key={tab} />
        </span>
        {TABS.map((t) => (
          <button key={t.id} type="button" aria-current={tab === t.id ? "page" : undefined} onClick={() => { setTab(t.id); window.scrollTo(0, 0); }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d={t.d} />
            </svg>
            {t.label}
          </button>
        ))}
      </nav>
    </>
  );
}
