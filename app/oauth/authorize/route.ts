import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { KeyMissingError } from "@/lib/krypton/id/crypto";
import { findClient } from "@/lib/krypton/id/clients";
import { SCOPES, errorRedirect, makeAuthReq, successRedirect } from "@/lib/krypton/id/flow";

function page(message: string, status = 400): Response {
  return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>KRYPTON</title><body style="font-family:system-ui;background:#161412;color:#eee;display:grid;place-items:center;min-height:100vh;margin:0"><p style="max-width:28rem;padding:1.5rem;line-height:1.6">${message}</p>`, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = url.searchParams;
  try {
    // 1) Validar la app y la dirección de retorno. Si algo falla aquí NO se redirige a ningún lado.
    const client = await findClient(q.get("client_id"));
    const ru = q.get("redirect_uri") ?? "";
    if (!client || !client.redirects.includes(ru)) {
      return page("Esta app no está autorizada para iniciar sesión con KRYPTON.");
    }
    const state = (q.get("state") ?? "").slice(0, 500);

    // 2) Validar el resto de la solicitud; los errores vuelven a la app con el formato estándar.
    if (q.get("response_type") !== "code") return NextResponse.redirect(errorRedirect(ru, state, "unsupported_response_type"));
    const challenge = q.get("code_challenge") ?? "";
    if (q.get("code_challenge_method") !== "S256" || !/^[A-Za-z0-9_-]{43}$/.test(challenge)) {
      return NextResponse.redirect(errorRedirect(ru, state, "invalid_request", "Se requiere PKCE con S256"));
    }
    const wanted = (q.get("scope") ?? "").split(/\s+/).filter(Boolean);
    if (!wanted.includes("openid") || wanted.some((s) => !(SCOPES as readonly string[]).includes(s))) {
      return NextResponse.redirect(errorRedirect(ru, state, "invalid_scope", "Permisos válidos: openid email profile"));
    }
    const req = {
      cid: client.id,
      ru,
      sc: Array.from(new Set(wanted)),
      st: state,
      no: (q.get("nonce") ?? "").slice(0, 200),
      ch: challenge,
    };

    // 3) ¿Hay sesión de KRYPTON?
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user && client.trusted) {
      await supabase.rpc("id_log_login", { p_client_id: client.id });
      return NextResponse.redirect(await successRedirect({ ...req, typ: "authreq", exp: 0 }, user));
    }
    const token = await makeAuthReq(req);
    const next = `/oauth/consent?r=${token}`;
    if (user) return NextResponse.redirect(new URL(next, url.origin));

    // Sin sesión: inicia sesión en KRYPTON y vuelve a la pantalla de permiso
    const res = NextResponse.redirect(new URL("/login?aviso=login", url.origin));
    res.cookies.set("krypton-next", next, { path: "/", maxAge: 600, httpOnly: true, sameSite: "lax", secure: url.protocol === "https:" });
    return res;
  } catch (e) {
    if (e instanceof KeyMissingError) return page("El inicio de sesión con KRYPTON aún no está activado.", 503);
    return page("No se pudo procesar la solicitud.", 500);
  }
}
