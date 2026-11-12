// [mensajes por minuto, mensajes por día] de cada plan
export const PLAN_LIMITS: Record<string, number[]> = {
  free: [10, 40],
  basic: [15, 300],
  pro: [20, 1000],
  max: [30, 3000],
};
export const PLAN_NAMES: Record<string, string> = { free: "Free", basic: "Básico", pro: "Pro", max: "Max" };

// imágenes por día
export const IMAGE_DAILY: Record<string, number> = { free: 2, basic: 5, pro: 12, max: 25 };
// consultas de Krypton Health por día
export const HEALTH_DAILY: Record<string, number> = { free: 10, basic: 60, pro: 150, max: 400 };

// notas de voz (transcripción): [por minuto, por día] de cada plan
export const VOICE_LIMITS: Record<string, number[]> = {
  free: [4, 10],
  basic: [8, 60],
  pro: [12, 200],
  max: [20, 500],
};

// imágenes: [cantidad, horas] de cada plan. Ventana móvil: pasadas las horas se libera el cupo.
export const IMAGE_WINDOW: Record<string, [number, number]> = {
  free: [2, 12],
  basic: [5, 12],
  pro: [10, 8],
  max: [20, 8],
};
