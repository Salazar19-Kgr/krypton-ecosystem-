import { createClient } from "@/lib/supabase/server";
import { geminiChain } from "@/lib/krypton/llm";

const NAMES: Record<string, string> = {
  en: "inglés (neutro, internacional)",
  pt: "portugués (neutro, comprensible en Brasil y Portugal)",
  it: "italiano",
  fr: "francés",
};

const sys = (lang: string) =>
  [
    `Eres un traductor de interfaces de software. Traduce cada línea del español al ${NAMES[lang]}.`,
    "Reglas:",
    "- Son textos de botones, títulos, etiquetas y avisos: mantén un tono breve, natural y profesional.",
    "- Conserva sin traducir las marcas y nombres propios: Krypton, Krypton Core, Core, Health, Marusa, Tools, Platform, Sentinel, Code, Nexora, WhatsApp, Google, GitHub, Gemini, Supabase, Cloudflare, Max, Pro.",
    "- Conserva números, emojis, símbolos y signos tal cual. Si la línea está en MAYÚSCULAS, tradúcela en MAYÚSCULAS.",
    "- Si la línea ya está en el idioma de destino, o es un nombre de persona o un código, devuélvela igual.",
    "- No expliques nada y no añadas comillas.",
    "Formato: cada línea que recibes tiene la forma N|texto. Devuelve exactamente una línea por cada una, con el mismo N: N|traducción.",
  ].join("\n");

const json = (b: object, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return json({ ok: false }, 401);

    const b = (await request.json()) as { lang?: string; texts?: unknown };
    const lang = String(b.lang ?? "");
    if (!NAMES[lang]) return json({ ok: false }, 400);
    const texts = Array.isArray(b.texts) ? b.texts.filter((t): t is string => typeof t === "string") : [];
    if (!texts.length || texts.length > 60) return json({ ok: false }, 400);
    const clean = texts.map((t) => t.slice(0, 300));
    if (clean.join("").length > 9000) return json({ ok: false }, 400);

    const input = clean.map((t, i) => i + 1 + "|" + t.replace(/\n/g, " ")).join("\n");
    const out = await geminiChain(sys(lang), [{ role: "user", parts: [{ text: input }] }], 30000, 45000, "low", 4000);

    const map: Record<string, string> = {};
    for (const line of out.split("\n")) {
      const m = line.match(/^\s*(\d+)\s*\|\s*(.*)$/);
      if (!m) continue;
      const src = clean[Number(m[1]) - 1];
      const tr = m[2].trim();
      if (src && tr) map[src] = tr.slice(0, 400);
    }
    return json({ ok: true, map });
  } catch (e) {
    console.error("i18n:", e);
    return json({ ok: false }, 500);
  }
}
