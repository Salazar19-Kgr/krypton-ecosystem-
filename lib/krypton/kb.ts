/* eslint-disable @typescript-eslint/no-explicit-any */
import { localCodeKb } from "./codekb-local";

const CODE_PREFIX = "Code · ";

type Row = { title: string; kind: string; content: string };

export async function kbContext(supabase: any, message: string, scope: "core" | "code" = "core"): Promise<string> {
  try {
    const q = message.replace(/\s+/g, " ").trim().slice(0, 300);
    if (q.length < 6) return "";
    const isCode = (t: unknown) => String(t ?? "").startsWith(CODE_PREFIX);
    let rows: Row[] = [];
    try {
      const { data, error } = await supabase.rpc("kb_search", { q, lim: 12 });
      if (!error && Array.isArray(data)) {
        rows = (data as Row[]).filter((r) => (scope === "code" ? isCode(r.title) : !isCode(r.title))).slice(0, scope === "code" ? 4 : 3);
      }
    } catch {
      rows = [];
    }
    if (scope === "code") {
      const have = new Set(rows.map((r) => String(r.title)));
      for (const e of localCodeKb(q, 4 - rows.length)) {
        if (!have.has(e.title)) rows.push({ title: e.title, kind: e.kind, content: e.content });
      }
    }
    if (!rows.length) return "";
    const items = rows.map(
      (r) =>
        "### " +
        String(r.title ?? "").replace(CODE_PREFIX, "") +
        (scope === "core" ? " (" + r.kind + ")" : "") +
        "\n" +
        String(r.content).slice(0, scope === "code" ? 2200 : 1800)
    );
    const head =
      scope === "code"
        ? "[BIBLIOTECA DE KRYPTON CODE: material revisado por el equipo, relacionado con la petición. Úsalo como base y adáptalo al lenguaje, sistema y objetivo de la persona; si no aplica, ignóralo sin mencionarlo.]\n"
        : "[BASE DE MODELOS Y CONOCIMIENTO DE KRYPTON: material revisado por el equipo y relacionado con la petición. Úsalo como base y adáptalo a lo que pide el usuario; si no aplica, ignóralo sin mencionarlo.]\n";
    return head + items.join("\n\n") + "\n[FIN DE LA BASE]\n\n";
  } catch {
    return "";
  }
}

export async function kbRules(supabase: any): Promise<string> {
  try {
    const { data, error } = await supabase.rpc("kb_rules");
    if (error || typeof data !== "string" || !data.trim()) return "";
    return "REGLAS ADICIONALES DEL EQUIPO DE KRYPTON (obligatorias):\n" + data.slice(0, 4000) + "\n\n";
  } catch {
    return "";
  }
}
