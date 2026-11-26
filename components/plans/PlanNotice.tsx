"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { MODULE_COPY, MODULE_NAME, type PaidModule } from "@/lib/access";

type Props = {
  mod: PaidModule;
  secondaryLabel: string;
  onSecondary: () => void;
  onPrimary?: () => void;
  dismissible?: boolean;
};

/** Aviso de plan con el estilo de Core: sale al intentar entrar a un módulo que el plan no incluye. */
export default function PlanNotice({ mod, secondaryLabel, onSecondary, onPrimary, dismissible = true }: Props) {
  const [mounted, setMounted] = useState(false);
  const sec = useRef(onSecondary);
  sec.current = onSecondary;

  useEffect(() => {
    setMounted(true);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => {
      if (dismissible && e.key === "Escape") sec.current();
    };
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", key);
    };
  }, [dismissible]);

  if (!mounted) return null;
  const name = MODULE_NAME[mod];
  const copy = MODULE_COPY[mod];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={name}
      onClick={() => dismissible && sec.current()}
      className="kp-back fixed inset-0 flex items-end justify-center bg-black/75 p-4 backdrop-blur-md sm:items-center"
      style={{ zIndex: 2147483600 }}
    >
      <div onClick={(e) => e.stopPropagation()} className="kp-card w-full max-w-md overflow-hidden rounded-[2rem] border border-white/10 bg-[#1b1a18] p-7 text-white shadow-2xl">
        <span className="kp-glow" aria-hidden="true" />
        <div className="kp-rise kp-lock flex h-12 w-12 items-center justify-center rounded-full bg-[#d97757]/15 text-[#d97757]" style={{ animationDelay: ".1s" }}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="4" y="11" width="16" height="10" rx="2.5" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
        </div>
        <p className="krypton-eyebrow kp-rise mt-5 flex items-center gap-2" style={{ animationDelay: ".18s" }}>
          <span className="h-2 w-2 rounded-full bg-[#d97757]" />
          {name.toUpperCase()}
        </p>
        <h2 className="kp-rise mt-3 text-[1.75rem] leading-tight" style={{ fontFamily: "'Source Serif 4', serif", animationDelay: ".26s" }}>
          Disponible al suscribirte a un plan
        </h2>
        <p className="kp-rise mt-3 text-[15px] leading-7 text-white/80" style={{ animationDelay: ".34s" }}>
          {name} {copy.offer} {copy.pitch}
        </p>
        <p className="kp-rise mt-2 text-xs leading-5 text-white/50" style={{ animationDelay: ".4s" }}>
          Mientras tanto, sigues con acceso a todo lo que incluye tu plan actual.
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <Link href="/plans" onClick={onPrimary} className="kp-cta block w-full rounded-full bg-[#d97757] py-3.5 text-center text-sm font-medium text-[#1b1a18]">
            Ver planes
          </Link>
          <button type="button" onClick={onSecondary} className="kp-rise w-full rounded-full border border-white/20 py-3.5 text-sm text-white/90 transition hover:border-white/40" style={{ animationDelay: ".56s" }}>
            {secondaryLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
