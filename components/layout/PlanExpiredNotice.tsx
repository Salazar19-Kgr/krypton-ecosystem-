"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase/client";
import { PLAN_NAMES } from "../../lib/plans";

const WHERE = ["/dashboard", "/chat", "/settings", "/memory", "/vision", "/marusa", "/code", "/health", "/tools", "/platform"];
const PAID = ["basic", "pro", "max"];

/** Avisa una sola vez cuando un plan de pago terminó y la cuenta volvió al plan gratis. */
export default function PlanExpiredNotice() {
  const pathname = usePathname() || "";
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [lost, setLost] = useState("");
  const shown = useRef(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (shown.current) return;
    if (!WHERE.some((p) => pathname === p || pathname.startsWith(p + "/"))) return;
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;
    let off = false;

    const readPlan = async (): Promise<string | null> => {
      try {
        const r = await fetch("/api/plan", { cache: "no-store" });
        if (!r.ok) return null;
        const d = (await r.json()) as { plan?: unknown };
        return typeof d.plan === "string" ? d.plan : null;
      } catch {
        return null;
      }
    };

    (async () => {
      try {
        const sb = createClient();
        const { data } = await sb.auth.getUser();
        const user = data.user;
        if (off || !user) return;
        const m = (user.user_metadata ?? {}) as { onboarded?: boolean; country?: string; last_plan?: string };
        if (!m.onboarded || !m.country) return;

        const plan = await readPlan();
        if (off || !plan) return;

        // Plan de pago activo: recordarlo para poder avisar cuando termine.
        if (PAID.includes(plan)) {
          if (m.last_plan !== plan) await sb.auth.updateUser({ data: { last_plan: plan } });
          return;
        }

        // Volvió a Free y antes tuvo un plan de pago: confirmar una segunda vez para evitar falsos avisos.
        if (plan === "free" && m.last_plan && PAID.includes(m.last_plan)) {
          await new Promise((r) => setTimeout(r, 1500));
          if (off) return;
          const again = await readPlan();
          if (off || again !== "free") return;
          shown.current = true;
          setLost(m.last_plan);
        }
      } catch {
        /* sin conexión: no molestar */
      }
    })();

    return () => {
      off = true;
    };
  }, [pathname]);

  useEffect(() => {
    if (!lost) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [lost]);

  function close(goPlans: boolean) {
    setLost("");
    // Borra el recordatorio: el aviso no vuelve a salir hasta que haya otro plan de pago.
    void createClient().auth.updateUser({ data: { last_plan: null } }).catch(() => {});
    if (goPlans) router.push("/plans");
  }

  if (!mounted || !lost) return null;
  const name = PLAN_NAMES[lost] ?? lost;

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Tu plan venció" className="fixed inset-0 z-[100] flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center">
      <div
        className="w-full max-w-md overflow-hidden rounded-[2rem] border border-white/10 bg-[#1b1a18] p-6 text-white shadow-2xl"
        style={{ animation: "kx-rise .35s cubic-bezier(.16,1,.3,1)" }}
      >
        <p className="krypton-eyebrow flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#d97757]" />
          TU PLAN
        </p>
        <h2 className="mt-3 text-2xl leading-tight" style={{ fontFamily: "'Source Serif 4', serif" }}>
          Tu plan {name} ya venció
        </h2>
        <p className="mt-2 text-sm leading-6 text-white/70">
          Los módulos y límites de ese plan ya no están activos en tu cuenta. Si quieres, puedes pagarlo de nuevo cuando lo necesites. Mientras tanto, sigues con el plan gratis.
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <button type="button" onClick={() => close(true)} className="w-full rounded-full bg-white py-3 text-sm font-medium text-black transition hover:bg-white/90">
            Ver planes
          </button>
          <button type="button" onClick={() => close(false)} className="w-full rounded-full border border-white/20 py-3 text-sm text-white/90 transition hover:border-white/40">
            Continuar con el plan gratis
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
