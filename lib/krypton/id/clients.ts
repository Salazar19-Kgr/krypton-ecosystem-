import { createClient } from "@supabase/supabase-js";
import { safeEqual, sha256, toHex } from "./crypto";

/**
 * Apps autorizadas a usar "Iniciar sesión con KRYPTON". Solo productos del equipo de KRYPTON.
 * Se registran en KRYPTON Developer (solo el dueño) o en el secreto KRYPTON_ID_CLIENTS; no hay registro abierto.
 */
export type KClient = {
  id: string;
  name: string;
  redirects: string[];
  /** SHA-256 (hex) del client secret. Sin él, la app es "pública" y solo se protege con PKCE. */
  secretHash?: string;
  /** App de confianza: entra sin pantalla de permiso. */
  trusted?: boolean;
  /** Registrada en la base: el secreto se comprueba allí. */
  db?: { confidential: boolean };
};

export function loadClients(): KClient[] {
  try {
    const list = JSON.parse(process.env.KRYPTON_ID_CLIENTS || "[]");
    if (!Array.isArray(list)) return [];
    return list.filter(
      (c): c is KClient =>
        c &&
        typeof c.id === "string" &&
        typeof c.name === "string" &&
        Array.isArray(c.redirects) &&
        c.redirects.every((r: unknown) => typeof r === "string")
    );
  } catch {
    return [];
  }
}

const db = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

export async function findClient(id: string | null | undefined): Promise<KClient | null> {
  if (!id || id.length > 100) return null;
  const fixed = loadClients().find((c) => c.id === id);
  if (fixed) return fixed;
  const { data, error } = await db().rpc("id_client", { p_client_id: id });
  if (error || !data) return null;
  return { id: data.id, name: data.name, redirects: data.redirects, db: { confidential: data.confidential } };
}

export async function checkSecret(client: KClient, secret: string | null | undefined): Promise<boolean> {
  if (client.db?.confidential) {
    if (!secret) return false;
    const { data } = await db().rpc("id_client_check", { p_client_id: client.id, p_secret: secret });
    return data === true;
  }
  if (!client.secretHash) return !secret; // app pública: no debe mandar secreto
  if (!secret) return false;
  return safeEqual(toHex(await sha256(secret)), client.secretHash);
}
