"use client";

import { useEffect, useRef, useState } from "react";

const START = /^\s*¿?\s*(c[oó]mo|qu[eé]|por qu[eé]|cu[aá]l(es)?|d[oó]nde|expl[ií]ca\w*|ens[eé]ñ\w*|dime|ay[uú]da\w*|pasos|tutorial)\b/i;
const VERB = /\b(dibuj|ilustr|pint)\w*\s+(me\s+)?(un|una|el|la|unos|unas)\b/i;
const NOUN = /\b(haz|hazme|crea|cr[eé]ame|genera|gen[eé]rame|dame)\b[^.?!\n]{0,25}\bdibujos?\b/i;
const CLEAR = /\b(im[aá]gen(es)?|foto(graf[ií]a)?s?|logo(tipo)?s?|p[oó]ster|wallpaper|retratos?|render|banner|avatar|diagrama|flujograma|esquema|plano|croquis|circuito|mapa|svg|canvas|ascii|emoji|c[oó]digo|html|css|python)\b/i;

/** Pedido de dibujo ambiguo: puede querer una imagen (IA) o un dibujo vectorial. Detección instantánea, sin IA. */
export const needsDrawChoice = (text: string) =>
  !START.test(text) && !CLEAR.test(text) && (VERB.test(text) || NOUN.test(text));

type Props = { onPick: (kind: "image" | "drawing") => void };

export default function ChoiceAsk({ onPick }: Props) {
  const [picked, setPicked] = useState<string>("");
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const pick = (kind: "image" | "drawing") => {
    if (picked) return;
    setPicked(kind);
    timer.current = window.setTimeout(() => onPick(kind), 380);
  };

  return (
    <div className="kc-card w-full max-w-[min(34rem,94%)] rounded-3xl border border-white/10 bg-white/[0.04] p-5" role="group" aria-label="Elegir formato">
      <p className="krypton-eyebrow flex items-center gap-2">
        <span className="h-2 w-2 rounded-full bg-[#d97757]" />
        UNA PREGUNTA RÁPIDA
      </p>
      <h3 className="mt-4 text-xl leading-snug" style={{ fontFamily: "'Source Serif 4', serif" }}>
        ¿Cómo lo quieres?
      </h3>
      <p className="mt-2 text-sm leading-6 text-white/65">Así lo hago bien a la primera.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={"kc-chip" + (picked === "image" ? " kc-on" : "")} aria-pressed={picked === "image"} onClick={() => pick("image")}>
          Imagen (realista o artística)
        </button>
        <button type="button" className={"kc-chip" + (picked === "drawing" ? " kc-on" : "")} aria-pressed={picked === "drawing"} onClick={() => pick("drawing")}>
          Dibujo (trazos y formas)
        </button>
      </div>
    </div>
  );
}
