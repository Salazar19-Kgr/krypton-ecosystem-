"use client";

import { useEffect, useState } from "react";
import { TONES, VOICE_MAX } from "@/lib/krypton/voice";
import { allProfiles, currentAccount, deleteProfile, readProfile, saveProfile, type Profile } from "@/lib/krypton/device";

const mask = (correo: string) => correo.replace(/^(.{2})[^@]*/, "$1•••") || "otra cuenta";
const FIELD = "mt-2 w-full rounded-2xl border border-white/20 bg-black/25 p-3 text-sm leading-6 outline-none focus:border-white/60";

/** Configuración: cómo quiere el usuario que le hable Krypton. Todo queda en su dispositivo. */
export default function BrainCard() {
  const [me, setMe] = useState<Profile | null>(null);
  const [other, setOther] = useState<Profile | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const account = await currentAccount();
        if (!account) return;
        const mine = await readProfile(account.uid);
        setMe(mine ?? { ...account, tonos: [], instrucciones: "", recuerdos: "", actualizado: 0 });
        if (mine) return;
        const rest = (await allProfiles()).filter((p) => p.uid !== account.uid);
        rest.sort((a, b) => b.actualizado - a.actualizado);
        setOther(rest[0] ?? null);
      } catch {
        setNotice("Este navegador no permite guardar datos en el dispositivo (¿modo privado?).");
      }
    })();
  }, []);

  async function save(next: Profile, message = "Guardado en este dispositivo.") {
    setMe(next);
    try {
      await saveProfile({ ...next, actualizado: Date.now() });
      setNotice(message);
    } catch {
      setNotice("No se pudo guardar en este dispositivo.");
    }
  }

  async function erase() {
    if (!me) return;
    try {
      await deleteProfile(me.uid);
      setMe({ ...me, tonos: [], instrucciones: "", recuerdos: "" });
      setNotice("Borrado de este dispositivo.");
    } catch {
      setNotice("No se pudo borrar.");
    }
  }

  const toggle = (id: string) =>
    me && save({ ...me, tonos: me.tonos.includes(id) ? me.tonos.filter((t) => t !== id) : [...me.tonos, id] });

  return (
    <div className="k-glass-card rounded-3xl p-6">
      <p className="krypton-eyebrow">CEREBRO DE KRYPTON</p>
      <p className="mt-3 text-sm leading-6 text-white/75">
        Elige cómo quieres que Krypton te hable en el chat. Se guarda en este dispositivo y se envía con cada mensaje.
      </p>

      {other && me && (
        <div className="mt-4 rounded-2xl border border-white/25 p-4">
          <p className="text-sm leading-6">Hay preferencias de {mask(other.correo)} guardadas en este dispositivo. ¿Copiarlas a esta cuenta?</p>
          <div className="mt-3 flex gap-3">
            <button type="button" className="k-glass-button rounded-full px-4 py-2 text-sm" onClick={() => { setOther(null); save({ ...me, tonos: other.tonos, instrucciones: other.instrucciones, recuerdos: other.recuerdos }, "Preferencias copiadas."); }}>
              Copiar
            </button>
            <button type="button" className="k-glass-button rounded-full px-4 py-2 text-sm" onClick={() => { setOther(null); save(me, "Esta cuenta empieza en blanco."); }}>
              No
            </button>
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        {TONES.map((t) => {
          const on = !!me?.tonos.includes(t.id);
          return (
            <button key={t.id} type="button" disabled={!me} aria-pressed={on} onClick={() => toggle(t.id)} className={"rounded-full border px-4 py-2 text-sm transition " + (on ? "border-white bg-white text-black" : "border-white/25 hover:border-white/60")}>
              {t.label}
            </button>
          );
        })}
      </div>

      <label className="mt-5 block text-sm font-medium">
        ¿Cómo quieres que te responda?
        <textarea rows={4} maxLength={VOICE_MAX} disabled={!me} value={me?.instrucciones ?? ""} onChange={(e) => me && setMe({ ...me, instrucciones: e.target.value })} placeholder="Ej.: Háblame sin rodeos y corrígeme si me equivoco." className={FIELD} />
      </label>
      <label className="mt-4 block text-sm font-medium">
        ¿Qué debe recordar de ti entre chats?
        <textarea rows={4} maxLength={VOICE_MAX} disabled={!me} value={me?.recuerdos ?? ""} onChange={(e) => me && setMe({ ...me, recuerdos: e.target.value })} placeholder="Ej.: Estudio ingeniería y programo desde el teléfono." className={FIELD} />
      </label>

      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" disabled={!me} onClick={() => me && save(me)} className="k-glass-button rounded-full px-5 py-2.5 text-sm">Guardar</button>
        <button type="button" disabled={!me} onClick={erase} className="k-glass-button rounded-full px-5 py-2.5 text-sm">Borrar</button>
      </div>
      {notice && <p className="mt-3 text-sm text-white/85" role="status">{notice}</p>}
    </div>
  );
}
