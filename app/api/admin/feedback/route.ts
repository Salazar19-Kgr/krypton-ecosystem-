import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: u } = await supabase.auth.getUser();
    if (!u?.user) return NextResponse.json({ ok: false, error: "Debes iniciar sesión." }, { status: 401 });
    const { data, error } = await supabase.rpc("admin_list_feedback", { p_limit: 300 });
    if (error) {
      return NextResponse.json({ ok: false, error: "No autorizado, o falta el SQL (" + error.message.slice(0, 80) + ")" }, { status: 403 });
    }
    return NextResponse.json({ ok: true, items: data ?? [] });
  } catch {
    return NextResponse.json({ ok: false, error: "Error interno." }, { status: 500 });
  }
}
