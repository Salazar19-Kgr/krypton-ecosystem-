"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { MODULE_NAME, canUse, needText, type PaidModule } from "../../lib/access";

function moduleOf(path: string): PaidModule | null {
  if (path === "/code" || path.startsWith("/code/")) return "code";
  if (path === "/marusa" || path.startsWith("/marusa/")) return "marusa";
  return null;
}

/** Cierra el paso a Code y Marusa a quien no tiene el plan que los incluye. El servidor también lo exige. */
export default function PlanGate() {
  const pathname = usePathname() || "";
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [blocked, setBlocked] = useState<PaidModule | null>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const mod = moduleOf(pathname);
    if (!mod) {
      setBlocked(null);
      return;
    }
    let off = false;
    const read = async (): Promise<string | null> => {
      try {
        const r = await fetch("/api/plan", { cache: "no-store" });
        if (!r.ok) return null;
        const d = (await r.json()) as { plan?: unknown };
        return typeof d.plan === "string" ? d.plan : "free";
      } catch {
        return null;
      }
    };
    (async () => {
      const first = await read();
      if (off || first === null) return;
      if (canUse(first, mod)) {
        setBlocked(null);
        return;
      }
      // Segunda lectura para no bloquear a un usuario de pago por un fallo momentáneo.
      await new Promise((r) => setTimeout(r, 1200));
      if (off) return;
      const again = await read();
      if (off || again === null) return;
      setBlocked(canUse(again, mod) ? null : mod);
    })();
    return () => {
      off = true;
    };
  }, [pathname]);

  useEffect(() => {
    if (!blocked) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [blocked]);

  if (!mounted || !blocked) return null;

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Acceso no disponible" className="fixed inset-0 z-[95] flex items-end justify-center bg-black/85 p-4 backdrop-blur-md sm:items-center">
      <div
        className="w-full max-w-md overflow-hidden rounded-[2rem] border border-white/10 bg-[#1b1a18] p-6 text-white shadow-2xl"
        style={{ animation: "kx-rise .35s cubic-bezier(.16,1,.3,1)" }}
      >
        <p className="krypton-eyebrow flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#d97757]" />
          ACCESO
        </p>
        <h2 className="mt-3 text-2xl leading-tight" style={{ fontFamily: "'Source Serif 4', serif" }}>
          {MODULE_NAME[blocked]} {needText(blocked)}
        </h2>
        <p className="mt-2 text-sm leading-6 text-white/70">
          Tu plan actual no incluye este módulo. Puedes mejorarlo cuando quieras, o seguir usando Core, Health y Tools.
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <button type="button" onClick={() => router.push("/plans")} className="w-full rounded-full bg-white py-3 text-sm font-medium text-black transition hover:bg-white/90">
            Ver planes
          </button>
          <button type="button" onClick={() => router.push("/dashboard")} className="w-full rounded-full border border-white/20 py-3 text-sm text-white/90 transition hover:border-white/40">
            Volver al inicio
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
