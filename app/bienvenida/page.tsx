"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "../../lib/supabase/client";

const INPUT =
  "w-full rounded-2xl border border-white/15 bg-white/5 px-4 py-3.5 text-sm text-white placeholder-white/40 outline-none";

async function toBlob(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  const img = new Image();
  await new Promise<void>((ok, bad) => {
    img.onload = () => ok();
    img.onerror = () => bad(new Error("No se pudo leer la imagen"));
    img.src = url;
  });
  const S = 256;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("No se pudo procesar la imagen");
  const m = Math.min(img.width, img.height);
  ctx.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, S, S);
  URL.revokeObjectURL(url);
  return await new Promise((ok, bad) => c.toBlob((b) => (b ? ok(b) : bad(new Error("No se pudo procesar"))), "image/jpeg", 0.85));
}

export default function Bienvenida() {
  const [step, setStep] = useState(1);
  const [uid, setUid] = useState("");
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [age, setAge] = useState("");
  const [photo, setPhoto] = useState("");
  const [blob, setBlob] = useState<Blob | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    (async () => {
      const { data } = await createClient().auth.getUser();
      const u = data.user;
      if (!u) {
        location.href = "/login";
        return;
      }
      const m = (u.user_metadata ?? {}) as Record<string, unknown>;
      const full = String(m.full_name ?? m.name ?? "").trim();
      const parts = full.split(/\s+/).filter(Boolean);
      setUid(u.id);
      setFirst(String(m.first_name ?? parts[0] ?? ""));
      setLast(String(m.last_name ?? parts.slice(1).join(" ") ?? ""));
      if (m.age) setAge(String(m.age));
      setPhoto(String(m.avatar_url ?? m.picture ?? ""));
    })();
  }, []);

  function next() {
    setError("");
    if (step === 1) {
      if (!first.trim() || !last.trim()) return setError("Escribe tu nombre y tu apellido.");
      return setStep(2);
    }
    const a = Number(age);
    if (!Number.isInteger(a) || a < 10 || a > 120) return setError("Escribe una edad válida.");
    setStep(3);
  }

  async function pick(f: File | undefined) {
    if (!f) return;
    setError("");
    try {
      const b = await toBlob(f);
      setBlob(b);
      setPhoto(URL.createObjectURL(b));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cargar la foto");
    }
  }

  async function finish(withPhoto: boolean) {
    setSaving(true);
    setError("");
    try {
      const supabase = createClient();
      const data: Record<string, unknown> = { onboarded: true };
      if (first.trim()) data.first_name = first.trim();
      if (last.trim()) data.last_name = last.trim();
      if (first.trim() || last.trim()) data.full_name = `${first.trim()} ${last.trim()}`.trim();
      if (Number.isInteger(Number(age)) && Number(age) > 0) data.age = Number(age);
      if (withPhoto && blob) {
        const path = `${uid}/avatar.jpg`;
        const { error: e } = await supabase.storage.from("avatars").upload(path, blob, { upsert: true, contentType: "image/jpeg" });
        if (e) throw new Error("No se pudo subir la foto. Puedes omitir este paso.");
        data.avatar_url = `${supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
      }
      const { error: e2 } = await supabase.auth.updateUser({ data });
      if (e2) throw e2;
      location.href = "/dashboard";
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
      setSaving(false);
    }
  }

  const titles = ["¿Cómo te llamas?", "¿Cuántos años tienes?", "Tu foto de perfil"];
  const subs = [
    "Así te veremos en tu ecosistema.",
    "Solo lo usamos para tu registro.",
    "Es opcional. Puedes agregarla ahora o más tarde.",
  ];

  return (
    <main className="krypton-ocean krypton-liquid flex min-h-screen items-center justify-center px-5 py-8 text-white">
      <div className="k-glass-panel w-full max-w-md rounded-[2rem] p-7 text-center sm:p-9">
        <p className="krypton-eyebrow">BIENVENIDO A KRYPTON</p>

        <div className="mx-auto mt-5 flex w-40 gap-2">
          {[1, 2, 3].map((n) => (
            <span key={n} className={"h-1 flex-1 rounded-full " + (n <= step ? "bg-white" : "bg-white/20")} />
          ))}
        </div>

        <h1 className="mt-6 text-3xl font-light">{titles[step - 1]}</h1>
        <p className="mt-3 text-sm leading-6 text-white/55">{subs[step - 1]}</p>

        <div className="mt-7 space-y-3 text-left">
          {step === 1 && (
            <>
              <input className={INPUT} placeholder="Nombre" autoComplete="given-name" value={first} onChange={(e) => setFirst(e.target.value)} />
              <input className={INPUT} placeholder="Apellido" autoComplete="family-name" value={last} onChange={(e) => setLast(e.target.value)} />
            </>
          )}
          {step === 2 && (
            <input className={INPUT} placeholder="Edad" inputMode="numeric" type="number" min={10} max={120} value={age} onChange={(e) => setAge(e.target.value)} />
          )}
          {step === 3 && (
            <div className="flex flex-col items-center gap-4">
              <button
                type="button"
                onClick={() => file.current?.click()}
                className="flex h-32 w-32 items-center justify-center overflow-hidden rounded-full border border-dashed border-white/40 bg-white/5 text-xs text-white/60"
              >
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photo} alt="Tu foto" className="h-full w-full object-cover" />
                ) : (
                  "Subir foto"
                )}
              </button>
              <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
              {photo && (
                <button type="button" onClick={() => file.current?.click()} className="text-xs text-white/60 underline underline-offset-2">
                  Cambiar foto
                </button>
              )}
            </div>
          )}
        </div>

        {error && <p className="mt-5 text-xs leading-5 text-red-300">{error}</p>}

        <div className="mt-7 space-y-3">
          {step < 3 ? (
            <button type="button" onClick={next} className="w-full rounded-full bg-white px-5 py-4 text-sm font-medium text-black">
              Continuar
            </button>
          ) : (
            <>
              <button type="button" disabled={saving} onClick={() => finish(true)} className="w-full rounded-full bg-white px-5 py-4 text-sm font-medium text-black disabled:opacity-60">
                {saving ? "Guardando..." : blob ? "Guardar y entrar" : "Entrar"}
              </button>
              {!blob && (
                <button type="button" disabled={saving} onClick={() => finish(false)} className="w-full rounded-full border border-white/25 px-5 py-3.5 text-sm text-white/80">
                  Omitir foto
                </button>
              )}
            </>
          )}
          {step > 1 && (
            <button type="button" onClick={() => setStep(step - 1)} className="text-xs text-white/55 underline underline-offset-2">
              Atrás
            </button>
          )}
          <div>
            <button type="button" disabled={saving} onClick={() => finish(false)} className="text-[11px] text-white/40 underline underline-offset-2">
              Omitir por ahora
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
