import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { CODE_KB } from "@/lib/krypton/codekb-seed";
import { CODE_KB_MORE } from "@/lib/krypton/codekb-more";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const { data: u } = await supabase.auth.getUser();
    if (!u?.user) return NextResponse.json({ ok: false, error: "Debes iniciar sesión." }, { status: 401 });
    const list = await supabase.rpc("admin_kb_list");
    if (list.error) return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 403 });
    const have = new Set(((list.data ?? []) as { title?: string }[]).map((d) => String(d.title ?? "")));
    const pending = [...CODE_KB, ...CODE_KB_MORE].filter((e) => !have.has(e.title));
    if (new URL(request.url).searchParams.get("go") !== "1") {
      return NextResponse.json({ ok: true, pendientes: pending.length, aviso: "Agrega ?go=1 a la dirección para cargarlas." });
    }
    let n = 0;
    const fallos: string[] = [];
    for (const e of pending) {
      const r = await supabase.rpc("admin_kb_save", { p_id: null, p_kind: e.kind, p_title: e.title, p_tags: e.tags, p_content: e.content });
      if (r.error) fallos.push(e.title + ": " + r.error.message.slice(0, 80));
      else n++;
    }
    return NextResponse.json({ ok: fallos.length === 0, cargadas: n, fallos });
  } catch {
    return NextResponse.json({ ok: false, error: "Error interno." }, { status: 500 });
  }
}
