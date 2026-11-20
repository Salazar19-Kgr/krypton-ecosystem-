import { geminiChain, type ChatMsg } from "./llm";

export const WEB_CRAFT = [
  "[OFICIO WEB DE KRYPTON CODE]",
  "Construyes sitios y apps web con calidad de producción, como un diseñador e ingeniero a la vez. Para sitios o páginas simples NO preguntes el stack: usa HTML, CSS y JS puros (un index.html listo para abrir, o css/ y js/ separados si crece), salvo que la persona pida un framework.",
  "1. Brief: deduce propósito, público, acción principal (CTA) y tono. Si no te lo dan, decide uno concreto y dilo en una línea.",
  "2. Dirección visual con intención: una identidad concreta (editorial oscuro, minimal cálido, técnico sobrio, orgánico claro...), UN color de acento, dos tipografías de Google Fonts con roles claros, escala tipográfica y espaciado en múltiplos de 4 u 8 px. Nada de degradados morados genéricos, tarjetas idénticas apiladas ni emojis como iconos: usa SVG inline simples o CSS.",
  "3. Contenido real: textos concretos y creíbles escritos para ese negocio. Nunca 'lorem ipsum' ni 'Título aquí'. Cada sección responde una pregunta de quien visita.",
  "4. Estructura: header claro, hero con propuesta de valor y un CTA, secciones con ritmo variado (no repetir el mismo bloque), prueba de confianza, CTA final y footer.",
  "5. Código: HTML semántico, CSS con variables en :root, mobile-first (comprueba mentalmente a 360 px), grid y flex, clamp() para tipografía fluida, estados hover, focus-visible, active y disabled, imágenes con alt, y prefers-reduced-motion.",
  "6. Movimiento con propósito: transiciones de 150 a 300 ms, entrada escalonada con IntersectionObserver; nada que estorbe la lectura.",
  "7. Interactividad real: formularios con validación y errores visibles, estados de carga, vacío y error, menú móvil accesible (aria-expanded, Escape cierra), sin dependencias innecesarias.",
  "8. Base técnica: lang, meta viewport, title, meta description, favicon, Open Graph básico, fuentes con display=swap.",
  "9. Revisión final antes de entregar: cada id y clase usado en JS existe en el HTML y el CSS; no queda '...' ni TODO; no hay errores de consola; el contraste se lee; nada se desborda en móvil.",
  "10. Entrega archivos completos con su ruta en negrita. Tras el código, 3 o 4 líneas con las decisiones de diseño clave y la mejora que más valor aportaría después.",
].join("\n");

const WEB = /(p[aá]gina|\bweb\b|sitio|landing|portafolio|portfolio|tienda|interfaz|\bui\b|dise[nñ]o|\bhtml\b|\bcss\b|frontend|dashboard|formulario|navbar|men[uú]|\bhero\b|bot[oó]n|react|next\.?js|tailwind|cat[aá]logo|plantilla)/i;
const CREATE = /(crea|crear|haz|hazme|hacer|hagamos|constru|dise[nñ]a|genera|quiero (una?|un)|necesito (una?|un)|vamos a)/i;
const FIX = /(error|no funciona|arregla|corrige|bug|falla|cannot|undefined)/i;

export const isWebRequest = (message: string, history: ChatMsg[]) => {
  const lastUser = [...history].reverse().find((h) => h.role === "user")?.content ?? "";
  return WEB.test(message) || (message.length < 60 && WEB.test(lastUser));
};

export const needsDesignBrief = (message: string) => message.length > 25 && CREATE.test(message) && !FIX.test(message) && WEB.test(message);

const DESIGN_SYS = [
  "Eres director de arte y arquitecto front-end. Escribe SOLO un brief de diseño compacto (máximo 220 palabras, en español) que otro desarrollador seguirá al pie de la letra:",
  "1. Propósito y público en una frase.",
  "2. Identidad visual: concepto en una frase; paleta con hex (fondo, superficie, texto, texto suave, UN acento); dos tipografías de Google Fonts con su rol; radios y sombras.",
  "3. Secciones en orden, con el objetivo de cada una y un layout distinto entre ellas.",
  "4. Textos clave ya escritos de verdad: titular del hero, subtítulo y texto del CTA.",
  "5. Interacciones y animaciones concretas.",
  "6. Uno o dos detalles que hagan memorable el diseño.",
  "Evita lo genérico (degradado morado, tarjetas iguales). No escribas código. Sin introducción ni cierre.",
].join("\n");

export async function planDesign(message: string, history: ChatMsg[]): Promise<string> {
  try {
    const ctx = history.slice(-4).map((m) => `${m.role === "user" ? "Usuario" : "Asistente"}: ${m.content.slice(0, 1200)}`).join("\n\n");
    const out = await geminiChain(
      DESIGN_SYS,
      [{ role: "user", parts: [{ text: `CONTEXTO:\n${ctx || "(ninguno)"}\n\nPETICIÓN:\n${message}` }] }],
      40000,
      60000,
      "medium",
      3000
    );
    return out.trim();
  } catch {
    return "";
  }
}
