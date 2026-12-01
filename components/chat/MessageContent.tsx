"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import PreSwitch from "./DiagramBlock";
import GenImage from "./GenImage";
import {
  downloadFile,
  extractSources,
  hasTable,
  markdownToText,
  mimeFor,
  slugify,
  splitSegments,
  tablesToCsv,
  titleOf,
} from "@/lib/docs/export";

const IB = "rounded-lg p-2 text-white/55 transition hover:bg-white/10 hover:text-white";
const BTN_MAIN = "rounded-full bg-white px-5 py-2.5 text-sm font-medium text-black transition hover:bg-white/90";
const BTN_GHOST = "rounded-full border border-white/15 px-4 py-2.5 text-sm text-white/80 transition hover:border-white/30 hover:text-white";
const ICO = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const IconCopy = () => (
  <svg {...ICO} className="h-5 w-5">
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15V5a2 2 0 0 1 2-2h8" />
  </svg>
);
const IconDown = () => (
  <svg {...ICO} className="h-5 w-5">
    <path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" />
  </svg>
);
const IconThumb = ({ flip }: { flip?: boolean }) => (
  <svg {...ICO} className={"h-5 w-5" + (flip ? " rotate-180" : "")}>
    <path d="M7 11v9H4v-9h3zm0 0 4-8c1.5 0 2.5 1 2.5 2.5V9h5a2 2 0 0 1 2 2.3l-1 6A2 2 0 0 1 17.5 19H7" />
  </svg>
);

import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Props = { content: string; markdown?: boolean };

const formatSize = (text: string) => {
  const bytes = new Blob([text]).size;
  return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;
};

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

function SourceIcon({ url }: { url: string }) {
  const host = hostOf(url);
  return (
    <span className="krypton-fav" aria-hidden="true">
      {host.charAt(0).toUpperCase()}
      <img
        src={`https://www.google.com/s2/favicons?domain=${host}&sz=64`}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={(event) => {
          event.currentTarget.style.display = "none";
        }}
      />
    </span>
  );
}

export default function MessageContent({ content, markdown }: Props) {
  const [flash, setFlash] = useState("");
  const [open, setOpen] = useState(false);
  const [vote, setVote] = useState<"up" | "down" | null>(null);
  const pathname = usePathname() || "";

  function sendVote(v: "up" | "down") {
    const next = vote === v ? null : v;
    setVote(next);
    try {
      let h = 0;
      for (let i = 0; i < content.length; i++) h = (h * 31 + content.charCodeAt(i)) | 0;
      const key = String(h) + ":" + content.length;
      const supabase = createClient();
      if (next === null) {
        supabase.from("message_feedback").delete().eq("key", key).then(() => {});
      } else {
        supabase
          .from("message_feedback")
          .upsert(
            { key, module: pathname.split("/")[1] || "chat", vote: next === "up" ? 1 : -1, reply: content.slice(0, 4000) },
            { onConflict: "user_id,key" }
          )
          .then(() => {});
      }
    } catch {
      /* el voto es opcional */
    }
  }
  const [fmt, setFmt] = useState<boolean | null>(null);
  const box = useRef<HTMLDivElement>(null);

  if (!markdown) return <p className="krypton-plain">{content}</p>;

  const { body, sources } = extractSources(content);
  const segments = splitSegments(body);
  const md = segments
    .filter((s): s is { type: "md"; text: string } => s.type === "md")
    .map((s) => s.text)
    .join("\n\n")
    .trim();

  const say = (label: string) => {
    setFlash(label);
    setTimeout(() => setFlash(""), 1800);
  };

  async function copy() {
    try {
      await navigator.clipboard.writeText(markdownToText(md || content));
      say("Copiado");
    } catch {
      say("No se pudo copiar");
    }
  }

  async function pdf() {
    say("Creando PDF…");
    try {
      const { markdownToPdf } = await import("@/lib/docs/pdf");
      const title = titleOf(md);
      downloadFile(markdownToPdf(md, { title }) as BlobPart, `${slugify(title)}.pdf`, "application/pdf");
      say("PDF listo");
    } catch {
      say("No se pudo crear el PDF");
    }
  }

  function txt() {
    downloadFile(markdownToText(md), `${slugify(titleOf(md))}.txt`, "text/plain;charset=utf-8");
    say("TXT listo");
  }

  function mdFile() {
    downloadFile(md, `${slugify(titleOf(md))}.md`, "text/markdown;charset=utf-8");
    say("Markdown listo");
  }

  function csv() {
    const data = tablesToCsv(md);
    if (data) {
      downloadFile(data, `${slugify(titleOf(md))}.csv`, "text/csv;charset=utf-8");
      say("CSV listo");
    }
  }

  const showCard = fmt === true;

  function word() {
    try {
      const html = Array.from(box.current?.querySelectorAll(".krypton-md") ?? [])
        .map((n) => n.innerHTML)
        .join("\n");
      const title = titleOf(md);
      const doc =
        '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>' +
        title +
        "</title><style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt;color:#111}h1,h2,h3{color:#1f3a5f}table{border-collapse:collapse;width:100%}th,td{border:1px solid #888;padding:6px;vertical-align:top}th{background:#e8eef5}</style></head><body>" +
        html +
        "</body></html>";
      downloadFile("\ufeff" + doc, `${slugify(title)}.doc`, "application/msword");
      say("Word listo");
    } catch {
      say("No se pudo crear el Word");
    }
  }

  return (
    <div ref={box}>
      {segments.map((segment, index) =>
        segment.type === "md" ? (
          <div key={index} className="krypton-md">
            <ReactMarkdown components={{ pre: PreSwitch, img: ({ src, alt }) => <GenImage src={src} alt={alt} /> }} remarkPlugins={[remarkGfm, [remarkMath, { singleDollarTextMath: false }]]} rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false }]]}>{fixMath(segment.text)}</ReactMarkdown>
          </div>
        ) : (
          <div key={index} className="krypton-file-card">
            <div className="krypton-file-info">
              <strong>{segment.name}</strong>
              <small>{formatSize(segment.body)}</small>
            </div>
            <button
              type="button"
              className="k-glass-button"
              onClick={() => downloadFile(segment.body, segment.name, mimeFor(segment.name))}
            >
              Descargar
            </button>
          </div>
        )
      )}

      {sources.length > 0 && (
        <button type="button" className="krypton-sources-chip" onClick={() => setOpen(true)}>
          <span className="krypton-sources-icons">
            {sources.slice(0, 4).map((source) => (
              <SourceIcon key={source.url} url={source.url} />
            ))}
          </span>
          {sources.length} {sources.length === 1 ? "página web" : "páginas web"}
        </button>
      )}

      {open &&
        createPortal(
          <div className="krypton-sheet-backdrop" onClick={() => setOpen(false)}>
            <div
              className="krypton-sheet"
              role="dialog"
              aria-label="Páginas web consultadas"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="krypton-sheet-head">
                <strong>
                  {sources.length} {sources.length === 1 ? "página web" : "páginas web"}
                </strong>
                <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar">
                  ×
                </button>
              </div>
              <ul>
                {sources.map((source) => (
                  <li key={source.url}>
                    <a href={source.url} target="_blank" rel="noopener noreferrer">
                      <SourceIcon url={source.url} />
                      <span>
                        <b>{source.title}</b>
                        <small>{hostOf(source.url)}</small>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>,
          document.body
        )}

      {md && (
        <div className="mt-3">
          <div className="flex items-center gap-1">
            <button type="button" onClick={copy} aria-label="Copiar" title="Copiar" className={IB}>
              <IconCopy />
            </button>
            <button type="button" onClick={() => setFmt(!showCard)} aria-label="Descargar" title="Descargar" className={IB}>
              <IconDown />
            </button>
            <button
              type="button"
              onClick={() => sendVote("up")}
              aria-label="Buena respuesta"
              title="Buena respuesta"
              className={IB + (vote === "up" ? " !text-cyan-300" : "")}
            >
              <IconThumb />
            </button>
            <button
              type="button"
              onClick={() => sendVote("down")}
              aria-label="Mala respuesta"
              title="Mala respuesta"
              className={IB + (vote === "down" ? " !text-red-300" : "")}
            >
              <IconThumb flip />
            </button>
            {flash && <span className="ml-2 text-xs text-white/60">{flash}</span>}
          </div>

          {showCard && (
            <div className="mt-3 rounded-3xl border border-white/15 bg-white/[0.04] p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">¿En qué formato lo quieres?</p>
                  <p className="mt-1 text-xs text-white/55">Elige cómo llevarte este contenido.</p>
                </div>
                <button type="button" onClick={() => setFmt(false)} aria-label="Cerrar" className="px-1 text-lg leading-none text-white/50 hover:text-white">
                  ×
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={pdf} className={BTN_MAIN}>PDF</button>
                <button type="button" onClick={word} className={BTN_MAIN}>Word</button>
                <button type="button" onClick={txt} className={BTN_GHOST}>Texto</button>
                <button type="button" onClick={mdFile} className={BTN_GHOST}>Markdown</button>
                {hasTable(md) && <button type="button" onClick={csv} className={BTN_GHOST}>CSV</button>}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}


function fixMath(t: string): string {
  return t.replace(/^[ \t]*\$\$([^\n$]+?)\$\$[ \t]*$/gm, (_m: string, f: string) => "\n$$\n" + f.trim() + "\n$$\n");
}
