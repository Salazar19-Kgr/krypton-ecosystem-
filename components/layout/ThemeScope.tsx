"use client";

import { Suspense, useEffect } from "react";
import { usePathname } from "next/navigation";
import ProfileGate from "./ProfileGate";
import CountryGate from "./CountryGate";
import PlanGate from "./PlanGate";
import PlanExpiredNotice from "./PlanExpiredNotice";

// Páginas del ecosistema Krypton (Health y otros módulos independientes no se tocan)
const ECOSYSTEM = ["/login", "/chat", "/dashboard", "/memory", "/settings", "/vision", "/tools", "/download", "/admin", "/bienvenida", "/marusa", "/code", "/plans", "/terms", "/privacy"];

export default function ThemeScope() {
  const pathname = usePathname();

  useEffect(() => {
    const path = pathname || window.location.pathname;
    const inEcosystem =
      path === "/" || ECOSYSTEM.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
    document.documentElement.dataset.scope = inEcosystem ? "ecosystem" : "other";
  }, [pathname]);

  return (
    <>
      <ProfileGate />
      <CountryGate />
      <Suspense fallback={null}>
        <PlanGate />
      </Suspense>
      <PlanExpiredNotice />
    </>
  );
}
