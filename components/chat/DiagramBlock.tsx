"use client";

import { Children, isValidElement, useEffect, useRef, useState, type ComponentProps, type PointerEvent as RPointerEvent, type WheelEvent as RWheelEvent } from "react";
import { createPortal } from "react-dom";
import CodeBlock from "./CodeBlock";
import { downloadFile } from "@/lib/docs/export";

const PAPER = "#f7f5ef";
const DARK = "#1c1b19";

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

const ICO = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const CIRCLE = "flex h-12 w-12 items-center justify-center rounded-full bg-[#2b2b2b] text-white transition active:scale-95";
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

type ViewerProps = {
  onClose: () => void;
  onPng: () => void;
  onSvg: () => void;
  onCopy: () => void;
  onShare: () => void;
  flash: string;
  children: React.ReactNode;
};

/** Visor a pantalla completa: fondo negro, barra superior (cerrar, menú, descargar, compartir) y zoom con dos dedos. */
function Viewer({ onClose, onPng, onSvg, onCopy, onShare, flash, children }: ViewerProps) {
  const [t, setT] = useState({ s: 1, x: 0, y: 0 });
  const [menu, setMenu] = useState(false);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef({ d: 0, s: 1 });
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", key);
    };
  }, []);

  const dist = () => {
    const [a, b] = Array.from(pts.current.values());
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const down = (e: RPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2) pinch.current = { d: dist(), s: t.s };
  };
  const move = (e: RPointerEvent<HTMLDivElement>) => {
    const p = pts.current.get(e.pointerId);
    if (!p) return;
    const next = { x: e.clientX, y: e.clientY };
    pts.current.set(e.pointerId, next);
    if (pts.current.size === 2) {
      if (!pinch.current.d) return;
      const s = clamp((pinch.current.s * dist()) / pinch.current.d, 1, 6);
      setT((v) => (s === 1 ? { s, x: 0, y: 0 } : { ...v, s }));
    } else if (pts.current.size === 1) {
      const dx = next.x - p.x;
      const dy = next.y - p.y;
      setT((v) => (v.s > 1 ? { ...v, x: v.x + dx, y: v.y + dy } : v));
    }
  };
  const up = (e: RPointerEvent<HTMLDivElement>) => {
    pts.current.delete(e.pointerId);
    pinch.current.d = 0;
  };
  const wheel = (e: RWheelEvent<HTMLDivElement>) => {
    const s = clamp(t.s * (e.deltaY < 0 ? 1.15 : 0.87), 1, 6);
    setT(s === 1 ? { s, x: 0, y: 0 } : { ...t, s });
  };
  const dbl = () => setT((v) => (v.s > 1 ? { s: 1, x: 0, y: 0 } : { s: 2.5, x: 0, y: 0 }));

  const item = "block w-full px-4 py-3 text-left text-sm text-white hover:bg-white/10";

  return createPortal(
    <div className="fixed inset-0 z-[100] bg-black" role="dialog" aria-label="Dibujo">
      <div
        className="flex h-full w-full touch-none select-none items-center justify-center overflow-hidden"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onWheel={wheel}
        onDoubleClick={dbl}
      >
        <div
          style={{ transform: "translate(" + t.x + "px," + t.y + "px) scale(" + t.s + ")", width: "min(100vw, 1100px)" }}
          className="px-2 transition-transform duration-75"
        >
          {children}
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-4 pb-3 pt-[max(env(safe-area-inset-top),16px)]">
        <button type="button" onClick={onClose} aria-label="Cerrar" className={CIRCLE + " pointer-events-auto"}>
          <svg {...ICO} className="h-6 w-6">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <div className="pointer-events-auto relative flex items-center gap-3">
          <button type="button" onClick={() => setMenu((m) => !m)} aria-label="Más opciones" className={CIRCLE}>
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6">
              <circle cx="12" cy="5" r="1.8" />
              <circle cx="12" cy="12" r="1.8" />
              <circle cx="12" cy="19" r="1.8" />
            </svg>
          </button>
          <button type="button" onClick={onPng} aria-label="Descargar" className={CIRCLE}>
            <svg {...ICO} className="h-6 w-6">
              <path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" />
            </svg>
          </button>
          <button type="button" onClick={onShare} className="rounded-full bg-white px-6 py-3 text-base font-medium text-black transition active:scale-95">
            Compartir
          </button>
          {menu && (
            <div className="absolute right-0 top-14 w-56 overflow-hidden rounded-2xl border border-white/10 bg-[#222] py-1 shadow-xl">
              <button type="button" className={item} onClick={() => { setMenu(false); onPng(); }}>Descargar PNG</button>
              <button type="button" className={item} onClick={() => { setMenu(false); onSvg(); }}>Descargar SVG</button>
              <button type="button" className={item} onClick={() => { setMenu(false); onCopy(); }}>Copiar código</button>
            </div>
          )}
        </div>
      </div>

      {flash && (
        <div className="pointer-events-none absolute inset-x-0 bottom-10 flex justify-center">
          <span className="rounded-full bg-white/15 px-4 py-2 text-sm text-white backdrop-blur">{flash}</span>
        </div>
      )}
    </div>,
    document.body
  );
}

function Diagram({ lang, code }: { lang: Kind; code: string }) {
  const [svg, setSvg] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [open, setOpen] = useState(false);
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
      say("Imagen guardada");
    } catch {
      say("No se pudo crear la imagen");
    }
  }

  async function share() {
    if (!svg) return;
    try {
      const b = await toPng(svg, bg);
      if (!b) throw new Error("png");
      const file = new File([b], "krypton-dibujo.png", { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "Dibujo de Krypton" });
      } else {
        downloadFile(b, "krypton-dibujo.png", "image/png");
        say("Imagen guardada");
      }
    } catch {
      /* el usuario cerró el menú de compartir */
    }
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      say("Código copiado");
    } catch {
      say("No se pudo copiar");
    }
  }

  const picture =
    svg &&
    (lang === "svg" ? (
      <div className="rounded-2xl p-3" style={{ background: PAPER }}>
        <img alt="Dibujo" draggable={false} className="h-auto w-full" src={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg)} />
      </div>
    ) : (
      <div className="rounded-2xl p-3 [&_svg]:h-auto [&_svg]:max-w-full" style={{ background: DARK }} dangerouslySetInnerHTML={{ __html: svg }} />
    ));

  return (
    <div className="my-3">
      {svg ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Abrir dibujo"
          className={"block w-full overflow-hidden rounded-2xl border text-left transition active:scale-[0.99] " + (lang === "svg" ? "border-black/10" : "border-white/10")}
          style={{ background: bg }}
        >
          {picture}
        </button>
      ) : stale ? (
        <pre className="whitespace-pre-wrap rounded-2xl border border-white/10 p-3 text-xs text-white/70" style={{ background: DARK }}>{code}</pre>
      ) : (
        <p className="rounded-2xl border border-white/10 p-4 text-sm text-white/55" style={{ background: DARK }}>Dibujando…</p>
      )}
      {open && svg && (
        <Viewer
          onClose={() => setOpen(false)}
          onPng={png}
          onSvg={() => downloadFile(svg, "krypton-dibujo.svg", "image/svg+xml;charset=utf-8")}
          onCopy={copyCode}
          onShare={share}
          flash={flash}
        >
          {picture}
        </Viewer>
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
