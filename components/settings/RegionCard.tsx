"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { COUNTRIES, LANGS, OTHER_COUNTRY, type Lang } from "@/lib/i18n/regions";

/** Ajustes: país e idioma, guardados en los datos del usuario. */
export default function RegionCard() {
  const [country, setCountry] = useState("");
  const [lang, setLang] = useState<Lang>("es");
  const [msg, setMsg] = useState("");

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
    }
    setMsg("Guardado.");
  }

  return (
    <div className="k-glass-card rounded-3xl p-6">
      <p className="krypton-eyebrow">PAÍS E IDIOMA</p>
      <p className="mt-3 text-sm leading-6 text-white/75">
        Krypton te responde en tu idioma y adapta lo que dependa de tu país.
      </p>

      <label className="mt-5 block text-xs tracking-[0.15em] text-white/60" htmlFor="kr-country">PAÍS</label>
      <select
        id="kr-country"
        value={country}
        onChange={(e) => {
          setCountry(e.target.value);
          void save({ country: e.target.value });
        }}
        className="mt-2 w-full rounded-2xl border border-white/15 bg-transparent px-4 py-3 text-sm outline-none focus:border-white/40"
      >
        <option value="" className="bg-[#1b1a18]">Elige tu país</option>
        <optgroup label="Latinoamérica" className="bg-[#1b1a18]">
          {COUNTRIES.filter((c) => c.region === "latam").map((c) => (
            <option key={c.code} value={c.code} className="bg-[#1b1a18]">{c.name}</option>
          ))}
        </optgroup>
        <optgroup label="Europa" className="bg-[#1b1a18]">
          {COUNTRIES.filter((c) => c.region === "europe").map((c) => (
            <option key={c.code} value={c.code} className="bg-[#1b1a18]">{c.name}</option>
          ))}
        </optgroup>
        <option value={OTHER_COUNTRY} className="bg-[#1b1a18]">Otro país (próximamente)</option>
      </select>

      <p className="mt-5 text-xs tracking-[0.15em] text-white/60">IDIOMA</p>
      <div className="krypton-seg mt-2">
        {LANGS.map((l) => (
          <button
            key={l.id}
            type="button"
            aria-pressed={lang === l.id}
            onClick={() => {
              setLang(l.id);
              void save({ language: l.id });
            }}
            className="k-glass-button"
          >
            <span>
              <span className="block text-sm font-medium">{l.name}</span>
              <small>{l.native}</small>
            </span>
            <span aria-hidden="true">{lang === l.id ? "●" : "○"}</span>
          </button>
        ))}
      </div>
      <p className="mt-3 text-xs text-white/60">Más idiomas llegarán con los nuevos países.</p>
      {msg && <p className="mt-3 text-sm text-white/85">{msg}</p>}
    </div>
  );
}
