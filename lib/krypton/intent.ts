// Clasificador de intención: ¿la persona hace una tarea universitaria o solo consulta/investiga?
// Una llamada mínima a Gemini (sin razonamiento, con tiempo máximo corto). Si falla, se asume que NO es tarea.
import { geminiChain } from "./llm";
import { FAMILIES, norm } from "./careers";

export type StudyGuess = { study: boolean; label: string; conf: number };

const system = () =>
  "Eres un clasificador silencioso. Decide si el mensaje es TRABAJO ACADÉMICO UNIVERSITARIO que la persona debe resolver o entregar como estudiante de una carrera: tarea, taller, informe, examen, exposición, proyecto de una materia, tesis o trabajo de grado.\n" +
  "NO lo es: curiosidad, investigar o aprender un tema, preguntas generales, trabajo profesional o de empresa, proyectos personales, charla, recetas, salud, noticias, ni cualquier mensaje sin señal clara de ser un deber universitario. Ante la duda, study=false.\n" +
  "Si es universitario, indica la carrera más probable con su id de esta lista: " +
  FAMILIES.map((f) => f.id + "=" + f.name).join(", ") +
  ", y la rama o especialidad si se deduce (vacía si no). conf es tu seguridad de 0 a 100.\n" +
  'Responde SOLO con JSON, sin texto extra: {"study":false,"family":"","branch":"","conf":0}';

export async function classifyStudy(message: string): Promise<StudyGuess> {
  const none: StudyGuess = { study: false, label: "", conf: 0 };
  try {
    const raw = await geminiChain(
      system(),
      [{ role: "user", parts: [{ text: message.slice(0, 700) }] }],
      4000,
      5000,
      "minimal",
      160
    );
    const m = /\{[\s\S]*\}/.exec(raw);
    if (!m) return none;
    const j = JSON.parse(m[0]) as { study?: unknown; family?: unknown; branch?: unknown; conf?: unknown };
    if (j.study !== true) return none;
    const conf = Math.max(0, Math.min(100, Number(j.conf) || 0));
    const fam = FAMILIES.find((f) => f.id === j.family);
    let label = "";
    if (fam) {
      const nb = norm(String(j.branch ?? "")).trim();
      const b = nb
        ? fam.branches.find((x) => {
            const n = norm(x.name).trim();
            return n === nb || n.includes(nb) || nb.includes(n);
          })
        : undefined;
      label = b ? fam.name + " › " + b.name : fam.name;
    }
    return { study: true, label, conf };
  } catch {
    return none;
  }
}
