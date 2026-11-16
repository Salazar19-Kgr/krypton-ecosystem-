"use client";

import { isValidElement, useState, type ReactNode } from "react";

const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const C = { comment: "#7a8089", string: "#a5d6a7", kw: "#d97757", fn: "#8fc7e8", num: "#e6c07b", tag: "#e58f7b" };

const LABEL: Record<string, string> = {
  js: "JavaScript", javascript: "JavaScript", ts: "TypeScript", typescript: "TypeScript", tsx: "TSX", jsx: "JSX",
  py: "Python", python: "Python", html: "HTML", css: "CSS", json: "JSON", bash: "Bash", sh: "Shell", shell: "Shell",
  sql: "SQL", java: "Java", c: "C", cpp: "C++", cs: "C#", go: "Go", rust: "Rust", php: "PHP", yaml: "YAML", yml: "YAML",
  md: "Markdown", markdown: "Markdown", xml: "XML", kotlin: "Kotlin", swift: "Swift", ruby: "Ruby",
};

const HASH = new Set(["python", "py", "bash", "sh", "shell", "zsh", "yaml", "yml", "ruby", "rb", "toml", "dockerfile", "makefile", "r", "perl", "powershell"]);

const KW = new Set(
  ("function const let var return if else for while switch case break continue new class extends import export from default async await try catch finally throw typeof instanceof in of def elif lambda pass with as yield None True False null true false undefined self this public private protected static void int float double string bool boolean char long struct enum interface type package namespace using fn mut impl pub use match echo " +
    "SELECT FROM WHERE INSERT INTO VALUES UPDATE DELETE CREATE TABLE JOIN ON AND OR NOT NULL select from where insert into values update delete create table join and or not null").split(" ")
);

const BASE = String.raw`\/\/.*$|\/\*.*?\*\/|<!--.*?-->|"(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?|\x60(?:[^\x60\\]|\\.)*\x60?|<\/?[A-Za-z][\w-]*|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$][\w$]*\b`;

function tokRe(lang: string) {
  const hash = HASH.has(lang) ? String.raw`#.*$` : String.raw`#(?=\s).*$`;
  const dash = lang === "sql" ? String.raw`|--.*$` : "";
  return new RegExp("(" + hash + dash + "|" + BASE + ")", "g");
}

function paint(line: string, re: RegExp): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  re.lastIndex = 0;
  while ((m = re.exec(line))) {
    if (m[0] === "") {
      re.lastIndex++;
      continue;
    }
    if (m.index > last) out.push(line.slice(last, m.index));
    const t = m[0];
    let color: string | undefined;
    if (/^(\/\/|\/\*|<!--|#|--)/.test(t)) color = C.comment;
    else if (/^["'\x60]/.test(t)) color = C.string;
    else if (/^<\/?[A-Za-z]/.test(t)) color = C.tag;
    else if (/^\d/.test(t)) color = C.num;
    else if (KW.has(t)) color = C.kw;
    else if (line[re.lastIndex] === "(") color = C.fn;
    out.push(color ? <span key={m.index} style={{ color }}>{t}</span> : t);
    last = re.lastIndex;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}

function toText(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(toText).join("");
  if (isValidElement(node)) return toText((node.props as { children?: ReactNode }).children);
  return "";
}

const ico = { width: 14, height: 14, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const IconCopy = () => (
  <svg {...ico}>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15V5a2 2 0 0 1 2-2h8" />
  </svg>
);
const IconCheck = () => (
  <svg {...ico}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

export default function CodeBlock({ children }: { children?: ReactNode }) {
  const [copied, setCopied] = useState(false);
  const el = isValidElement(children) ? children : null;
  const props = (el ? el.props : {}) as { className?: string; children?: ReactNode };
  const lang = (String(props.className ?? "").match(/language-([\w+#-]+)/)?.[1] ?? "").toLowerCase();
  const code = toText(el ? props.children : children).replace(/\n$/, "");
  const re = tokRe(lang);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* sin permiso de portapapeles */
    }
  }

  return (
    <div style={{ margin: "0.9rem 0", borderRadius: 14, overflow: "hidden", border: "1px solid rgba(255,255,255,.12)", background: "rgba(0,0,0,.38)", textShadow: "none" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 8px 6px 14px", background: "rgba(255,255,255,.05)", borderBottom: "1px solid rgba(255,255,255,.08)" }}>
        <span style={{ fontFamily: MONO, fontSize: 12, color: "rgba(255,255,255,.6)" }}>{LABEL[lang] ?? (lang || "código")}</span>
        <button
          type="button"
          onClick={copy}
          aria-label="Copiar código"
          style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 10px", borderRadius: 8, fontSize: 12, color: copied ? "#8fd19e" : "rgba(255,255,255,.75)" }}
        >
          {copied ? <IconCheck /> : <IconCopy />}
          {copied ? "Copiado" : "Copiar"}
        </button>
      </div>
      <div style={{ overflowX: "auto", WebkitOverflowScrolling: "touch", padding: "12px 14px" }}>
        <div style={{ fontFamily: MONO, fontSize: 13, lineHeight: 1.65, whiteSpace: "pre", color: "rgba(255,255,255,.9)", minWidth: "max-content" }}>
          {code.split("\n").map((l, i) => (
            <div key={i} style={{ minHeight: "1.65em" }}>
              {paint(l, re)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
