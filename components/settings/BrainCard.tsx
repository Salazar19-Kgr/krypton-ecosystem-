"use client";

import { useEffect, useState } from "react";
import { TONES, VOICE_MAX } from "@/lib/krypton/voice";
import { allProfiles, currentAccount, readProfile, saveProfile, type Profile } from "@/lib/krypton/device";

const mask = (correo: string) => correo.replace(/^(.{2})[^@]*/, "$1•••") || "otra cuenta";
const FIELD = "mt-2 w-full rounded-2xl border border-white/20 bg-black/25 p-3 text-sm leading-6 outline-none focus:border-white/60";

const BUTTON = "k-glass-button rounded-full px-5 py-2.5 text-sm";

/** Configuración: tono, forma de responder y memoria. Cada opción se guarda por separado y todo queda en el dispositivo. */
export default function BrainCard() {
  const [me, setMe] = useState<Profile | null>(null);
  const [other, setOther] = useState<Profile | null>(null);
  const [how, setHow] = useState("");
  const [facts, setFacts] = useState("");
  const [asking, setAsking] = useState(false);
  const [notice, setNotice] = useState({ at: "", text: "" });

  function show(p: Profile) {
    setMe(p);
    setHow(p.instrucciones);
    setFacts(p.recuerdos);
  }

  useEffect(() => {
    (async () => {
      try {
        const account = await currentAccount();
        if (!account) return;
        const mine = await readProfile(account.uid);
        show(mine ?? { ...account, tonos: [], instrucciones: "", recuerdos: "", recordar: false, actualizado: 0 });
        if (mine) return;
        const rest = (await allProfiles()).filter((p) => p.uid !== account.uid);
        rest.sort((a, b) => b.actualizado - a.actualizado);
        setOther(rest[0] ?? null);
      } catch {
        setNotice({ at: "tono", text: "Este navegador no permite guardar datos en el dispositivo (¿modo privado?)." });
      }
    })();
  }, []);

  /** Guarda solo lo que cambia: lo escrito sin guardar en otra opción no se toca. */
  async function save(change: Partial<Profile>, at: string, text = "Guardado en este dispositivo.") {
    if (!me) return;
    const next = { ...me, ...change, actualizado: Date.now() };
    setMe(next);
    try {
      await saveProfile(next);
      setNotice({ at, text });
    } catch {
      setNotice({ at, text: "No se pudo guardar en este dispositivo." });
    }
  }

  function copy(from: Profile) {
    setOther(null);
    setHow(from.instrucciones);
    setFacts(from.recuerdos);
    // La memoria queda apagada: esta cuenta debe activarla y aceptar por su cuenta.
    save({ tonos: from.tonos, instrucciones: from.instrucciones, recuerdos: from.recuerdos, recordar: false }, "tono", "Preferencias copiadas.");
  }

  const toggle = (id: string) =>
    me && save({ tonos: me.tonos.includes(id) ? me.tonos.filter((t) => t !== id) : [...me.tonos, id] }, "tono");

  const note = (at: string) => notice.at === at && <p className="mt-3 text-sm text-white/85" role="status">{notice.text}</p>;
  const memory = !!me?.recordar;

  return (
    <>
      <div className="k-set">
        <p className="krypton-eyebrow">TONO DE KRYPTON</p>
        <p className="mt-3 text-sm leading-6 text-white/75">Elige cómo quieres que te hable en el chat.</p>

        {other && me && (
          <div className="mt-4">
            <p className="text-sm leading-6">Hay preferencias de {mask(other.correo)} en este dispositivo. ¿Copiarlas a esta cuenta?</p>
            <div className="mt-3 flex gap-3">
              <button type="button" className={BUTTON} onClick={() => copy(other)}>Copiar</button>
              <button type="button" className={BUTTON} onClick={() => { setOther(null); save({}, "tono", "Esta cuenta empieza en blanco."); }}>No</button>
            </div>
          </div>
        )}

        <div className="k-scroll-x mt-5 flex gap-2">
          {TONES.map((t) => {
            const on = !!me?.tonos.includes(t.id);
            return (
              <button key={t.id} type="button" disabled={!me} aria-pressed={on} onClick={() => toggle(t.id)} className={"shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-sm transition " + (on ? "border-white bg-white text-black" : "border-white/25 hover:border-white/60")}>
                {t.label}
              </button>
            );
          })}
        </div>
        {note("tono")}
      </div>

      <div className="k-set">
        <p className="krypton-eyebrow">CÓMO RESPONDERTE</p>
        <textarea aria-label="Cómo quieres que te responda" rows={4} maxLength={VOICE_MAX} disabled={!me} value={how} onChange={(e) => setHow(e.target.value)} placeholder="Ej.: Háblame sin rodeos y corrígeme si me equivoco." className={FIELD} />
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" disabled={!me} onClick={() => save({ instrucciones: how }, "how")} className={BUTTON}>Guardar</button>
          <button type="button" disabled={!me} onClick={() => { setHow(""); save({ instrucciones: "" }, "how", "Borrado."); }} className={BUTTON}>Borrar</button>
        </div>
        {note("how")}
      </div>

      <div className="k-set">
        <div className="flex items-center justify-between gap-4">
          <p className="krypton-eyebrow">MEMORIA ENTRE CHATS</p>
          <button type="button" role="switch" aria-checked={memory} aria-label="Memoria entre chats" disabled={!me}
            onClick={() => (memory ? save({ recordar: false }, "facts", "Memoria desactivada. Krypton ya no la recibe.") : setAsking((v) => !v))}
            className={"relative h-7 w-12 shrink-0 rounded-full border transition " + (memory ? "border-white bg-white" : "border-white/30 bg-white/10")}>
            <span className={"absolute top-[3px] h-5 w-5 rounded-full transition-all " + (memory ? "left-[23px] bg-black" : "left-[3px] bg-white")} />
          </button>
        </div>
        <p className="mt-3 text-sm leading-6 text-white/75">Información que Krypton debe recordar de ti en tus chats.</p>

        {asking && !memory && (
          <div className="mt-4">
            <p className="text-sm leading-6">
              Para activarla, Krypton usará el almacenamiento de este dispositivo. Lo que escribas se guarda aquí y se envía con cada mensaje para responderte. Si borras los datos del navegador o desinstalas la app, se pierde.
            </p>
            <div className="mt-3 flex gap-3">
              <button type="button" className={BUTTON} onClick={() => { setAsking(false); save({ recordar: true }, "facts", "Memoria activada."); }}>Aceptar</button>
              <button type="button" className={BUTTON} onClick={() => setAsking(false)}>Cancelar</button>
            </div>
          </div>
        )}

        {memory && (
          <>
            <textarea aria-label="Qué debe recordar Krypton" rows={4} maxLength={VOICE_MAX} value={facts} onChange={(e) => setFacts(e.target.value)} placeholder="Ej.: Estudio ingeniería y programo desde el teléfono." className={FIELD} />
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" onClick={() => save({ recuerdos: facts }, "facts")} className={BUTTON}>Guardar</button>
              <button type="button" onClick={() => { setFacts(""); save({ recuerdos: "" }, "facts", "Borrado."); }} className={BUTTON}>Borrar</button>
            </div>
          </>
        )}
        {!memory && !asking && me?.recuerdos ? (
          <button type="button" className={BUTTON + " mt-4"} onClick={() => { setFacts(""); save({ recuerdos: "" }, "facts", "Borrado de este dispositivo."); }}>
            Borrar lo guardado
          </button>
        ) : null}
        {note("facts")}
      </div>
    </>
  );
}
