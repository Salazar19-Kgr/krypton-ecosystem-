import { IMAGE_WINDOW } from "@/lib/plans";
import { geminiKey } from "./keys";
import { openaiImage } from "./openai";
import { generate, UA } from "./llm";
import { isTextArt } from "./codemode";

const NOT_REQUEST = /^\s*¿?\s*(c[oó]mo|qu[eé]|por qu[eé]|cu[aá]l(es)?|d[oó]nde|expl[ií]ca\w*|ens[eé]ñ\w*|dime|ay[uú]da\w*|pasos|tutorial|recomi[eé]nda\w*)\b/i;
const NOUN =
  "(?:im[aá]gen(?:es)?|fotograf[ií]as?|fotos?|ilustraci[oó]n(?:es)?|dibujos?|logotipos?|logos?|p[oó]ster|poster|wallpaper|fondo de pantalla|retratos?|arte|render|banner|miniatura|avatar|[ií]cono|icono)";
const MAKE = new RegExp(
  `\\b(?:gen[eé]r\\w*|cre[aeo]\\w*|dibuj\\w*|dise[ñn]\\w*|pint\\w*|ilustr\\w*|haz|hazme|hac(?:er|erme)|produc\\w*|render\\w*|elabor\\w*)\\b[^.?!\\n]{0,40}\\b${NOUN}\\b`,
  "i"
);
const WANT = new RegExp(
  `\\b(?:quiero|necesito|dame|mu[eé]strame)\\s+(?:una?|unas?)\\s+(?:\\w+\\s+){0,2}${NOUN}\\b`,
  "i"
);
const DRAW = /\b(?:dibuj|ilustr|pint)\w*\s+(?:me\s+)?(?:un|una|el|la|unos|unas)\b/i;
const ENGLISH =
  /\b(?:gen[eé]rate|create|draw|make|design)\b[^.?!\n]{0,30}\b(?:image|picture|photo|illustration|logo|poster|wallpaper)\b/i;

// Pide una imagen de verdad (imagen, foto, logo, póster…) y no un plano o diagrama (esos van como dibujo vectorial).
const IMG_NOUN = /\b(im[aá]gen(es)?|foto(graf[ií]a)?s?|ilustraci[oó]n(es)?|logo(tipo)?s?|p[oó]ster|wallpaper|fondo de pantalla|retratos?|render|banner|miniatura|avatar|arte digital|pintura)\b/i;
const TECH = /\b(diagrama|flujograma|organigrama|esquema|croquis|plano|mapa (conceptual|mental)|cronograma|gantt|circuito|despiece|isom[eé]trico|vista (frontal|lateral|superior)|bosquejo|boceto)\b/i;
export const imageIntent = (message: string) =>
  wantsImage(message) && !isTextArt(message) && IMG_NOUN.test(message) && !TECH.test(message);

export const wantsImage = (message: string) =>
  !NOT_REQUEST.test(message) &&
  (MAKE.test(message) || WANT.test(message) || DRAW.test(message) || ENGLISH.test(message));

const PROMPT_SYSTEM = `Eres un fotógrafo y director de arte experto en prompts para FLUX. Conviertes la petición del usuario en UN solo prompt en inglés, en lenguaje natural y concreto (50 a 100 palabras), adaptando el nivel de detalle, la cámara y la luz a lo que se pide. Tu meta es que el resultado parezca una fotografía real, no un render de IA.

PASO 1, decide el tipo de foto según la petición y ajusta:
- Paisaje o naturaleza: gran angular o 24-35mm, f/8, luz real de la hora del día, atmósfera natural (neblina, nubes reales), primer plano con elementos reales.
- Retrato o personas: 85mm, f/1.8 a f/2.8, luz suave de ventana o de sombra abierta, piel con poros y asimetrías naturales, ropa con arrugas, expresión espontánea, sin pose perfecta.
- Calle, ciudad o vida diaria: 35mm, luz ambiente, encuadre ligeramente imperfecto, gente y objetos cotidianos, aspecto de foto documental o de celular.
- Comida o producto: 50-100mm, luz lateral suave, superficies reales con migas, reflejos o marcas de uso, fondo desenfocado discreto.
- Animales: teleobjetivo, luz natural, pelaje o plumas con detalle real, mirada y postura naturales.
- Interiores o arquitectura: 24mm, luz natural mezclada con luz cálida de lámparas, líneas rectas, desorden mínimo y creíble.
- Vehículos, deportes o acción: velocidad de obturación alta, ligero desenfoque de movimiento donde corresponda, entorno real.
- Noche: luz disponible, ISO alto con grano visible, sombras reales, sin brillos exagerados.
Si piden algo cotidiano o "casual", usa estilo de foto tomada con un celular. Si piden algo profesional o de estudio, usa iluminación de estudio creíble.

PASO 2, realismo: color natural y sobrio, contraste suave, sin saturar ni sobreiluminar. Incluye imperfecciones propias de la realidad (grano fino, ligero ruido, desenfoque natural, polvo, desgaste). Evita simetría perfecta y composición de póster.

PROHIBIDO en el prompt (hacen que parezca IA): "8k", "4k", "ultra detailed", "hyper-detailed", "hyperrealistic", "masterpiece", "stunning", "breathtaking", "cinematic", "dramatic", "HDR", "epic", "trending", "award-winning", "perfect", "glowing", "vibrant", "volumetric". No uses listas de palabras sueltas: escribe frases descriptivas.

SI PIDEN OTRO ESTILO (ilustración, logo, anime, óleo, 3D, pixel art, etc.): respétalo y descríbelo con claridad, con el nivel de detalle que corresponda, sin forzar fotorrealismo. No añadas texto dentro de la imagen salvo que lo pidan (entonces escribe el texto exacto entre comillas). Responde SOLO con el prompt, sin explicaciones ni comillas.`;

SI ES FOTO O REALISMO (lo normal cuando no piden otro estilo): describe una fotografía real, no un render. Indica el sujeto con detalles reales y cotidianos (materiales, desgaste, imperfecciones, piel o superficies con textura natural), el entorno, la composición, la luz real (por ejemplo "soft overcast daylight", "late afternoon sun", "window light") y una cámara y lente creíbles (por ejemplo "shot on a full-frame camera, 35mm lens, f/2.8, natural depth of field"). Pide colores naturales y sobrios, contraste suave, sin saturar. Puede mencionar grano fino de película o ligero ruido de cámara.

PROHIBIDO en el prompt (hacen que parezca IA): "8k", "4k", "ultra detailed", "hyper-detailed", "hyperrealistic", "masterpiece", "stunning", "breathtaking", "cinematic", "dramatic", "HDR", "epic", "trending", "award-winning", "perfect", "glowing", "vibrant". No uses listas de palabras sueltas: escribe frases descriptivas.

SI PIDEN OTRO ESTILO (ilustración, logo, anime, óleo, 3D, pixel art, etc.): respétalo y descríbelo con claridad, sin forzar fotorrealismo. No añadas texto dentro de la imagen salvo que lo pidan (entonces escribe el texto exacto entre comillas). Responde SOLO con el prompt, sin explicaciones ni comillas.`;

type Img = { mime: string; data: string };

const split = (value: string | undefined, fallback: string[]) => {
  const items = (value ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return items.length ? items : fallback;
};

async function geminiImage(prompt: string): Promise<Img> {
  const key = geminiKey();
  if (!key) throw new Error("sin clave de Gemini");
  const models = split(process.env.GEMINI_IMAGE_MODELS, [
    "gemini-3.1-flash-lite-image",
    "gemini-3.1-flash-image",
    "gemini-2.5-flash-image",
  ]);
  const errors: string[] = [];
  const started = Date.now();

  for (const model of models) {
    if (errors.length && Date.now() - started > 70000) break;
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key, ...UA },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
          }),
          signal: AbortSignal.timeout(45000),
        }
      );
      if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 120)}`);
      const data = await res.json();
      const parts: { inlineData?: { mimeType?: string; data?: string } }[] =
        data?.candidates?.[0]?.content?.parts ?? [];
      const found = parts.find((p) => p.inlineData?.data);
      if (!found?.inlineData?.data) throw new Error("sin imagen en la respuesta");
      return { mime: found.inlineData.mimeType ?? "image/png", data: found.inlineData.data };
    } catch (e) {
      errors.push(`${model}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  throw new Error(errors.join(" | "));
}

async function openrouterImage(prompt: string): Promise<Img> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("sin clave de OpenRouter");
  const models = split(process.env.OPENROUTER_IMAGE_MODELS, [
    "google/gemini-3.1-flash-image-preview",
    "google/gemini-2.5-flash-image",
  ]);
  const errors: string[] = [];

  for (const model of models) {
    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
          "X-OpenRouter-Title": "Krypton Ecosystem",
          ...UA,
        },
        body: JSON.stringify({
          model,
          messages: [{ role: "user", content: prompt }],
          modalities: ["image", "text"],
        }),
        signal: AbortSignal.timeout(60000),
      });
      if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 120)}`);
      const data = await res.json();
      const url: string =
        data?.choices?.[0]?.message?.images?.[0]?.image_url?.url ?? "";
      const match = /^data:([^;]+);base64,(.+)$/.exec(url);
      if (!match) throw new Error("sin imagen en la respuesta");
      return { mime: match[1], data: match[2] };
    } catch (e) {
      errors.push(`${model}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  throw new Error(errors.join(" | "));
}

const clean = (v: string | undefined) => (v ?? "").replace(/[<>\s"']/g, "");

let cloudinarySource = "";

function cloudinaryConfig() {
  const raw = (process.env.CLOUDINARY_URL ?? "").trim().replace(/^CLOUDINARY_URL\s*=\s*/i, "");
  const fromUrl = /^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/.exec(clean(raw));
  if (fromUrl && fromUrl[1] && fromUrl[2] && fromUrl[3]) {
    cloudinarySource = "CLOUDINARY_URL";
    return { key: fromUrl[1], secret: fromUrl[2], cloud: fromUrl[3] };
  }

  const cloud = clean(process.env.CLOUDINARY_CLOUD_NAME);
  const key = clean(process.env.CLOUDINARY_API_KEY);
  const secret = clean(process.env.CLOUDINARY_API_SECRET);
  if (cloud && key && secret) {
    cloudinarySource = "variables sueltas CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET";
    return { cloud, key, secret };
  }
  return null;
}

async function sha1(text: string) {
  const buffer = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(text));
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Guarda la imagen en Cloudinary y devuelve su dirección optimizada. */
async function uploadToCloudinary(image: Img): Promise<string> {
  const config = cloudinaryConfig();
  if (!config) {
    const raw = (process.env.CLOUDINARY_URL ?? "").trim();
    throw new Error(
      !raw && !process.env.CLOUDINARY_CLOUD_NAME
        ? "Cloudinary no está configurado: la variable CLOUDINARY_URL no llega al servidor (revisa que esté en Producción y que el deploy terminó)"
        : "Cloudinary no está configurado: CLOUDINARY_URL tiene un formato inválido (debe ser cloudinary://API_KEY:API_SECRET@CLOUD_NAME)"
    );
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = `img_${timestamp}_${Math.random().toString(36).slice(2, 8)}`;
  const params: Record<string, string | number> = {
    folder: "krypton",
    public_id: publicId,
    timestamp,
  };
  const toSign =
    Object.entries(params)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join("&") + config.secret;

  const form = new FormData();
  form.append("file", `data:${image.mime};base64,${image.data}`);
  form.append("api_key", config.key);
  form.append("timestamp", String(timestamp));
  form.append("folder", "krypton");
  form.append("public_id", publicId);
  form.append("signature", await sha1(toSign));

  const res = await fetch(`https://api.cloudinary.com/v1_1/${config.cloud}/image/upload`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`Cloudinary ${res.status} (llaves de: ${cloudinarySource}; cloud ${config.cloud}) ${(await res.text()).slice(0, 120)}`);

  const data = await res.json();
  const url = String(data?.secure_url ?? "");
  if (!url) throw new Error("Cloudinary no devolvió la dirección");
  // Entrega en el mejor formato y calidad automáticos
  return url.replace("/upload/", "/upload/f_auto,q_auto:best/");
}

export async function createImage(
  message: string
): Promise<{ text: string; provider: string }> {
  let prompt = message;
  try {
    const crafted = await generate({
      system: PROMPT_SYSTEM,
      messages: [{ role: "user", content: message }],
    });
    prompt = crafted.text.trim().replace(/^["']+|["']+$/g, "").slice(0, 1500) || message;
  } catch {
    prompt = message;
  }

  // Proveedores en orden (variable IMAGE_PROVIDERS en Cloudflare). Por defecto solo el gratuito de Cloudflare.
  const order = split(process.env.IMAGE_PROVIDERS, ["cloudflare"]);
  let image: Img | null = null;
  let provider = "";
  for (const name of order) {
    try {
      image =
        name === "cloudflare"
          ? await cloudflareImage(prompt)
          : name === "openrouter"
            ? await openrouterImage(prompt)
            : name === "gemini"
              ? await geminiImage(prompt)
              : name === "openai"
                ? await openaiImage(prompt, message)
                : null;
      if (image) {
        provider = name;
        break;
      }
    } catch {
      image = null;
    }
  }

  if (!image) {
    return {
      text: `En este momento no pude generar la imagen: los generadores de imagen no están disponibles ahora (límite diario del plan gratuito o créditos agotados). Mientras tanto, este es el prompt optimizado para tu idea, listo para usarlo en cualquier generador:\n\n> ${prompt}`,
      provider: "sin-imagen",
    };
  }

  let url: string;
  try {
    url = await uploadToCloudinary(image);
    provider += "+cloudinary";
  } catch (e) {
    const why = String(e instanceof Error ? e.message : e).slice(0, 200);
    return {
      text: `La imagen se generó, pero no pude guardarla para mostrártela.\n\n**Motivo:** ${why}`,
      provider: "sin-guardado",
    };
  }

  return { text: `![Imagen generada](${url})`, provider };
}

/** Seguimiento corto tras una imagen ("de un amanecer", "otra", "ahora de noche"): se pide la imagen con el cambio. */
export function imageFollowUp(message: string, history: { role: string; content: string }[]): string | null {
  const last = history[history.length - 1];
  if (!last || last.role === "user" || !last.content.includes("![Imagen generada](")) return null;
  if (message.length > 90 || NOT_REQUEST.test(message)) return null;
  if (!/^\s*(y\s+)?(ahora\s+)?(de|con|en|sin|pero|otra|otro|una m[aá]s|uno m[aá]s|m[aá]s|menos|hazla|hazlo|c[aá]mbiala|c[aá]mbialo|que sea|que tenga)\b/i.test(message)) return null;
  const before = history[history.length - 2];
  const base = before && before.role === "user" ? before.content.slice(0, 300) : "";
  return base ? `Genera una imagen. Idea anterior: ${base}. Cambio pedido: ${message}` : `Genera una imagen ${message}`;
}

/** Generador gratuito de Cloudflare Workers AI (FLUX.1 schnell). */
async function cloudflareImage(prompt: string): Promise<Img> {
  const account = process.env.WORKERS_AI_ACCOUNT_ID;
  const token = process.env.WORKERS_AI_TOKEN;
  if (!account || !token) throw new Error("sin credenciales de Workers AI");
  const model = process.env.WORKERS_AI_IMAGE_MODEL || "@cf/black-forest-labs/flux-1-schnell";

  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${model}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...UA },
      body: JSON.stringify({ prompt: prompt.slice(0, 2000), steps: 8 }),
      signal: AbortSignal.timeout(60000),
    }
  );
  if (!res.ok) throw new Error(`Workers AI ${res.status} ${(await res.text()).slice(0, 120)}`);

  const data = await res.json();
  const image = data?.result?.image;
  if (typeof image !== "string" || !image) throw new Error("sin imagen en la respuesta");
  return { mime: "image/jpeg", data: image };
}

/** Límite de imágenes por persona en una ventana móvil, según el plan (IMAGE_WINDOW). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function createImageLimited(supabase: any, userId: string, message: string) {
  let plan = "free";
  try {
    const r = await supabase.rpc("my_plan");
    if (typeof r.data === "string") plan = r.data;
  } catch {}
  const [limit, hours] = IMAGE_WINDOW[plan] ?? IMAGE_WINDOW.free;
  try {
    const since = new Date(Date.now() - hours * 3600000).toISOString();
    const { data } = await supabase
      .from("messages")
      .select("created_at")
      .eq("user_id", userId)
      .eq("role", "model")
      .ilike("content", "%Imagen generada%")
      .gte("created_at", since)
      .order("created_at", { ascending: true })
      .limit(500);
    const rows = (data ?? []) as { created_at: string }[];
    if (rows.length >= limit) {
      const freeAt = new Date(rows[rows.length - limit].created_at).getTime() + hours * 3600000;
      const mins = Math.max(1, Math.ceil((freeAt - Date.now()) / 60000));
      const wait = mins >= 60 ? Math.floor(mins / 60) + " h " + (mins % 60) + " min" : mins + " min";
      return {
        text:
          "Llegaste al límite de " + limit + " imágenes cada " + hours + " horas de tu plan. Podrás generar otra en aproximadamente " + wait +
          ". Mientras tanto puedo seguir ayudándote con todo lo demás, o puedes mejorar tu plan en el menú ☰ Planes.",
        provider: "limite",
      };
    }
  } catch {
    // si no se puede contar, se permite generar
  }
  return createImage(message);
}
