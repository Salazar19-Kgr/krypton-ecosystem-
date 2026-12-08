import Link from "next/link";

const BASE = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://TU-PROYECTO.supabase.co").replace(/\/$/, "");

const ENDPOINTS: [string, string][] = [
  ["Emisor (Issuer)", `${BASE}/auth/v1`],
  ["Descubrimiento OIDC", `${BASE}/auth/v1/.well-known/openid-configuration`],
  ["Autorización", `${BASE}/auth/v1/oauth/authorize`],
  ["Token", `${BASE}/auth/v1/oauth/token`],
  ["Llaves públicas (JWKS)", `${BASE}/auth/v1/.well-known/jwks.json`],
];

const STEPS = [
  "El equipo de KRYPTON registra tu app y te entrega un Client ID y un Client Secret. Tú indicas la dirección de retorno (redirect URI) de tu app.",
  "En tu proyecto de Supabase entra en Authentication → Providers → New Provider → Auto-discovery (OIDC).",
  "Identificador: custom:krypton. Pega el Client ID, el Client Secret y como Issuer la dirección de Emisor de arriba. Scopes: openid email profile.",
  "Copia la Callback URL que muestra Supabase y envíasela al equipo de KRYPTON para registrarla como dirección de retorno.",
  "En tu app llama a supabase.auth.signInWithOAuth({ provider: 'custom:krypton' }). Tus usuarios verán la pantalla de permiso de KRYPTON y volverán a tu app con la sesión iniciada.",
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
          <h1 className="mt-5 text-3xl font-light sm:text-4xl">Inicia sesión con KRYPTON en tus apps.</h1>
          <p className="mt-4 max-w-2xl text-sm leading-6 text-white/60">
            Una sola cuenta para todo el ecosistema: tus plataformas, tu tienda de recargas y tus juegos pueden recibir a los usuarios con su cuenta KRYPTON. La persona
            siempre ve qué datos comparte y decide si lo permite. Esta función está en beta y las apps las registra por ahora el equipo de KRYPTON.
          </p>
        </section>

        <section className="mt-12">
          <h2 className="text-xl font-light">Datos de conexión</h2>
          <p className="mt-2 text-sm text-white/50">Flujo: código de autorización con PKCE (OAuth 2.1 y OpenID Connect). Permisos disponibles: openid, email y profile.</p>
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
            Guarda el Client Secret solo en tu servidor. Nunca lo pongas en el código de la app ni en un repositorio público.
          </p>
        </section>
      </div>
    </main>
  );
}
