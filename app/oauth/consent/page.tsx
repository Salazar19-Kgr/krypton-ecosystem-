"use client";

import { useEffect, useState } from "react";
import { createClient } from "../../../lib/supabase/client";

type Details = { client: string; scopes: string[]; host: string };

const SCOPES: Record<string, string> = {
  openid: "Reconocerte como usuario de tu cuenta KRYPTON",
  email: "Ver tu correo electrónico",
  profile: "Ver tu nombre y tu foto",
};

function safeUrl(u: string | undefined): string | null {
  try {
    const x = new URL(u ?? "");
    return x.protocol === "https:" || x.protocol === "http:" ? x.toString() : null;
  } catch {
    return null;
  }
}

export default function ConsentPage() {
  const [state, setState] = useState<"load" | "ready" | "error">("load");
  const [error, setError] = useState("");
  const [details, setDetails] = useState<Details | null>(null);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<"" | "ok" | "no">("");
  const [authId, setAuthId] = useState("");

  useEffect(() => {
    let off = false;
    (async () => {
      const fail = (m: string) => {
        if (off) return;
        setError(m);
        setState("error");
      };
      try {
        const r = new URLSearchParams(location.search).get("r") ?? "";
        if (!/^[\w.-]{20,3500}$/.test(r)) return fail("La solicitud no es válida. Vuelve a la app e inténtalo de nuevo.");
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          const secure = location.protocol === "https:" ? "; secure" : "";
          document.cookie = `krypton-next=${encodeURIComponent("/oauth/consent?r=" + r)}; path=/; max-age=600; samesite=lax${secure}`;
          location.href = "/login?aviso=login";
          return;
        }
        const res = await fetch("/api/oauth/request?r=" + encodeURIComponent(r), { cache: "no-store" });
        const j = (await res.json()) as { ok: boolean; error?: string; client?: string; scopes?: string[]; host?: string };
        if (!j.ok) return fail(j.error || "No se pudo leer la solicitud.");
        if (off) return;
        setAuthId(r);
        setEmail(user.email ?? "");
        setDetails({ client: j.client ?? "", scopes: j.scopes ?? [], host: j.host ?? "" });
        setState("ready");
      } catch (e) {
        fail(e instanceof Error ? e.message : "Error desconocido");
      }
    })();
    return () => {
      off = true;
    };
  }, []);

  async function decide(ok: boolean) {
    setBusy(ok ? "ok" : "no");
    setError("");
    try {
      const res = await fetch("/api/oauth/decide", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ r: authId, approve: ok }),
      });
      const j = (await res.json()) as { ok: boolean; error?: string; redirect?: string };
      const back = safeUrl(j.redirect);
      if (!j.ok || !back) throw new Error(j.error || "No se pudo completar la solicitud.");
      location.href = back;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
      setBusy("");
    }
  }

  const scopes = details?.scopes ?? [];
  const host = details?.host ?? "";

  return (
    <main className="krypton-ocean krypton-liquid min-h-screen px-5 py-5 text-white">
      <div className="mx-auto flex min-h-[calc(100vh-40px)] max-w-5xl flex-col">
        <section className="flex flex-1 items-center justify-center py-10">
          <div className="k-glass-panel w-full max-w-md rounded-[2rem] p-7 sm:p-9">
            <p className="krypton-eyebrow text-center">KRYPTON ECOSYSTEM</p>

            {state === "load" && <p className="mt-8 text-center text-sm text-white/60">Verificando la solicitud...</p>}

            {state === "error" && (
              <>
                <h1 className="mt-5 text-center text-2xl font-light">No se pudo continuar</h1>
                <p className="mt-4 text-center text-sm leading-6 text-red-300">{error}</p>
              </>
            )}

            {state === "ready" && details && (
              <>
                <h1 className="mt-5 text-center text-2xl font-light">
                  {details.client ? `${details.client} quiere entrar con tu cuenta KRYPTON` : "Una app quiere entrar con tu cuenta KRYPTON"}
                </h1>
                {email && <p className="mt-3 text-center text-xs text-white/50">Sesión iniciada como {email}</p>}

                {scopes.length > 0 && (
                  <div className="mt-6">
                    <p className="text-xs uppercase tracking-[0.2em] text-white/50">Podrá</p>
                    <ul className="mt-3 space-y-2 text-sm text-white/80">
                      {scopes.map((s) => (
                        <li key={s} className="flex gap-2">
                          <span className="mt-[7px] h-1.5 w-1.5 flex-none rounded-full bg-orange-400" />
                          <span>{SCOPES[s] ?? s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {host && <p className="mt-5 text-xs leading-5 text-white/50">Después de aceptar volverás a {host}. Si no reconoces esta app, cancela.</p>}

                {error && <p className="mt-4 text-xs leading-5 text-red-300">{error}</p>}

                <div className="mt-7 grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => decide(false)}
                    disabled={busy !== ""}
                    className="k-glass-button rounded-2xl px-5 py-3.5 text-sm disabled:opacity-60"
                  >
                    {busy === "no" ? "Cancelando..." : "Cancelar"}
                  </button>
                  <button
                    type="button"
                    onClick={() => decide(true)}
                    disabled={busy !== ""}
                    className="rounded-2xl bg-orange-500 px-5 py-3.5 text-sm font-medium text-black transition hover:bg-orange-400 disabled:opacity-60"
                  >
                    {busy === "ok" ? "Permitiendo..." : "Permitir"}
                  </button>
                </div>
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
