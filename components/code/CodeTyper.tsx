"use client";

import { useEffect, useState } from "react";

const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

const SNIPPETS = [
  { file: "propina.js", code: "// calculadora de propinas\nfunction propina(cuenta, pct) {\n  const extra = cuenta * pct / 100;\n  return cuenta + extra;\n}\n\nconsole.log(propina(40, 15));" },
  { file: "saludo.py", code: "# un saludo con estilo\ndef saludar(nombre):\n    return \"Hola, \" + nombre\n\nprint(saludar(\"Krypton\"))" },
  { file: "boton.css", code: "/* boton con brillo */\n.boton {\n  background: #d97757;\n  border-radius: 999px;\n  transition: transform .2s;\n}" },
];

const KW = new Set(["function", "const", "let", "return", "def", "print", "console", "if", "else", "import", "from", "class", "await", "async", "log"]);
const SPLIT = /(\/\/.*|\/\*.*?(?:\*\/|$)|#(?![0-9a-fA-F]{3,6}\b).*|"[^"]*"?|'[^']*'?|\b\w+\b)/;

function paint(line: string) {
  const parts = line.split(SPLIT);
  return parts.map((p, i) => {
    if (!p) return null;
    let color: string | undefined;
    if (/^(\/\/|\/\*|#(?![0-9a-fA-F]{3,6}\b))/.test(p)) color = "#6f7a85";
    else if (/^["']/.test(p)) color = "#a5d6a7";
    else if (KW.has(p)) color = "#d97757";
    else if (/^\d+(\.\d+)?$/.test(p)) color = "#f2c46d";
    else if (/^\w+$/.test(p) && (parts[i + 1] ?? "").startsWith("(")) color = "#8fe7ff";
    return (
      <span key={i} style={color ? { color } : undefined}>
        {p}
      </span>
    );
  });
}

export default function CodeTyper() {
  const [view, setView] = useState({ s: 0, n: 0 });

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setView({ s: 0, n: SNIPPETS[0].code.length });
      return;
    }
    let s = 0;
    let n = 0;
    let alive = true;
    let t: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      if (!alive) return;
      const code = SNIPPETS[s].code;
      if (n < code.length) {
        n += 1;
        setView({ s, n });
        t = setTimeout(tick, code[n - 1] === "\n" ? 220 : 26 + Math.random() * 42);
      } else {
        t = setTimeout(() => {
          s = (s + 1) % SNIPPETS.length;
          n = 0;
          setView({ s, n: 0 });
          tick();
        }, 1800);
      }
    };
    tick();
    return () => {
      alive = false;
      if (t) clearTimeout(t);
    };
  }, []);

  const sn = SNIPPETS[view.s];
  const lines = sn.code.slice(0, view.n).split("\n");

  return (
    <div style={{ borderRadius: 16, border: "1px solid rgba(255,255,255,.1)", background: "rgba(0,0,0,.32)", overflow: "hidden", textAlign: "left" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 12px", borderBottom: "1px solid rgba(255,255,255,.08)" }}>
        {["#d9695f", "#e0b252", "#7fbf7f"].map((c) => (
          <span key={c} style={{ width: 8, height: 8, borderRadius: 99, background: c, opacity: 0.7 }} />
        ))}
        <span style={{ marginLeft: 8, fontSize: 11, color: "rgba(255,255,255,.45)", fontFamily: MONO }}>{sn.file}</span>
      </div>
      <pre style={{ margin: 0, padding: "10px 12px", minHeight: 176, fontFamily: MONO, fontSize: 12.5, lineHeight: 1.65, color: "rgba(255,255,255,.88)", whiteSpace: "pre-wrap" }}>
        {lines.map((l, i) => (
          <div key={i} style={{ display: "flex" }}>
            <span style={{ width: 22, flexShrink: 0, color: "rgba(255,255,255,.25)", userSelect: "none" }}>{i + 1}</span>
            <span>
              {paint(l)}
              {i === lines.length - 1 && <span className="kcode-caret" />}
            </span>
          </div>
        ))}
      </pre>
    </div>
  );
}

export function CodeThinking({ label }: { label?: string }) {
  const steps = ["Entendiendo lo que quieres crear", "Escribiendo el código", "Revisando errores", "Preparando la explicación"];
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((v) => (v + 1) % steps.length), 2600);
    return () => clearInterval(t);
  }, [steps.length]);
  return (
    <span className="kcode-think">
      <b>{"</>"}</b>
      <span>{label ?? steps[i]}</span>
      <i />
      <i />
      <i />
    </span>
  );
}
