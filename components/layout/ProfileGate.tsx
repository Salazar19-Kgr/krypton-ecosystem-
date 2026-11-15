"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "../../lib/supabase/client";

const PROTECTED = ["/dashboard", "/chat", "/settings", "/memory", "/vision", "/marusa", "/code"];

/** Nadie entra al ecosistema sin cuenta ni perfil completo. */
export default function ProfileGate() {
  const pathname = usePathname() || "";
  useEffect(() => {
    if (!PROTECTED.some((p) => pathname === p || pathname.startsWith(p + "/"))) return;
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;
    let off = false;
    (async () => {
      try {
        const { data } = await createClient().auth.getUser();
        if (off) return;
        const u = data.user;
        if (!u) {
          location.replace("/login?aviso=login");
          return;
        }
        const done = (u.user_metadata as { onboarded?: boolean } | undefined)?.onboarded;
        if (!done) location.replace("/bienvenida");
      } catch {
        /* sin conexión: no bloquear */
      }
    })();
    return () => {
      off = true;
    };
  }, [pathname]);
  return null;
}
