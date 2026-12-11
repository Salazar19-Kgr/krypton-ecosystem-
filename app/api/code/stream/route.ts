import { canUse } from "@/lib/access";
import { PLAN_LIMITS } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";
import { CODE_SYSTEM } from "@/lib/krypton/codebrain";
import { runKrypton } from "@/lib/krypton/brain";
import { geminiStream } from "@/lib/krypton/geminiStream";
import { codeKeys } from "@/lib/krypton/keys";
import { checkAndFix, needsPlan, planArchitecture } from "@/lib/krypton/codecheck";
import { kbContext, kbRules } from "@/lib/krypton/kb";
import { CODE_CRAFT } from "@/lib/krypton/codecraft";
import { regionPrompt } from "@/lib/i18n/regions";
import { WEB_CRAFT, isWebRequest, needsDesignBrief, planDesign } from "@/lib/krypton/webcraft";
import { sandboxReady } from "@/lib/krypton/sandbox";
import { verifyCode } from "@/lib/krypton/codeverify";
import type { ChatMsg } from "@/lib/krypton/llm";

const MAX_MESSAGE = 12000;
const MAX_HISTORY = 24;

type Body = {
  message?: string;
  conversationId?: string | null;
  history?: { role: "user" | "model"; content: string }[];
};
type Row = { role: string; content: string };

const toChat = (rows: Row[]): ChatMsg[] =>
  rows.map((m) => ({
    role: m.role === "model" ? "assistant" : "user",
    content: String(m.content).slice(0, 24000),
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

    let plan = "free";
    try {
      const r = await supabase.rpc("my_plan");
      if (typeof r.data === "string") plan = r.data;
    } catch {}
    if (!canUse(plan, "code")) {
      return json({ ok: false, error: "KRYPTON CODE es exclusivo del plan Max. Mejora tu plan en el menú ☰ Planes." }, 403);
    }
    const [perMin, perDay] = PLAN_LIMITS[plan] ?? PLAN_LIMITS.free;
    const since = (ms: number) => new Date(Date.now() - ms).toISOString();
    try {
      const [m, d] = await Promise.all([
        supabase.from("messages").select("role", { count: "exact", head: true }).eq("user_id", user.id).eq("role", "user").gte("created_at", since(60000)),
        supabase.from("messages").select("role", { count: "exact", head: true }).eq("user_id", user.id).eq("role", "user").gte("created_at", since(86400000)),
      ]);
      if ((m.count ?? 0) >= perMin) {
        return json({ ok: false, error: "Vas muy rápido: tu plan permite " + perMin + " mensajes por minuto. Espera un momento." }, 429);
      }
      if ((d.count ?? 0) >= perDay) {
        return json({ ok: false, error: "Llegaste al límite diario de tu plan (" + perDay + " mensajes). Se reinicia en 24 horas, o mejora tu plan en el menú → Planes." }, 429);
      }
    } catch {}

    const body = (await request.json()) as Body;
    const message = (body.message ?? "").trim();
    if (!message) return json({ ok: false, error: "Escribe un mensaje." }, 400);
    if (message.length > MAX_MESSAGE) return json({ ok: false, error: "El mensaje es demasiado largo." }, 400);

    let conversationId = body.conversationId ?? null;
    let history: ChatMsg[] = [];
    if (conversationId) {
      try {
        const { data, error } = await supabase
          .from("messages")
          .select("role,content")
          .eq("conversation_id", conversationId)
          .order("created_at", { ascending: false })
          .limit(MAX_HISTORY);
        if (error) throw error;
        history = toChat(((data ?? []) as Row[]).reverse());
      } catch {
        history = [];
      }
    }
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
        const send = (o: object) => controller.enqueue(encoder.encode(JSON.stringify(o) + "\n"));
        try {
          send({ t: "s", v: "Entendiendo lo que quieres crear" });
          const contents = [...history, { role: "user" as const, content: message }].map((m) => ({
            role: m.role === "assistant" ? "model" : "user",
            parts: [{ text: m.content }],
          }));
          let system = `${CODE_SYSTEM}\n\n${CODE_CRAFT}\n\nFecha actual: ${new Date().toISOString().slice(0, 10)}.`;
          system += regionPrompt(user.user_metadata as Record<string, unknown>);
          {
            const prevUser = [...history].reverse().find((h) => h.role === "user")?.content ?? "";
            const kbq = message.length < 40 ? prevUser + " " + message : message;
            const [rules, kb] = await Promise.all([kbRules(supabase), kbContext(supabase, kbq, "code")]);
            if (rules) system += "\n\n" + rules;
            if (kb) {
              send({ t: "s", v: "Consultando la biblioteca de Code" });
              system += "\n\n" + kb;
            }
          }
          if (needsPlan(message, history)) {
            send({ t: "s", v: "Diseñando la arquitectura del proyecto" });
            const plan = await planArchitecture(message, history);
            if (plan) system += "\n\nPLAN DE ARQUITECTURA (síguelo al pie de la letra: mismas rutas, nombres, IDs y contratos):\n" + plan;
          }
          if (isWebRequest(message, history)) {
            system += "\n\n" + WEB_CRAFT;
            if (needsDesignBrief(message)) {
              send({ t: "s", v: "Definiendo la dirección de diseño" });
              const brief = await planDesign(message, history);
              if (brief) system += "\n\nBRIEF DE DISEÑO (síguelo al pie de la letra: mismos colores, fuentes y textos):\n" + brief;
            }
          }
          send({ t: "s", v: "Pensando la solución" });

          let full = "";
          try {
            full = await geminiStream(system, contents, (chunk) => send({ t: "d", v: chunk }), "medium", 24000, codeKeys());
          } catch (e) {
            if (full) throw e;
            send({ t: "s", v: "Buscando otra vía" });
            const r = await runKrypton(message, history, CODE_SYSTEM);
            full = r.text;
            send({ t: "d", v: full });
          }
          if (!full.trim()) throw new Error("respuesta vacía");
          try {
            if (/```/.test(full)) send({ t: "s", v: "Verificando archivos, rutas e imports del código" });
            const extra = await checkAndFix(message, full, history, (st) => send({ t: "s", v: st }));
            if (extra) {
              send({ t: "d", v: extra });
              full += extra;
            }
          } catch (e) {
            console.error("checkAndFix:", e);
          }
          try {
            if (sandboxReady() && /```/.test(full)) {
              const more = await verifyCode(message, full, (st) => send({ t: "s", v: st }), (txt) => send({ t: "d", v: txt }));
              if (more) full += more;
            }
          } catch (e) {
            console.error("verifyCode:", e);
          }

          let title: string | null = null;
          const saveErrors: string[] = [];
          try {
            if (!conversationId) {
              title = ("Code · " + message).slice(0, 60);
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
              { conversation_id: conversationId, user_id: user.id, role: "user", content: message, has_image: false, created_at: new Date(now).toISOString() },
              { conversation_id: conversationId, user_id: user.id, role: "model", content: full, has_image: false, created_at: new Date(now + 1).toISOString() },
            ];
            for (const row of rows) {
              const { error } = await supabase.from("messages").insert(row);
              if (error) saveErrors.push(`mensaje: ${reason(error)}`);
            }
            const { error } = await supabase.from("conversations").update({ updated_at: new Date(now + 2).toISOString() }).eq("id", conversationId);
            if (error) saveErrors.push(`actualizar: ${reason(error)}`);
          }
          send({ t: "done", conversationId, title, saved: saveErrors.length === 0, saveError: saveErrors[0] });
        } catch (e) {
          console.error("Krypton Code stream error:", e);
          send({ t: "error", error: "Krypton está con mucha demanda en este momento. Intenta de nuevo en unos segundos." });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-cache, no-transform" },
    });
  } catch (e) {
    console.error("Krypton Code error:", e);
    return json({ ok: false, error: "Error interno." }, 500);
  }
}
