"use client";

import { Children, isValidElement, useEffect, useRef, useState, type ComponentProps } from "react";
import CodeBlock from "./CodeBlock";
import { downloadFile } from "@/lib/docs/export";

const PAPER = "#f7f5ef";
const DARK = "#1c1b19";
const BTN = "rounded-full border border-white/15 px-3 py-1.5 text-xs text-white/75 transition hover:border-white/30 hover:text-white";

const MERMAID_CFG = {
  startOnLoad: false,
  theme: "base",
  securityLevel: "strict",
  suppressErrorRendering: true,
  htmlLabels: false,
  themeVariables: {
    background: DARK,
    primaryColor: "#2b2926",
    primaryBorderColor: "#d97757",
    primaryTextColor: "#f4f1ea",
    secondaryColor: "#2b2926",
    tertiaryColor: "#232220",
    lineColor: "#cfc9bd",
    textColor: "#f4f1ea",
    fontFamily: "Arial, Helvetica, sans-serif",
    fontSize: "15px",
    edgeLabelBackground: DARK,
    clusterBkg: "#232220",
    clusterBorder: "#5a554c",
  },
  flowchart: { htmlLabels: false, curve: "linear", padding: 12 },
};

type Kind = "mermaid" | "svg";

function parse(children: unknown): { lang: Kind; code: string } | null {
  const el = Children.toArray(children as never)[0];
  if (!isValidElement(el)) return null;
  const p = el.props as { className?: string; children?: unknown };
  const m = /language-(\w+)/.exec(p.className ?? "");
  const lang = m?.[1].toLowerCase();
  if (lang !== "mermaid" && lang !== "svg") return null;
  const code = Children.toArray(p.children as never)
    .map((x) => (typeof x === "string" ? x : ""))
    .join("")
    .replace(/\n$/, "");
  return { lang, code };
}

/** Limpia un SVG escrito por la IA: sin scripts, sin eventos, sin enlaces externos. Devuelve null si aún está incompleto. */
function cleanSvg(src: string): string | null {
  const doc = new DOMParser().parseFromString(src, "image/svg+xml");
  const root = doc.documentElement;
  if (!root || root.nodeName.toLowerCase() !== "svg" || doc.querySelector("parsererror")) return null;
  doc.querySelectorAll("script,foreignObject,iframe,object,embed,audio,video,image").forEach((n) => n.remove());
  doc.querySelectorAll("style").forEach((s) => {
    s.textContent = (s.textContent ?? "").replace(/@import[^;]*;?/g, "").replace(/url\(\s*(?!['"]?#)[^)]*\)/g, "");
  });
  doc.querySelectorAll("*").forEach((n) => {
    for (const a of Array.from(n.attributes)) {
      const name = a.name.toLowerCase();
      const v = a.value.trim().toLowerCase();
      if (name.startsWith("on")) n.removeAttribute(a.name);
      else if ((name === "href" || name === "xlink:href") && !v.startsWith("#")) n.removeAttribute(a.name);
      else if (/javascript:|data:|url\(\s*['"]?https?:/.test(v)) n.removeAttribute(a.name);
    }
  });
  if (!root.getAttribute("xmlns")) root.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  if (!root.getAttribute("viewBox")) {
    const w = parseFloat(root.getAttribute("width") || "") || 600;
    const h = parseFloat(root.getAttribute("height") || "") || 450;
    root.setAttribute("viewBox", "0 0 " + w + " " + h);
  }
  root.removeAttribute("width");
  root.removeAttribute("height");
  return new XMLSerializer().serializeToString(root);
}

async function toPng(svg: string, bg: string): Promise<Blob | null> {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  if (doc.querySelector("parsererror")) return null;
  const root = doc.documentElement;
  const v = (root.getAttribute("viewBox") || "0 0 600 450").trim().split(/\s+/).map(Number);
  const w = v[2] || 600;
  const h = v[3] || 450;
  const k = Math.min(3, 2400 / Math.max(w, h));
  root.setAttribute("width", String(Math.round(w * k)));
  root.setAttribute("height", String(Math.round(h * k)));
  const img = new Image();
  await new Promise<void>((ok, fail) => {
    img.onload = () => ok();
    img.onerror = () => fail(new Error("img"));
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(root));
  });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * k);
  canvas.height = Math.round(h * k);
  const g = canvas.getContext("2d");
  if (!g) return null;
  g.fillStyle = bg;
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(img, 0, 0, canvas.width, canvas.height);
  return await new Promise<Blob | null>((res) => canvas.toBlob((b) => res(b), "image/png"));
}

function Diagram({ lang, code }: { lang: Kind; code: string }) {
  const [svg, setSvg] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [flash, setFlash] = useState("");
  const seq = useRef(0);

  // Mientras la respuesta llega, el código está incompleto: se reintenta en cada cambio y solo se rinde si queda quieto
  useEffect(() => {
    let dead = false;
    setStale(false);
    const giveUp = setTimeout(() => {
      if (!dead) setStale(true);
    }, 6000);
    const t = setTimeout(
      async () => {
        if (lang === "svg") {
          const s = cleanSvg(code);
          if (!dead && s) setSvg(s);
          return;
        }
        try {
          const mermaid = (await import("mermaid")).default;
          mermaid.initialize(MERMAID_CFG as never);
          const r = await mermaid.render("kd" + Date.now().toString(36) + seq.current++, code);
          if (!dead) setSvg(r.svg);
        } catch {
          /* texto incompleto: se vuelve a intentar con el siguiente trozo */
        }
      },
      lang === "svg" ? 120 : 450
    );
    return () => {
      dead = true;
      clearTimeout(t);
      clearTimeout(giveUp);
    };
  }, [lang, code]);

  const bg = lang === "svg" ? PAPER : DARK;
  const say = (m: string) => {
    setFlash(m);
    setTimeout(() => setFlash(""), 1800);
  };

  async function png() {
    if (!svg) return;
    say("Creando imagen…");
    try {
      const b = await toPng(svg, bg);
      if (!b) throw new Error("png");
      downloadFile(b, "krypton-dibujo.png", "image/png");
      say("PNG listo");
    } catch {
      say("No se pudo crear la imagen");
    }
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      say("Copiado");
    } catch {
      say("No se pudo copiar");
    }
  }

  return (
    <div className="my-3">
      <div
        className={"overflow-x-auto rounded-2xl border " + (svg && lang === "svg" ? "border-black/10" : "border-white/10")}
        style={{ background: svg ? bg : DARK }}
      >
        {svg ? (
          <div className={"p-3 " + (zoom ? "min-w-[860px]" : "")}>
            {lang === "svg" ? (
              <img alt="Dibujo" className="h-auto w-full" src={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg)} />
            ) : (
              <div className="[&_svg]:h-auto [&_svg]:max-w-full" dangerouslySetInnerHTML={{ __html: svg }} />
            )}
          </div>
        ) : stale ? (
          <pre className="whitespace-pre-wrap p-3 text-xs text-white/70">{code}</pre>
        ) : (
          <p className="p-4 text-sm text-white/55">Dibujando…</p>
        )}
      </div>
      {svg && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button type="button" className={BTN} onClick={png}>Descargar PNG</button>
          <button type="button" className={BTN} onClick={() => downloadFile(svg, "krypton-dibujo.svg", "image/svg+xml;charset=utf-8")}>SVG</button>
          <button type="button" className={BTN} onClick={() => setZoom((z) => !z)}>{zoom ? "Ajustar" : "Ampliar"}</button>
          <button type="button" className={BTN} onClick={copyCode}>Copiar código</button>
          {flash && <span className="text-xs text-white/60">{flash}</span>}
        </div>
      )}
    </div>
  );
}

/** Reemplaza el bloque de código: si es ```mermaid o ```svg lo dibuja; cualquier otro código sigue igual. */
export default function PreSwitch(props: ComponentProps<typeof CodeBlock>) {
  const d = parse((props as { children?: unknown }).children);
  if (!d) return <CodeBlock {...props} />;
  return <Diagram lang={d.lang} code={d.code} />;
}
