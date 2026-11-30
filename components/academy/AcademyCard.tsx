"use client";

import { Constellation } from "@/components/platform/Fx";

export default function AcademyCard() {
  return (
    <div className="k-glass-card relative isolate block w-full overflow-hidden rounded-3xl p-6 text-left">
      <Constellation className="pointer-events-none absolute inset-0 -z-10 h-full w-full" count={18} link={95} hue={225} hubs={2} intensity={0.9} />
      <div className="flex items-center justify-between">
        <p className="krypton-eyebrow">KRYPTON ACADEMY</p>
        <span
          className="rounded-full px-3 py-1 text-[10px] tracking-wide"
          style={{ color: "#bae6fd", background: "rgba(56,189,248,0.17)", border: "1px solid rgba(56,189,248,0.45)" }}
        >
          Próximamente
        </span>
      </div>
      <h3 className="mt-4 pb-3 text-lg font-medium">KRYPTON BUSAKA</h3>
    </div>
  );
}
