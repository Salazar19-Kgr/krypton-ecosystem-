"use client";

import { useEffect, useRef, useState } from "react";
import VoiceBar from "./VoiceBar";
import { prepareVideo } from "./video";

export type Attachment = {
  id: string;
  dataUrl: string;
  mimeType: string;
  data: string;
  name?: string;
  kind?: "image" | "file";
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

  async function onVideoPicked(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (attachments.length > 17) {
      onVoiceFail("Quita algunas imágenes: el video necesita espacio.");
      return;
    }
    try {
      setVoiceMsg("Preparando el video…");
      const r = await prepareVideo(file, setVoiceMsg);
      const dt = new DataTransfer();
      r.sheets.forEach((f) => dt.items.add(f));
      onAddFiles(dt.files);
      const audio = r.transcript
        ? "Audio transcrito: " + r.transcript
        : "No se detectó audio hablado.";
      const note =
        "[Video de " + Math.round(r.duration) + " s. Los fotogramas van en la(s) imagen(es) adjunta(s), en orden y con su tiempo. " + audio + "]\n\n";
      setText((t) => (t ? t + "\n\n" : "") + note);
      setVoiceMsg("");
      area.current?.focus();
    } catch (e) {
      onVoiceFail(e instanceof Error ? e.message : "No pude procesar el video.");
    }
  }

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

  return (
    <div className="krypton-composer-wrap" ref={wrap}>
      {menu && (
        <div className="krypton-attach-menu k-glass-panel" role="menu">
          <button type="button" role="menuitem" onClick={() => pick(gallery)}>
            <svg {...icon}>
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <circle cx="9" cy="10" r="1.6" />
              <path d="M21 16l-5-5-8 9" />
            </svg>
            Galería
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
            Archivos y PDF
            </button>
            <button type="button" role="menuitem" onClick={() => pick(video)}>
              <svg {...icon}>
                <rect x="3" y="6" width="12" height="12" rx="2" />
                <path d="M15 10l5-3v10l-5-3z" />
              </svg>
              Video
            </button>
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
        <input ref={video} type="file" accept="video/*" hidden onChange={onVideoPicked} />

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
