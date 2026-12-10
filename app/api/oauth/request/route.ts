import { readAuthReq, jsonNoStore } from "@/lib/krypton/id/flow";

/** Datos para mostrar en la pantalla de permiso (la solicitud viene firmada por KRYPTON). */
export async function GET(request: Request) {
  const r = new URL(request.url).searchParams.get("r");
  try {
    const req = await readAuthReq(r);
    if (!req) return jsonNoStore({ ok: false, error: "La solicitud venció o no es válida. Vuelve a la app e inténtalo de nuevo." }, 400);
    let host = "";
    try {
      host = new URL(req.ru).host;
    } catch {}
    return jsonNoStore({ ok: true, client: req.client.name, scopes: req.sc, host });
  } catch {
    return jsonNoStore({ ok: false, error: "El inicio de sesión con KRYPTON aún no está activado." }, 503);
  }
}
