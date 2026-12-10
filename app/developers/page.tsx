import Link from "next/link";

const BASE = "https://krypton-ecosystem.prds33735435.workers.dev";

const ENDPOINTS: [string, string][] = [
  ["Emisor (Issuer)", BASE],
  ["Descubrimiento OIDC", `${BASE}/.well-known/openid-configuration`],
  ["Autorización", `${BASE}/oauth/authorize`],
  ["Token", `${BASE}/oauth/token`],
  ["Datos del usuario", `${BASE}/oauth/userinfo`],
  ["Llaves públicas (JWKS)", `${BASE}/.well-known/jwks.json`],
];

const STEPS = [
  "El equipo de KRYPTON registra tu producto y te entrega un Client ID (y un Client Secret si tu app tiene servidor). Tú indicas la dirección de retorno exacta.",
  "Tu app envía al usuario a la dirección de Autorización con: response_type=code, client_id, redirect_uri, scope=openid email profile, state y PKCE (code_challenge con método S256).",
  "El usuario inicia sesión en KRYPTON (Google, Facebook o GitHub) y acepta o cancela. Si acepta, vuelve a tu app con un code válido por 60 segundos.",
  "Tu app cambia el code en la dirección de Token enviando el code_verifier (y el Client Secret si tiene). Recibe un id_token firmado (ES256) y un access_token.",
  "Verifica el id_token con las llaves públicas (JWKS), o consulta Datos del usuario con el access_token. El campo sub es el identificador único de la persona.",
];

export default function DevelopersPage() {
  return (
    <main className="krypton-ocean krypton-liquid min-h-screen px-5 py-5 text-white">
      <div className="mx-auto max-w-3xl">
        <header className="flex items-center justify-between">
          <Link href="/" className="krypton-brand-capsule k-glass">
            <span className="krypton-brand-dot" />
            <span>Krypton Ecosystem</span>
          </Link>
          <Link href="/dashboard" className="k-glass-button rounded-full px-4 py-2 text-xs">
            Volver
          </Link>
        </header>

        <section className="pt-12">
          <p className="krypton-eyebrow">KRYPTON DEVELOPERS</p>
          <h1 className="mt-5 text-3xl font-light sm:text-4xl">Inicia sesión con KRYPTON.</h1>
          <p className="mt-4 max-w-2xl text-sm leading-6 text-white/60">
            Una sola cuenta para los productos de KRYPTON: la tienda de recargas, los juegos y lo que venga. Es un sistema propio y de uso exclusivo de productos hechos por
            KRYPTON; no está abierto a terceros. La persona siempre ve qué datos comparte y decide si lo permite.
          </p>
        </section>

        <section className="mt-12">
          <h2 className="text-xl font-light">Datos de conexión</h2>
          <p className="mt-2 text-sm text-white/50">Flujo: código de autorización con PKCE obligatorio (OpenID Connect estándar, funciona con cualquier librería OIDC). Permisos disponibles: openid, email y profile.</p>
          <dl className="mt-5 divide-y divide-white/10 border-y border-white/10 text-sm">
            {ENDPOINTS.map(([k, v]) => (
              <div key={k} className="grid gap-1 py-3 sm:grid-cols-[200px_1fr] sm:gap-4">
                <dt className="text-white/50">{k}</dt>
                <dd className="break-all font-mono text-xs text-orange-200/90">{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mt-12 pb-16">
          <h2 className="text-xl font-light">Cómo conectar tu app</h2>
          <ol className="mt-5 space-y-4 text-sm leading-6 text-white/75">
            {STEPS.map((s, i) => (
              <li key={i} className="flex gap-4">
                <span className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full border border-orange-400/60 text-xs text-orange-300">{i + 1}</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
          <p className="mt-8 text-xs leading-5 text-white/40">
            Los tokens duran 1 hora y no hay refresh tokens. Guarda el Client Secret solo en tu servidor. Nunca lo pongas en el código de la app ni en un repositorio público.
          </p>
        </section>
      </div>
    </main>
  );
}
