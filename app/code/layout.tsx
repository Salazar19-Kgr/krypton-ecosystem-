import type { ReactNode } from "react";
import { requirePlan } from "@/lib/guard";

export const dynamic = "force-dynamic";

export default async function CodeLayout({ children }: { children: ReactNode }) {
  await requirePlan("code");
  return children;
}
