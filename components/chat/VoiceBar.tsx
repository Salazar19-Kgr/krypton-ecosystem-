"use client";

import { useEffect, useRef, useState } from "react";
import { encodeWav, fmt, TARGET_RATE } from "./wav";

const MAX_SECONDS = 120;

const icon = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export default function VoiceBar({
  onCancel,
  onText,
  onError,
}: {
  onCancel: () => void;
  onText: (text: string) => void;
  onError: (message: string) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [secs, setSecs] = useState(0);
  const [busy, setBusy] = useState(false);
  const stopRef = useRef<() => void>(() => {});
  const cancelRef = useRef<() => void>(() => {});
  const cb = useRef({ onCancel, onText, onError });
  cb.current = { onCancel, onText, onError };

  useEffect(() => {
    let dead = false;
    let finished = false;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    let rate = 48000;
    let raf = 0;
    let timer = 0;
    let ac: AbortController | null = null;
    const chunks: Float32Array[] = [];
    const levels: number[] = [];
    const startedAt = Date.now();

    function teardown() {
      cancelAnimationFrame(raf);
      window.clearInterval(timer);
      try {
        stream?.getTracks().forEach((t) => t.stop());
      } catch {}
      try {
        ctx?.close();
      } catch {}
    }

    function paint() {
      const c = canvas.current;
      if (!c) return;
      const dpr = window.devicePixelRatio || 1;
      const w = Math.floor(c.clientWidth * dpr);
      const h = Math.floor(c.clientHeight * dpr);
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      const g = c.getContext("2d");
      if (!g) return;
      g.clearRect(0, 0, w, h);
      const bw = 3 * dpr;
      const step = 6 * dpr;
      const n = Math.floor(w / step);
      const vis = levels.slice(-n);
      g.strokeStyle = "rgba(255,255,255,0.92)";
      g.lineWidth = bw;
      g.lineCap = "round";
      vis.forEach((lv, i) => {
        const x = w - (vis.length - i) * step + bw / 2;
        const bh = Math.max(bw, Math.min(h, Math.min(1, lv * 3.2) * h));
        g.beginPath();
        g.moveTo(x, (h - bh) / 2 + bw / 2);
        g.lineTo(x, (h + bh) / 2 - bw / 2);
        g.stroke();
      });
    }

    async function stop() {
      if (finished || dead) return;
      finished = true;
      teardown();
      setBusy(true);
      const wav = encodeWav(chunks, rate);
      if (wav.size < 44 + TARGET_RATE * 2 * 0.6) {
        cb.current.onError("El audio fue muy corto. Habla un poco más y vuelve a intentarlo.");
        return;
      }
      ac = new AbortController();
      try {
        const fd = new FormData();
        fd.append("audio", wav, "voz.wav");
        const res = await fetch("/api/transcribe", { method: "POST", body: fd, signal: ac.signal });
        const j = await res.json().catch(() => null);
        if (dead) return;
        if (!res.ok || !j?.ok) {
          cb.current.onError(j?.error || "No pude transcribir el audio. Inténtalo de nuevo.");
          return;
        }
        const t = String(j.text ?? "").trim();
        if (!t) {
          cb.current.onError("No te escuché bien. Intenta de nuevo, más cerca del micrófono.");
          return;
        }
        cb.current.onText(t);
      } catch {
        if (!dead) cb.current.onError("Se cortó la conexión al transcribir. Inténtalo de nuevo.");
      }
    }

    function cancel() {
      if (dead) return;
      dead = true;
      finished = true;
      ac?.abort();
      teardown();
      cb.current.onCancel();
    }

    stopRef.current = stop;
    cancelRef.current = cancel;

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        if (dead) {
          teardown();
          return;
        }
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        ctx = new AC();
        if (ctx.state === "suspended") await ctx.resume();
        rate = ctx.sampleRate;
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        const proc = ctx.createScriptProcessor(4096, 1, 1);
        const mute = ctx.createGain();
        mute.gain.value = 0;
        src.connect(analyser);
        src.connect(proc);
        proc.connect(mute);
        mute.connect(ctx.destination);
        proc.onaudioprocess = (e) => {
          if (!finished) chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
        };
        const buf = new Uint8Array(analyser.fftSize);
        let last = 0;
        const draw = (t: number) => {
          raf = requestAnimationFrame(draw);
          if (t - last < 55) return;
          last = t;
          analyser.getByteTimeDomainData(buf);
          let peak = 0;
          for (let i = 0; i < buf.length; i++) {
            const a = Math.abs(buf[i] - 128) / 128;
            if (a > peak) peak = a;
          }
          levels.push(peak);
          if (levels.length > 80) levels.shift();
          paint();
        };
        raf = requestAnimationFrame(draw);
        timer = window.setInterval(() => {
          const s = Math.floor((Date.now() - startedAt) / 1000);
          setSecs(s);
          if (s >= MAX_SECONDS) stopRef.current();
        }, 250);
      } catch {
        if (!dead) {
          dead = true;
          teardown();
          cb.current.onError("No pude usar el micrófono. Permite el acceso en tu navegador e inténtalo de nuevo.");
        }
      }
    })();

    return () => {
      dead = true;
      ac?.abort();
      teardown();
    };
  }, []);

  return (
    <div className="krypton-voice">
      <button
        type="button"
        className="k-glass-button krypton-icon-btn"
        onClick={() => cancelRef.current()}
        aria-label="Cancelar grabación"
      >
        <svg {...icon}>
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      {busy ? (
        <span className="krypton-voice-dots" role="status" aria-label="Procesando audio"><i /><i /><i /></span>
      ) : (
        <>
          <canvas ref={canvas} className="krypton-voice-wave" />
          <span className="krypton-voice-dot" />
          <span className="krypton-voice-time">{fmt(secs)}</span>
        </>
      )}
      <button
        type="button"
        className="k-glass-button krypton-icon-btn krypton-send"
        onClick={() => stopRef.current()}
        disabled={busy}
        aria-label="Terminar y transcribir"
      >
        <svg {...icon}>
          <path d="M5 12l5 5L20 7" />
        </svg>
      </button>
    </div>
  );
}
