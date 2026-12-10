import { safeEqual, sha256, toHex } from "./crypto";

/**
 * Apps autorizadas a usar "Iniciar sesión con KRYPTON". Solo productos del equipo de KRYPTON.
 * Se registran en el secreto KRYPTON_ID_CLIENTS (arreglo JSON); no hay registro abierto.
 */
export type KClient = {
  id: string;
  name: string;
  redirects: string[];
  /** SHA-256 (hex) del client secret. Sin él, la app es "pública" y solo se protege con PKCE. */
  secretHash?: string;
  /** App de confianza: entra sin pantalla de permiso. */
  trusted?: boolean;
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

export function findClient(id: string | null | undefined): KClient | null {
  if (!id) return null;
  return loadClients().find((c) => c.id === id) ?? null;
}

export async function checkSecret(client: KClient, secret: string | null | undefined): Promise<boolean> {
  if (!client.secretHash) return !secret; // app pública: no debe mandar secreto
  if (!secret) return false;
  return safeEqual(toHex(await sha256(secret)), client.secretHash);
}
