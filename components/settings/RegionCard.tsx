"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { COUNTRIES, LANGS, OTHER_COUNTRY, type Lang } from "@/lib/i18n/regions";
import RegionSheet, { type SheetItem } from "./RegionSheet";

function Row({ label, value, sub, action, onClick }: { label: string; value: string; sub?: string; action: string; onClick: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-[11px] tracking-[0.18em] text-white/65"><span className="h-1.5 w-1.5 rounded-full bg-[#d97757]" />{label}</p>
        <p className="mt-1 truncate text-base text-[#d97757]">
          {value}
          {sub && <span className="ml-2 text-sm text-white/60">{sub}</span>}
        </p>
      </div>
      {action && (
        <button type="button" onClick={onClick} className="k-glass-button shrink-0 rounded-full px-4 py-2 text-sm">
          {action}
        </button>
      )}
    </div>
  );
}

/** Ajustes: país e idioma, guardados en los datos del usuario. */
export default function RegionCard() {
  const [country, setCountry] = useState("");
  const [lang, setLang] = useState<Lang>("es");
  const [msg, setMsg] = useState("");
  const [sheet, setSheet] = useState<"" | "country" | "lang">("");

  useEffect(() => {
    createClient()
      .auth.getUser()
      .then(({ data }) => {
        const m = (data.user?.user_metadata ?? {}) as { country?: string; language?: Lang };
        setCountry(m.country ?? "");
        if (m.language) setLang(m.language);
      });
  }, []);

  async function save(next: { country?: string; language?: Lang }) {
    setMsg("");
    const { error } = await createClient().auth.updateUser({ data: next });
    if (error) {
      setMsg("No se pudo guardar. Intenta de nuevo.");
      return;
    }
    if (next.language) {
      try { localStorage.setItem("krypton-lang", next.language); } catch { /* sin almacenamiento */ }
      document.documentElement.lang = next.language;
      window.dispatchEvent(new Event("krypton-lang"));
    }
    setMsg("Guardado.");
  }

  const countryItems = useMemo<SheetItem[]>(
    () => [
      ...COUNTRIES.map((c) => ({ id: c.code, label: c.name, group: c.region === "latam" ? "Latinoamérica" : c.region === "namerica" ? "Norteamérica y Caribe" : "Europa" })),
      { id: OTHER_COUNTRY, label: "Otro país", sub: "Te avisaremos cuando esté disponible", group: "Otros" },
    ],
    []
  );
  const langItems = useMemo<SheetItem[]>(() => LANGS.map((l) => ({ id: l.id, label: l.name, sub: l.native })), []);

  const countryName = country === OTHER_COUNTRY ? "Otro país" : COUNTRIES.find((c) => c.code === country)?.name ?? "Sin elegir";
  const cur = LANGS.find((l) => l.id === lang) ?? LANGS[0];

  return (
    <div className="k-glass-card rounded-3xl p-6">
      <p className="krypton-eyebrow flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#d97757]" />PAÍS E IDIOMA</p>
      <p className="mt-3 text-sm leading-6 text-white/80">Krypton te responde en tu idioma y adapta lo que dependa de tu país.</p>

      <div className="mt-5 space-y-3">
        <Row label="PAÍS" value={countryName} sub={country ? "Fijo" : undefined} action={country ? "" : "Elegir"} onClick={() => setSheet("country")} />
        <Row label="IDIOMA" value={cur.name} sub={cur.native !== cur.name ? cur.native : undefined} action="Idiomas" onClick={() => setSheet("lang")} />
      </div>
      {country && <p className="mt-3 text-xs leading-5 text-white/60">El país se elige una sola vez y no se puede cambiar. El idioma lo puedes cambiar cuando quieras.</p>}
      {msg && <p className="mt-3 text-sm text-white/85">{msg}</p>}

      {sheet === "country" && (
        <RegionSheet
          title="Tu país"
          items={countryItems}
          value={country}
          search
          note="Asia y otras regiones: próximamente."
          onPick={(id) => {
            if (country) return;
            setCountry(id);
            void save({ country: id });
          }}
          onClose={() => setSheet("")}
        />
      )}
      {sheet === "lang" && (
        <RegionSheet
          title="Idioma"
          items={langItems}
          value={lang}
          note="Más idiomas llegarán con los nuevos países."
          onPick={(id) => {
            setLang(id as Lang);
            void save({ language: id as Lang });
          }}
          onClose={() => setSheet("")}
        />
      )}
    </div>
  );
}
