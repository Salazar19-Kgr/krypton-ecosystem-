import { createClient } from "@/lib/supabase/server";
import { errorRedirect, jsonNoStore, readAuthReq, successRedirect } from "@/lib/krypton/id/flow";

export async function POST(request: Request) {
  // Solo desde la propia página de KRYPTON (evita que otro sitio apruebe en nombre del usuario)
  if (request.headers.get("origin") !== new URL(request.url).origin) return jsonNoStore({ ok: false, error: "Origen no permitido." }, 403);
  try {
    const body = (await request.json()) as { r?: string; approve?: boolean };
    const req = await readAuthReq(body.r ?? null);
    if (!req) return jsonNoStore({ ok: false, error: "La solicitud venció o no es válida. Vuelve a la app e inténtalo de nuevo." }, 400);

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return jsonNoStore({ ok: false, error: "Inicia sesión en KRYPTON." }, 401);

    if (!body.approve) return jsonNoStore({ ok: true, redirect: errorRedirect(req.ru, req.st, "access_denied") });
    const redirect = await successRedirect(req, user);
    await supabase.rpc("id_log_login", { p_client_id: req.client.id });
    return jsonNoStore({ ok: true, redirect });
  } catch {
    return jsonNoStore({ ok: false, error: "No se pudo completar la solicitud." }, 500);
  }
}
