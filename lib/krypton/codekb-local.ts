import { CODE_KB, type SeedEntry } from "./codekb-seed";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const SHORT = new Set(["git", "npm", "css", "sql", "api", "pip", "jwt", "rls", "cli", "ui", "ux", "seo", "cta"]);
const STOP = new Set(["para", "como", "esto", "esta", "pero", "quiero", "necesito", "puedes", "dame", "hazme", "crea", "hacer", "tiene", "donde", "cuando", "sobre", "desde", "hasta", "algo", "cosa"]);

export function localCodeKb(message: string, max: number): SeedEntry[] {
  if (max <= 0) return [];
  const words = Array.from(
    new Set(
      norm(message)
        .split(/[^a-z0-9_.+#-]+/)
        .filter((w) => (w.length >= 4 || SHORT.has(w)) && !STOP.has(w))
    )
  );
  if (!words.length) return [];
  return CODE_KB.map((e) => {
    const head = norm(e.title + " " + e.tags);
    const body = norm(e.content);
    let s = 0;
    for (const w of words) {
      if (head.includes(w)) s += 3;
      else if (body.includes(w)) s += 1;
    }
    return { e, s };
  })
    .filter((x) => x.s >= 4)
    .sort((a, b) => b.s - a.s)
    .slice(0, max)
    .map((x) => x.e);
}
