/**
 * Lee las claves de uno o varios nombres de variable (cada valor puede traer varias separadas por coma).
 * Devuelve la lista empezando por una al azar para repartir las peticiones entre todas.
 */
export function keyPool(...names: string[]): string[] {
  const env = process.env as Record<string, string | undefined>;
  const keys: string[] = [];
  for (const name of names) {
    for (const part of (env[name] ?? "").split(",")) {
      const key = part.trim();
      if (key && !keys.includes(key)) keys.push(key);
    }
  }
  const start = keys.length > 1 ? Math.floor(Math.random() * keys.length) : 0;
  return [...keys.slice(start), ...keys.slice(0, start)];
}

// Acepta los nombres tal como se guardaron en Cloudflare (incluidas las variantes con errores de escritura)
// Claves compartidas (Core, Marusa, Tools y respaldo de todo). También acepta GEMINI_API_KEY_1 a _12 y la de módulos.
const SHARED_GEMINI = [
  "GEMINI_API_KEY", "gemini_api",
  ...Array.from({ length: 12 }, (_, i) => `GEMINI_API_KEY_${i + 1}`),
  "GEMINI_API_MODULOS", "GEMINI_API_MODULES",
];
// Claves exclusivas de Krypton Health (acepta las variantes con errores de escritura)
const HEALTH_GEMINI = [
  "API_KRYPTON_HEALT", "API_KRYPTON_HEALT_1", "API_KRYPTON_HEALT_2", "API_KRYPTON_HEALTH", "API_KRYPTON_HEALTH_1", "API_KRYPTON_HEALTH_2",
  "GEMINI_KEY_KRYTON-HEALT", "GEMINI_KEY_KRYTON_HEALT", "GEMINI_KEY_KRYTON-HEALTH", "GEMINI_KEY_KRYTON_HEALTH",
];
// Claves exclusivas de Krypton Code
const CODE_GEMINI = [
  "API_KRIPTON_CODE", "API_KRIPTON_CODE_1", "API_KRIPTON_CODE_2", "API_KRIPTON_CODE_3",
  "API_KRYPTON_CODE", "API_KRYPTON_CODE_1", "API_KRYPTON_CODE_2", "API_KRYPTON_CODE_3",
];
export const geminiKeys = () => keyPool(...SHARED_GEMINI);
export const healthKeys = () => keyPool(...HEALTH_GEMINI);
export const codeKeys = () => keyPool(...CODE_GEMINI);
export const geminiKey = () => geminiKeys()[0] ?? "";
export const deepseekKeys = () =>
  keyPool("DEEPSEEK_API_KEY", "DEESEEK_API_KEY", "DEESEEK_IMAGENES_API_KEY", "DEEPSEEK_IMAGENES_API_KEY");
export const perplexityKeys = () => keyPool("PERPLEXITY_API_KEY", "PERPLEXITY_API_KEY_2");
