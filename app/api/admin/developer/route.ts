import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

async function guard() {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u?.user) return { supabase, status: 401 };
  const { data } = await supabase.rpc("is_admin");
  return { supabase, status: data === true ? 200 : 403 };
}

export async function GET() {
  const g = await guard();
  if (g.status !== 200) return NextResponse.json({ ok: false }, { status: g.status });
  const { data, error } = await g.supabase.rpc("admin_id_list");
  if (error) return NextResponse.json({ ok: false, error: "No se pudo leer la lista." }, { status: 500 });
  return NextResponse.json({ ok: true, apps: data ?? [] });
}

export async function POST(request: Request) {
  // Solo desde la propia página de KRYPTON
  if (request.headers.get("origin") !== new URL(request.url).origin) return NextResponse.json({ ok: false }, { status: 403 });
  const g = await guard();
  if (g.status !== 200) return NextResponse.json({ ok: false }, { status: g.status });
  const b = (await request.json().catch(() => ({}))) as {
    action?: string; name?: string; redirects?: string[]; confidential?: boolean; client_id?: string; active?: boolean;
  };
  if (b.action === "create") {
    const { data, error } = await g.supabase.rpc("admin_id_create", {
      p_name: String(b.name ?? ""),
      p_redirects: Array.isArray(b.redirects) ? b.redirects.map(String) : [],
      p_confidential: b.confidential === true,
    });
    if (error) return NextResponse.json({ ok: false, error: error.message.slice(0, 120) }, { status: 400 });
    return NextResponse.json({ ok: true, created: data });
  }
  if (b.action === "active" && b.client_id) {
    const { error } = await g.supabase.rpc("admin_id_set_active", { p_client_id: b.client_id, p_active: b.active === true });
    return NextResponse.json({ ok: !error }, { status: error ? 400 : 200 });
  }
  return NextResponse.json({ ok: false }, { status: 400 });
}
