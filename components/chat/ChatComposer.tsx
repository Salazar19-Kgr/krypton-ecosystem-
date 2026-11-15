"use client";

import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import VoiceBar from "./VoiceBar";

export type Attachment = {
  id: string;
  dataUrl: string;
  mimeType: string;
  data: string;
  name?: string;
  kind?: "image" | "file";
  video?: File;
};

type Props = {
  attachments: Attachment[];
  disabled?: boolean;
  prefill?: { text: string; n: number } | null;
  onSend: (text: string) => void;
  onAddFiles: (files: FileList | null) => void;
  onRemove: (id: string) => void;
};

const FILE_TYPES = "application/pdf,text/plain,.pdf,.txt";

const icon = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export default function ChatComposer({
  attachments,
  disabled,
  prefill,
  onSend,
  onAddFiles,
  onRemove,
}: Props) {
  const [text, setText] = useState("");
  const [menu, setMenu] = useState(false);
  const [voice, setVoice] = useState(false);
  const [voiceMsg, setVoiceMsg] = useState("");
  const [canVoice, setCanVoice] = useState(false);
  useEffect(() => {
    const w = window as unknown as { webkitAudioContext?: unknown };
    setCanVoice(
      !!navigator.mediaDevices?.getUserMedia && (typeof AudioContext !== "undefined" || !!w.webkitAudioContext)
    );
  }, []);
  const area = useRef<HTMLTextAreaElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const files = useRef<HTMLInputElement>(null);
  const video = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (prefill) {
      setText(prefill.text);
      area.current?.focus();
    }
  }, [prefill]);

  // Altura de la caja: el navegador lo hace solo si puede; si no, se calcula sin bloquear la escritura
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    if (typeof CSS !== "undefined" && CSS.supports("field-sizing", "content")) return;
    const frame = requestAnimationFrame(() => {
      el.style.height = "auto";
      el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
    });
    return () => cancelAnimationFrame(frame);
  }, [text]);

  // El menú del + se cierra al tocar fuera o con Escape
  useEffect(() => {
    if (!menu) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent) {
        if (event.key === "Escape") setMenu(false);
        return;
      }
      if (!wrap.current?.contains(event.target as Node)) setMenu(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [menu]);

  const full = attachments.length >= 20;
  const canSend = !disabled && (text.trim().length > 0 || attachments.length > 0);

  function submit() {
    if (!canSend) return;
    onSend(text.trim());
    setText("");
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && window.matchMedia("(pointer: fine)").matches) {
      event.preventDefault();
      submit();
    }
  }

  function pick(ref: React.RefObject<HTMLInputElement | null>) {
    setMenu(false);
    ref.current?.click();
  }

  const onPicked = (event: React.ChangeEvent<HTMLInputElement>) => {
    onAddFiles(event.target.files);
    event.target.value = "";
  };

  function onPaste(event: React.ClipboardEvent<HTMLTextAreaElement>) {
    const pasted = event.clipboardData.getData("text");
    if (pasted.length < 3000 || attachments.length >= 20) return;
    event.preventDefault();
    const dt = new DataTransfer();
    dt.items.add(new File([pasted], "texto-pegado.txt", { type: "text/plain" }));
    onAddFiles(dt.files);
  }

  function startVoice() {
    setMenu(false);
    setVoiceMsg("");
    setVoice(true);
  }

  function onVoiceText(t: string) {
    setVoice(false);
    const full = (text.trim() ? text.trim() + " " : "") + t;
    if (disabled) {
      setText(full);
      return;
    }
    onSend(full);
    setText("");
  }

  function onVoiceFail(m: string) {
    setVoice(false);
    setVoiceMsg(m);
    window.setTimeout(() => setVoiceMsg(""), 6000);
  }

  const isCode =
    typeof window !== "undefined" &&
    window.location.pathname.startsWith("/code");

  useEffect(() => {
    if (!window.location.pathname.startsWith("/code")) return;
    const h = document.documentElement;
    h.dataset.page = "code";
    return () => {
      delete h.dataset.page;
    };
  }, []);

  return (
    <div className="krypton-composer-wrap" ref={wrap}>
      {menu && isCode && typeof document !== "undefined" &&
        createPortal(
          <div className="kcode-sheet" style={{ position: "fixed", inset: 0, zIndex: 2147483000 }}>
            <div onClick={() => setMenu(false)} style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,.6)" }} />
            <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, background: "#1f1e1d", borderRadius: "28px 28px 0 0", padding: "10px 16px 30px", border: "1px solid #2f2e2b", borderBottom: 0, color: "#ece9e2" }}>
              <div style={{ width: 40, height: 4, borderRadius: 4, background: "#4a4844", margin: "0 auto 14px" }} />
              <div style={{ position: "relative", textAlign: "center", fontSize: 18, marginBottom: 16 }}>
                <button type="button" onClick={() => setMenu(false)} aria-label="Cerrar" style={{ position: "absolute", left: 4, top: -2, fontSize: 26, lineHeight: 1, background: "none", border: 0, color: "inherit" }}>×</button>
                Adjuntar a Code
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
                {[
                  { n: "Cámara", f: camera, d: "M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 100 7 3.5 3.5 0 000-7z" },
                  { n: "Fotos", f: gallery, d: "M5 4h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2zM21 16l-5-5-8 9M9 8.5h.01" },
                  { n: "Archivos", f: files, d: "M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8zM14 3v5h5" },
                ].map((t) => (
                  <button key={t.n} type="button" onClick={() => pick(t.f)} style={{ background: "#2a2927", border: 0, borderRadius: 22, padding: "22px 8px 16px", color: "inherit", display: "flex", flexDirection: "column", alignItems: "center", gap: 12, fontSize: 15 }}>
                    <span style={{ width: 52, height: 52, borderRadius: 26, background: "#3a3935", display: "grid", placeItems: "center" }}>
                      <svg {...icon} width="24" height="24"><path d={t.d} /></svg>
                    </span>
                    {t.n}
                  </button>
                ))}
              </div>
              <div style={{ marginTop: 12, background: "#2a2927", borderRadius: 20, padding: "14px 16px", display: "flex", alignItems: "center", gap: 14, opacity: 0.6 }}>
                <span style={{ width: 44, height: 44, borderRadius: 22, background: "#3a3935", display: "grid", placeItems: "center" }}>
                  <svg {...icon} width="22" height="22"><path d="M9 3v5M15 3v5M7 8h10v4a5 5 0 01-10 0zM12 17v4" /></svg>
                </span>
                <span style={{ flex: 1, fontSize: 16 }}>Conectores<br /><span style={{ fontSize: 13, opacity: 0.7 }}>Próximamente</span></span>
                <span style={{ fontSize: 20, opacity: 0.6 }}>›</span>
              </div>
            </div>
          </div>,
          document.body
        )}
      {menu && !isCode && (
        <div className="krypton-attach-menu k-glass-panel" role="menu">
          <button type="button" role="menuitem" onClick={() => pick(gallery)}>
            <svg {...icon}>
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <circle cx="9" cy="10" r="1.6" />
              <path d="M21 16l-5-5-8 9" />
            </svg>
            {isCode ? "Fotos" : "Galería"}
          </button>
          <button type="button" role="menuitem" onClick={() => pick(camera)}>
            <svg {...icon}>
              <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
              <circle cx="12" cy="13" r="3.5" />
            </svg>
            Cámara
          </button>
          <button type="button" role="menuitem" onClick={() => pick(files)}>
            <svg {...icon}>
              <path d="M21 12.5l-8.6 8.6a5.5 5.5 0 01-7.8-7.8l9-9a3.7 3.7 0 015.2 5.2l-9 9a1.8 1.8 0 01-2.6-2.6l8.3-8.3" />
            </svg>
            {isCode ? "Archivos" : "Archivos y PDF"}
            </button>
            {!(typeof window !== "undefined" && /^\/(marusa|code)/.test(window.location.pathname)) && (
          <button type="button" role="menuitem" onClick={() => pick(video)}>
              <svg {...icon}>
                <rect x="3" y="6" width="12" height="12" rx="2" />
                <path d="M15 10l5-3v10l-5-3z" />
              </svg>
              Video
            </button>
        )}
        {isCode && (
          <button type="button" role="menuitem" disabled style={{ opacity: 0.55, cursor: "default" }}>
            <svg {...icon}>
              <path d="M9 3v5M15 3v5M7 8h10v4a5 5 0 01-10 0zM12 17v4" />
            </svg>
            Conectores
            <span style={{ marginLeft: "auto", fontSize: 10, opacity: 0.8 }}>Próximamente</span>
          </button>
        )}
        </div>
      )}

      <div className="k-glass-panel krypton-composer">
        {voiceMsg && (
          <p className="krypton-voice-msg" role="status">
            {voiceMsg}
          </p>
        )}
        {attachments.length > 0 && (
          <div className="krypton-attachments">
            {attachments.map((item) =>
              item.kind === "file" ? (
                <div key={item.id} className="krypton-attachment krypton-attachment-file">
                  <svg {...icon} width="18" height="18">
                    <path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" />
                    <path d="M14 3v5h5" />
                  </svg>
                  <span>{item.name ?? "Archivo"}</span>
                  <button type="button" onClick={() => onRemove(item.id)} aria-label="Quitar archivo">
                    ×
                  </button>
                </div>
              ) : (
                <div key={item.id} className="krypton-attachment">
                  <img src={item.dataUrl} alt="Imagen adjunta" />
                  <button type="button" onClick={() => onRemove(item.id)} aria-label="Quitar imagen">
                    ×
                  </button>
                </div>
              )
            )}
          </div>
        )}

        {voice ? (
          <VoiceBar onCancel={() => setVoice(false)} onText={onVoiceText} onError={onVoiceFail} />
        ) : (
        <div className="krypton-composer-row">
          <button
            type="button"
            className="k-glass-button krypton-icon-btn"
            onClick={() => setMenu((open) => !open)}
            disabled={full}
            aria-label="Adjuntar"
            aria-haspopup="menu"
            aria-expanded={menu}
          >
            <svg {...icon}>
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>

          <input ref={gallery} type="file" accept="image/*" multiple hidden onChange={onPicked} />
          <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={onPicked} />
          <input ref={files} type="file" accept={FILE_TYPES} multiple hidden onChange={onPicked} />
        <input ref={video} type="file" accept="video/*" hidden onChange={onPicked} />

          <textarea
            ref={area}
            value={text}
            rows={1}
            placeholder="Escribe un mensaje…"
            onChange={(event) => setText(event.target.value)}
            onKeyDown={onKeyDown}
          onPaste={onPaste}
          />

          {canVoice && (
            <button
              type="button"
              className="k-glass-button krypton-icon-btn"
              onClick={startVoice}
              disabled={disabled}
              aria-label="Hablar"
            >
              <svg {...icon}>
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
              </svg>
            </button>
          )}
          <button
            type="button"
            className="k-glass-button krypton-icon-btn krypton-send"
            onClick={submit}
            disabled={!canSend}
            aria-label="Enviar"
          >
            <svg {...icon}>
              <path d="M12 19V5M5 12l7-7 7 7" />
            </svg>
          </button>
        </div>
        )}
      </div>
    </div>
  );
}
