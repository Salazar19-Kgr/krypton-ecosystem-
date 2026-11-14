import AdminBack from "@/components/admin/AdminBack";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import NoAnim from "@/components/admin/NoAnim";
import { createClient } from "@/lib/supabase/server";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("is_admin");
  if (data !== true) notFound();
  return (
    <>
      <NoAnim />
      <AdminBack />
      {children}
    </>
  );
}
