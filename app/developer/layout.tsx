import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { createClient } from "@/lib/supabase/server";
import "./developer.css";

export const dynamic = "force-dynamic";

export default async function DeveloperLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("is_admin");
  if (data !== true) notFound();
  return (
    <main className="kdev min-h-screen px-5 py-5 text-white">
      <div className="mx-auto max-w-3xl">
        <nav className="flex flex-wrap gap-2 text-xs">
          <Link href="/developer" className="k-glass-button shrink-0 rounded-full px-4 py-2">Developer</Link>
          <Link href="/developer/apps" className="k-glass-button shrink-0 rounded-full px-4 py-2">Apps y accesos</Link>
          <Link href="/developer/usuarios" className="k-glass-button shrink-0 rounded-full px-4 py-2">Usuarios</Link>
          <Link href="/dashboard" className="k-glass-button shrink-0 rounded-full px-4 py-2">Salir</Link>
        </nav>
        {children}
      </div>
    </main>
  );
}
