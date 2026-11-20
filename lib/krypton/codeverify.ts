import { geminiStream } from "@/lib/krypton/geminiStream";
import { runInSandbox } from "@/lib/krypton/sandbox";

const MAX_RUNS = 2;
const LANGS = new Set(["bash", "python", "node", "ts", "go", "c", "cpp", "java", "ruby", "php"]);

const PLAN_SYS = [
  "Eres el verificador de Krypton Code. Recibes la petición de una persona y la respuesta con código que se le dio.",
  "Decide si se puede PROBAR de verdad en un contenedor Linux (Ubuntu) limpio, sin credenciales, sin interacción y en menos de 60 segundos.",
  "Escribe un script de prueba AUTOCONTENIDO que ejecute el código de la respuesta (copiándolo dentro del script si hace falta) y compruebe resultados reales.",
  "Imprime una línea 'PASS: ...' por cada cosa correcta y 'FAIL: ...' por cada fallo, y termina con código distinto de 0 si algo falla. Si es Java, la clase debe llamarse Main.",
  "runnable=no si: hace falta navegador o interfaz gráfica, servidores que no terminan, Termux/Android/pkg, despliegues, git push, bases de datos o servicios externos, claves o credenciales, comandos destructivos, escaneo o ataque de redes, minería, o la respuesta es solo explicación.",
  "Formato EXACTO, sin nada más:",
  "===RUNNABLE===",
  "yes o no",
  "===LANG===",
  "bash, python, node, ts, go, c, cpp, java, ruby o php",
  "===SCRIPT===",
  "(el script)",
].join("\n");

const FIX_SYS = [
  "Eres Krypton Code corrigiendo código tras una prueba real que falló. Recibes la petición, la respuesta original, el script de prueba y la salida REAL con su código de salida.",
  "Encuentra la causa raíz citando el error real. Si el fallo es del script de prueba y no del código, corrige el script.",
  "Formato EXACTO, sin nada más:",
  "===DIAGNOSIS===",
  "(causa en 1 o 2 frases)",
  "===FIXED===",
  "(la corrección en markdown: una línea explicando y el código corregido completo en bloques con su lenguaje)",
  "===SCRIPT===",
  "(script de prueba actualizado en el mismo lenguaje; si estaba bien, el mismo)",
].join("\n");

const ask = (system: string, user: string) =>
  geminiStream(system, [{ role: "user", parts: [{ text: user }] }], () => {});

function section(t: string, name: string): string {
  const m = t.match(new RegExp("===" + name + "===[ \\t]*\\n?([\\s\\S]*?)(?=\\n===[A-Z_]+===|$)"));
  return (m?.[1] ?? "").trim();
}
const unfence = (s: string) => s.replace(/^```[a-zA-Z]*\n?/, "").replace(/\n?```\s*$/, "").trim();
const fence = (l: string) => (l === "node" ? "js" : l);

export async function verifyCode(
  message: string,
  answer: string,
  onStatus: (s: string) => void,
  onText: (s: string) => void
): Promise<string> {
  let acc = "";
  const emit = (s: string) => {
    acc += s;
    onText(s);
  };

  onStatus("Revisando si puedo probar el código");
  const plan = await ask(PLAN_SYS, `PETICIÓN:\n${message.slice(0, 4000)}\n\nRESPUESTA ENTREGADA:\n${answer.slice(0, 16000)}`);
  if (!/yes/i.test(section(plan, "RUNNABLE"))) return "";
  const lang = section(plan, "LANG").toLowerCase().split(/\s/)[0];
  let script = unfence(section(plan, "SCRIPT"));
  if (!script || !LANGS.has(lang)) return "";

  emit("\n\n---\n### 🧪 Probando de verdad\nLo voy a ejecutar en un entorno limpio de Linux para comprobar que funciona, no solo suponerlo.\n");
  let fixed = false;

  for (let i = 1; i <= MAX_RUNS; i++) {
    emit(`\n**Prueba ${i}** · ${lang}\n\n\`\`\`${fence(lang)}\n${script}\n\`\`\`\n`);
    onStatus(`Ejecutando la prueba ${i}`);
    const r = await runInSandbox(lang, script, onStatus);
    if (r.error) {
      emit(`\n⚠️ No pude usar el entorno de pruebas (${r.error}). Queda sin verificar: pruébalo y dime qué te sale.\n`);
      return acc;
    }
    emit(`\n**Resultado real** (código de salida ${r.exit ?? "?"}${r.timedOut ? ", se agotó el tiempo" : ""}):\n\n\`\`\`text\n${r.output || "(sin salida)"}\n\`\`\`\n`);

    const passed = r.exit === 0 && !r.timedOut && !/^FAIL\b/m.test(r.output);
    if (passed) {
      emit(fixed ? "\n✅ Con la corrección, la prueba pasa. Usa esta versión corregida.\n" : "\n✅ Pasó la prueba: el código hace lo que debe.\n");
      return acc;
    }
    if (i === MAX_RUNS) {
      emit("\n⚠️ Sigue fallando. Dime el error que ves en tu equipo y lo atacamos con ese dato.\n");
      return acc;
    }

    onStatus("Buscando la causa del fallo");
    const fx = await ask(
      FIX_SYS,
      `PETICIÓN:\n${message.slice(0, 3000)}\n\nRESPUESTA ORIGINAL:\n${answer.slice(0, 12000)}\n\nSCRIPT DE PRUEBA:\n${script}\n\nSALIDA REAL (código ${r.exit}):\n${r.output}`
    );
    const diag = section(fx, "DIAGNOSIS");
    const fix = section(fx, "FIXED");
    const ns = unfence(section(fx, "SCRIPT"));
    if (!diag || !fix) {
      emit("\n⚠️ No logré diagnosticar el fallo automáticamente. Dime qué ves y lo revisamos.\n");
      return acc;
    }
    emit(`\n🔧 **Lo que falló:** ${diag}\n\n${fix}\n\nVuelvo a probar con la corrección.\n`);
    fixed = true;
    if (ns) script = ns;
  }
  return acc;
}
