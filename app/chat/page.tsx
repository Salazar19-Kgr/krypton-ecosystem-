"use client";

import { videoThumb, prepareVideo } from "@/components/chat/video";

import { memo, useEffect, useRef, useState } from "react";
import DocCard from "@/components/chat/DocCard";
import { DOC_MARK, chatToMarkdown } from "@/lib/docs/mdpdf";
import { wantsDoc } from "@/lib/krypton/codemode";
import { imagesToPdf, downloadBlob } from "@/lib/docs/imgpdf";
import ThinkingLabel from "@/components/chat/ThinkingLabel";
import ImageLoader from "@/components/chat/ImageLoader";
import Link from "next/link";
import KryptonShell from "@/components/layout/KryptonShell";
import ChatComposer, { type Attachment } from "@/components/chat/ChatComposer";
import TypedContent, { liveStamp } from "@/components/chat/TypedContent";
import ChatSky from "@/components/chat/ChatSky";
import NetworkSphere from "@/components/chat/NetworkSphere";
import { SparkIcon, ClockIcon } from "@/components/chat/ChatIcons";
import { createClient } from "@/lib/supabase/client";
import { readVoice } from "@/lib/krypton/device";
import CareerSurvey from "@/components/chat/CareerSurvey";
import ChoiceAsk, { needsDrawChoice } from "@/components/chat/ChoiceAsk";
import { maybeStudy } from "@/lib/krypton/study";

type Message = {
  id: string;
  role: "user" | "model";
  content: string;
  error?: boolean;
  images?: string[];
  files?: string[];
  hadImage?: boolean;
  ask?: { text: string; history: { role: "user" | "model"; content: string }[] };
  survey?: { text: string; history: { role: "user" | "model"; content: string }[]; guess?: string | null };
};

const SUGGESTIONS = [
  "Diagnosticar una nevera que no enfría",
  "Resolver un problema de matemáticas",
  "Explicar un concepto de física",
];

const MAX_SIDE = 1280;
const MAX_FILES = 20;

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
          item.content.startsWith(DOC_MARK) && !isUser && !item.error ? <DocCard md={item.content.slice(DOC_MARK.length)} /> : <TypedContent content={item.content} bot={!isUser && !item.error} />
        )}
      </div>
    </div>
  );
});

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
  // undefined = aún no se preguntó en esta conversación; null = dijo que no; texto = carrera elegida
  const careerRef = useRef<string | null | undefined>(undefined);
  const [replyScale, setReplyScale] = useState(1);
  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem("krypton-reply-scale"));
      if (saved >= 1 && saved <= 1.6) setReplyScale(saved);
    } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.style.setProperty("--k-reply", String(replyScale));
    try {
      localStorage.setItem("krypton-reply-scale", String(replyScale));
    } catch {}
  }, [replyScale]);
  // Pellizco con dos dedos: solo agranda el texto de las respuestas
  useEffect(() => {
    const el = document.querySelector<HTMLElement>(".krypton-chat-scroll");
    if (!el) return;
    let startDist = 0;
    let startScale = 1;
    const dist = (t: TouchList) =>
      Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        startDist = dist(e.touches);
        startScale =
          Number(document.documentElement.style.getPropertyValue("--k-reply")) || 1;
      }
    };
    const onMove = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !startDist) return;
      const next = Math.min(1.6, Math.max(1, startScale * (dist(e.touches) / startDist)));
      setReplyScale(Math.round(next * 100) / 100);
    };
    const onEnd = () => {
      startDist = 0;
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: true });
    el.addEventListener("touchend", onEnd);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
    };
  }, []);

  // Abrir una conversación guardada (/chat?c=ID)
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
          rows.map((row, i) => ({
          id: row.id,
          role: row.role,
          content:
            row.role === "model" &&
            i > 0 &&
            rows[i - 1].role === "user" &&
            wantsDoc(rows[i - 1].content)
              ? DOC_MARK + row.content
              : row.content,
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
        ready.push(
          file.type.startsWith("video/")
            ? await videoThumb(file)
            : file.type.startsWith("image/")
              ? await prepareImage(file)
              : await prepareFile(file)
        );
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

    if (sent.length === 0 && needsDrawChoice(text)) {
      setMessages((c) => [...c, { id: crypto.randomUUID(), role: "model", content: "", ask: { text, history } }]);
      setLoading(false);
      return;
    }

    if (sent.length === 0 && careerRef.current === undefined && maybeStudy(text)) {
      setStatus("Entendiendo tu pregunta");
      const gate = await askStudy(text);
      setStatus("");
      if (gate) {
        setMessages((c) => [...c, { id: crypto.randomUUID(), role: "model", content: "", survey: { text, history, guess: gate.guess } }]);
        return;
      }
    }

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
        let apiText = text;
    let apiImages = sent.filter((a) => !a.video);
    const vids = sent.filter((a) => a.video);
    if (vids.length) {
      try {
        const notes: string[] = [];
        for (const a of vids) {
          const r = await prepareVideo(a.video as File);
          for (const f of r.sheets) apiImages = [...apiImages, await prepareImage(f)];
          notes.push(
            '[Contexto interno del video "' + a.name + '" (' + Math.round(r.duration) + " s). Las últimas imágenes adjuntas son cuadrículas de fotogramas del video, en orden cronológico; cada fotograma lleva su tiempo (m:ss). Primero describe con detalle lo que ocurre visualmente (personas, acciones, lugar, texto en pantalla, cambios entre fotogramas), luego lo que se dice, y después responde lo que pide el usuario. " +
              (r.transcript
                ? 'Audio transcrito: "' + r.transcript.slice(0, 3000) + '"'
                : "No se detectó audio hablado.") +
              "]"
          );
        }
        apiText = (text || "Analiza este video.") + "\n\n" + notes.join("\n\n");
      } catch (error) {
        push("model", error instanceof Error ? error.message : "No pude procesar el video.", { error: true });
        return;
      }
    }
    if (!wantsDoc(text)) {
      await streamChat(apiText, history, apiImages.map((a) => ({ mimeType: a.mimeType, data: a.data })), typeof careerRef.current === "string" ? careerRef.current : undefined);
      return;
    }
    liveStamp.t = Date.now();
    const response = await fetchWithRetry("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: apiText,
          conversationId,
          history,
          images: apiImages.map((item) => ({ mimeType: item.mimeType, data: item.data })),
          voz: await readVoice(),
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
          window.history.replaceState(null, "", `/chat?c=${data.conversationId}`);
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

  async function streamChat(text: string, history: { role: "user" | "model"; content: string }[], images: { mimeType: string; data: string }[] = [], career?: string) {
    const id = crypto.randomUUID();
    let acc = "";
    let started = false;
    const show = (content: string, error = false) => {
      if (!started) {
        started = true;
        setMessages((c) => [...c, { id, role: "model", content, error }]);
      } else {
        setMessages((c) => c.map((m) => (m.id === id ? { ...m, content, error } : m)));
      }
    };
    setStatus("");
    try {
      const response = await fetchWithRetry("/api/chat/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, conversationId, history, images, career, voz: await readVoice() }),
      });
      if (response.status === 401) {
        window.location.replace("/login");
        return;
      }
      if (!response.ok || !response.body) {
        let msg = "";
        try {
          msg = (await response.json()).error ?? "";
        } catch {}
        push(
          "model",
          response.status >= 500
            ? "Krypton está con mucha demanda en este momento. Intenta de nuevo en unos segundos."
            : msg || "No pude responder.",
          { error: true }
        );
        return;
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      const handle = (line: string) => {
        if (!line.trim()) return;
        let ev: { t?: string; v?: string; conversationId?: string; saved?: boolean; saveError?: string; error?: string; ms?: Record<string, number> };
        try {
          ev = JSON.parse(line);
        } catch {
          return;
        }
        if (ev.t === "s") setStatus(ev.v ?? "");
        else if (ev.t === "d") {
          acc += ev.v ?? "";
          setStatus("");
          show(acc);
        } else if (ev.t === "done") {
          try {
            const q = new URLSearchParams(window.location.search).get("debug");
            if (q === "1") localStorage.setItem("krypton-debug", "1");
            if (q === "0") localStorage.removeItem("krypton-debug");
            if (ev.ms && localStorage.getItem("krypton-debug") === "1") {
              const f = (n?: number) => (n == null ? "-" : (n / 1000).toFixed(1) + " s");
              show(acc + "\n\n`⏱ biblioteca " + f(ev.ms.kb) + " · preparación " + f(ev.ms.prep) + " · primera letra " + f(ev.ms.first) + " · total " + f(ev.ms.total) + "`");
            }
          } catch {}
          if (ev.saved === false) setNotice("No se pudo guardar esta conversación: " + (ev.saveError ?? ""));
          if (ev.conversationId && ev.conversationId !== conversationId) {
            setConversationId(ev.conversationId);
            window.history.replaceState(null, "", `/chat?c=${ev.conversationId}`);
          }
        } else if (ev.t === "error") {
          if (acc) show(acc + "\n\n_" + (ev.error ?? "Se cortó la respuesta.") + " Escribe «continúa» para seguir._");
          else show(ev.error ?? "No pude responder.", true);
        }
      };
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        lines.forEach(handle);
      }
      handle(buf);
      if (!started) show("No recibí respuesta.", true);
    } catch {
      if (acc) show(acc + "\n\n_Se cortó la conexión. Escribe «continúa» para seguir._");
      else show("No hay conexión con Krypton. Intenta de nuevo.", true);
    } finally {
      setStatus("");
    }
  }

  // La IA decide si es una tarea de carrera (no una consulta o investigación). Si falla o tarda, no molesta.
  async function askStudy(text: string): Promise<{ guess: string | null } | null> {
    try {
      const r = await fetch("/api/chat/intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
        signal: AbortSignal.timeout(4500),
      });
      if (!r.ok) return null;
      const j = (await r.json()) as { study?: boolean; label?: string; conf?: number };
      const conf = Number(j.conf ?? 0);
      if (!j.study || conf < 60) return null;
      return { guess: j.label && conf >= 75 ? j.label : null };
    } catch {
      return null;
    }
  }

  function askDone(id: string, kind: "image" | "drawing", text: string, history: { role: "user" | "model"; content: string }[]) {
    setMessages((c) => c.filter((m) => m.id !== id));
    setLoading(true);
    const asked = kind === "image" ? text + " (en formato de imagen)" : text + " (como dibujo, con trazos y formas)";
    void streamChat(asked, history, []).finally(() => setLoading(false));
  }

  function surveyDone(id: string, label: string | null, text: string, history: { role: "user" | "model"; content: string }[]) {
    careerRef.current = label;
    try {
      if (label) localStorage.setItem("krypton-career", label);
    } catch {}
    setMessages((c) => c.filter((m) => m.id !== id));
    void streamChat(text, history, [], label ?? undefined).finally(() => setLoading(false));
  }

  function lastCareer(): string | null {
    try {
      return localStorage.getItem("krypton-career");
    } catch {
      return null;
    }
  }

  function newChat() {
    careerRef.current = undefined;
    setMessages([]);
    setAttachments([]);
    setConversationId(null);
    setNotice("");
    window.history.replaceState(null, "", "/chat");
  }

  return (
    <>
      <ChatSky />
      <KryptonShell>
      <section className="mx-auto flex krypton-chat-page max-w-3xl flex-col pb-2 pt-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-y-2">
          <div className="flex items-center gap-3">
            <div>
            <p className="krypton-eyebrow">KRYPTON CORE</p>
            <h1 className="mt-1 text-xl font-light">Conversación</h1>
            </div>
            <NetworkSphere />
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
              href="/memory"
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
              <h2 className="krypton-hello text-2xl font-light">¿En qué trabajamos hoy?</h2>
            </div>
          )}

          {messages.map((item) =>
            item.ask ? (
              <div key={item.id} className="flex justify-start">
                <ChoiceAsk onPick={(kind) => askDone(item.id, kind, item.ask!.text, item.ask!.history)} />
              </div>
            ) : item.survey ? (
              <div key={item.id} className="flex justify-start">
                <CareerSurvey
                  message={item.survey.text}
                  last={lastCareer()}
                  guess={item.survey.guess}
                  onDone={(label) => surveyDone(item.id, label, item.survey!.text, item.survey!.history)}
                />
              </div>
            ) : (
              <Bubble key={item.id} item={item} />
            )
          )}

          {loading && messages[messages.length - 1]?.role !== "model" && (
            <div className="flex justify-start">
              {/^Creando tu /i.test(status) ? (
                <div>
                  <ThinkingLabel label={status} />
                  <ImageLoader className="mt-3 block h-60 w-[min(20rem,82vw)] rounded-2xl" />
                </div>
              ) : (
                <ThinkingLabel label={status || undefined} />
              )}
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
            Krypton puede cometer errores. Verifica información importante.
          </p>
        </div>
      </section>
      </KryptonShell>
    </>
  );
}
