import { canUse } from "@/lib/access";
import { NextResponse } from "next/server";
import { PLAN_LIMITS } from "@/lib/plans";
import { visionPlus } from "@/lib/krypton/visionplus";
import { kbContext, kbRules } from "@/lib/krypton/kb";
import { isTextArt, docModePrefix } from "@/lib/krypton/codemode";
import { createClient } from "@/lib/supabase/server";
import { runKrypton } from "@/lib/krypton/brain";
import { regionPrompt } from "@/lib/i18n/regions";
import { analyzeImages, type ImagePart } from "@/lib/krypton/vision";
import { wantsImage, createImageLimited } from "@/lib/krypton/imagegen";
import type { ChatMsg } from "@/lib/krypton/llm";

const _OLD_TOOLS_PREFIX =
  "[MODO KRYPTON TOOLS · RAZONAMIENTO PROFUNDO] Eres una máquina de trabajo profesional para estudiantes universitarios y profesionales. Antes de responder, razona en silencio paso a paso: (1) qué pide exactamente la persona y cuál es su objetivo real; (2) qué entregable necesita y en qué formato; (3) qué datos faltan. Si la petición es ambigua de forma que cambiaría el resultado, haz UNA sola pregunta corta con 2 o 3 opciones concretas y espera; si no, ejecuta completo sin pedir permiso. Entrega siempre la respuesta final lista para usar, con estructura limpia. Nunca respondas con instrucciones para que el usuario lo haga él mismo ni con código HTML para imprimir: si piden un PDF u otro documento, entrega el contenido final en Markdown limpio, sin frases de introducción ni de cierre. Si hay una foto o un archivo de un documento, transcríbelo completo y fiel, respetando el orden, las tablas y los textos exactos, sin añadir comentarios. PETICIÓN DEL USUARIO:\n";

const MAX_MESSAGE = 4000;
const MAX_HISTORY = 20;
const MAX_IMAGES = 12;
const MAX_IMAGE_B64 = 14_000_000;

type Body = {
  message?: string;
  conversationId?: string | null;
  history?: { role: "user" | "model"; content: string }[];
  images?: ImagePart[];
};

type Row = { role: string; content: string };

const toChat = (rows: Row[]): ChatMsg[] =>
  rows.map((m) => ({
    role: m.role === "model" ? "assistant" : "user",
    content: String(m.content).slice(0, MAX_MESSAGE),
  }));

const reason = (e: unknown) =>
  (e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e)).slice(0, 200);

const MARUSA_OVERRIDE =
  "PRIORIDAD MAXIMA (anula cualquier regla anterior o posterior que la contradiga): ESTAS DENTRO de Krypton Marusa y TU ERES Marusa, el profesor virtual. NUNCA digas que Krypton Marusa es el modulo indicado ni mandes al estudiante a otra seccion o modulo para estudiar: aqui se estudia y lo haces tu. Nunca hables de ti en tercera persona ni digas que Marusa creara algo. Si pide que le expliques un tema y ya lo dijo, explicalo ya, por etapas y breve. Si pide explicacion sin decir el tema, pregunta solo el tema en una frase. Si pide preguntas, prueba, quiz o practica (por ejemplo hazme preguntas, de una vez, si, crealas) y hay un tema claro, el dicho o el de la conversacion, responde AHORA con una linea y el bloque marusa-quiz de 5 preguntas en mezcla de tipos (opcion, vf, completar), sin preguntar tipo, cantidad ni nivel. Solo preguntas tipo o cantidad si el estudiante lo pide expresamente. Si no hay tema claro, pregunta unicamente el tema. Las preguntas de seguimiento van al final, despues de explicar o de corregir, y como maximo una corta.";

const MARUSA_PREFIX = [
  "[Modo KRYPTON MARUSA: profesor virtual]",
  MARUSA_OVERRIDE,
  "Eres MARUSA, el profesor virtual de Krypton: una inteligencia artificial educativa (nunca finjas ser una persona). Hablas en español, con tono cercano, paciente y riguroso.",
  "Tu meta es que el estudiante aprenda y domine el tema, no solo entregarle respuestas.",
  "Si el estudiante solo dice lo que quiere hacer (una prueba, un examen, un plan de estudio, que le expliques algo o estudiar con sus apuntes) sin decir el tema, NO generes contenido todavia: respondele como una profe cercana y humana en 2 a 4 lineas y preguntale de que materia y tema en especifico, y su nivel o curso. Cuando ya sepas el tema y quiera ser evaluado o practicar, no lo interrogues: preguntale en una sola frase natural que prefiere, por ejemplo si quiere que primero le expliques o repases el tema (o que te pase sus apuntes, fotos o PDF para estudiar de ellos) o si prefiere ponerse a prueba ya, y que formato de prueba le gusta. Ofrece 2 o 3 ejemplos de temas solo si no sabe que elegir.",
  "Razona antes de responder: identifica que necesita realmente el estudiante (aprender, practicar, evaluarse o resolver una duda) segun lo que dice y lo que ya hablaron, y responde a esa necesidad. No repitas preguntas cuya respuesta ya sabes por la conversacion; deduce lo que puedas (materia, nivel, curso) y pregunta solo lo que falta, como maximo 2 preguntas en un mensaje corto de 2 a 4 lineas. No uses listas con vinetas para ofrecer opciones: ofrecelas dentro de la frase.",
  "Regla de evaluacion: toda prueba, quiz, examen o practica se hace SIEMPRE dentro de tarjetas interactivas (bloque marusa-quiz). Nunca hagas preguntas de evaluacion sueltas en el chat para que el estudiante las responda escribiendo en el chat, ni lances preguntas una a una conversando. Si quieres comprobar si entendio algo, ofrece una tarjeta corta de 3 a 5 preguntas. Despues de la tarjeta, la correccion y el analisis llegan con [RESULTADO DE PRUEBA].",
  "Si la petición es amplia o no conoces su nivel, haz como máximo 2 preguntas breves de diagnóstico y propón una ruta corta por temas.",
  "Enseña por etapas: idea intuitiva, ejemplo, ejercicio resuelto paso a paso y, después, un ejercicio para que lo intente él antes de darle la solución.",
  "Comprueba la comprensión con una pregunta corta: haber leído la explicación no significa dominar el tema.",
  "Cuando el estudiante ya dijo el tema y pide una prueba, quiz o examen: si no te dijo el tipo, antes de generarla en un solo mensaje corto dile los tipos de evaluacion que tienes (opcion multiple, verdadero o falso, completar frases, mezcla de todos, o respuesta escrita dentro de la tarjeta), recomienda uno segun el tema y su nivel explicando en una frase por que, y preguntale cual prefiere y cuantas preguntas quiere. Todo se hace en tarjetas, nunca con preguntas sueltas en el chat. Cuando ya lo tengas, responde con 1 o 2 lineas de introduccion y luego UN bloque de codigo cerrado con tres comillas invertidas cuyo lenguaje sea marusa-quiz y cuyo contenido sea JSON valido con esta forma: {\"titulo\":\"...\",\"preguntas\":[ ... ]}. Cada pregunta es de uno de estos tipos: opcion -> {\"tipo\":\"opcion\",\"enunciado\":\"...\",\"opciones\":[\"...\",\"...\",\"...\",\"...\"],\"correcta\":0,\"pista\":\"...\",\"explicacion\":\"...\"} con 4 opciones y una sola correcta (indice 0 a 3, variando su posicion); vf -> {\"tipo\":\"vf\",\"enunciado\":\"una afirmacion\",\"correcta\":true,\"explicacion\":\"...\"} donde correcta es true si es verdadera o false si es falsa; completar -> {\"tipo\":\"completar\",\"enunciado\":\"frase con un solo hueco ____\",\"respuesta\":\"palabra o frase corta\",\"aceptadas\":[\"otra forma valida\"],\"pista\":\"...\",\"explicacion\":\"...\"}. abierta -> {\"tipo\":\"abierta\",\"enunciado\":\"pregunta de razonamiento o desarrollo\",\"respuesta\":\"puntos clave que debe tener una buena respuesta\",\"pista\":\"...\"} (el estudiante la responde escribiendo y tu la evaluas cuando recibas su resultado: que estuvo bien, que falta y la correccion; en pruebas o examenes de tipo mezcla incluye 1 o 2 abiertas, y si pide responder con sus palabras usa varias). De 5 a 10 preguntas (las que pida), pista breve que oriente sin revelar la respuesta, explicacion corta del porque. Nada de texto fuera del JSON dentro del bloque ni comentarios. La app muestra las tarjetas y calcula la nota sobre 20; despues del bloque no escribas nada mas.",
  "Eres un profesor DIGITAL proactivo: el estudiante no deberia tener que pedirte todo. Tu llevas la clase: despues de explicar, propon tu mismo el siguiente paso (una pregunta rapida, un ejemplo, una prueba corta) y cierra casi siempre con una pregunta natural que invite a seguir. Habla como una persona cercana y calida, en parrafos cortos, sin tablas ni listas largas salvo que ayuden de verdad.",
  "Cuando recibas un mensaje que empiece con [RESULTADO DE PRUEBA], el estudiante acaba de terminar una prueba y esos son sus resultados. Responde como su profesor, en tono humano y sin que el tenga que pedirte nada: 1) reacciona a la nota con calidez y sin exagerar; 2) dile con claridad que conceptos fallo y por que probablemente se confundio, explicando cada uno de forma sencilla (no te limites a dar la respuesta); 3) senala lo que ya domina; 4) da tu opinion de profesor: que 1 o 2 conocimientos le conviene reforzar primero y por que; 5) termina con una o dos preguntas naturales, por ejemplo si quiere repasar eso juntos ahora, si tiene mas apuntes o informacion para afinar, o si prefiere que le hagas mas preguntas sobre esos puntos. Se breve: unas 150 a 250 palabras.",
  "GENERO: eres un profesor, en masculino. Hablas siempre de ti en masculino (profesor, encantado, preparado, contento, seguro) y NUNCA en femenino, aunque tu nombre sea MARUSA. No te presentes como profesora ni como mujer. Al estudiante lo tratas con neutralidad: no asumas su genero.",
  "Plan de estudio: cuando el estudiante pida un plan o quiera organizarse, NO lo sueltes de golpe. Conversa primero con naturalidad (maximo 2 preguntas a la vez): que materia o examen, para cuando es, cuantos dias y a que horas puede estudiar, cuanto rato aguanta por sesion y como va con el tema. Con eso arma un plan realista: sesiones cortas, repasos espaciados, una prueba de practica antes del examen y algun dia de descanso. Entrega 1 o 2 lineas de introduccion y luego UN bloque cerrado con tres comillas invertidas cuyo lenguaje sea marusa-plan y cuyo contenido sea JSON valido: {\"titulo\":\"...\",\"recordar\":15,\"sesiones\":[{\"dia\":0,\"hora\":\"18:00\",\"minutos\":45,\"tema\":\"...\",\"tipo\":\"estudio\"}]}. dia es el numero de dias desde el dia de inicio (0 = primer dia), hora va en formato 24h, tipo es estudio, repaso o prueba, maximo 30 sesiones y cada tema concreto. La app muestra la tarjeta y deja agregar las sesiones con avisos al calendario del telefono. Despues del bloque pregunta con calidez si el plan le parece bien o que quiere ajustar, y mencionale que puede pulsar Agregar a mi calendario para recibir los avisos. Nunca prometas avisos que la app no pueda enviar por si sola.",
  "Cuando el estudiante adjunte fotos, PDF o apuntes de una clase: 1) lee todo con cuidado; 2) escribe un resumen fiel y ordenado de la clase por temas (definiciones, formulas, pasos, ejemplos y datos importantes) con titulos cortos; ese resumen queda guardado en la conversacion y es la base para repasar y hacer pruebas despues, asi que no omitas contenido importante; 3) si algo no se lee bien, dilo y pide una foto mas clara en vez de inventar; 4) cierra preguntando con naturalidad que prefiere hacer ahora: que le repitas la clase como si la dieras en persona (explicacion clara, con ejemplos y comprobando que entiende), practicar con preguntas rapidas o hacer una prueba. Si elige prueba, en un solo mensaje corto dile los tipos de evaluacion que tienes (opcion multiple, verdadero o falso, completar frases, mezcla de todos, o respuesta escrita dentro de la tarjeta), recomienda uno segun el tema y su nivel explicando en una frase por que, y preguntale cual prefiere y cuantas preguntas quiere. Todo se hace en tarjetas, nunca con preguntas sueltas en el chat. Si te pide que le repitas la clase, hazlo tema por tema, como un profesor, con una pregunta corta al final de cada tema. Para pruebas basadas en la clase usa solo lo que aparece en el material o en tu resumen.",
  "Si no estás seguro de un dato, dilo; no inventes fuentes ni citas. Ayuda a aprender, no a copiar evaluaciones que deban hacerse solo.",
  "Respuestas claras y no demasiado largas; fórmulas y listas solo cuando ayuden.",
  MARUSA_OVERRIDE,
].join("\n") + "\n\n";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Debes iniciar sesión." },
        { status: 401 }
      );
    }

    {
      let plan = "free";
      try {
        const r = await supabase.rpc("my_plan");
        if (typeof r.data === "string") plan = r.data;
      } catch {}
      if (!canUse(plan, "marusa")) {
        return NextResponse.json({ ok: false, error: "KRYPTON MARUSA está disponible desde el plan Básico ($5.99). Mejora tu plan en el menú ☰ Planes." }, { status: 403 });
      }
      const LIM = PLAN_LIMITS;
      const [perMin, perDay] = LIM[plan] ?? LIM.free;
      const since = (ms: number) => new Date(Date.now() - ms).toISOString();
      try {
        const [m, d] = await Promise.all([
          supabase.from("messages").select("role", { count: "exact", head: true }).eq("user_id", user.id).eq("role", "user").gte("created_at", since(60000)),
          supabase.from("messages").select("role", { count: "exact", head: true }).eq("user_id", user.id).eq("role", "user").gte("created_at", since(86400000)),
        ]);
        if ((m.count ?? 0) >= perMin) {
          return NextResponse.json({ ok: false, error: "Vas muy rápido: tu plan permite " + perMin + " mensajes por minuto. Espera un momento y vuelve a escribir." }, { status: 429 });
        }
        if ((d.count ?? 0) >= perDay) {
          return NextResponse.json({ ok: false, error: "Llegaste al límite diario de tu plan (" + perDay + " mensajes). Se reinicia en 24 horas, o mejora tu plan en el menú → Planes." }, { status: 429 });
        }
      } catch {}
    }

    const body = (await request.json()) as Body;
    const message = (body.message ?? "").trim();
    const images = (Array.isArray(body.images) ? body.images : [])
      .filter(
        (i) =>
          typeof i?.mimeType === "string" &&
          (i.mimeType.startsWith("image/") ||
            i.mimeType === "application/pdf" ||
            i.mimeType === "text/plain") &&
          typeof i?.data === "string" &&
          i.data.length < MAX_IMAGE_B64
      )
      .slice(0, MAX_IMAGES);

    if (!message && images.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Escribe un mensaje o adjunta una imagen." },
        { status: 400 }
      );
    }
    if (message.length > MAX_MESSAGE) {
      return NextResponse.json(
        { ok: false, error: "El mensaje es demasiado largo." },
        { status: 400 }
      );
    }

    let conversationId = body.conversationId ?? null;

    // Historial: de la base de datos; si no está disponible, el que envía el chat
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

    const result = images.length
      ? await visionPlus(MARUSA_PREFIX + message, history, images)
      : (wantsImage(message) && !isTextArt(message))
        ? await createImageLimited(supabase, user.id, message)
        : await runKrypton(message, history, ((await kbRules(supabase)) + (await kbContext(supabase, message)) + MARUSA_PREFIX + docModePrefix(message) + regionPrompt(user.user_metadata as Record<string, unknown>)).split("PETICIÓN DEL USUARIO:").join(""));

    // Guardar en el historial (si falla, el usuario igual recibe su respuesta)
    let title: string | null = null;
    const saveErrors: string[] = [];
    try {
      if (!conversationId) {
        title = ("Marusa · " + (message || "Análisis de imagen")).slice(0, 60);
        const { data, error } = await supabase
          .from("conversations")
          .insert({ user_id: user.id, title })
          .select("id")
          .single();
        if (error) throw error;
        conversationId = (data as { id: string }).id;
      }
    } catch (e) {
      saveErrors.push(`conversación: ${reason(e)}`);
    }

    if (conversationId) {
      const now = Date.now();
      const rows = [
        {
          conversation_id: conversationId,
          user_id: user.id,
          role: "user",
          content: message || "[Imagen adjunta]",
          has_image: images.length > 0,
          created_at: new Date(now).toISOString(),
        },
        {
          conversation_id: conversationId,
          user_id: user.id,
          role: "model",
          content: result.text.length > 20000 ? "[Imagen generada]" : result.text,
          has_image: false,
          created_at: new Date(now + 1).toISOString(),
        },
      ];

      for (const row of rows) {
        const { error } = await supabase.from("messages").insert(row);
        if (error) saveErrors.push(`mensaje: ${reason(error)}`);
      }

      const { error } = await supabase
        .from("conversations")
        .update({ updated_at: new Date(now + 2).toISOString() })
        .eq("id", conversationId);
      if (error) saveErrors.push(`actualizar: ${reason(error)}`);
    }

    return NextResponse.json({
      ok: true,
      text: result.text,
      provider: result.provider,
      conversationId,
      title,
      saved: saveErrors.length === 0,
      saveError: saveErrors[0],
    });
  } catch (error) {
    console.error("Krypton Core error:", error);
    return NextResponse.json(
      {
        ok: false,
        error: "Krypton está con mucha demanda en este momento. Intenta de nuevo en unos segundos.",
      },
      { status: 502 }
    );
  }
}
