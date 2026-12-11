import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { VOICE_LIMITS } from "@/lib/plans";
import { geminiKeys } from "@/lib/krypton/keys";

const MAX_BYTES = 5_000_000;

const PROMPT =
  "Transcribe literalmente este audio en español (puede haber acento venezolano). " +
  "Contexto: es un mensaje dirigido a un asistente llamado Krypton (módulos: Krypton Core, Krypton Health, Krypton Tools, Krypton Platform, Sentinel). " +
  "Si oyes algo parecido a Krypton (criptón, kriptón, cripton), escribe Krypton. " +
  "No cambies palabras por otras que suenen parecido: escribe solo lo que realmente se dice. " +
  "Devuelve SOLO el texto que se dice, con puntuación natural, sin comillas, sin comentarios y sin traducir. " +
  "Si no hay voz clara, devuelve exactamente: [sin voz]";

function b64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x4000) {
    s += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + 0x4000)));
  }
  return btoa(s);
}

type GeminiReply = {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
};

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: "Debes iniciar sesión." }, { status: 401 });
    }

    let plan = "free";
    try {
      const r = await supabase.rpc("my_plan");
      if (typeof r.data === "string") plan = r.data;
    } catch {}
    const [perMin, perDay] = VOICE_LIMITS[plan] ?? VOICE_LIMITS.free;
    try {
      const since = (ms: number) => new Date(Date.now() - ms).toISOString();
      const [m, d] = await Promise.all([
        supabase
          .from("usage_events")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("kind", "voice")
          .gte("created_at", since(60000)),
        supabase
          .from("usage_events")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("kind", "voice")
          .gte("created_at", since(86400000)),
      ]);
      if ((m.count ?? 0) >= perMin) {
        return NextResponse.json(
          { ok: false, error: "Vas muy rápido con las notas de voz. Espera un momento e inténtalo de nuevo." },
          { status: 429 }
        );
      }
      if ((d.count ?? 0) >= perDay) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Llegaste al límite diario de notas de voz de tu plan (" +
              perDay +
              "). Se reinicia en 24 horas, o mejora tu plan en Planes. Mientras tanto puedes escribir.",
          },
          { status: 429 }
        );
      }
    } catch {}
    const track = async () => {
      try {
        await supabase.from("usage_events").insert({ user_id: user.id, kind: "voice" });
      } catch {}
    };

    const form = await request.formData();
    const file = form.get("audio");
    if (!(file instanceof Blob)) {
      return NextResponse.json({ ok: false, error: "No llegó el audio." }, { status: 400 });
    }
    if (file.size < 2000) {
      return NextResponse.json({ ok: false, error: "El audio fue muy corto." }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ ok: false, error: "El audio es muy largo. Máximo 2 minutos." }, { status: 413 });
    }

    const key = geminiKeys()[0];
    if (!key) {
      return NextResponse.json({ ok: false, error: "La transcripción no está configurada." }, { status: 500 });
    }

    const data = b64(new Uint8Array(await file.arrayBuffer()));
    const models = (process.env.TRANSCRIBE_MODELS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!models.length) {
      if (process.env.GEMINI_MODEL) models.push(process.env.GEMINI_MODEL);
      models.push("gemini-3.5-flash-lite", "gemini-3.1-flash-lite");
    }

    for (const m of models) {
      try {
        const res = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(m) + ":generateContent",
          {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": key },
            body: JSON.stringify({
              contents: [
                {
                  role: "user",
                  parts: [{ text: PROMPT }, { inline_data: { mime_type: "audio/wav", data } }],
                },
              ],
              generationConfig: { temperature: 0, maxOutputTokens: 2048 },
            }),
            signal: AbortSignal.timeout(30000),
          }
        );
        if (!res.ok) continue;
        const j = (await res.json()) as GeminiReply;
        const text = (j.candidates?.[0]?.content?.parts ?? [])
          .map((p) => p.text ?? "")
          .join("")
          .trim();
        if (!text) continue;
        await track();
        if (text.toLowerCase().includes("[sin voz]")) {
          return NextResponse.json({ ok: true, text: "" });
        }
        return NextResponse.json({ ok: true, text });
      } catch {
        continue;
      }
    }

    return NextResponse.json(
      { ok: false, error: "No pude transcribir el audio ahora. Inténtalo de nuevo." },
      { status: 502 }
    );
  } catch {
    return NextResponse.json({ ok: false, error: "Error al procesar el audio." }, { status: 500 });
  }
}
