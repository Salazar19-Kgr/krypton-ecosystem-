import Link from "next/link";

const CARDS = [
  { href: "/developer/apps", t: "Apps y accesos", d: "Crea, enciende o apaga el inicio de sesión de tus juegos, apps y páginas." },
  { href: "/developer/usuarios", t: "Usuarios y actividad", d: "Quién se une, cuándo entra y qué producto usa." },
  { href: "/developers", t: "Cómo conectar", d: "Direcciones y pasos de Iniciar sesión con KRYPTON." },
];

export default function DeveloperHome() {
  return (
    <section className="pt-8">
      <p className="krypton-eyebrow">KRYPTON DEVELOPER</p>
      <h1 className="mt-2 text-3xl font-light">Tus productos, una sola cuenta.</h1>
      <div className="mt-6 space-y-4">
        {CARDS.map((c) => (
          <Link key={c.href} href={c.href} className="k-glass-card block rounded-3xl p-6">
            <span className="block text-lg">{c.t}</span>
            <span className="mt-2 block text-sm leading-6 text-white/70">{c.d}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
