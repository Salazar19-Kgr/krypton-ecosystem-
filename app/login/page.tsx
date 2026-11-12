"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "../../lib/supabase/client";

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function loginProvider(provider: "google" | "facebook" | "github") {
    setLoading(true);
    setError("");
    try {
      if (
        !process.env.NEXT_PUBLIC_SUPABASE_URL ||
        !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      ) {
        throw new Error("Faltan las claves de Supabase en este despliegue");
      }
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: `${location.origin}/auth/callback` },
      });
      if (authError) throw authError;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
      setLoading(false);
    }
  }

  const loginGoogle = () => loginProvider("google");

  return (
    <main className="krypton-ocean krypton-liquid min-h-screen px-5 py-5 text-white">

      <div className="mx-auto flex min-h-[calc(100vh-40px)] max-w-5xl flex-col">

        <header className="flex items-center justify-between">
          <Link href="/" className="krypton-brand-capsule k-glass">
            <span className="krypton-brand-dot" />
            <span>Krypton Ecosystem</span>
          </Link>

          <Link
            href="/"
            className="k-glass-button rounded-full px-4 py-2 text-xs"
          >
            Volver
          </Link>
        </header>

        <section className="flex flex-1 items-center justify-center py-12">

          <div className="k-glass-panel w-full max-w-md rounded-[2rem] p-7 text-center sm:p-9">

            <p className="krypton-eyebrow">KRYPTON ECOSYSTEM</p>

            <h1 className="mt-5 text-3xl font-light">
              Entra a tu ecosistema.
            </h1>

            <p className="mt-4 text-sm leading-6 text-white/45">
              Accede para conservar tus conversaciones y continuar tu
              experiencia con Krypton.
            </p>

            <button
              type="button"
              onClick={loginGoogle}
              disabled={loading}
              className="k-glass-button mt-8 flex w-full items-center justify-center gap-3 rounded-2xl px-5 py-4 text-sm disabled:opacity-60"
            >
              <span className="text-base">G</span>
              {loading ? "Conectando..." : "Continuar con Google"}
            </button>

            <div className="mt-7 flex items-center gap-3 text-xs text-white/45">
              <span className="h-px flex-1 bg-white/15" />
              <span>o continúa con</span>
              <span className="h-px flex-1 bg-white/15" />
            </div>

            <div className="mt-5 flex items-center justify-center gap-4">
              <button
                type="button"
                aria-label="Continuar con Facebook"
                onClick={() => loginProvider("facebook")}
                disabled={loading}
                className="k-glass-button flex h-14 w-14 items-center justify-center rounded-full"
              >
                <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
                  <circle cx="12" cy="12" r="12" fill="#1877F2" />
                  <text x="13.4" y="20.2" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontWeight="700" fontSize="21" fill="#fff">f</text>
                </svg>
              </button>
              <button
                type="button"
                aria-label="Continuar con GitHub"
                onClick={() => loginProvider("github")}
                disabled={loading}
                className="k-glass-button flex h-14 w-14 items-center justify-center rounded-full"
              >
                <svg viewBox="0 0 16 16" width="26" height="26" aria-hidden="true" fill="#fff">
                  <path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z" />
                </svg>
              </button>
            </div>
      <p className="mt-5 text-[11px] leading-5 text-white/70">
        Al continuar aceptas los <a href="/terms" className="underline underline-offset-2">Términos</a> y la{" "}
        <a href="/privacy" className="underline underline-offset-2">Política de privacidad</a>.
      </p>

            {error && (
              <p className="mt-6 text-xs leading-5 text-red-300">{error}</p>
            )}

          </div>

        </section>

        <footer className="pb-2 text-center text-[10px] text-white/25">
          © 2026 · Krypton Ecosystem
        </footer>

      </div>

    </main>
  );
}
