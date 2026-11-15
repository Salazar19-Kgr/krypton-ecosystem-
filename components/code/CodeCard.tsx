import Link from "next/link";

const CHIPS = ["Proyectos", "Depurar", "Explicaciones", "Archivos y capturas"];

export default function CodeCard() {
  return (
    <Link href="/code" className="k-glass-card block rounded-3xl p-6">
      <div className="flex items-center justify-between">
        <p className="krypton-eyebrow">KRYPTON CODE</p>
        <span className="kbadge kb-dev rounded-full px-3 py-1 text-[10px] tracking-wide">Developer</span>
      </div>
      <h3 className="mt-4 text-lg font-medium">Tu desarrollador digital</h3>
      <p className="mt-2 text-sm leading-6 text-white/75">
        Crea proyectos, escribe código completo, depúralo y entiende cada paso.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {CHIPS.map((c) => (
          <span key={c} className="rounded-full border border-white/15 px-3 py-1 text-xs text-white/75">
            {c}
          </span>
        ))}
      </div>
      <p className="mt-5 text-sm">Abrir →</p>
    </Link>
  );
}
