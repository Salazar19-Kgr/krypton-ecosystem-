import { geminiKeys } from "./keys";
import { UA, type GeminiContent } from "./llm";

const DEFAULT_MODELS = ["gemini-3.6-flash", "gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
const cooldown = new Map<string, number>();
// Si un modelo no entrega su primer texto a tiempo, se pasa al siguiente (el tiempo depende del razonamiento pedido)
const FIRST_MS: Record<string, number> = { minimal: 8000, low: 12000, medium: 25000, high: 45000 };

function models(): string[] {
  const env = (process.env.GEMINI_MODELS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return env.length ? env : DEFAULT_MODELS;
}

async function open(key: string, model: string, system: string, contents: GeminiContent[], think: string, maxOut: number, signal: AbortSignal) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`;
  const send = (withThink: boolean) =>
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key, ...UA },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        ...(withThink ? { generationConfig: { maxOutputTokens: maxOut, thinkingConfig: { thinkingLevel: think } } } : {}),
      }),
      signal,
    });
  let res = await send(true);
  if (res.status === 400) res = await send(false);
  return res;
}

/** Llama a Gemini en streaming. Va entregando cada trozo de texto con onText y devuelve el texto completo. */
export async function geminiStream(
  system: string,
  contents: GeminiContent[],
  onText: (t: string) => void,
  think = "medium",
  maxOut = 24000,
  priority: string[] = []
): Promise<string> {
  // Las claves exclusivas del módulo van primero; las compartidas quedan de respaldo
  const keys = [...priority, ...geminiKeys().filter((k) => !priority.includes(k))];
  if (!keys.length) throw new Error("sin clave");
  const all = models();
  const ready = all.filter((m) => (cooldown.get(m) ?? 0) <= Date.now());
  const order = ready.length ? ready : all;
  const started = Date.now();
  const errors: string[] = [];
  // Empieza por una clave al azar para repartir la carga entre todas y no gastar siempre la primera
  let turn = Math.floor(Math.random() * (priority.length || keys.length));
  let emitted = false;

  for (const model of order) {
    if (errors.length && Date.now() - started > 40000) break;
    let lastStatus = 0;
    for (let k = 0; k < Math.min(3, keys.length); k++) {
      const key = keys[turn++ % keys.length];
      let timedOut = false;
      const ctl = new AbortController();
      const first = setTimeout(() => {
        timedOut = true;
        ctl.abort();
      }, FIRST_MS[think] ?? 25000);
      const total = setTimeout(() => ctl.abort(), 170000);
      try {
        const res = await open(key, model, system, contents, think, maxOut, ctl.signal);
        if (!res.ok || !res.body) {
          lastStatus = res.status;
          errors.push(`${model}: ${res.status} ${(await res.text()).slice(0, 100)}`);
          if (res.status === 429 || res.status === 503) continue;
          break;
        }
        let full = "";
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let nl: number;
          while ((nl = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, nl).trim();
            buf = buf.slice(nl + 1);
            if (!line.startsWith("data:")) continue;
            let data: { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
            try {
              data = JSON.parse(line.slice(5).trim());
            } catch {
              continue;
            }
            for (const p of data.candidates?.[0]?.content?.parts ?? []) {
              if (p.text && !p.thought) {
                full += p.text;
                emitted = true;
                clearTimeout(first);
                onText(p.text);
              }
            }
          }
        }
        if (full.trim()) return full;
        errors.push(`${model}: respuesta vacía`);
      } catch (e) {
        if (emitted) throw e;
        errors.push(`${model}: ${timedOut ? "sin respuesta a tiempo" : e instanceof Error ? e.message : String(e)}`);
        if (timedOut) {
          lastStatus = 503;
          break;
        }
      } finally {
        clearTimeout(first);
        clearTimeout(total);
      }
    }
    cooldown.set(model, Date.now() + (lastStatus === 429 ? 120000 : 30000));
  }
  throw new Error(errors.join(" | ") || "sin respuesta");
}
