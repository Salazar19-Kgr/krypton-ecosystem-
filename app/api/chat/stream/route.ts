import { PLAN_LIMITS } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";
import { coreContext } from "@/lib/krypton/codemode";
import { kbContext, kbRules } from "@/lib/krypton/kb";
import { prepareKrypton, withSources } from "@/lib/krypton/brain";
import { regionPrompt, userLang } from "@/lib/i18n/regions";
import { imageIntent, imageFollowUp, createImageLimited } from "@/lib/krypton/imagegen";
import { careerPrompt } from "@/lib/krypton/careers";
import { drawRules } from "@/lib/krypton/draw";
import { geminiStream } from "@/lib/krypton/geminiStream";
import { generate, type ChatMsg, type GeminiContent } from "@/lib/krypton/llm";
import { generateSmart } from "@/lib/krypton/math";
import { analyzeImages, type ImagePart } from "@/lib/krypton/vision";
import { prepareVision } from "@/lib/krypton/visionplus";
import { voicePrompt } from "@/lib/krypton/voice";
import type { Source } from "@/lib/krypton/tools";

const MAX_MESSAGE = 12000;
const MAX_HISTORY = 20;
const MAX_IMAGES = 20;
const MAX_TOTAL_B64 = 18_000_000;
const MAX_IMAGE_B64 = 14_000_000;

type Body = {
  message?: string;
  conversationId?: string | null;
  history?: { role: "user" | "model"; content: string }[];
  images?: ImagePart[];
  career?: string;
  voz?: unknown;
};
type Row = { role: string; content: string };

const toChat = (rows: Row[]): ChatMsg[] =>
  rows.map((m) => ({
    role: m.role === "model" ? "assistant" : "user",
    content: String(m.content).slice(0, MAX_MESSAGE),
  }));

const reason = (e: unknown) =>
  (e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e)).slice(0, 200);

const json = (body: object, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return json({ ok: false, error: "Debes iniciar sesión." }, 401);

    const body = (await request.json()) as Body;

    // Plan, límites e historial se piden a la vez (antes eran 4 esperas seguidas antes de empezar a responder)
    const histP: Promise<ChatMsg[]> = body.conversationId
      ? Promise.resolve(
          supabase
            .from("messages")
            .select("role,content")
            .eq("conversation_id", body.conversationId)
            .order("created_at", { ascending: false })
            .limit(MAX_HISTORY)
        )
          .then(({ data, error }) => {
            if (error) throw error;
            return toChat(((data ?? []) as Row[]).reverse());
          })
          .catch(() => [] as ChatMsg[])
      : Promise.resolve([] as ChatMsg[]);
    const since = (ms: number) => new Date(Date.now() - ms).toISOString();
    const [planR, m, d] = await Promise.all([
      Promise.resolve(supabase.rpc("my_plan")).then((r) => r, () => null),
      Promise.resolve(
        supabase.from("messages").select("role", { count: "exact", head: true }).eq("user_id", user.id).eq("role", "user").gte("created_at", since(60000))
      ).then((r) => r, () => null),
      Promise.resolve(
        supabase.from("messages").select("role", { count: "exact", head: true }).eq("user_id", user.id).eq("role", "user").gte("created_at", since(86400000))
      ).then((r) => r, () => null),
    ]);
    let plan = "free";
    if (typeof planR?.data === "string") plan = planR.data;
    const [perMin, perDay] = PLAN_LIMITS[plan] ?? PLAN_LIMITS.free;
    if ((m?.count ?? 0) >= perMin) {
      return json({ ok: false, error: "Vas muy rápido: tu plan permite " + perMin + " mensajes por minuto. Espera un momento y vuelve a escribir." }, 429);
    }
    if ((d?.count ?? 0) >= perDay) {
      return json({ ok: false, error: "Llegaste al límite diario de tu plan (" + perDay + " mensajes). Se reinicia en 24 horas, o mejora tu plan en el menú → Planes." }, 429);
    }

    const message = (body.message ?? "").trim();
    const extra = (): string => drawRules(message) + careerPrompt(typeof body.career === "string" ? body.career : null);
    // Razonamiento más profundo en tareas de carrera y en dibujos técnicos
    const deep = (typeof body.career === "string" && body.career.trim() !== "") || drawRules(message) !== "";
    const images = (Array.isArray(body.images) ? body.images : [])
      .filter(
        (i) =>
          typeof i?.mimeType === "string" &&
          (i.mimeType.startsWith("image/") || i.mimeType === "application/pdf" || i.mimeType === "text/plain") &&
          typeof i?.data === "string" &&
          i.data.length < MAX_IMAGE_B64
      )
      .slice(0, MAX_IMAGES);
    if (images.reduce((n, i) => n + i.data.length, 0) > MAX_TOTAL_B64) {
      return json({ ok: false, error: "Las imágenes pesan demasiado juntas. Envía menos o más livianas." }, 400);
    }
    if (!message && !images.length) return json({ ok: false, error: "Escribe un mensaje o adjunta una imagen." }, 400);
    if (message.length > MAX_MESSAGE) return json({ ok: false, error: "El mensaje es demasiado largo." }, 400);

    let conversationId = body.conversationId ?? null;
    let history: ChatMsg[] = await histP;
    if (!history.length && Array.isArray(body.history)) {
      history = toChat(
        body.history
          .filter((m) => (m?.role === "user" || m?.role === "model") && typeof m?.content === "string")
          .slice(-MAX_HISTORY)
      );
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (o: object) => {
          try {
            controller.enqueue(encoder.encode(JSON.stringify(o) + "\n"));
          } catch {
            /* el usuario cerró la pantalla */
          }
        };
        try {
          const t0 = Date.now();
          const lap: Record<string, number> = {};
          send({ t: "s", v: images.length ? "Analizando la imagen" : "Pensando" });

          // Genera en streaming; si falla antes de dar texto, usa la vía de respaldo
          const out = async (system: string, contents: GeminiContent[], fallback: () => Promise<string>): Promise<string> => {
            send({ t: "s", v: "Redactando la respuesta" });
            let acc = "";
            let cut = false;
            try {
              await geminiStream(
                system,
                contents,
                (chunk) => {
                  if (!acc) lap.first = Date.now() - t0;
                  acc += chunk;
                  send({ t: "d", v: chunk });
                },
                deep ? "medium" : "low",
                deep ? 16000 : 8192
              );
            } catch (e) {
              console.error("Core stream:", reason(e));
              if (acc) {
                cut = true;
              } else {
                send({ t: "s", v: "Probando otra vía" });
                acc = await fallback();
                send({ t: "d", v: acc });
              }
            }
            if (cut) {
              const note = "\n\n_La respuesta se interrumpió. Escribe «continúa» para seguir._";
              acc += note;
              send({ t: "d", v: note });
            }
            return acc.trim();
          };

          let full = "";
          let sources: Source[] = [];

          if (images.length) {
            const v = await prepareVision(message, history, images, (st) => send({ t: "s", v: st }));
            lap.prep = Date.now() - t0;
            if (v.direct !== undefined) {
              full = v.direct.trim();
              send({ t: "d", v: full });
            } else {
              full = await out(v.system + regionPrompt(user.user_metadata as Record<string, unknown>) + extra() + voicePrompt(body.voz), v.contents, async () => (await analyzeImages(message, history, images)).text);
            }
          } else if (imageIntent(message) || imageFollowUp(message, history)) {
            send({ t: "s", v: "Creando tu imagen" });
            full = (await createImageLimited(supabase, user.id, imageFollowUp(message, history) ?? message)).text.trim();
            send({ t: "d", v: full });
          } else {
            const ctxP = Promise.all([kbRules(supabase), kbContext(supabase, message)]).then(([rules, kb]) => {
              lap.kb = Date.now() - t0;
              if (kb.trim()) send({ t: "s", v: "Consultando la biblioteca de Krypton" });
              return rules + kb + coreContext(message, history);
            });
            ctxP.catch(() => {});
            const prep = await prepareKrypton(message, ctxP, (st) => send({ t: "s", v: st }), userLang(user.user_metadata as Record<string, unknown>));
            prep.system += regionPrompt(user.user_metadata as Record<string, unknown>) + extra() + voicePrompt(body.voz);
            lap.prep = Date.now() - t0;
            sources = prep.sources;
            const msgs: ChatMsg[] = [...history, { role: "user", content: message }];
            if (prep.plan.intent === "mathematics") {
              send({ t: "s", v: "Resolviendo y verificando el resultado" });
              full = (await generateSmart("mathematics", { system: prep.system, messages: msgs })).text.trim();
              send({ t: "d", v: full });
            } else {
              full = await out(
                prep.system,
                msgs.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
                async () => (await generate({ system: prep.system, messages: msgs })).text
              );
            }
          }
          if (!full) throw new Error("respuesta vacía");

          const withSrc = withSources(full, sources);
          if (withSrc.length > full.length) send({ t: "d", v: withSrc.slice(full.length) });
          full = withSrc;

          let title: string | null = null;
          const saveErrors: string[] = [];
          try {
            if (!conversationId) {
              title = (message || "Análisis de imagen").slice(0, 60);
              const { data, error } = await supabase.from("conversations").insert({ user_id: user.id, title }).select("id").single();
              if (error) throw error;
              conversationId = (data as { id: string }).id;
            }
          } catch (e) {
            saveErrors.push(`conversación: ${reason(e)}`);
          }
          if (conversationId) {
            const now = Date.now();
            const rows = [
              { conversation_id: conversationId, user_id: user.id, role: "user", content: message || "[Imagen adjunta]", has_image: images.length > 0, created_at: new Date(now).toISOString() },
              { conversation_id: conversationId, user_id: user.id, role: "model", content: full, has_image: false, created_at: new Date(now + 1).toISOString() },
            ];
            const [ins, upd] = await Promise.all([
              supabase.from("messages").insert(rows),
              supabase.from("conversations").update({ updated_at: new Date(now + 2).toISOString() }).eq("id", conversationId),
            ]);
            if (ins.error) saveErrors.push(`mensaje: ${reason(ins.error)}`);
            if (upd.error) saveErrors.push(`actualizar: ${reason(upd.error)}`);
          }
          send({ t: "done", conversationId, title, saved: saveErrors.length === 0, saveError: saveErrors[0], ms: { ...lap, total: Date.now() - t0 } });
        } catch (e) {
          console.error("Krypton Core stream error:", e);
          send({ t: "error", error: "Krypton está con mucha demanda en este momento. Intenta de nuevo en unos segundos." });
        } finally {
          try {
            controller.close();
          } catch {
            /* ya cerrado */
          }
        }
      },
    });

    return new Response(stream, {
      headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-cache, no-transform" },
    });
  } catch (e) {
    console.error("Krypton Core stream error:", e);
    return json({ ok: false, error: "Error interno." }, 500);
  }
}
