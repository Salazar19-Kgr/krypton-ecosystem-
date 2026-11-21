"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { createClient } from "../../lib/supabase/client";
import { COUNTRIES, OTHER_COUNTRY, defaultLang } from "../../lib/i18n/regions";

const PROTECTED = ["/", "/dashboard", "/chat", "/settings", "/memory", "/vision", "/marusa", "/code", "/health", "/tools", "/platform", "/sentinel", "/lab", "/plans", "/download"];
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Pide el país una sola vez (a cuentas nuevas y existentes). Después se cambia en Ajustes. */
export default function CountryGate() {
  const pathname = usePathname() || "";
  const [mounted, setMounted] = useState(false);
  const [need, setNeed] = useState(false);
  const [hasLang, setHasLang] = useState(false);
  const [sel, setSel] = useState("");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ask, setAsk] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!PROTECTED.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
      setNeed(false);
      return;
    }
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;
    let off = false;
    (async () => {
      try {
        const { data } = await createClient().auth.getUser();
        if (off || !data.user) return;
        const m = (data.user.user_metadata ?? {}) as { onboarded?: boolean; country?: string; language?: string };
        if (m.language) {
          try { localStorage.setItem("krypton-lang", m.language); } catch { /* sin almacenamiento */ }
          document.documentElement.lang = m.language;
          window.dispatchEvent(new Event("krypton-lang"));
        }
        setHasLang(!!m.language);
        setNeed(!!m.onboarded && !m.country);
      } catch {
        /* sin conexión: no bloquear */
      }
    })();
    return () => { off = true; };
  }, [pathname]);

  useEffect(() => {
    if (!need) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [need]);

  const groups = useMemo(() => {
    const f = norm(q.trim());
    const match = (n: string) => !f || norm(n).includes(f);
    return [
      { id: "latam", label: "LATINOAMÉRICA", items: COUNTRIES.filter((c) => c.region === "latam" && match(c.name)) },
      { id: "namerica", label: "NORTEAMÉRICA Y CARIBE", items: COUNTRIES.filter((c) => c.region === "namerica" && match(c.name)) },
      { id: "europe", label: "EUROPA", items: COUNTRIES.filter((c) => c.region === "europe" && match(c.name)) },
    ];
  }, [q]);

  async function save() {
    if (!sel || busy) return;
    setBusy(true);
    setErr("");
    const lang = defaultLang(sel);
    const { error } = await createClient().auth.updateUser({ data: hasLang ? { country: sel } : { country: sel, language: lang } });
    if (error) {
      setErr("No se pudo guardar. Revisa tu conexión e intenta de nuevo.");
      setBusy(false);
      return;
    }
    if (!hasLang) {
      try { localStorage.setItem("krypton-lang", lang); } catch { /* sin almacenamiento */ }
      document.documentElement.lang = lang;
      window.dispatchEvent(new Event("krypton-lang"));
    }
    setNeed(false);
    setBusy(false);
  }

  if (!mounted || !need) return null;

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Elige tu país" className="fixed inset-0 z-[100] flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center">
      <div className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-[#1b1a18] text-white shadow-2xl">
        <div className="px-6 pt-6">
          <p className="krypton-eyebrow flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#d97757]" />
            TU PAÍS
          </p>
          <h2 className="mt-3 text-2xl leading-tight" style={{ fontFamily: "'Source Serif 4', serif" }}>
            ¿Desde qué país usas Krypton?
          </h2>
          <p className="mt-2 text-sm leading-6 text-white/70">
            Lo usamos para adaptar las respuestas y el contenido a tu país. Solo se elige una vez y después no se podrá cambiar, así que elige con cuidado.
          </p>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar país"
            aria-label="Buscar país"
            className="mt-4 w-full rounded-2xl border border-white/15 bg-transparent px-4 py-3 text-sm outline-none placeholder:text-white/40 focus:border-white/40"
          />
        </div>

        <div className="mt-3 flex-1 overflow-y-auto px-3 pb-2">
          {groups.map((g) =>
            g.items.length ? (
              <div key={g.id}>
                <p className="px-3 pb-1 pt-3 text-[11px] tracking-[0.2em] text-white/50">{g.label}</p>
                {g.items.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    aria-pressed={sel === c.code}
                    onClick={() => { setSel(c.code); setAsk(false); }}
                    className={"flex w-full items-center justify-between rounded-xl px-3 py-3 text-left text-sm transition " + (sel === c.code ? "bg-white/10" : "hover:bg-white/5")}
                  >
                    <span>{c.name}</span>
                    <span aria-hidden="true">{sel === c.code ? "●" : "○"}</span>
                  </button>
                ))}
              </div>
            ) : null
          )}
        </div>

        <div className="border-t border-white/10 p-5">
          <p className="text-xs leading-5 text-white/55">Asia y otras regiones: próximamente.</p>
          <button
            type="button"
            onClick={() => { setSel(OTHER_COUNTRY); setAsk(false); }}
            className={"mt-1 text-xs underline underline-offset-4 " + (sel === OTHER_COUNTRY ? "text-white" : "text-white/65")}
          >
            {sel === OTHER_COUNTRY ? "Otro país seleccionado: te avisaremos cuando esté disponible" : "Mi país no aparece aún"}
          </button>
          {ask && (
            <p className="mt-3 rounded-2xl border border-[#d97757]/40 bg-[#d97757]/10 px-4 py-3 text-xs leading-5 text-white/90">
              Atención: tu país no se podrá cambiar después. Algunas funciones podrían tener restricciones según el país, y por eso este dato queda fijo. Si es correcto, confirma.
            </p>
          )}
          {err && <p className="mt-2 text-xs text-[#e88d7a]">{err}</p>}
          <button
            type="button"
            onClick={() => (ask ? void save() : setAsk(true))}
            disabled={!sel || busy}
            className="mt-4 w-full rounded-full bg-white py-3 text-sm font-medium text-black transition disabled:opacity-40"
          >
            {busy ? "Guardando…" : ask ? "Sí, confirmar mi país" : "Continuar"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
