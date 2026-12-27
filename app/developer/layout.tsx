import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { createClient } from "@/lib/supabase/server";
import "./developer.css";

export const dynamic = "force-dynamic";

export default async function DeveloperLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("is_admin");
  if (data !== true) notFound();
  return <main className="kdev">{children}</main>;
}
