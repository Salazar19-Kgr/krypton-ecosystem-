import { createClient } from "@/lib/supabase/server";
import { classifyStudy } from "@/lib/krypton/intent";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return Response.json({ study: false, label: "", conf: 0 }, { status: 401 });
    const body = (await request.json()) as { message?: string };
    const message = String(body.message ?? "").trim();
    if (!message) return Response.json({ study: false, label: "", conf: 0 });
    return Response.json(await classifyStudy(message));
  } catch {
    return Response.json({ study: false, label: "", conf: 0 });
  }
}
