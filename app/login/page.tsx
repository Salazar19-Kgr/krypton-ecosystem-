"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "../../lib/supabase/client";

type Provider = "google" | "facebook" | "github" | "azure";
type Mode = "in" | "up";
type Step = "method" | "email";

const INPUT =
  "w-full rounded-2xl border border-white/15 bg-white/5 px-4 py-3.5 text-sm text-white placeholder-white/40 outline-none";

const NAMES: Record<Provider, string> = { google: "Google", facebook: "Facebook", azure: "Microsoft", github: "GitHub" };

function Icon({ p, size = 24 }: { p: Provider; size?: number }) {
  if (p === "google")
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
        <path fill="#4285F4" d="M23 12.3c0-.8-.1-1.5-.2-2.2H12v4.3h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-5 3.4-8.5Z" />
        <path fill="#34A853" d="M12 23.5c3.1 0 5.7-1 7.6-2.8l-3.7-2.9c-1 .7-2.3 1.1-3.9 1.1-3 0-5.5-2-6.4-4.7H1.8v3C3.7 21 7.5 23.5 12 23.5Z" />
        <path fill="#FBBC05" d="M5.6 14.2a6.9 6.9 0 0 1 0-4.4v-3H1.8a11.5 11.5 0 0 0 0 10.4l3.8-3Z" />
        <path fill="#EA4335" d="M12 5.4c1.7 0 3.2.6 4.4 1.7l3.3-3.3A11.4 11.4 0 0 0 12 .5C7.5.5 3.7 3 1.8 6.8l3.8 3C6.5 7.4 9 5.4 12 5.4Z" />
      </svg>
    );
  if (p === "facebook")
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
        <circle cx="12" cy="12" r="12" fill="#1877F2" />
        <path d="M13.4 21v-7.4h2.5l.4-3h-2.9V8.8c0-.9.3-1.4 1.5-1.4h1.5V4.8c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.1H7.9v3h2.6V21h2.9Z" fill="#fff" />
      </svg>
    );
  if (p === "azure")
    return (
      <svg viewBox="0 0 23 23" width={size} height={size} aria-hidden="true">
        <rect x="1" y="1" width="10" height="10" fill="#f25022" />
        <rect x="12" y="1" width="10" height="10" fill="#7fba00" />
        <rect x="1" y="12" width="10" height="10" fill="#00a4ef" />
        <rect x="12" y="12" width="10" height="10" fill="#ffb900" />
      </svg>
    );
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" fill="#fff">
      <path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z" />
    </svg>
  );
}

export default function LoginPage() {
  const [mode, setMode] = useState<Mode>("in");
  const [step, setStep] = useState<Step>("method");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const up = mode === "up";

  useEffect(() => {
    const reset = () => {
      if (!document.hidden) setLoading(false);
    };
    window.addEventListener("pageshow", reset);
    document.addEventListener("visibilitychange", reset);
    const a = new URLSearchParams(location.search).get("aviso");
    if (a === "sin_cuenta") {
      setMode("up");
      setError("No tienes una cuenta registrada. Crea una para entrar al ecosistema.");
    } else if (a === "login") {
      setError("Inicia sesión o crea una cuenta para entrar al ecosistema.");
    }
    return () => {
      window.removeEventListener("pageshow", reset);
      document.removeEventListener("visibilitychange", reset);
    };
  }, []);

  function client() {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      throw new Error("Faltan las claves de Supabase en este despliegue");
    }
    return createClient();
  }

  function go(m: Mode) {
    setMode(m);
    setStep("method");
    setError("");
    setInfo("");
  }

  async function loginProvider(provider: Provider) {
    setLoading(true);
    setError("");
    setInfo("");
    try {
      const { error: e } = await client().auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${location.origin}/auth/callback?mode=${mode}`,
          ...(provider === "azure" ? { scopes: "email" } : {}),
        },
      });
      if (e) throw e;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
      setLoading(false);
    }
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    setError("");
    setInfo("");
    const mail = email.trim();
    if (!mail || !password) return setError("Escribe tu correo y tu contraseña.");
    if (up && password.length < 8) return setError("La contraseña debe tener al menos 8 caracteres.");
    setLoading(true);
    try {
      const supabase = client();
      if (up) {
        const { data, error: e } = await supabase.auth.signUp({
          email: mail,
          password,
          options: { emailRedirectTo: `${location.origin}/auth/callback` },
        });
        if (e) throw e;
        if (data.session) {
          location.href = "/bienvenida";
          return;
        }
        if (data.user && (data.user.identities?.length ?? 0) === 0) {
          throw new Error("Este correo ya está registrado. Inicia sesión.");
        }
        setInfo("Te enviamos un correo para confirmar tu cuenta. Confírmalo y continúa.");
        setLoading(false);
      } else {
        const { data, error: e } = await supabase.auth.signInWithPassword({ email: mail, password });
        if (e) throw e;
        const done = (data.user?.user_metadata as { onboarded?: boolean } | undefined)?.onboarded;
        location.href = done ? "/dashboard" : "/bienvenida";
      }
    } catch (e) {
      const m = e instanceof Error ? e.message : "Error desconocido";
      setError(/invalid login/i.test(m) ? "Correo o contraseña incorrectos. Si aún no tienes cuenta, crea una." : /not confirmed/i.test(m) ? "Primero confirma tu correo." : m);
      setLoading(false);
    }
  }

  const providers: Provider[] = ["google", "facebook", "azure", "github"];
  const form = (
    <form onSubmit={submit} className="mt-5 space-y-3 text-left">
      <input className={INPUT} placeholder="Correo electrónico" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input
        className={INPUT}
        placeholder={up ? "Contraseña (mínimo 8 caracteres)" : "Contraseña"}
        type="password"
        autoComplete={up ? "new-password" : "current-password"}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <button type="submit" disabled={loading} className="mt-1 w-full rounded-full bg-white px-5 py-4 text-sm font-medium text-black disabled:opacity-60">
        {loading ? "Un momento..." : up ? "Continuar" : "Iniciar sesión"}
      </button>
    </form>
  );

  return (
    <main className="krypton-ocean krypton-liquid min-h-screen px-5 py-5 text-white">
      <div className="mx-auto flex min-h-[calc(100vh-40px)] max-w-5xl flex-col">
        <header className="flex items-center justify-between">
          <Link href="/" className="krypton-brand-capsule k-glass">
            <span className="krypton-brand-dot" />
            <span>Krypton Ecosystem</span>
          </Link>
          <Link href="/" className="k-glass-button rounded-full px-4 py-2 text-xs">
            Volver
          </Link>
        </header>

        <section className="flex flex-1 items-center justify-center py-10">
          <div className="k-glass-panel w-full max-w-md rounded-[2rem] p-7 text-center sm:p-9">
            <p className="krypton-eyebrow">KRYPTON ECOSYSTEM</p>
            <h1 className="mt-5 text-3xl font-light">{up ? "Crea tu cuenta." : "Entra a tu ecosistema."}</h1>
            <p className="mt-4 text-sm leading-6 text-white/45">
              {up ? "Elige cómo quieres registrarte." : "Accede para conservar tus conversaciones y continuar tu experiencia con Krypton."}
            </p>

            {up && step === "email" ? (
              <>
                <button type="button" onClick={() => setStep("method")} className="mt-6 text-xs text-white/60 underline underline-offset-2">
                  ← Elegir otra forma
                </button>
                {form}
              </>
            ) : up ? (
              <div className="mt-7 space-y-3">
                <p className="text-xs uppercase tracking-[0.2em] text-white/50">Crear cuenta con</p>
                {providers.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => loginProvider(p)}
                    disabled={loading}
                    className="k-glass-button flex w-full items-center justify-center gap-3 rounded-2xl px-5 py-3.5 text-sm disabled:opacity-60"
                  >
                    <Icon p={p} size={22} />
                    {NAMES[p]}
                  </button>
                ))}
                <div className="flex items-center gap-3 pt-1 text-xs text-white/45">
                  <span className="h-px flex-1 bg-white/15" />
                  <span>o</span>
                  <span className="h-px flex-1 bg-white/15" />
                </div>
                <button type="button" onClick={() => setStep("email")} className="w-full rounded-full border border-white/25 px-5 py-3.5 text-sm hover:border-white/50">
                  Usar mi correo
                </button>
              </div>
            ) : (
              <>
                <div className="mt-7 flex items-center justify-center gap-4">
                  {providers.map((p) => (
                    <button
                      key={p}
                      type="button"
                      aria-label={NAMES[p]}
                      onClick={() => loginProvider(p)}
                      disabled={loading}
                      className="k-glass-button flex h-14 w-14 items-center justify-center rounded-full disabled:opacity-60"
                    >
                      <Icon p={p} size={p === "github" ? 26 : 24} />
                    </button>
                  ))}
                </div>
                <div className="mt-6 flex items-center gap-3 text-xs text-white/45">
                  <span className="h-px flex-1 bg-white/15" />
                  <span>o con tu correo</span>
                  <span className="h-px flex-1 bg-white/15" />
                </div>
                {form}
              </>
            )}

            {info && <p className="mt-5 text-xs leading-5 text-emerald-300">{info}</p>}
            {error && <p className="mt-5 text-xs leading-5 text-red-300">{error}</p>}

            <p className="mt-7 text-sm text-white/60">
              {up ? "¿Ya tienes cuenta? " : "¿Aún no tienes cuenta? "}
              <button type="button" onClick={() => go(up ? "in" : "up")} className="text-white underline underline-offset-2">
                {up ? "Inicia sesión" : "Crea una"}
              </button>
            </p>

            <p className="mt-5 text-[11px] leading-5 text-white/70">
              Al continuar aceptas los <a href="/terms" className="underline underline-offset-2">Términos</a> y la{" "}
              <a href="/privacy" className="underline underline-offset-2">Política de privacidad</a>.
            </p>
          </div>
        </section>

        <footer className="pb-2 text-center text-[10px] text-white/25">© 2026 · Krypton Ecosystem</footer>
      </div>
    </main>
  );
}
