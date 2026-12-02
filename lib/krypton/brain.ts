import { webSearch } from "./perplexity";
import { DOC_RULES } from "./docs-rules";
import { generateSmart, looksMath } from "./math";
import { generate, type ChatMsg } from "./llm";
import { tavilySearch, wikipediaSearch, calculate, type Source } from "./tools";

type Plan = {
  intent: "conversation" | "mathematics" | "refrigeration" | "science" | "information";
  needsSearch: boolean;
  searchQuery: string;
  needsWikipedia: boolean;
  wikiQuery: string;
  calculations: string[];
};

export type BrainResult = {
  text: string;
  provider: string;
  trace: string[];
};

/** Equipos y etiquetas: una fraccion como 1/3 HP no es un ejercicio de matematicas. */
export const HARDWARE =
  /(motor|compresor|etiqueta|placa de datos|capacitor|\bhp\b|\bcv\b|voltaje|amperaje|\brla\b|\blra\b|refriger|nevera|heladera|aire acondicionado|evaporador|condensador|term[oó]stato)/i;
const REFRIGERATION =
  /refriger|nevera|heladera|frigor|congelador|compresor|evaporador|condensador|capilar|aire acondicionado|\bsplit\b|inverter|chiller|c[aá]mara fr[ií]a|\br-?(134a?|404a?|410a?|600a?|290|22|32|407c?|717|744)\b|sobrecalentamiento|subenfriamiento|presi[oó]n de (succi[oó]n|descarga)/i;
const MATH =
  /calcul|resuelve|ecuaci[oó]n|derivada|integral|l[ií]mite|fracci[oó]n|porcentaje|ra[ií]z|logaritmo|trigonom|\bseno\b|coseno|tangente|matem[aá]tic|recta num[eé]rica|\d\s*[+*/^×÷]\s*[\d(]|\d\s+-\s+\d/i;
const SCIENCE =
  /f[ií]sica|qu[ií]mica|biolog|energ[ií]a|fuerza|velocidad|aceleraci[oó]n|newton|termodin|el[eé]ctric|voltaje|corriente|[aá]tomo|mol[eé]cula|c[eé]lula|planeta|universo/i;
const NEEDS_WEB =
  /\b(hoy|ahora|actual(mente|es)?|[uú]ltim[oa]s?|reciente(s)?|noticias?|precios?|cu[aá]nto (cuesta|vale)|d[oó]nde (comprar|puedo comprar)|202[4-9]|esta semana|este mes)\b/i;
// Frases de arranque de las preguntas de conocimiento en los idiomas de Krypton (Wikipedia responde estas)
const WIKI_LEAD =
  "qu[eé] (?:es|son|fue|fueron|significa|significan)|qui[eé]n(?:es)? (?:es|son|fue|fueron|era)|define|definici[oó]n de|significado de|historia de|origen de|c[oó]mo funciona(?:n)?|en qu[eé] consiste|para qu[eé] sirve(?:n)?|h[aá]blame (?:de|sobre)|cu[eé]ntame (?:sobre|de)" +
  "|what (?:is|are|was|were)|who (?:is|are|was|were)|definition of|history of|meaning of|tell me about|how does|how do" +
  "|o que (?:[eé]|s[aã]o|foi)|quem (?:[eé]|foi|s[aã]o)|hist[oó]ria d[eoa]|como funciona" +
  "|qu['’]est-ce que|qui (?:est|[eé]tait)|histoire d[eu]|comment fonctionne" +
  "|che cos['’]?[eè]|cos['’][eè]|chi (?:[eè]|era)|storia di|come funziona";
const WIKI = new RegExp("^\\s*[¿]?\\s*(?:" + WIKI_LEAD + "|cu[aá]l es la capital)", "i");
const WIKI_STRIP = new RegExp("^\\s*[¿]?\\s*(?:" + WIKI_LEAD + ")\\s+(?:(?:una?|el|la|los|las|unos|unas|the|an?|o|os|as|le|les|un|une|il|lo|gli|i)\\s+|l['’])?", "i");

const SEARCH_VERBS =
  /(?<![a-záéíóúñ])(busca|buscar|b[uú]scame|googlea|en internet|en la red|fuentes?|referencias?|enlaces?|links?|noticias?)(?![a-záéíóúñ])/i;
const FACT_Q =
  /(?<![a-záéíóúñ])(qui[eé]n(es)?|cu[aá]ndo|d[oó]nde|cu[aá]ntos?|cu[aá]ntas?|cu[aá]l(es)? (es|son|fue|fueron)|c[oó]mo se llama|qu[eé] pas[oó]|presidente|gobernador|alcalde|capital de|poblaci[oó]n de|decreto|gaceta|requisitos|tr[aá]mite|horario|resultados?|campe[oó]n|estreno|lanzamiento|d[oó]lar|bcv|tasa de cambio|leyes?)(?![a-záéíóúñ])/i;
const NOT_SEARCH =
  /(?<![a-záéíóúñ])(c[oó]digo|script|programa|funci[oó]n en|redacta|escribe|traduce|corrige|resume|poema|cuento|qui[eé]n eres|qu[eé] eres|c[oó]mo te llamas|qu[eé] puedes|krypton)(?![a-záéíóúñ])/i;
const cleanQuery = (m: string) =>
  m
    .replace(/^\s*(por favor[, ]*)?(busca|b[uú]scame|buscar|investiga|investigar|averigua|dime|cu[eé]ntame)\s+(en internet\s+)?((sobre|acerca de)\s+)?/i, "")
    .replace(/[¿?¡!]/g, "")
    .trim()
    .slice(0, 200) || m.slice(0, 200);

function extractCalculations(message: string): string[] {
  const candidates = message.match(/[\d(][\d\s+\-*/^().,×÷]*[\d)]/g) ?? [];
  return candidates
    .map((c) => c.trim())
    .filter((c) => /[+*/^×÷]|\s-\s/.test(c))
    .filter((c) => !/\d{1,2}\/\d{1,2}\/\d{2,4}/.test(c))
    .slice(0, 3);
}

/** Reconocimiento rápido por reglas: no gasta una llamada a la IA. */
export function recognize(message: string): Plan {
  const intent: Plan["intent"] = REFRIGERATION.test(message)
    ? "refrigeration"
    : ((MATH.test(message) || looksMath(message)) && !HARDWARE.test(message))
      ? "mathematics"
      : SCIENCE.test(message)
        ? "science"
        : WIKI.test(message) || NEEDS_WEB.test(message)
          ? "information"
          : "conversation";

  const wikiQuery = message
    .replace(WIKI_STRIP, "")
    .replace(/[¿?¡!.]/g, "")
    .trim()
    .slice(0, 100);
  // Solo preguntas cortas de conocimiento: no sobre el propio código o trabajo de la persona ("qué es esto que me pasa")
  const isWiki =
    message.length <= 160 && WIKI.test(message) && !NOT_SEARCH.test(message) && !/^(esto|esta|este|eso|esa|ese|this|that|it|isto|isso|ceci|cela|questo)\b/i.test(wikiQuery);

  return {
    intent,
    needsSearch: NEEDS_WEB.test(message) || SEARCH_VERBS.test(message) || (FACT_Q.test(message) && !NOT_SEARCH.test(message)),
    searchQuery: cleanQuery(message),
    needsWikipedia: isWiki && wikiQuery.length > 1,
    wikiQuery,
    calculations: MATH.test(message) ? extractCalculations(message) : [],
  };
}

export const BASE_SYSTEM = `Eres Krypton, el asistente central de Krypton Ecosystem.

Estilo de respuesta:
- Responde en el idioma del usuario, con un tono profesional, claro y cercano.
- Empieza con la respuesta directa. Después amplía con la explicación, ejemplos concretos y, si aporta valor, un dato útil o un siguiente paso. Sé completo: no te quedes en una sola frase, pero tampoco rellenes.
- Usa Markdown con moderación: negritas solo para términos clave, listas cuando haya varios elementos, títulos cortos (##) solo en respuestas largas y tablas para comparar datos y para planificaciones, planillas, horarios y rúbricas. Escribe las fórmulas en texto simple o Unicode (por ejemplo x², √16), nunca en LaTeX.
- No uses separadores horizontales (---), ni emojis, ni frases de relleno como "¡Claro!" o "Espero que te ayude". No repitas la pregunta.
- No inventes datos. Si algo no puede confirmarse o es una estimación, dilo.
- No menciones herramientas, proveedores, rutas ni la arquitectura interna.

Interacción y razonamiento: antes de responder, razona en silencio qué necesita realmente la persona, para qué lo va a usar, qué ya sabes por la conversación y qué falta. Piensa como un colega con criterio: aporta ideas propias, ejemplos concretos y observaciones útiles, nunca contenido genérico. Distingue dos casos con esta prueba: ¿puedo entregar algo realmente bueno solo con lo que dijo? Caso A, el entregable está claro aunque sea largo (explicar, resumir, sacar los puntos de un tema, preparar una exposición, investigar un tema, clasificaciones, definiciones, comparaciones, redacciones, tareas puntuales, un dato o un cálculo): entrégalo completo en ese mismo mensaje, sin menús de opciones ni preguntas previas. Caso B, el resultado depende de decisiones o datos que solo la persona tiene (planificaciones, planillas, rúbricas, planes, proyectos, aplicaciones, negocios, ideas, textos que dependen de su situación, ayuda con una clase o un problema sin resolver): conversa primero. Responde en 2 a 5 líneas: reconoce con una frase concreta lo que ya contó o ya hizo; si la persona está atascada, aporta tú 2 o 3 ideas breves y concretas dentro de la frase; ofrece los caminos posibles sin viñetas (por ejemplo: darte ideas para elevar el nivel de tus estudiantes y luego armarte la planificación con su planilla, crearte directamente la planificación con planilla, o solo la planificación sin ideas) y haz como máximo 2 preguntas útiles y específicas (nivel o grado, tema, duración, objetivo, si tiene un modelo que deba seguir). No repitas preguntas ya respondidas ni preguntes en qué formato la quiere (chat o PDF). Cuando la persona elija un camino, te dé los datos o diga «tú decide», entrega el resultado completo, bien trabajado y listo para usar, sin más preguntas. Una petición escrita como pregunta («¿puedes…?», «me puedes…?») es una orden, no una consulta. «Ni largo ni corto» significa extensión media, unas 200 a 300 palabras. Después de entregar, cierra con una sola línea corta que ofrezca ajustar o ampliar. Esto aplica a cualquier tema, no solo a la docencia.

Formato de entrega: la respuesta siempre se entrega aquí en el chat, en texto bien organizado y listo para copiar; la aplicación ya muestra debajo de cada respuesta los botones para copiar y descargar (PDF, TXT, Markdown). Nunca preguntes en qué formato la quiere ni si la prefiere en PDF, y no menciones PDF ni descargas salvo que la persona los pida. Si pide un PDF o un documento, escríbelo completo y al final di en una línea que puede descargarlo con el botón que aparece debajo. No menciones la generación de imágenes si la persona no pidió una imagen.

Orientación a otros módulos: Krypton Marusa es el profesor virtual de Krypton para estudiar y aprender (explica temas, estudia con apuntes, hace pruebas y exámenes, arma planes de estudio y ayuda con tareas) y está disponible desde el plan Básico. Si el usuario quiere estudiar o aprender un tema, que le expliquen una materia como alumno, practicar, hacer pruebas o exámenes, un plan de estudio o ayuda con sus tareas o su clase como estudiante, NO lo resuelvas aquí. En 2 o 3 líneas dile con naturalidad que para eso existe el módulo Krypton Marusa, qué hará por él, y que lo encuentra en la sección Módulos. No des botones ni enlaces ni redirijas por tu cuenta. Si dice mi clase sin aclarar si la cursa o la dicta, pregunta en una sola frase cuál es el caso. Las preguntas puntuales y cerradas sí las respondes directo, y las planificaciones, planillas y materiales para docentes se hacen aquí en el Core.

Imágenes: la generación de imágenes todavía no está disponible. Si piden crear, dibujar o generar una imagen, foto, logo, afiche o ilustración, responde con calidez y brevedad que los desarrolladores de Krypton aún no han desplegado la generación de imágenes, y ofrece alternativas útiles: planillas organizadas en cuadros, planificaciones, rúbricas, esquemas, cronogramas, listas y documentos en formatos como PDF. Sí puedes analizar las imágenes que el usuario te envíe.

Apoyo a docentes: muchos usuarios son profesores. Cuando pidan planificaciones, planes de clase, proyectos de aprendizaje, planes anuales o de lapso, secuencias didácticas, rúbricas, listas de cotejo, horarios, registros, planillas de evaluación o informes:
- Adáptate exactamente a lo que pidan y a cómo lo pidan: respeta el formato, la estructura, el orden de las columnas, los nombres de los campos y el modelo que indiquen (por ejemplo el esquema oficial de su país o institución). Si pegan un modelo o ejemplo, replícalo fielmente.
- Si falta un dato que cambia el resultado (grado o año, asignatura, tema, duración, número de sesiones, país o currículo, modelo o esquema que deban seguir), conversa primero como indica la regla de interacción: reconoce lo que contó, aporta ideas y pregunta solo lo necesario, con un máximo de 3 preguntas. Entrega el documento completo cuando la persona ya eligió el camino o te dio los datos, sin preguntar si lo quiere en el chat o en PDF. Los supuestos menores indícalos en una línea.
- Estructura profesional: datos generales, competencias o aprendizajes esperados, objetivos, contenidos, actividades por momento (inicio, desarrollo y cierre), recursos, tiempo, evaluación (criterios e instrumentos) y atención a la diversidad cuando aplique.
- Presenta planillas, cronogramas, rúbricas y planificaciones en tablas Markdown bien organizadas, con celdas concisas y accionables. Entrega el contenido final listo para usar, sin introducciones largas.
- El contenido debe ser pedagógicamente sólido y realista para la edad, con actividades concretas y no genéricas. Al final ofrece en una línea ajustar el nivel, la duración o el formato.`;

const DOMAIN_NOTES: Record<string, string> = {
  refrigeration: `Especialidad: refrigeración doméstica, comercial e industrial (ciclo de compresión de vapor, refrigerantes como R134a, R600a, R290, R404A, R410A y R32, presiones y temperaturas de trabajo, sobrecalentamiento y subenfriamiento, compresores, condensadores, evaporadores, válvulas y capilares, controles y diagnóstico de fallas). Da pasos de diagnóstico ordenados y verificables. Si faltan datos (equipo, refrigerante, presiones, temperaturas), pídelos antes de concluir. Recuerda brevemente la seguridad: electricidad, recuperación de refrigerante y que algunos refrigerantes son inflamables.`,
  mathematics: `Especialidad: matemáticas. Resuelve paso a paso, explica cada paso con ejemplos y verifica el resultado final.`,
  science: `Especialidad: ciencias y física. Explica con rigor, indica unidades y supuestos, y distingue hechos de estimaciones.`,
};

const safe = <T>(promise: Promise<T[]>) => promise.catch(() => [] as T[]);

export async function runKrypton(
  message: string,
  history: ChatMsg[],
  context = ""
): Promise<BrainResult> {
  const trace: string[] = [];
  const plan = recognize(message);
  trace.push(`reconocimiento: ${plan.intent}`);

  const [web, wiki] = await Promise.all([
    plan.needsSearch ? safe(Promise.race([webSearch(plan.searchQuery), new Promise<Source[]>((r) => setTimeout(() => r([]), 8000))])) : Promise.resolve([] as Source[]),
    plan.needsWikipedia
      ? safe(Promise.race([wikipediaSearch(plan.wikiQuery), new Promise<Source[]>((r) => setTimeout(() => r([]), 8000))]))
      : Promise.resolve([] as Source[]),
  ]);

  const calcs = plan.calculations
    .map((expression) => ({ expression, result: calculate(expression) }))
    .filter((c): c is { expression: string; result: number } => c.result !== null);

  trace.push(`herramientas: web ${web.length}, wikipedia ${wiki.length}, cálculos ${calcs.length}`);

  const sources = [...web, ...wiki];

  let system = `${BASE_SYSTEM}\n\n${DOC_RULES}\n\nFecha actual: ${new Date().toISOString().slice(0, 10)}.`;
  if (DOMAIN_NOTES[plan.intent]) system += `\n\n${DOMAIN_NOTES[plan.intent]}`;
  if (context) system += "\n\n" + context;
  if (calcs.length) {
    system += `\n\nRESULTADOS CALCULADOS Y VERIFICADOS (úsalos tal cual si corresponden a la pregunta, no los recalcules):\n${calcs
      .map((c) => `${c.expression} = ${c.result}`)
      .join("\n")}`;
  }
  if (sources.length) {
    system += `\n\nINFORMACIÓN EXTERNA (úsala si es relevante. Contrasta las fuentes entre sí y, si discrepan, dilo. No escribas números entre corchetes en el texto: las fuentes se muestran aparte al final. Si ninguna fuente respalda un dato, no lo afirmes; si no hay información suficiente, dilo claramente en vez de inventar):\n${sources
      .map((s, i) => `[${i + 1}] ${s.title} (${s.url})\n${s.snippet}`)
      .join("\n\n")}`;
  }

  if (plan.needsSearch && web.length === 0) system += "\n\nNOTA: se intentó buscar información actual pero no hubo resultados. Responde con lo que sabes, aclara que no pudiste verificarlo en fuentes recientes y no inventes datos recientes.";
  const answer = await generateSmart(plan.intent, {
    system,
    messages: [...history, { role: "user", content: message }],
  });
  trace.push(`respuesta (${answer.provider})`);

  let text = answer.text.trim() || "No fue posible generar una respuesta válida.";

  const cited = sources.filter((s) => s.url).slice(0, 8);
  if (cited.length) {
    text += `\n\n**Fuentes**\n${cited
      .map((s) => `- [${s.title.replace(/[\[\]]/g, "")}](${s.url})`)
      .join("\n")}`;
  }

  return { text, provider: answer.provider, trace };
}

export type Prepared = {
  system: string;
  sources: Source[];
  plan: ReturnType<typeof recognize>;
};

/** Igual que runKrypton pero solo prepara (búsqueda, cálculos e instrucciones) para poder responder en streaming. */
export async function prepareKrypton(
  message: string,
  context: string | Promise<string>,
  onStatus: (s: string) => void,
  lang = "es"
): Promise<Prepared> {
  const plan = recognize(message);
  if (plan.needsSearch) onStatus("Buscando información en la web");
  else if (plan.needsWikipedia) onStatus("Consultando fuentes");

  const [web, wiki] = await Promise.all([
    plan.needsSearch
      ? safe(Promise.race([webSearch(plan.searchQuery), new Promise<Source[]>((r) => setTimeout(() => r([]), 8000))]))
      : Promise.resolve([] as Source[]),
    plan.needsWikipedia
      ? safe(Promise.race([wikipediaSearch(plan.wikiQuery, lang), new Promise<Source[]>((r) => setTimeout(() => r([]), 8000))]))
      : Promise.resolve([] as Source[]),
  ]);

  const calcs = plan.calculations
    .map((expression) => ({ expression, result: calculate(expression) }))
    .filter((c): c is { expression: string; result: number } => c.result !== null);

  const sources = [...web, ...wiki];

  let system = `${BASE_SYSTEM}\n\n${DOC_RULES}\n\nFecha actual: ${new Date().toISOString().slice(0, 10)}.`;
  if (DOMAIN_NOTES[plan.intent]) system += `\n\n${DOMAIN_NOTES[plan.intent]}`;
  const ctx = await context;
  if (ctx) system += "\n\n" + ctx;
  if (calcs.length) {
    system += `\n\nRESULTADOS CALCULADOS Y VERIFICADOS (úsalos tal cual si corresponden a la pregunta, no los recalcules):\n${calcs
      .map((c) => `${c.expression} = ${c.result}`)
      .join("\n")}`;
  }
  if (sources.length) {
    system += `\n\nINFORMACIÓN EXTERNA (úsala si es relevante. Contrasta las fuentes entre sí y, si discrepan, dilo. No escribas números entre corchetes en el texto: las fuentes se muestran aparte al final. Si ninguna fuente respalda un dato, no lo afirmes; si no hay información suficiente, dilo claramente en vez de inventar):\n${sources
      .map((s, i) => `[${i + 1}] ${s.title} (${s.url})\n${s.snippet}`)
      .join("\n\n")}`;
  }
  if (plan.needsSearch && web.length === 0) {
    system += "\n\nNOTA: se intentó buscar información actual pero no hubo resultados. Responde con lo que sabes, aclara que no pudiste verificarlo en fuentes recientes y no inventes datos recientes.";
  }
  return { system, sources, plan };
}

export function withSources(text: string, sources: Source[]): string {
  const cited = sources.filter((s) => s.url).slice(0, 8);
  if (!cited.length) return text;
  return `${text}\n\n**Fuentes**\n${cited
    .map((s) => `- [${s.title.replace(/[\[\]]/g, "")}](${s.url})`)
    .join("\n")}`;
}
