export type HealthReply = {
  ok: boolean;
  reply: string;
  error?: string;
  triage?: { level?: number };
};

// Lee la respuesta de /api/health. Si llega en modo "etapas" (ndjson), avisa cada etapa;
// si llega como JSON normal, funciona igual que antes.
export async function readHealthStream(res: Response, onStage: (stage: string) => void): Promise<HealthReply> {
  const type = res.headers.get("content-type") || "";
  if (!type.includes("ndjson") || !res.body) return (await res.json()) as HealthReply;

  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let final: HealthReply | null = null;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i = buf.indexOf("\n");
    while (i >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (line) {
        try {
          const o = JSON.parse(line);
          if (typeof o.stage === "string") onStage(o.stage);
          else if (o.final) final = o.final as HealthReply;
        } catch {}
      }
      i = buf.indexOf("\n");
    }
  }
  if (!final) throw new Error("Sin respuesta");
  return final;
}
