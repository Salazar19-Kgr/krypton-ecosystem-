import { redirect } from "next/navigation";
import { canUse, type PaidModule } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";

/**
 * Impide entrar a un módulo de pago: sin el plan, el servidor rebota al inicio antes de dibujar nada
 * y allí sale el aviso. Si no se puede leer el plan, deja pasar (la API del módulo lo exige igual).
 */
export async function requirePlan(mod: PaidModule) {
  let blocked = false;
  try {
    const supabase = await createClient();
    const { data: u } = await supabase.auth.getUser();
    if (u.user) {
      const { data, error } = await supabase.rpc("my_plan");
      blocked = !error && !canUse(typeof data === "string" ? data : "free", mod);
    }
  } catch {
    blocked = false;
  }
  // Fuera del try: redirect() funciona lanzando una señal que no se debe capturar.
  if (blocked) redirect("/dashboard?aviso=" + mod);
}
