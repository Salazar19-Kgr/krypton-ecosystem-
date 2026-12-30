import type { ReactNode } from "react";
import { requirePlan } from "@/lib/guard";

export const dynamic = "force-dynamic";

export default async function MarusaLayout({ children }: { children: ReactNode }) {
  await requirePlan("marusa");
  return children;
}
