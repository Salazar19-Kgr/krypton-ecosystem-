"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { canUse, type PaidModule } from "../../lib/access";
import PlanNotice from "../plans/PlanNotice";

function moduleOf(path: string): PaidModule | null {
  if (path === "/code" || path.startsWith("/code/")) return "code";
  if (path === "/marusa" || path.startsWith("/marusa/")) return "marusa";
  return null;
}

/** Si alguien llega a Code o Marusa (enlace directo, historial) sin el plan que los incluye, sale el aviso. El servidor también lo exige. */
export default function PlanGate() {
  const pathname = usePathname() || "";
  const router = useRouter();
  const [blocked, setBlocked] = useState<PaidModule | null>(null);
  // Aviso tras el rebote del servidor (lib/guard.ts): sale de una vez, sin consultar el plan otra vez.
  const aviso = useSearchParams()?.get("aviso");
  const bounced: PaidModule | null = aviso === "marusa" || aviso === "code" ? aviso : null;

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

  const mod = bounced ?? blocked;
  if (!mod) return null;
  return <PlanNotice mod={mod} dismissible={!!bounced} secondaryLabel={bounced ? "Cerrar" : "Volver al inicio"} onSecondary={() => router.replace("/dashboard")} />;
}
