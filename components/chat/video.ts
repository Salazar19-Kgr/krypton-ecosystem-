import type { Attachment } from "./ChatComposer";

export type VideoPrep = { sheets: File[]; transcript: string; duration: number };

export const MAX_VIDEO_SECONDS = 60;
const COLS = 3;
const ROWS = 3;
const CELL_W = 480;

function fmt(t: number) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function loadVideo(url: string): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.src = url;
    v.onloadedmetadata = () => resolve(v);
    v.onerror = () => reject(new Error("No pude abrir ese video."));
  });
}

function seek(v: HTMLVideoElement, t: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      v.removeEventListener("seeked", done);
      resolve();
    };
    v.addEventListener("seeked", done);
    setTimeout(done, 4000);
    v.currentTime = t;
  });
}

function encodeWav(s: Float32Array, rate: number): Blob {
  const buf = new ArrayBuffer(44 + s.length * 2);
  const v = new DataView(buf);
  const w = (o: number, t: string) => {
    for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i));
  };
  w(0, "RIFF");
  v.setUint32(4, 36 + s.length * 2, true);
  w(8, "WAVE");
  w(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  w(36, "data");
  v.setUint32(40, s.length * 2, true);
  for (let i = 0; i < s.length; i++) {
    const x = Math.max(-1, Math.min(1, s[i]));
    v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
  }
  return new Blob([buf], { type: "audio/wav" });
}

async function audioToWav(file: File): Promise<Blob | null> {
  try {
    const w = window as unknown as { webkitAudioContext?: typeof AudioContext };
    const AC = window.AudioContext || w.webkitAudioContext;
    if (!AC) return null;
    const ctx = new AC();
    const buf = await ctx.decodeAudioData(await file.arrayBuffer());
    ctx.close?.();
    if (!buf.duration) return null;
    const rate = 16000;
    const off = new OfflineAudioContext(1, Math.ceil(buf.duration * rate), rate);
    const src = off.createBufferSource();
    src.buffer = buf;
    src.connect(off.destination);
    src.start();
    const out = await off.startRendering();
    return encodeWav(out.getChannelData(0), rate);
  } catch {
    return null;
  }
}

async function transcribe(wav: Blob): Promise<string> {
  try {
    const fd = new FormData();
    fd.append("audio", wav, "voz.wav");
    const r = await fetch("/api/transcribe", { method: "POST", body: fd });
    const j = (await r.json()) as { ok?: boolean; text?: string };
    return j.ok && j.text ? j.text.trim() : "";
  } catch {
    return "";
  }
}

export async function prepareVideo(
  file: File,
  onStep?: (m: string) => void
): Promise<VideoPrep> {
  const url = URL.createObjectURL(file);
  try {
    onStep?.("Leyendo el video…");
    const v = await loadVideo(url);
    const duration = v.duration;
    if (!isFinite(duration) || duration <= 0)
      throw new Error("No pude leer la duración del video.");
    if (duration > MAX_VIDEO_SECONDS)
      throw new Error(
        `El video dura ${fmt(duration)} y el máximo ahora es ${fmt(MAX_VIDEO_SECONDS)}.`
      );

    const per = COLS * ROWS;
    const nSheets = Math.min(3, Math.max(1, Math.ceil(duration / 20)));
    const total = nSheets * per;
    const cellH = Math.round((CELL_W * v.videoHeight) / v.videoWidth) || 270;
    const canvas = document.createElement("canvas");
    canvas.width = COLS * CELL_W;
    canvas.height = ROWS * cellH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Tu navegador no pudo procesar el video.");

    const sheets: File[] = [];
    for (let s = 0; s < nSheets; s++) {
      onStep?.(`Mirando el video… ${s + 1}/${nSheets}`);
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < per; i++) {
        const t = ((s * per + i + 0.5) * duration) / total;
        await seek(v, t);
        const x = (i % COLS) * CELL_W;
        const y = Math.floor(i / COLS) * cellH;
        ctx.drawImage(v, x, y, CELL_W, cellH);
        ctx.fillStyle = "rgba(0,0,0,0.65)";
        ctx.fillRect(x, y + cellH - 24, 58, 24);
        ctx.fillStyle = "#fff";
        ctx.font = "16px sans-serif";
        ctx.fillText(fmt(t), x + 7, y + cellH - 7);
      }
      const blob = await new Promise<Blob | null>((res) =>
        canvas.toBlob(res, "image/jpeg", 0.8)
      );
      if (!blob) throw new Error("No pude armar las imágenes del video.");
      sheets.push(new File([blob], `video-fotogramas-${s + 1}.jpg`, { type: "image/jpeg" }));
    }

    onStep?.("Escuchando el audio…");
    const wav = await audioToWav(file);
    const transcript = wav ? await transcribe(wav) : "";
    return { sheets, transcript, duration };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function videoThumb(file: File): Promise<Attachment> {
  if (file.size > 150 * 1024 * 1024) throw new Error("El video pesa más de 150 MB.");
  const url = URL.createObjectURL(file);
  try {
    const v = await loadVideo(url);
    if (!isFinite(v.duration) || v.duration <= 0) throw new Error("No pude leer ese video.");
    if (v.duration > MAX_VIDEO_SECONDS)
      throw new Error(
        `El video dura ${fmt(v.duration)} y el máximo ahora es ${fmt(MAX_VIDEO_SECONDS)}.`
      );
    await seek(v, Math.min(1, v.duration / 2));
    const w = 240;
    const h = Math.round((w * v.videoHeight) / v.videoWidth) || 135;
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    cv.getContext("2d")?.drawImage(v, 0, 0, w, h);
    return {
      id: crypto.randomUUID(),
      dataUrl: cv.toDataURL("image/jpeg", 0.7),
      mimeType: file.type || "video/mp4",
      data: "",
      name: file.name,
      kind: "image",
      video: file,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
