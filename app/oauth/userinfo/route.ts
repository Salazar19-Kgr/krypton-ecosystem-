import { open } from "@/lib/krypton/id/crypto";
import { jsonNoStore } from "@/lib/krypton/id/flow";

async function handle(request: Request): Promise<Response> {
  const auth = request.headers.get("authorization") ?? "";
  const token = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
  try {
    const p = token ? await open(token) : null;
    if (!p || p.typ !== "at") return jsonNoStore({ error: "invalid_token" }, 401, { "www-authenticate": 'Bearer error="invalid_token"' });
    return jsonNoStore(p.claims);
  } catch {
    return jsonNoStore({ error: "server_error" }, 503);
  }
}

export const GET = handle;
export const POST = handle;
