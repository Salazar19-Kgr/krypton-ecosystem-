const API = "https://api.github.com";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const BLOCK = /(nmap|masscan|hping|xmrig|stratum\+|slowloris|:\(\)\s*\{|\bddos\b)/i;

export type SandboxRun = { exit: number | null; output: string; timedOut: boolean; error?: string };

export const sandboxReady = () => !!(process.env.GH_SANDBOX_TOKEN && process.env.GH_SANDBOX_REPO);

function b64(s: string) {
  const b = new TextEncoder().encode(s);
  let bin = "";
  for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(bin);
}

const clip = (s: string) => (s.length > 5000 ? s.slice(0, 1500) + "\n[... recortado ...]\n" + s.slice(-3300) : s);
const fail = (error: string): SandboxRun => ({ exit: null, output: "", timedOut: false, error });

export async function runInSandbox(lang: string, script: string, onStatus: (s: string) => void): Promise<SandboxRun> {
  const token = process.env.GH_SANDBOX_TOKEN;
  const repo = process.env.GH_SANDBOX_REPO;
  if (!token || !repo) return fail("el entorno de pruebas no está configurado");
  if (script.length > 30000) return fail("el script de prueba es demasiado largo");
  if (BLOCK.test(script)) return fail("el script fue bloqueado por seguridad");

  const H = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "krypton-code",
  };
  const base = `${API}/repos/${repo}/actions`;
  const rid = crypto.randomUUID().slice(0, 8);

  const d = await fetch(`${base}/workflows/run.yml/dispatches`, {
    method: "POST",
    headers: { ...H, "Content-Type": "application/json" },
    body: JSON.stringify({ ref: "main", inputs: { rid, lang, script: b64(script) } }),
  });
  if (d.status !== 204) return fail(`GitHub respondió ${d.status} al iniciar`);
  onStatus("Preparando el entorno de pruebas");

  let runId = 0;
  for (let i = 0; i < 5 && !runId; i++) {
    await sleep(3200);
    const r = await fetch(`${base}/workflows/run.yml/runs?event=workflow_dispatch&per_page=10`, { headers: H });
    if (!r.ok) continue;
    const j = (await r.json()) as { workflow_runs?: { id: number; display_title?: string; name?: string }[] };
    runId = j.workflow_runs?.find((x) => `${x.display_title ?? ""} ${x.name ?? ""}`.includes(rid))?.id ?? 0;
  }
  if (!runId) return fail("no encontré la ejecución en GitHub");

  let done = false;
  for (let i = 0; i < 11 && !done; i++) {
    await sleep(5000);
    const r = await fetch(`${base}/runs/${runId}`, { headers: H });
    if (r.ok) done = ((await r.json()) as { status?: string }).status === "completed";
    if (i === 1 && !done) onStatus("Ejecutando en el entorno limpio");
  }
  if (!done) {
    await fetch(`${base}/runs/${runId}/cancel`, { method: "POST", headers: H }).catch(() => {});
    return { exit: null, output: "", timedOut: true };
  }

  const jr = await fetch(`${base}/runs/${runId}/jobs`, { headers: H });
  const jobId = jr.ok ? ((await jr.json()) as { jobs?: { id: number }[] }).jobs?.[0]?.id : 0;
  if (!jobId) return fail("no pude leer el trabajo");
  let txt = "";
  for (let i = 0; i < 2 && !txt; i++) {
    const lr = await fetch(`${base}/jobs/${jobId}/logs`, { headers: H });
    if (lr.ok) txt = await lr.text();
    else await sleep(2000);
  }
  if (!txt) return fail("no pude leer el resultado");

  const lines = txt.split("\n").map((l) => l.replace(/^\uFEFF?\d{4}-\d\d-\d\dT[\d:.]+Z ?/, ""));
  const bi = lines.findIndex((l) => l.includes("KRYPTBEGIN"));
  const ei = lines.findIndex((l) => l.includes("KRYPTEXIT"));
  if (bi < 0 || ei < 0) return { exit: null, output: clip(lines.slice(-40).join("\n")), timedOut: false };
  const code = parseInt(lines[ei].slice(lines[ei].indexOf("KRYPTEXIT") + 9), 10);
  return { exit: Number.isFinite(code) ? code : null, output: clip(lines.slice(bi + 1, ei).join("\n").trim()), timedOut: false };
}
