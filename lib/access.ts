// Quién puede usar cada módulo de pago. Cambiar aquí cambia servidor, tarjetas, menú y pantallas a la vez.
export type PaidModule = "marusa" | "code";

const RANK: Record<string, number> = { free: 0, basic: 1, pro: 2, max: 3 };

/** Plan mínimo de cada módulo. */
export const MODULE_MIN: Record<PaidModule, "basic" | "pro" | "max"> = { marusa: "basic", code: "max" };

export const MODULE_NAME: Record<PaidModule, string> = { marusa: "Krypton Marusa", code: "Krypton Code" };

/** Textos del aviso de plan. */
export const MODULE_COPY: Record<PaidModule, { offer: string; pitch: string }> = {
  marusa: {
    offer: "está disponible al suscribirte a un plan de pago.",
    pitch: "Elige el que mejor se adapte a ti y empieza a estudiar con tu profesor virtual.",
  },
  code: {
    offer: "está disponible al suscribirte al plan Max.",
    pitch: "Obtén acceso anticipado y empieza a construir con tu desarrollador digital.",
  },
};

export function canUse(plan: string | null | undefined, mod: PaidModule): boolean {
  return (RANK[String(plan ?? "free")] ?? 0) >= RANK[MODULE_MIN[mod]];
}
