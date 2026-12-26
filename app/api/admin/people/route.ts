import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u?.user) return NextResponse.json({ ok: false }, { status: 401 });
  // admin_people comprueba en la base que sea la cuenta dueña
  const { data, error } = await supabase.rpc("admin_people");
  if (error) return NextResponse.json({ ok: false }, { status: 403 });
  return NextResponse.json({ ok: true, ...data }, { headers: { "Cache-Control": "no-store" } });
}
