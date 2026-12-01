/* eslint-disable @typescript-eslint/no-explicit-any */
import { countryByCode } from "@/lib/i18n/regions";

/**
 * REGLA DE ORO DE KRYPTON HEALTH: los medicamentos dependen del país.
 * - Con biblioteca del país cargada: solo se usan los nombres y presentaciones de ESA biblioteca.
 * - Sin biblioteca del país (o sin país elegido): solo nombre genérico (principio activo), nunca marcas
 *   ni disponibilidad de otro país. Las fichas universales (country = ZZ) no llevan marcas.
 */
function goldenRule(name: string | undefined, ready: number): string {
  if (!name) {
    return (
      "\n\n[REGLA DE ORO DE PAÍS] La persona no ha elegido su país. Nombra los medicamentos SOLO por su principio activo (nombre genérico) y no menciones marcas comerciales. " +
      "Si la marca o la disponibilidad importan, pídele en una frase que elija su país en los ajustes de Krypton."
    );
  }
  if (ready > 0) {
    return (
      `\n\n[REGLA DE ORO DE PAÍS] La persona está en ${name}. Usa SOLO los nombres, marcas y presentaciones de la biblioteca de ${name} que aparece abajo. ` +
      `Nunca uses marcas, nombres locales ni disponibilidad de otro país (ni de Venezuela, salvo que ${name} sea Venezuela). ` +
      `Si un medicamento no aparece en la biblioteca de ${name}, nómbralo por su principio activo y recomienda confirmar con un farmacéutico local si existe y en qué presentación.`
    );
  }
  return (
    `\n\n[REGLA DE ORO DE PAÍS] La persona está en ${name}, y la guía de medicamentos de ${name} aún se está cargando en Krypton. ` +
    `Nombra los medicamentos SOLO por su principio activo (nombre genérico). PROHIBIDO mencionar marcas comerciales, nombres locales o disponibilidad de otro país, incluido Venezuela. ` +
    `Di en una frase corta que la guía de ${name} aún no está completa y que confirme la disponibilidad con un farmacéutico local.`
  );
}

export async function healthKbContext(supabase: any, text: string, countryCode?: string): Promise<string> {
  const code = (countryCode ?? "").toUpperCase();
  const country = countryByCode(code);
  let ready = 0;
  try {
    if (country) {
      const r = await supabase.rpc("kb_health_ready", { c: country.code });
      if (!r.error && typeof r.data === "number") ready = r.data;
    }
  } catch {
    ready = 0;
  }
  const rule = goldenRule(country?.name, ready);

  try {
    const q = text.replace(/\s+/g, " ").trim().slice(0, 300);
    if (q.length < 6) return rule + "\n";
    const { data, error } = await supabase.rpc("kb_health_search", { q, lim: 4, c: country ? country.code : "XX" });
    if (error || !Array.isArray(data) || data.length === 0) return rule + "\n";
    const rows = (data as { title: string; content: string }[]).map(
      (r) => "### " + r.title + "\n" + String(r.content).slice(0, 900)
    );
    return (
      rule +
      `\n\n[BIBLIOTECA MÉDICA DE KRYPTON HEALTH${country && ready > 0 ? ` (medicamentos de ${country.name})` : ""}: material del equipo relacionado con la consulta. Úsalo como apoyo para elegir medicamentos y precauciones, respetando la regla de oro de país. No copies el texto ni menciones esta biblioteca; si no aplica al caso, ignórala. Estos documentos no incluyen dosis.]\n` +
      rows.join("\n\n") +
      "\n[FIN DE LA BIBLIOTECA]\n"
    );
  } catch {
    return rule + "\n";
  }
}
