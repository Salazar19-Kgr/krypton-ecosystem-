import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Cuenta de Cloudflare (no es secreta). El token de solo lectura va en la clave CF_ANALYTICS_TOKEN.
const CF_ACCOUNT = "b9115ebb6652e53752ae8f04f1238978";

type Traffic = { name: string; requests: number; errors: number };

async function traffic(): Promise<{ state: "ok" | "sin_token" | "error"; rows: Traffic[] }> {
  const token = process.env.CF_ANALYTICS_TOKEN;
  if (!token) return { state: "sin_token", rows: [] };
  const query = `query($a:string!,$s:Time!,$u:Time!){viewer{accounts(filter:{accountTag:$a}){workersInvocationsAdaptive(limit:100,filter:{datetime_geq:$s,datetime_leq:$u}){dimensions{scriptName} sum{requests errors}}}}}`;
  try {
    const res = await fetch("https://api.cloudflare.com/client/v4/graphql", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables: { a: CF_ACCOUNT, s: new Date(Date.now() - 7 * 864e5).toISOString(), u: new Date().toISOString() } }),
      signal: AbortSignal.timeout(10000),
    });
    const d = (await res.json()) as {
      errors?: unknown[] | null;
      data?: { viewer: { accounts: { workersInvocationsAdaptive: { dimensions: { scriptName: string }; sum: { requests: number; errors: number } }[] }[] } };
    };
    const list = d.data?.viewer.accounts[0]?.workersInvocationsAdaptive;
    if (!list || d.errors?.length) return { state: "error", rows: [] };
    return { state: "ok", rows: list.map((x) => ({ name: x.dimensions.scriptName, ...x.sum })).sort((a, b) => b.requests - a.requests) };
  } catch {
    return { state: "error", rows: [] };
  }
}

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
  const [{ data, error }, t] = await Promise.all([g.supabase.rpc("admin_dev_panel"), traffic()]);
  if (error) return NextResponse.json({ ok: false, error: "No se pudo leer el panel." }, { status: 500 });
  return NextResponse.json({ ok: true, panel: data, traffic: t }, { headers: { "Cache-Control": "no-store" } });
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
