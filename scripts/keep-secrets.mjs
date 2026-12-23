// Protege las claves del worker durante el despliegue.
//   node scripts/keep-secrets.mjs save     (ANTES de desplegar: anota qué claves hay; aborta si faltan)
//   node scripts/keep-secrets.mjs restore  (DESPUÉS: si falta alguna, la copia de la versión anterior)
//   node scripts/keep-secrets.mjs recover  (EMERGENCIA: recupera desde scripts/claves-respaldo.json)
// Nunca lee ni imprime el valor de una clave: solo nombres.
import { readFileSync, writeFileSync } from "node:fs";

const token = process.env.CLOUDFLARE_API_TOKEN;
// El ID de cuenta no es secreto; GitHub no lo tiene guardado.
const account = process.env.CLOUDFLARE_ACCOUNT_ID || "b9115ebb6652e53752ae8f04f1238978";
const worker = "krypton-ecosystem";
const minimum = Number(process.env.MIN_SECRETS || 20);
const file = process.env.KEEP_SECRETS_FILE || "keep-secrets.json";
const base = `https://api.cloudflare.com/client/v4/accounts/${account}/workers`;
const isSecret = (b) => b.type === "secret_text" || b.type === "plain_text";

async function api(path, options = {}) {
  const res = await fetch(base + path, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, ...options.headers },
    signal: AbortSignal.timeout(60000),
  });
  const data = await res.json();
  if (!data.success) throw new Error(`Cloudflare ${res.status}: ${JSON.stringify(data.errors).slice(0, 400)}`);
  return data.result;
}

const deployed = async () =>
  (await api(`/scripts/${worker}/deployments`)).deployments[0].versions[0].version_id;
const bindingsOf = async (id) => (await api(`/scripts/${worker}/versions/${id}`)).resources.bindings;

async function save() {
  const version = await deployed();
  const names = (await bindingsOf(version)).filter(isSecret).map((b) => b.name);
  console.log(`Versión en producción ${version}: ${names.length} claves.`);
  if (names.length < minimum)
    throw new Error(`Hay menos de ${minimum} claves. No se despliega: primero hay que restaurarlas.`);
  writeFileSync(file, JSON.stringify({ version, names }));
}

const restore = () => putBack(file);
const recover = () => putBack(new URL("./claves-respaldo.json", import.meta.url));

async function putBack(source) {
  const before = JSON.parse(readFileSync(source, "utf8"));
  const current = await bindingsOf(await deployed());
  const present = new Set(current.map((b) => b.name));
  const missing = before.names.filter((name) => !present.has(name));
  if (!missing.length) return console.log(`Las ${before.names.length} claves siguen en su sitio.`);

  console.log(`Faltan ${missing.length} claves. Restaurando desde ${before.version}...`);
  const bindings = [
    ...current.map((b) => ({ type: "inherit", name: b.name })),
    ...missing.map((name) => ({ type: "inherit", name, version_id: before.version })),
  ];
  await api(`/workers/${worker}/versions/latest?deploy=true`, {
    method: "PATCH",
    headers: { "Content-Type": "application/merge-patch+json" },
    body: JSON.stringify({ bindings }),
  });

  const after = new Set((await bindingsOf(await deployed())).map((b) => b.name));
  const lost = before.names.filter((name) => !after.has(name));
  if (lost.length) throw new Error(`NO se pudieron restaurar: ${lost.join(", ")} (están en la versión ${before.version})`);
  console.log(`Restauradas las ${missing.length} claves.`);
}

const task = { save, restore, recover }[process.argv[2]];
if (!task || !token || !account) {
  console.error("Uso: keep-secrets.mjs save|restore|recover (requiere CLOUDFLARE_API_TOKEN y CLOUDFLARE_ACCOUNT_ID)");
  process.exit(1);
}
task().catch((e) => {
  console.error(String(e.message || e));
  process.exit(1);
});
