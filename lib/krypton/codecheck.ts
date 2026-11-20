import { geminiChain, type ChatMsg } from "./llm";

const F = "`".repeat(3);

export type CodeFile = { path: string; lang: string; code: string };

const EXTS = new Set(["js", "mjs", "cjs", "ts", "tsx", "jsx", "json", "html", "css", "md", "yml", "yaml", "py", "env", "txt", "xml", "svg", "sql"]);
const BUILTIN = new Set(["fs", "path", "http", "https", "os", "crypto", "url", "util", "events", "stream", "child_process", "zlib", "readline", "assert", "buffer", "querystring", "net", "dns", "tls", "vm", "worker_threads", "process", "timers", "module", "perf_hooks", "cluster"]);

const norm = (p: string) => p.replace(/^(\.\/|\/)+/, "");
const dirOf = (p: string) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");
function join(dir: string, rel: string): string {
  const parts = dir ? dir.split("/") : [];
  for (const s of rel.split("/")) {
    if (s === "." || s === "") continue;
    if (s === "..") parts.pop();
    else parts.push(s);
  }
  return parts.join("/");
}

function pathFrom(hint: string): string {
  const found = hint.replace(/[*`]/g, " ").match(/[\w@.\-/]+\.[A-Za-z0-9]+/g) ?? [];
  for (let i = found.length - 1; i >= 0; i--) {
    const ext = (found[i].split(".").pop() ?? "").toLowerCase();
    if (EXTS.has(ext)) return norm(found[i]);
  }
  return "";
}

export function extractFiles(text: string): { files: CodeFile[]; truncated: boolean } {
  const files: CodeFile[] = [];
  let inBlock = false;
  let lang = "";
  let buf: string[] = [];
  let hint = "";
  let last = "";
  for (const line of text.split("\n")) {
    if (line.trim().startsWith(F)) {
      if (!inBlock) {
        inBlock = true;
        lang = line.trim().slice(3).trim().toLowerCase();
        buf = [];
        hint = last;
      } else {
        inBlock = false;
        const body = buf.join("\n");
        if (/^(bash|sh|shell|zsh|termux|console)?$/.test(lang) && /<<\s*['"]?\w+['"]?/.test(body)) {
          for (const m of body.matchAll(/cat\s*>>?\s*["']?([\w@.\-\/~]+)["']?\s*<<\s*['"]?(\w+)['"]?\n([\s\S]*?)\n\2[ \t]*(?:\n|$)/g)) {
            const hp = pathFrom(m[1].replace(/^~\//, ""));
            if (hp) files.push({ path: hp, lang: hp.split(".").pop() ?? "", code: m[3] });
          }
          continue;
        }
        let path = pathFrom(hint);
        if (!path && buf[0]) {
          const m = buf[0].match(/^\s*(?:\/\/|#|<!--|\/\*)\s*([\w@.\-/]+\.[A-Za-z0-9]+)/);
          if (m) path = pathFrom(m[1]);
        }
        if (path) files.push({ path, lang, code: buf.join("\n") });
      }
      continue;
    }
    if (inBlock) buf.push(line);
    else if (line.trim()) last = line;
  }
  return { files, truncated: inBlock };
}

function unbalanced(src: string): string | null {
  const st: string[] = [];
  const close: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
  let tpl = false;
  let prev = "";
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    const d = src[i + 1];
    if (tpl) {
      if (c === "\\") { i += 2; continue; }
      if (c === "`") { tpl = false; i++; continue; }
      if (c === "$" && d === "{") { st.push("${"); tpl = false; prev = "{"; i += 2; continue; }
      i++;
      continue;
    }
    if (c === "/" && d === "/") { while (i < n && src[i] !== "\n") i++; continue; }
    if (c === "/" && d === "*") { const e = src.indexOf("*/", i + 2); i = e < 0 ? n : e + 2; continue; }
    if (c === '"' || c === "'") {
      i++;
      while (i < n && src[i] !== c && src[i] !== "\n") { if (src[i] === "\\") i++; i++; }
      i++;
      prev = "a";
      continue;
    }
    if (c === "`") { tpl = true; i++; continue; }
    if (c === "/") {
      const before = src.slice(Math.max(0, i - 8), i).trimEnd();
      if (prev === "" || "(,=:[!&|?{};".includes(prev) || /(return|typeof)$/.test(before)) {
        i++;
        let cls = false;
        while (i < n && src[i] !== "\n") {
          const x = src[i];
          if (x === "\\") { i += 2; continue; }
          if (x === "[") cls = true;
          else if (x === "]") cls = false;
          else if (x === "/" && !cls) break;
          i++;
        }
        i++;
        while (i < n && /[a-z]/i.test(src[i])) i++;
        prev = "a";
        continue;
      }
    }
    if (c === "(" || c === "[" || c === "{") { st.push(c); prev = c; i++; continue; }
    if (c === ")" || c === "]" || c === "}") {
      const top = st.pop();
      if (c === "}" && top === "${") { tpl = true; i++; continue; }
      if (top !== close[c]) return `hay un "${c}" sin su apertura correspondiente`;
      prev = c;
      i++;
      continue;
    }
    if (!/\s/.test(c)) prev = c;
    i++;
  }
  return st.length || tpl ? "hay llaves, corchetes o paréntesis sin cerrar (¿código cortado?)" : null;
}

type Pkg = { type?: string; dependencies?: Record<string, string>; devDependencies?: Record<string, string>; scripts?: Record<string, string> };

function findPkg(map: Map<string, CodeFile>): Pkg | null {
  let out: Pkg | null = null;
  for (const [k, f] of map) {
    if (k === "package.json" || k.endsWith("/package.json")) {
      try { out = JSON.parse(f.code) as Pkg; } catch { /* se reporta aparte */ }
    }
  }
  return out;
}

export function validate(map: Map<string, CodeFile>, targets: Set<string>, truncated: boolean): string[] {
  const problems = new Set<string>();
  if (truncated) problems.add("La respuesta quedó cortada: hay un bloque de código sin cerrar.");
  const has = (t: string) => {
    const c = [t, t + ".js", t + ".json", t + ".mjs", t + ".cjs", t + ".ts", t + "/index.js"];
    for (const k of map.keys()) for (const x of c) if (k === x || k.endsWith("/" + x)) return true;
    return false;
  };
  const pkg = findPkg(map);
  const ids = new Set<string>();
  let hasHtml = false;
  for (const f of map.values()) {
    if (f.path.endsWith(".html")) hasHtml = true;
    for (const m of f.code.matchAll(/\bid\s*[=:]\s*\\?["']([\w-]+)\\?["']/g)) ids.add(m[1]);
    for (const m of f.code.matchAll(/\.id\s*=\s*["']([\w-]+)["']/g)) ids.add(m[1]);
  }

  for (const path of targets) {
    const f = map.get(path);
    if (!f) continue;
    const ext = (path.split(".").pop() ?? "").toLowerCase();
    const tag = `[${path}]`;
    const code = f.code;

    if (ext === "json") {
      try { JSON.parse(code); } catch (e) { problems.add(`${tag} JSON inválido: ${e instanceof Error ? e.message : String(e)}`); }
      if (path.endsWith("package.json") && pkg?.scripts?.start) {
        const m = pkg.scripts.start.match(/node\s+([\w./-]+)/);
        if (m && !has(norm(m[1]))) problems.add(`${tag} "start" ejecuta ${m[1]} pero ese archivo no existe en el proyecto.`);
      }
    }

    if (ext === "css") {
      const clean = code.replace(/\/\*[\s\S]*?\*\//g, "");
      const o = (clean.match(/\{/g) ?? []).length;
      const c = (clean.match(/\}/g) ?? []).length;
      if (o !== c) problems.add(`${tag} CSS con llaves desbalanceadas (${o} abren, ${c} cierran).`);
    }

    if (ext === "js" || ext === "mjs" || ext === "cjs") {
      const u = unbalanced(code);
      if (u) problems.add(`${tag} ${u}.`);
      const isBrowser = /(^|\/)(public|static|client|assets|www|web|frontend)\//.test(path);
      const specs: string[] = [];
      for (const m of code.matchAll(/require\(\s*["']([^"']+)["']\s*\)/g)) specs.push(m[1]);
      for (const m of code.matchAll(/(?:import|export)[^;"'`]*?from\s*["']([^"']+)["']/g)) specs.push(m[1]);
      for (const m of code.matchAll(/^\s*import\s*["']([^"']+)["']/gm)) specs.push(m[1]);
      for (const s of specs) {
        if (s.startsWith(".")) {
          const target = join(dirOf(path), s);
          if (!has(target)) problems.add(`${tag} importa "${s}" pero ese archivo no existe en el proyecto.`);
        } else if (!isBrowser && pkg) {
          const name = s.startsWith("node:") ? "" : s.startsWith("@") ? s.split("/").slice(0, 2).join("/") : s.split("/")[0];
          if (name && !BUILTIN.has(name) && !(name in { ...pkg.dependencies, ...pkg.devDependencies })) {
            problems.add(`${tag} usa el paquete "${name}" pero no está en package.json.`);
          }
        }
      }
      if (!isBrowser && pkg && ext === "js") {
        const usesRequire = /\brequire\(\s*["']/.test(code);
        const usesEsm = /^\s*(import\s[^(]*from\s*["']|import\s*["']|export\s+(default|const|function|class|async))/m.test(code);
        if (pkg.type === "module" && usesRequire && !usesEsm) problems.add(`${tag} usa require() pero package.json tiene "type": "module" (mezcla de sistemas de módulos).`);
        if (pkg.type !== "module" && usesEsm && !usesRequire) problems.add(`${tag} usa import/export pero package.json no tiene "type": "module" (fallará en Node).`);
      }
      if (hasHtml) {
        for (const m of code.matchAll(/getElementById\(\s*["']([\w-]+)["']\s*\)/g)) {
          if (!ids.has(m[1])) problems.add(`${tag} busca el elemento con id "${m[1]}" pero ningún HTML lo define.`);
        }
        for (const m of code.matchAll(/querySelector\(\s*["']#([\w-]+)["']\s*\)/g)) {
          if (!ids.has(m[1])) problems.add(`${tag} busca el elemento #${m[1]} pero ningún HTML lo define.`);
        }
      }
    }

    if (ext === "html") {
      if (/<body[\s>]/i.test(code)) {
        if (!/<meta[^>]+name=["']viewport["']/i.test(code)) problems.add(`${tag} falta <meta name="viewport"> (no se verá bien en móvil).`);
        if (!/<html[^>]+lang=/i.test(code)) problems.add(`${tag} falta el atributo lang en <html>.`);
        if (!/<title>[^<]+<\/title>/i.test(code)) problems.add(`${tag} falta el <title>.`);
        if (/<img\b(?![^>]*\balt=)[^>]*>/i.test(code)) problems.add(`${tag} hay imágenes <img> sin atributo alt.`);
        if (/lorem ipsum/i.test(code)) problems.add(`${tag} contiene texto de relleno "lorem ipsum": escribe contenido real.`);
      }
      const refs: string[] = [];
      for (const m of code.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)) refs.push(m[1]);
      for (const m of code.matchAll(/<link[^>]*>/gi)) {
        if (/stylesheet/i.test(m[0])) {
          const h = m[0].match(/href=["']([^"']+)["']/i);
          if (h) refs.push(h[1]);
        }
      }
      for (const r of refs) {
        if (/^(https?:|\/\/|data:|#|mailto:)/i.test(r)) continue;
        const spec = r.split("?")[0].split("#")[0];
        const target = spec.startsWith("/") ? norm(spec) : join(dirOf(path), spec);
        if (!has(target) && !has(norm(spec))) problems.add(`${tag} referencia "${r}" pero ese archivo no existe en el proyecto.`);
      }
    }
  }
  return [...problems];
}

/* ---------- Arquitecto ---------- */

const ARCH_SYSTEM = `Eres un arquitecto de software senior. Recibes la petición de un usuario y escribes SOLO un plan técnico compacto (máximo 350 palabras, en español) que otro desarrollador seguirá al pie de la letra:
1. Stack elegido y por qué (lo más simple que cumpla; pocas dependencias).
2. Sistema de módulos (CommonJS o ESM) y qué debe llevar package.json (campo "type", dependencias con versión mayor conocida).
3. Árbol de carpetas y archivos completo.
4. Contratos exactos: rutas HTTP (método, ruta, JSON de entrada y de salida), IDs y clases del HTML que usará el JS, nombres de campos de los datos.
5. Comandos para instalar, ejecutar y URL de prueba.
No escribas código completo. No añadas introducción ni cierre.`;

export function needsPlan(message: string, history: ChatMsg[]): boolean {
  const lastA = [...history].reverse().find((m) => m.role === "assistant");
  const answering = !!lastA && /Responde con las letras|t[uú] decide/i.test(lastA.content);
  if (!answering && message.length < 40) return false;
  if (history.length && /(error|cannot|failed|traceback|no funciona|undefined|exception)/i.test(message)) return false;
  const ctx = [message, ...history.filter((m) => m.role === "user").map((m) => m.content), answering && lastA ? lastA.content : ""].join(" ");
  if (!/(node|python|php|react|next\.?js|html|laravel|django|flask|express|java\b|golang|rust|vanilla|javascript|typescript)/i.test(ctx)) return false;
  return answering || /(crea|crear|haz|hacer|hagamos|vamos a|construy|desarroll|plataforma|aplicaci|app\b|sistema|api\b|bot\b|p[aá]gina|\bweb\b|proyecto)/i.test(message);
}

export async function planArchitecture(message: string, history: ChatMsg[]): Promise<string> {
  try {
    const ctx = history.slice(-4).map((m) => `${m.role === "user" ? "Usuario" : "Asistente"}: ${m.content.slice(0, 1500)}`).join("\n\n");
    const out = await geminiChain(
      ARCH_SYSTEM,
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

/* ---------- Validar y corregir ---------- */

const REPAIR_SYSTEM = `Eres un ingeniero que corrige proyectos de software. Recibes la petición del usuario, la respuesta con los archivos y una lista de problemas detectados por un programa de verificación (son reales, salvo que sea evidente un falso positivo).
Devuelve SOLO los archivos que haya que cambiar, COMPLETOS y corregidos. Antes de cada bloque de código escribe en una línea su ruta en negrita, por ejemplo: **server.js**. No expliques nada, no repitas archivos que están bien, no dejes marcadores como "...".
Si no hay nada que corregir, responde exactamente: OK`;

export async function checkAndFix(message: string, draft: string, history: ChatMsg[], onStatus: (s: string) => void): Promise<string> {
  const map = new Map<string, CodeFile>();
  for (const m of history.filter((x) => x.role === "assistant").slice(-3)) {
    for (const f of extractFiles(m.content).files) map.set(f.path, f);
  }
  const cur = extractFiles(draft);
  if (!cur.files.length) return "";
  const targets = new Set<string>();
  for (const f of cur.files) { map.set(f.path, f); targets.add(f.path); }

  let problems = validate(map, targets, cur.truncated);
  if (!problems.length) return "";
  const first = problems.length;
  onStatus(`Revisando el código: ${first} problema(s) detectados, corrigiendo`);

  const changed = new Map<string, CodeFile>();
  for (let round = 0; round < 2 && problems.length; round++) {
    let out = "";
    try {
      out = (
        await geminiChain(
          REPAIR_SYSTEM,
          [{ role: "user", parts: [{ text: `PETICIÓN:\n${message}\n\nRESPUESTA ORIGINAL:\n${draft}\n\nPROBLEMAS DETECTADOS:\n- ${problems.join("\n- ")}` }] }],
          60000,
          100000,
          "medium",
          16000
        )
      ).trim();
    } catch {
      break;
    }
    if (/^OK\b/i.test(out)) break;
    const fixes = extractFiles(out).files;
    if (!fixes.length) break;
    for (const f of fixes) { map.set(f.path, f); changed.set(f.path, f); targets.add(f.path); }
    onStatus("Verificando de nuevo el código corregido");
    problems = validate(map, targets, false);
  }
  if (!changed.size) return "";

  let txt = `\n\n---\n\n**Revisión automática:** encontré ${first} problema(s) en el código anterior y corregí estos archivos. **Usa estas versiones en lugar de las anteriores:**\n\n`;
  const viaShell = /<<\s*['"]?EOF/.test(draft);
  for (const f of changed.values()) {
    txt += viaShell
      ? `**${f.path}**\n\n${F}bash\ncat > ${f.path} <<'EOF'\n${f.code}\nEOF\n${F}\n\n`
      : `**${f.path}**\n\n${F}${f.lang}\n${f.code}\n${F}\n\n`;
  }
  if (problems.length) txt += `Avisos que quedan por revisar:\n${problems.map((p) => `- ${p}`).join("\n")}\n`;
  return txt;
}
