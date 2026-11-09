import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Flight = { lat: number; lon: number; callsign: string; altitude: number; heading: number };

let cache: { at: number; data: Flight[] } | null = null;
const TTL_MS = 30000;

export async function GET() {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u?.user) return NextResponse.json({ ok: false }, { status: 401 });

  if (cache && Date.now() - cache.at < TTL_MS) {
    return NextResponse.json({ ok: true, flights: cache.data, cached: true });
  }

  try {
    const r = await fetch("https://opensky-network.org/api/states/all", {
      headers: { "User-Agent": "KryptonSentinel/1.0" },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw new Error("OpenSky " + r.status);
    const json = (await r.json()) as { states?: unknown[][] };
    const states = json.states ?? [];
    const flights: Flight[] = states
      .filter((s) => s[5] != null && s[6] != null && s[1])
      .slice(0, 400)
      .map((s) => ({
        callsign: String(s[1]).trim() || "—",
        lon: Number(s[5]),
        lat: Number(s[6]),
        altitude: s[7] != null ? Math.round(Number(s[7])) : 0,
        heading: s[10] != null ? Number(s[10]) : 0,
      }));
    cache = { at: Date.now(), data: flights };
    return NextResponse.json({ ok: true, flights, cached: false });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (cache) return NextResponse.json({ ok: true, flights: cache.data, cached: true, note: "usando datos recientes, " + msg });
    return NextResponse.json({ ok: false, error: "No se pudo obtener vuelos en vivo: " + msg }, { status: 502 });
  }
}
