"use client";

import { useEffect, useState } from "react";

const TEXT: Record<string, string> = {
  analyzing: "Analizando tu consulta",
  library: "Consultando la biblioteca médica",
  generating: "Preparando la respuesta",
  verifying: "Verificando respuesta",
  fixing: "Ajustando con la revisión de seguridad",
};

export default function HealthStatus({ stage }: { stage: string }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setT((n) => n + 1), 450);
    return () => clearInterval(id);
  }, []);
  return (
    <p className="px-1 text-sm text-white/70" role="status" aria-live="polite">
      {TEXT[stage] ?? TEXT.analyzing}
      <span className="inline-block w-4 text-left">{".".repeat(t % 4)}</span>
    </p>
  );
}
