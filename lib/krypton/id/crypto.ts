/**
 * KRYPTON ID: criptografía propia (Web Crypto). Sin librerías y sin depender del OAuth de Supabase.
 * Llave de firma: secreto KRYPTON_ID_KEY (JWK privada ES256 / P-256).
 */
const enc = new TextEncoder();
const dec = new TextDecoder();

export type Jwk = { kty: string; crv: string; x: string; y: string; d?: string; kid?: string };
export type Claims = Record<string, unknown>;

export function b64u(input: ArrayBuffer | Uint8Array): string {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function unb64u(text: string): Uint8Array<ArrayBuffer> {
  let s = text.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bin = atob(s);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function sha256(text: string): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(text)));
}

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Comparación en tiempo constante de dos textos. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

type Keys = { priv: CryptoKey; pub: CryptoKey; aes: CryptoKey; publicJwk: Jwk; kid: string };
let cached: { raw: string; keys: Keys } | null = null;

export class KeyMissingError extends Error {}

export async function getKeys(): Promise<Keys> {
  const raw = process.env.KRYPTON_ID_KEY ?? "";
  if (!raw) throw new KeyMissingError("KRYPTON_ID_KEY no está configurada");
  if (cached && cached.raw === raw) return cached.keys;
  let jwk: Jwk;
  try {
    jwk = JSON.parse(raw) as Jwk;
  } catch {
    throw new KeyMissingError("KRYPTON_ID_KEY no es un JSON válido");
  }
  if (!jwk.d || jwk.kty !== "EC" || jwk.crv !== "P-256") throw new KeyMissingError("KRYPTON_ID_KEY debe ser una llave privada EC P-256");
  const kid = jwk.kid || "krypton-1";
  const publicJwk: Jwk = { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, kid };
  const privKey: JsonWebKey = { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, d: jwk.d };
  const pubKey: JsonWebKey = { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y };
  const priv = await crypto.subtle.importKey("jwk", privKey, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const pub = await crypto.subtle.importKey("jwk", pubKey, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  const aes = await crypto.subtle.importKey("raw", await sha256("krypton-id-aes:" + jwk.d), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
  const keys: Keys = { priv, pub, aes, publicJwk, kid };
  cached = { raw, keys };
  return keys;
}

/** Firma un JWT (ES256). */
export async function signJwt(payload: Claims): Promise<string> {
  const k = await getKeys();
  const head = b64u(enc.encode(JSON.stringify({ alg: "ES256", typ: "JWT", kid: k.kid })));
  const body = b64u(enc.encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k.priv, enc.encode(head + "." + body));
  return head + "." + body + "." + b64u(sig);
}

/** Verifica firma y vencimiento; devuelve los datos o null. */
export async function verifyJwt(token: string): Promise<Claims | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const k = await getKeys();
    const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, k.pub, unb64u(parts[2]), enc.encode(parts[0] + "." + parts[1]));
    if (!ok) return null;
    const payload = JSON.parse(dec.decode(unb64u(parts[1]))) as Claims;
    if (typeof payload.exp !== "number" || payload.exp * 1000 < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

/** Cifra datos (AES-GCM): nadie que vea la URL o el token puede leer su contenido. */
export async function seal(data: Claims): Promise<string> {
  const k = await getKeys();
  const iv = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(12)));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k.aes, enc.encode(JSON.stringify(data))));
  const out = new Uint8Array(new ArrayBuffer(iv.length + ct.length));
  out.set(iv, 0);
  out.set(ct, iv.length);
  return b64u(out);
}

/** Descifra datos cifrados con seal(); null si fueron alterados o vencieron. */
export async function open(token: string): Promise<Claims | null> {
  try {
    const k = await getKeys();
    const raw = unb64u(token);
    if (raw.length < 13) return null;
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw.slice(0, 12) }, k.aes, raw.slice(12));
    const payload = JSON.parse(dec.decode(plain)) as Claims;
    if (typeof payload.exp !== "number" || payload.exp * 1000 < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}
