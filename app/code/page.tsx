"use client";

import { memo, useEffect, useRef, useState } from "react";
import DocCard from "@/components/chat/DocCard";
import { DOC_MARK, chatToMarkdown } from "@/lib/docs/mdpdf";
import { wantsDoc } from "@/lib/krypton/codemode";
import { imagesToPdf, downloadBlob } from "@/lib/docs/imgpdf";
import CodeTyper, { CodeThinking } from "@/components/code/CodeTyper";
import Link from "next/link";
import KryptonShell from "@/components/layout/KryptonShell";
import ChatComposer, { type Attachment } from "@/components/chat/ChatComposer";
import TypedContent, { liveStamp } from "@/components/chat/TypedContent";
import MessageContent from "@/components/chat/MessageContent";
import ChatSky from "@/components/chat/ChatSky";
import { SparkIcon, ClockIcon } from "@/components/chat/ChatIcons";
import { createClient } from "@/lib/supabase/client";

type Message = {
  id: string;
  role: "user" | "model";
  content: string;
  error?: boolean;
  images?: string[];
  files?: string[];
  hadImage?: boolean;
};

const SUGGESTIONS = [
  "Diagnosticar una nevera que no enfría",
  "Resolver un problema de matemáticas",
  "Explicar un concepto de física",
];

const MAX_SIDE = 1280;
const MAX_FILES = 12;

async function fetchWithRetry(url: string, init: RequestInit): Promise<Response> {
  let last: Response | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, init);
      if (res.status !== 502 && res.status !== 503) return res;
      last = res;
    } catch (e) {
      if (attempt === 2) throw e;
    }
    await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
  }
  return last as Response;
}

async function prepareImage(file: File): Promise<Attachment> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
  return {
    id: crypto.randomUUID(),
    dataUrl,
    mimeType: "image/jpeg",
    data: dataUrl.split(",")[1],
  };
}

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const TEXT_FILE = /\.(txt|md|csv|json|xml|html?|css|js|ts|tsx|jsx|py|java|c|cpp|h|sql|log|ya?ml|ini|sh)$/i;

async function prepareFile(file: File): Promise<Attachment> {
  if (file.size > MAX_FILE_BYTES) throw new Error(`"${file.name}" pesa más de 8 MB.`);
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  const isText = file.type.startsWith("text/") || TEXT_FILE.test(file.name);
  if (!isPdf && !isText) {
    throw new Error(`"${file.name}": por ahora solo puedo leer imágenes, PDF y archivos de texto.`);
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return {
    id: crypto.randomUUID(),
    dataUrl: "",
    mimeType: isPdf ? "application/pdf" : "text/plain",
    data: btoa(binary),
    name: file.name,
    kind: "file",
  };
}

const Bubble = memo(function Bubble({ item }: { item: Message }) {
  const isUser = item.role === "user";
  const className = isUser
    ? "krypton-msg krypton-msg-user"
    : item.error
      ? "krypton-msg krypton-msg-bot krypton-msg-error"
      : "krypton-msg krypton-msg-bot";

  return (
    <div id={`msg-${item.id}`} className={isUser ? "flex justify-end scroll-mt-2" : "flex justify-start scroll-mt-2"}>
      <div className={className}>
        {item.images && item.images.length > 0 && (
          <div className="krypton-msg-imgs">
            {item.images.map((src, index) => (
              <img key={index} src={src} alt="Imagen adjunta" />
            ))}
          </div>
        )}
        {item.files && item.files.length > 0 && (
          <div className="krypton-msg-files">
            {item.files.map((name, index) => (
              <span key={index} className="krypton-file-chip">
                {name}
              </span>
            ))}
          </div>
        )}
        {!item.images?.length && !item.files?.length && item.hadImage && (
          <span className="krypton-msg-tag">Imagen adjunta</span>
        )}
        {item.content && item.content !== "[Imagen adjunta]" && (
          item.content.startsWith(DOC_MARK) && !isUser && !item.error ? <DocCard md={item.content.slice(DOC_MARK.length)} /> : <MessageContent content={item.content} markdown={!isUser && !item.error} />
        )}
      </div>
    </div>
  );
});

const QUICK: { t: string; p: string }[] = [];

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [status, setStatus] = useState("");
  const [prefill, setPrefill] = useState<{ text: string; n: number } | null>(
    null
  );
  const endRef = useRef<HTMLDivElement>(null);

  // Abrir una conversación guardada (/code?c=ID)
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("c");
    if (!id) return;
    setConversationId(id);
    createClient()
      .from("messages")
      .select("id,role,content,has_image")
      .eq("conversation_id", id)
      .order("created_at", { ascending: true })
      .then(({ data, error }) => {
        if (error) setNotice("No pude cargar los mensajes: " + error.message);
        const rows = (data ?? []) as {
          id: string;
          role: "user" | "model";
          content: string;
          has_image: boolean;
        }[];
        setMessages(
          rows.map((row) => ({
            id: row.id,
            role: row.role,
            content: row.content,
            hadImage: row.has_image,
          }))
        );
      });
  }, []);

  useEffect(() => {
    const last = messages[messages.length - 1];
    if (last && last.role === "model") {
      document
        .getElementById(`msg-${last.id}`)
        ?.scrollIntoView({ block: "start", behavior: "smooth" });
    } else {
      endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
    }
  }, [messages, loading]);

  function push(
    role: Message["role"],
    content: string,
    extra: Partial<Message> = {}
  ) {
    setMessages((current) => [
      ...current,
      { id: crypto.randomUUID(), role, content, ...extra },
    ]);
  }

  async function addFiles(files: FileList | null) {
    if (!files) return;
    const room = Math.max(MAX_FILES - attachments.length, 0);
    const picked = Array.from(files).slice(0, room);

    const ready: Attachment[] = [];
    for (const file of picked) {
      try {
        ready.push(file.type.startsWith("image/") ? await prepareImage(file) : await prepareFile(file));
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "No pude leer uno de los archivos.");
      }
    }
    if (ready.length) setAttachments((current) => [...current, ...ready]);
  }

  async function sendMessage(text: string) {
    if ((!text && attachments.length === 0) || loading) return;

    const sent = attachments;
    const history = messages
      .filter((item) => !item.error)
      .map((item) => ({ role: item.role, content: item.content }));

    push("user", text, {
      images: sent.filter((item) => item.kind !== "file").map((item) => item.dataUrl),
      files: sent.filter((item) => item.kind === "file").map((item) => item.name ?? "Archivo"),
    });
    setAttachments([]);
    setNotice("");
    setLoading(true);

    try {
      if (
      sent.some((a) => a.mimeType.startsWith("image/")) &&
      /pdf/i.test(text) &&
      !/(texto|transcrib|extra|editable|ocr|resum|tradu|analiz|explica|descri|informe|sobre|redact|escrib)/.test(text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""))
    ) {
      try {
        const pics = sent.filter((a) => a.mimeType.startsWith("image/"));
        const scan = /(escan|imprim|limpi|recort|enderez|document|calidad|nitid)/.test(text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
        downloadBlob(await imagesToPdf(pics, scan), "krypton-documento.pdf");
        push("model", "Listo. Convertí " + pics.length + (pics.length === 1 ? " imagen" : " imágenes") + " a PDF" + (scan ? " en modo escáner (recortado, enderezado y con fondo limpio)." : " tal cual la foto.") + " La descarga empezó." + (scan ? "" : " Si la quieres limpia para imprimir, escribe: «pásala a PDF modo escáner»."));
      } catch {
        push("model", "No pude convertir la imagen a PDF. Prueba con otra foto.", { error: true });
      }
      return;
    }
    if (
      /(pdf|documento|apuntes|resumen|descarg)/i.test(text) &&
      /((toda|todo|completa|entera)\s+(la\s+|el\s+)?(conversaci[oó]n|charla|chat)|esta\s+conversaci[oó]n|todo\s+(lo\s+)?(anterior|que\s+(hablamos|hemos\s+hablado|vimos)))/i.test(text)
    ) {
      const md = chatToMarkdown(messages);
      if (md) {
        push("model", DOC_MARK + md);
        return;
      }
    }
    if (sent.length === 0 && !wantsDoc(text)) {
      await streamCode(text, history);
      return;
    }
    liveStamp.t = Date.now();
    const response = await fetchWithRetry("/api/code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          conversationId,
          history,
          images: sent.map((item) => ({
            mimeType: item.mimeType,
            data: item.data,
          })),
        }),
      });

      if (response.status === 401) {
        window.location.replace("/login");
        return;
      }

      const data = await response.json();

      if (data.ok) {
        push("model", (wantsDoc(text) ? DOC_MARK : "") + (data.text || "No recibí respuesta."));
        if (data.saved === false) setNotice("No se pudo guardar esta conversación: " + (data.saveError ?? ""));
        if (data.conversationId && data.conversationId !== conversationId) {
          setConversationId(data.conversationId);
          window.history.replaceState(null, "", `/code?c=${data.conversationId}`);
        }
      } else {
        push("model", response.status >= 500 ? "Krypton está con mucha demanda en este momento. Intenta de nuevo en unos segundos." : (data.error ?? "No pude responder."), { error: true });
      }
    } catch {
      push("model", "No hay conexión con Krypton. Intenta de nuevo.", {
        error: true,
      });
    } finally {
      setLoading(false);
    }
  }

  async function streamCode(text: string, history: { role: "user" | "model"; content: string }[]) {
    const id = crypto.randomUUID();
    let acc = "";
    let shown = false;
    let lastFlush = 0;
    setStatus("Entendiendo lo que quieres crear");

    const describe = () => {
      const fences = (acc.match(/```/g) || []).length;
      if (fences % 2 === 1) {
        const before = acc.slice(0, acc.lastIndexOf("```")).trimEnd();
        const file = (before.split("\n").pop() ?? "").match(/([\w./-]+\.[A-Za-z0-9]{1,6})\b/);
        return file ? "Escribiendo " + file[1] : "Escribiendo el código";
      }
      return fences > 0 ? "Explicando cada paso" : "Redactando la respuesta";
    };
    const flush = () => {
      lastFlush = Date.now();
      const content = acc;
      if (!shown) {
        shown = true;
        setMessages((cur) => [...cur, { id, role: "model", content }]);
      } else {
        setMessages((cur) => cur.map((m) => (m.id === id ? { ...m, content } : m)));
      }
      setStatus(describe());
    };

    try {
      const response = await fetch("/api/code/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, conversationId, history }),
      });
      if (response.status === 401) {
        window.location.replace("/login");
        return;
      }
      if (!response.ok || !response.body) {
        let msg = "No pude responder.";
        try {
          msg = (await response.json()).error ?? msg;
        } catch {}
        push("model", response.status >= 500 ? "Krypton está con mucha demanda en este momento. Intenta de nuevo en unos segundos." : msg, { error: true });
        return;
      }
      const reader = response.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      let failed = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line) continue;
          let ev: { t: string; v?: string; error?: string; conversationId?: string; saved?: boolean; saveError?: string };
          try {
            ev = JSON.parse(line);
          } catch {
            continue;
          }
          if (ev.t === "s" && !shown && ev.v) {
            setStatus(ev.v);
          } else if (ev.t === "d" && ev.v) {
            acc += ev.v;
            if (!shown || Date.now() - lastFlush > 60) flush();
          } else if (ev.t === "error") {
            failed = ev.error ?? "No pude responder.";
          } else if (ev.t === "done") {
            if (ev.conversationId && ev.conversationId !== conversationId) {
              setConversationId(ev.conversationId);
              window.history.replaceState(null, "", `/code?c=${ev.conversationId}`);
            }
            if (ev.saved === false) setNotice("No se pudo guardar esta conversación: " + (ev.saveError ?? ""));
          }
        }
      }
      if (acc) flush();
      if (failed) {
        if (acc) setNotice(failed);
        else push("model", failed, { error: true });
      } else if (!acc) {
        push("model", "No recibí respuesta.", { error: true });
      }
    } catch {
      if (acc) {
        flush();
        setNotice("Se cortó la conexión antes de terminar la respuesta.");
      } else {
        push("model", "No hay conexión con Krypton. Intenta de nuevo.", { error: true });
      }
    } finally {
      setStatus("");
    }
  }

  const sendRef = useRef<(t: string) => void>(() => {});
  sendRef.current = (t: string) => {
    void sendMessage(t);
  };
  useEffect(() => {
    const h = (e: Event) => {
      const t = (e as CustomEvent<string>).detail;
      if (typeof t === "string" && t) sendRef.current(t);
    };
    window.addEventListener("marusa-ask", h);
    return () => window.removeEventListener("marusa-ask", h);
  }, []);

  function newChat() {
    setMessages([]);
    setAttachments([]);
    setConversationId(null);
    setNotice("");
    window.history.replaceState(null, "", "/code");
  }

  return (
    <>
      <div className="marusa-bg" aria-hidden />
      <KryptonShell className="marusa-shell">
      <section className="mx-auto flex krypton-chat-page max-w-3xl flex-col pb-2 pt-4">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div>
            <p className="krypton-eyebrow">KRYPTON CODE</p>
            <h1 className="mt-1 text-xl font-light">Desarrollador digital</h1>
            </div>
            
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={newChat}
              className="k-glass-button rounded-full px-4 py-2 text-xs"
            >
              <SparkIcon />
              Nueva
            </button>
            <Link
              href="/code/historial"
              className="k-glass-button rounded-full px-4 py-2 text-xs"
            >
              <ClockIcon />
              Historial
            </Link>
          </div>
        </div>

        <div className="krypton-chat-scroll flex-1 space-y-3 overflow-y-auto py-2">
          {messages.length === 0 && !loading && (
            <div className="flex h-full flex-col items-center justify-center px-2 text-center">
              <h2 className="krypton-hello text-2xl font-light">¿Qué vamos a construir hoy?</h2>
              <div className="mt-6 w-full max-w-sm"><CodeTyper /></div>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {QUICK.map((q) => (
                  <button
                    key={q.t}
                    type="button"
                    onClick={() => sendMessage(q.p)}
                    className="k-glass-button rounded-full px-4 py-2 text-xs"
                  >
                    {q.t}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((item) => (
            <Bubble key={item.id} item={item} />
          ))}

          {loading && (
            <div className="flex justify-start">
              <CodeThinking label={status || undefined} />
            </div>
          )}

          <div ref={endRef} />
        </div>

        <div className="pt-2">
          {notice && (
            <p className="mb-2 text-center text-xs text-red-200">{notice}</p>
          )}
          <ChatComposer
            attachments={attachments}
            disabled={loading}
            prefill={prefill}
            onSend={sendMessage}
            onAddFiles={addFiles}
            onRemove={(id) =>
              setAttachments((current) => current.filter((a) => a.id !== id))
            }
          />
          <p className="mt-2 text-center text-[10px] text-white/50">
            Krypton Code es una IA y puede equivocarse. Prueba y revisa el código antes de usarlo.
          </p>
        </div>
      </section>
      </KryptonShell>
    </>
  );
}
