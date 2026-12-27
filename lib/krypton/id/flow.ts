import type { User } from "@supabase/supabase-js";
import { b64u, open, seal, signJwt, verifyJwt, type Claims } from "./crypto";
import { findClient, type KClient } from "./clients";

export const SCOPES = ["openid", "email", "profile"] as const;
export const REQ_TTL = 600; // segundos para decidir en la pantalla de permiso
export const CODE_TTL = 60; // segundos para canjear el código
export const TOKEN_TTL = 3600;

export const now = () => Math.floor(Date.now() / 1000);

export function issuerOf(request: Request): string {
  return (process.env.KRYPTON_ID_ISSUER || new URL(request.url).origin).replace(/\/$/, "");
}

/** Respuesta JSON que nunca se guarda en caché. */
export function jsonNoStore(data: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", pragma: "no-cache", ...extra },
  });
}

export type AuthReq = {
  typ: "authreq";
  cid: string;
  ru: string;
  sc: string[];
  st: string;
  no: string;
  ch: string;
  exp: number;
};

export type Identity = { sub: string; email?: string; ev?: boolean; name?: string; picture?: string };

export function identityOf(user: User): Identity {
  const m = (user.user_metadata ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
  const full = [str(m.first_name), str(m.last_name)].filter(Boolean).join(" ");
  return {
    sub: user.id,
    email: user.email ?? undefined,
    // Solo cuenta como verificado el correo que viene de Google, GitHub o Facebook
    ev:
      Boolean(user.email_confirmed_at) &&
      !((user.app_metadata?.providers ?? []) as string[]).includes("email") &&
      ((user.app_metadata?.providers ?? []) as string[]).some((p) => ["google", "github", "facebook"].includes(p)),
    name: str(m.full_name) ?? str(m.name) ?? (full || undefined),
    picture: str(m.avatar_url) ?? str(m.picture),
  };
}

/** Solo los datos que los permisos concedidos permiten compartir. */
export function claimsFor(id: Identity, scopes: string[]): Claims {
  const c: Claims = { sub: id.sub };
  if (scopes.includes("email") && id.email) {
    c.email = id.email;
    c.email_verified = Boolean(id.ev);
  }
  if (scopes.includes("profile")) {
    if (id.name) c.name = id.name;
    if (id.picture) c.picture = id.picture;
  }
  return c;
}

export async function readAuthReq(token: string | null): Promise<(AuthReq & { client: KClient }) | null> {
  if (!token || token.length > 4000) return null;
  const p = (await verifyJwt(token)) as AuthReq | null;
  if (!p || p.typ !== "authreq") return null;
  const client = await findClient(p.cid);
  if (!client || !client.redirects.includes(p.ru)) return null;
  return { ...p, client };
}

export async function makeAuthReq(a: Omit<AuthReq, "typ" | "exp">): Promise<string> {
  return signJwt({ ...a, typ: "authreq", exp: now() + REQ_TTL });
}

function withParams(base: string, params: Record<string, string>): string {
  const u = new URL(base);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  return u.toString();
}

export function errorRedirect(ru: string, state: string, error: string, description?: string): string {
  const p: Record<string, string> = { error };
  if (description) p.error_description = description;
  if (state) p.state = state;
  return withParams(ru, p);
}

/** Crea el código de autorización (cifrado, 60 s, un solo uso) y devuelve a dónde volver. */
export async function successRedirect(req: AuthReq, user: User): Promise<string> {
  const jtiBytes = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)));
  const code = await seal({
    typ: "code",
    jti: b64u(jtiBytes),
    cid: req.cid,
    ru: req.ru,
    ch: req.ch,
    no: req.no,
    sc: req.sc,
    u: identityOf(user),
    exp: now() + CODE_TTL,
  });
  const p: Record<string, string> = { code };
  if (req.st) p.state = req.st;
  return withParams(req.ru, p);
}

export async function readCode(code: string): Promise<(Claims & { u: Identity; sc: string[] }) | null> {
  if (!code || code.length > 4000) return null;
  const p = await open(code);
  if (!p || p.typ !== "code") return null;
  return p as Claims & { u: Identity; sc: string[] };
}
