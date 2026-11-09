import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Flight = { lat: number; lon: number; callsign: string; altitude: number; heading: number };

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u?.user) return NextResponse.json({ ok: false }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const lat = clamp(Number(searchParams.get("lat") ?? "10"), -85, 85);
  const lon = clamp(Number(searchParams.get("lon") ?? "-66"), -180, 180);
  const distNm = clamp(Number(searchParams.get("dist") ?? "180"), 10, 250);

  try {
    const r = await fetch(`https://api.adsb.lol/v2/lat/${lat}/lon/${lon}/dist/${distNm}`, {
      signal: AbortSignal.timeout(6000),
    });
    if (!r.ok) throw new Error("adsb.lol " + r.status);
    const json = (await r.json()) as { ac?: Record<string, unknown>[] };
    const flights: Flight[] = (json.ac ?? [])
      .filter((a) => typeof a.lat === "number" && typeof a.lon === "number")
      .slice(0, 300)
      .map((a) => ({
        callsign: String(a.flight ?? a.r ?? "—").trim() || "—",
        lat: Number(a.lat),
        lon: Number(a.lon),
        altitude: typeof a.alt_baro === "number" ? Math.round(a.alt_baro as number) : 0,
        heading: typeof a.track === "number" ? (a.track as number) : 0,
      }));
    return NextResponse.json({ ok: true, flights, source: "adsb.lol" });
  } catch {
    // respaldo: OpenSky, acotado a la misma zona (más liviano que pedir el mundo entero)
    try {
      const dLat = distNm / 60;
      const dLon = distNm / 60 / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
      const url =
        `https://opensky-network.org/api/states/all?lamin=${lat - dLat}&lomin=${lon - dLon}` +
        `&lamax=${lat + dLat}&lomax=${lon + dLon}`;
      const r2 = await fetch(url, { signal: AbortSignal.timeout(6000) });
      if (!r2.ok) throw new Error("OpenSky " + r2.status);
      const j2 = (await r2.json()) as { states?: unknown[][] };
      const flights: Flight[] = (j2.states ?? [])
        .filter((s) => s[5] != null && s[6] != null)
        .slice(0, 300)
        .map((s) => ({
          callsign: String(s[1] ?? "—").trim() || "—",
          lon: Number(s[5]),
          lat: Number(s[6]),
          altitude: s[7] != null ? Math.round(Number(s[7])) : 0,
          heading: s[10] != null ? Number(s[10]) : 0,
        }));
      return NextResponse.json({ ok: true, flights, source: "OpenSky (respaldo)" });
    } catch (e2) {
      const msg = e2 instanceof Error ? e2.message : String(e2);
      return NextResponse.json({ ok: false, error: "No se pudo obtener vuelos en vivo: " + msg }, { status: 502 });
    }
  }
}
