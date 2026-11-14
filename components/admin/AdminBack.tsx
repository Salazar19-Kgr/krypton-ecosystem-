"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Botón de regreso: de /admin al inicio; de cualquier subpágina a /admin. */
export default function AdminBack() {
  const path = usePathname() || "/admin";
  const root = path === "/admin" || path === "/admin/";
  return (
    <div className="px-4 pt-4">
      <Link
        href={root ? "/dashboard" : "/admin"}
        className="k-glass-button inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm"
      >
        <span aria-hidden>←</span>
        {root ? "Volver al inicio" : "Volver a Administración"}
      </Link>
    </div>
  );
}
