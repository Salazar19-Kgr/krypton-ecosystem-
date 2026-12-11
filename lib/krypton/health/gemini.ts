import { geminiKeys, healthKeys } from "@/lib/krypton/keys";
import type { ChatMsg } from "@/lib/krypton/llm";

const DEFAULT_MODELS = "gemini-3.6-flash,gemini-3.5-flash,gemini-3.5-flash-lite,gemini-3.1-flash-lite";

const DEFAULT_VERIFY_MODELS = "gemini-3.5-flash-lite,gemini-3.1-flash-lite";

type Opts = {
  models?: string;
  maxModels?: number;
  timeoutMs?: number;
  maxOutputTokens?: number;
  temperature?: number;
  json?: boolean;
};

async function healthOnce(
  args: { system: string; messages: ChatMsg[] },
  opts: Opts = {}
): Promise<{ text: string }> {
  // Primero las claves exclusivas de Health; si no hay, usa las compartidas
  const keys = healthKeys().length ? healthKeys() : geminiKeys();
  if (!keys.length) throw new Error("Falta la clave de Krypton Health (API_KRYPTON_HEALT)");
  const models = (opts.models || process.env.HEALTH_GEMINI_MODELS || DEFAULT_MODELS)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, opts.maxModels ?? 3);
  const contents = args.messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));
  const cats = [
    "HARM_CATEGORY_HARASSMENT",
    "HARM_CATEGORY_HATE_SPEECH",
    "HARM_CATEGORY_SEXUALLY_EXPLICIT",
    "HARM_CATEGORY_DANGEROUS_CONTENT",
  ];
  let last = "";
  for (const model of models) {
    for (const key of keys) {
      try {
        const res = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent",
          {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": key },
            signal: AbortSignal.timeout(opts.timeoutMs ?? 40000),
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: args.system }] },
              contents,
              generationConfig: {
              temperature: opts.temperature ?? 0.7,
              maxOutputTokens: opts.maxOutputTokens ?? 4096,
              ...(opts.json ? { responseMimeType: "application/json" } : {}),
            },
              safetySettings: cats.map((category) => ({ category, threshold: "BLOCK_ONLY_HIGH" })),
            }),
          }
        );
        if (!res.ok) {
          last = model + " " + res.status;
          continue;
        }
        const j = await res.json();
        const parts: { text?: string }[] = j?.candidates?.[0]?.content?.parts ?? [];
        const text = parts.map((p) => p.text ?? "").join("").trim();
        if (text) return { text };
        last = model + " vacio";
      } catch (e) {
        last = String(e);
      }
    }
  }
  throw new Error("Gemini Health fallo: " + last);
}

export async function healthGenerate(args: {
  system: string;
  messages: ChatMsg[];
}): Promise<{ text: string }> {
  try {
    return await healthOnce(args);
  } catch {
    await new Promise((r) => setTimeout(r, 1500));
    return await healthOnce(args);
  }
}

export async function healthVerifyGenerate(args: {
  system: string;
  messages: ChatMsg[];
}): Promise<{ text: string }> {
  const lite = process.env.HEALTH_VERIFY_MODELS || DEFAULT_VERIFY_MODELS;
  const opts: Opts = {
    models: lite + "," + (process.env.HEALTH_GEMINI_MODELS || DEFAULT_MODELS),
    maxModels: 4,
    timeoutMs: 12000,
    maxOutputTokens: 400,
    temperature: 0,
    json: true,
  };
  try {
    return await healthOnce(args, opts);
  } catch {
    await new Promise((r) => setTimeout(r, 800));
    return await healthOnce(args, opts);
  }
}
