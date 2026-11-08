/* eslint-disable @typescript-eslint/no-explicit-any */
export async function healthKbContext(supabase: any, text: string): Promise<string> {
  try {
    const q = text.replace(/\s+/g, " ").trim().slice(0, 300);
    if (q.length < 6) return "";
    const { data, error } = await supabase.rpc("kb_health_search", { q, lim: 4 });
    if (error || !Array.isArray(data) || data.length === 0) return "";
    const rows = (data as { title: string; content: string }[]).map(
      (r) => "### " + r.title + "\n" + String(r.content).slice(0, 900)
    );
    return (
      "\n\n[BIBLIOTECA MÉDICA DE KRYPTON HEALTH (medicamentos comercializados en Venezuela): material del equipo relacionado con la consulta. Úsalo como apoyo para elegir medicamentos y precauciones, usando los nombres que se usan en Venezuela (por ejemplo acetaminofén). No copies el texto ni menciones esta biblioteca; si no aplica al caso, ignórala. Estos documentos no incluyen dosis.]\n" +
      rows.join("\n\n") +
      "\n[FIN DE LA BIBLIOTECA]\n"
    );
  } catch {
    return "";
  }
}
