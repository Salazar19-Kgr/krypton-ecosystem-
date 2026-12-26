import { b64u, sha256, signJwt, seal } from "@/lib/krypton/id/crypto";
import { checkSecret, findClient } from "@/lib/krypton/id/clients";
import { TOKEN_TTL, claimsFor, issuerOf, jsonNoStore, now, readCode } from "@/lib/krypton/id/flow";

// Códigos ya canjeados (en esta instancia). Refuerzo extra: el código dura 60 s y exige PKCE.
const used = new Map<string, number>();

function fail(error: string, description: string, status = 400): Response {
  return jsonNoStore({ error, error_description: description }, status, status === 401 ? { "www-authenticate": 'Basic realm="KRYPTON"' } : {});
}

export async function POST(request: Request) {
  try {
    const form = new URLSearchParams(await request.text());
    let clientId = form.get("client_id");
    let secret = form.get("client_secret");
    const basic = request.headers.get("authorization");
    if (basic?.toLowerCase().startsWith("basic ")) {
      try {
        const [id, ...rest] = atob(basic.slice(6).trim()).split(":");
        clientId = decodeURIComponent(id);
        secret = decodeURIComponent(rest.join(":"));
      } catch {
        return fail("invalid_client", "Autenticación de la app no válida", 401);
      }
    }
    const client = await findClient(clientId);
    if (!client || !(await checkSecret(client, secret))) return fail("invalid_client", "App o secreto no válido", 401);
    if (form.get("grant_type") !== "authorization_code") return fail("unsupported_grant_type", "Solo authorization_code");

    const code = await readCode(form.get("code") ?? "");
    if (!code || code.cid !== client.id || code.ru !== form.get("redirect_uri")) return fail("invalid_grant", "Código no válido o vencido");

    const verifier = form.get("code_verifier") ?? "";
    if (!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier) || b64u(await sha256(verifier)) !== code.ch) return fail("invalid_grant", "PKCE no coincide");

    const jti = String(code.jti);
    for (const [k, exp] of used) if (exp < Date.now()) used.delete(k);
    if (used.has(jti)) return fail("invalid_grant", "El código ya fue usado");
    used.set(jti, Date.now() + 120000);

    const scopes = Array.isArray(code.sc) ? (code.sc as string[]) : [];
    const claims = claimsFor(code.u, scopes);
    const iss = issuerOf(request);
    const t = now();
    const idToken = await signJwt({
      iss,
      aud: client.id,
      iat: t,
      exp: t + TOKEN_TTL,
      auth_time: t,
      ...(code.no ? { nonce: code.no } : {}),
      ...claims,
    });
    const accessToken = await seal({ typ: "at", cid: client.id, sc: scopes, claims, exp: t + TOKEN_TTL });
    return jsonNoStore({ access_token: accessToken, token_type: "Bearer", expires_in: TOKEN_TTL, id_token: idToken, scope: scopes.join(" ") });
  } catch {
    return fail("server_error", "El inicio de sesión con KRYPTON no está disponible", 503);
  }
}
