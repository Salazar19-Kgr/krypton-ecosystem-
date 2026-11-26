// Quién puede usar cada módulo de pago. Cambiar aquí cambia servidor, tarjetas, menú y pantallas a la vez.
export type PaidModule = "marusa" | "code";

const RANK: Record<string, number> = { free: 0, basic: 1, pro: 2, max: 3 };
const PLAN_LABEL: Record<string, string> = { basic: "Básico", pro: "Pro", max: "Max" };

/** Plan mínimo de cada módulo. */
export const MODULE_MIN: Record<PaidModule, "basic" | "pro" | "max"> = { marusa: "basic", code: "max" };

export const MODULE_NAME: Record<PaidModule, string> = { marusa: "Krypton Marusa", code: "Krypton Code" };

export function canUse(plan: string | null | undefined, mod: PaidModule): boolean {
  return (RANK[String(plan ?? "free")] ?? 0) >= RANK[MODULE_MIN[mod]];
}

export function needText(mod: PaidModule): string {
  const min = MODULE_MIN[mod];
  return min === "max" ? "es exclusivo del plan Max" : "está disponible desde el plan " + PLAN_LABEL[min];
}
