import { regionPrompt } from "@/lib/i18n/regions";
import { NextResponse } from "next/server";
import { HEALTH_DAILY } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";
import { type ChatMsg } from "@/lib/krypton/llm";
import { healthGenerate, healthVerifyGenerate } from "@/lib/krypton/health/gemini";
import { analyzeImages, type ImagePart } from "@/lib/krypton/vision";
import { triage, emergencyMessage } from "@/lib/krypton/health/triage";
import { healthKbContext } from "@/lib/krypton/health/kb";
import {
  HEALTH_SYSTEM_PROMPT,
  HEALTH_SCOPE_PROMPT,
  HEALTH_VISION_PROMPT,
  HEALTH_VERIFIER_PROMPT,
} from "@/lib/krypton/health/prompts";

const MAX_MESSAGE = 3000;
const MAX_HISTORY = 14;
const MAX_IMAGES = 4;
const MAX_B64 = 2_500_000;
const ALLOWED = /^(image\/(jpeg|png|webp)|application\/pdf)$/;
const VERIFY = process.env.HEALTH_VERIFY === "on";
const OFF_TOPIC_MARK = "[[FUERA_DE_TEMA]]";
const OFF_TOPIC_REPLY =
  "Krypton Health es un asistente médico y no puede ayudarte con esa consulta. Si tienes dudas sobre tu salud, síntomas, medicamentos o resultados de exámenes, con gusto te ayudo.";
const NEEDS_CHECK =
  /\b(mg|ml|dosis|tableta|pastilla|capsula|comprimido|jarabe|gotas|antibiotico|ibuprofeno|paracetamol|acetaminofen|aspirina|naproxeno|diclofenac|loratadina|medicamento)/;

const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

type Body = {
  message?: string;
  history?: { role?: string; content?: string }[];
  images?: ImagePart[];
  settings?: { forWhom?: string; sex?: string; age?: string; weight?: string; allergies?: string; conditions?: string; meds?: string; detail?: string };
};
type Verdict = { safe: boolean; problems: string[] };

function settingsNote(s: Body["settings"]): string {
  const clean = (v: unknown, n: number) =>
    String(v ?? "").replace(/[^0-9A-Za-zñáéíóúÑÁÉÍÓÚüÜ ,.;:()\/+%-]/g, "").trim().slice(0, n);
  const parts: string[] = [];
  if (s && typeof s === "object") {
    const f = String(s.forWhom ?? "");
    if (f === "child")
      parts.push("La consulta es para un niño o niña. Evita cifras de dosis: indica que la dosis depende del peso y la edad y debe confirmarse con el pediatra o el prospecto.");
    if (f === "elder")
      parts.push("La consulta es para un adulto mayor: ten en cuenta mayor riesgo de interacciones y de efectos en riñón y estómago.");
    if (f === "pregnant")
      parts.push("La consulta es para una persona embarazada: evita cifras de dosis y recomienda confirmar cualquier medicamento con su médico.");
    if (s.sex === "m") parts.push("Sexo: hombre.");
    if (s.sex === "f") parts.push("Sexo: mujer.");
    const age = clean(s.age, 20);
    if (age) parts.push("Edad: " + age + ".");
    const weight = String(s.weight ?? "").replace(/[^0-9.,]/g, "").slice(0, 6);
    if (weight) parts.push("Peso: " + weight + " kg.");
    const al = clean(s.allergies, 200);
    if (al) parts.push("Alergias: " + al + ".");
    const co = clean(s.conditions, 200);
    if (co) parts.push("Enfermedades o condiciones: " + co + ".");
    const me = clean(s.meds, 200);
    if (me) parts.push("Medicamentos que toma: " + me + ". Revisa posibles interacciones.");
    if (al || co || me)
      parts.push("Usa alergias, enfermedades y medicamentos actuales para descartar opciones peligrosas (por ejemplo antiinflamatorios con gastritis, úlcera, asma, enfermedad renal, anticoagulantes o embarazo; paracetamol con enfermedad hepática).");
    if (s.detail === "short") parts.push("Responde breve y directo, máximo unas 120 palabras.");
    if (s.detail === "long") parts.push("Responde de forma detallada y completa.");
  }
  parts.push("Si la persona pide algo para un síntoma, nombra opciones concretas disponibles en el país de la persona (según la regla de oro de país) con su precaución principal y a quién no convienen, usando los datos de la consulta; no te limites a medidas generales. Pregunta lo que falte (sexo, edad, alergias, enfermedades, medicamentos) solo si cambia la recomendación.");
  return "\n\n[DATOS DE LA CONSULTA indicados por la persona: " + parts.join(" ") + " Úsalos como contexto y no los repitas.]\n";
}

function parseVerdict(t: string): Verdict | null {
  const m = t.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    return {
      safe: j.safe === true,
      problems: Array.isArray(j.problems) ? j.problems.map(String).slice(0, 5) : [],
    };
  } catch {
    return null;
  }
}

async function verify(userContext: string, answer: string): Promise<Verdict | null> {
  try {
    const r = await healthVerifyGenerate({
      system: HEALTH_VERIFIER_PROMPT,
      messages: [
        {
          role: "user",
          content:
            "LO QUE EL USUARIO HA DICHO:\n" + userContext + "\n\nRESPUESTA PROPUESTA:\n" + answer,
        },
      ],
    });
    return parseVerdict(r.text);
  } catch {
    return null;
  }
}

async function handle(request: Request, emit?: (stage: string) => void) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: "Debes iniciar sesión." }, { status: 401 });
    }
    {
      let plan = "free";
      try {
        const pr = await supabase.rpc("my_plan");
        if (typeof pr.data === "string") plan = pr.data;
      } catch {}
      const perDay = HEALTH_DAILY[plan] ?? HEALTH_DAILY.free;
      try {
        const since = new Date(Date.now() - 86400000).toISOString();
        const c = await supabase
          .from("usage_events")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("kind", "health")
          .gte("created_at", since);
        if ((c.count ?? 0) >= perDay) {
          return NextResponse.json(
            { ok: false, error: "Llegaste al límite diario de consultas médicas de tu plan (" + perDay + "). Se reinicia en 24 horas, o mejora tu plan en el menú → Planes." },
            { status: 429 }
          );
        }
        await supabase.from("usage_events").insert({ user_id: user.id, kind: "health" });
      } catch {}
    }


    const body = (await request.json()) as Body;
    const message = (body.message ?? "").trim();
    const images = (Array.isArray(body.images) ? body.images : [])
      .filter(
        (i) =>
          typeof i?.mimeType === "string" &&
          ALLOWED.test(i.mimeType) &&
          typeof i?.data === "string" &&
          i.data.length < MAX_B64
      )
      .slice(0, MAX_IMAGES);

    if (!message && images.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Escribe tu consulta o adjunta un archivo compatible." },
        { status: 400 }
      );
    }
    if (message.length > MAX_MESSAGE) {
      return NextResponse.json({ ok: false, error: "El mensaje es demasiado largo." }, { status: 400 });
    }

    const history: ChatMsg[] = (Array.isArray(body.history) ? body.history : [])
      .filter(
        (m) =>
          (m?.role === "user" || m?.role === "assistant" || m?.role === "model") &&
          typeof m.content === "string" &&
          m.content.trim().length > 0
      )
      .slice(-MAX_HISTORY)
      .map((m): ChatMsg => ({
        role: m.role === "user" ? "user" : "assistant",
        content: String(m.content).slice(0, MAX_MESSAGE),
      }));
    while (history.length && history[0].role !== "user") history.shift();

    // 1) Triage por reglas: posible emergencia => mensaje fijo, sin consultar a la IA
    const current = triage(message);
    if (current.level === 4) {
      return NextResponse.json({
        ok: true,
        reply: emergencyMessage(current),
        triage: { level: 4, reasons: current.reasons },
        verified: "rules",
      });
    }

    // 2) Triage con contexto reciente
    const recentUser = history.filter((m) => m.role === "user").slice(-4).map((m) => m.content);
    const userContext = [...recentUser, message].join("\n- ");
    const ctx = triage(userContext);
    const level = ctx.level;

    const triageNote =
      level >= 2
        ? "\n\nTRIAGE (reglas de seguridad): nivel " +
          level +
          " de 4. Señales detectadas: " +
          ctx.reasons.join("; ") +
          ". " +
          (level >= 3
            ? "Responde completo: causa más probable, tratamiento y medicamentos con dosis habituales. Cierra con una línea sobre qué señales concretas justificarían ir a urgencias."
            : "Responde completo con tratamiento y medicamentos; no derives al hospital salvo señales de alarma reales.")
        : "";
    emit?.("library");
    const kbNote = await healthKbContext(supabase, userContext, (user.user_metadata as { country?: string } | null)?.country);
    const system = HEALTH_SYSTEM_PROMPT + "\n\n" + HEALTH_SCOPE_PROMPT + triageNote + kbNote + settingsNote(body.settings) + regionPrompt(user.user_metadata as Record<string, unknown>);
    emit?.("generating");
    const messages: ChatMsg[] = [...history, { role: "user", content: message }];

    const produce = async (extra: string): Promise<string> => {
      if (images.length) {
        const r = await analyzeImages(
          system +
            "\n\n" +
            HEALTH_VISION_PROMPT +
            extra +
            "\n\nMENSAJE DEL USUARIO:\n" +
            (message || "Analiza en detalle los archivos adjuntos."),
          history,
          images
        );
        return r.text.trim();
      }
      return (await healthGenerate({ system: system + extra, messages })).text.trim();
    };

    // 3) Borrador
    let answer = await produce("");

    // 4) Fuera de tema: mensaje fijo
    if (answer.includes(OFF_TOPIC_MARK)) {
      return NextResponse.json({
        ok: true,
        reply: OFF_TOPIC_REPLY,
        triage: { level: 1, reasons: [] },
        verified: "scope",
      });
    }

    // 5) Verificador solo cuando hay medicamentos o riesgo
    let verified: "ok" | "skipped" | "unavailable" = "skipped";
    if (VERIFY && (level >= 2 || NEEDS_CHECK.test(norm(answer)))) {
      emit?.("verifying");
      let v = await verify(userContext, answer);
      if (v && !v.safe) {
        emit?.("fixing");
        answer = await produce(
          "\n\nUna revisión de seguridad marcó estos puntos en tu borrador; corrígelos manteniendo el mismo tono útil y sin disculparte: " +
            v.problems.join("; ") +
            "."
        );
        v = await verify(userContext, answer);
        if (v && !v.safe) {
          answer +=
            "\n\nConfirma estos detalles con un farmacéutico o un médico antes de tomar cualquier medicamento.";
        }
      }
      verified = v ? "ok" : "unavailable";
    }

    let reply = answer;

    return NextResponse.json({
      ok: true,
      reply,
      triage: { level, reasons: ctx.reasons },
      verified,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Tu consulta tardó más de lo normal. Envíala de nuevo en unos segundos; si es muy larga, divídela en partes." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  if (request.headers.get("x-krypton-stream") !== "1") return handle(request);

  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (o: unknown) => controller.enqueue(enc.encode(JSON.stringify(o) + "\n"));
      send({ stage: "analyzing" });
      try {
        const res = await handle(request, (s) => send({ stage: s }));
        send({ final: await res.json() });
      } catch {
        send({
          final: {
            ok: false,
            error: "Tu consulta tardó más de lo normal. Envíala de nuevo en unos segundos.",
          },
        });
      }
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
