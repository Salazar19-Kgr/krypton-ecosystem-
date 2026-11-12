"use client";

import { useEffect, useRef, useState } from "react";
import TypedContent from "@/components/chat/TypedContent";
import MarusaPlan, { splitPlan } from "@/components/marusa/MarusaPlan";

export type QuizQ = {
  tipo: "opcion" | "vf" | "completar" | "abierta";
  enunciado: string;
  opciones: string[];
  correcta: number;
  respuesta?: string;
  aceptadas?: string[];
  pista?: string;
  explicacion?: string;
};
export type Quiz = { titulo?: string; preguntas: QuizQ[] };

const FENCE = /```marusa-quiz\s*([\s\S]*?)```/;
const RESULT_MARK = "[RESULTADO DE PRUEBA]";

function parseQuiz(raw: string): Quiz | null {
  try {
    const d = JSON.parse(raw) as { titulo?: unknown; preguntas?: unknown };
    if (!Array.isArray(d.preguntas)) return null;
    const preguntas: QuizQ[] = [];
    for (const p of d.preguntas.slice(0, 20) as Record<string, unknown>[]) {
      if (!p || typeof p !== "object") continue;
      const en = p.enunciado;
      if (typeof en !== "string" || !en.trim()) continue;
      const tipo = String(p.tipo ?? "opcion").toLowerCase();
      const pista = typeof p.pista === "string" ? p.pista : undefined;
      const explicacion = typeof p.explicacion === "string" ? p.explicacion : undefined;

      if (tipo === "abierta") {
        const r = typeof p.respuesta === "string" ? p.respuesta.trim() : "";
        preguntas.push({ tipo: "abierta", enunciado: en, opciones: [], correcta: 0, respuesta: r || undefined, pista, explicacion });
        continue;
      }

      if (tipo === "completar") {
        const r = typeof p.respuesta === "string" ? p.respuesta.trim() : "";
        if (!r) continue;
        const alt = Array.isArray(p.aceptadas) ? (p.aceptadas as unknown[]).map((x) => String(x)) : [];
        preguntas.push({ tipo: "completar", enunciado: en, opciones: [], correcta: 0, respuesta: r, aceptadas: alt, pista, explicacion });
        continue;
      }

      if (tipo === "vf") {
        const v = p.correcta;
        let c = -1;
        if (typeof v === "boolean") c = v ? 0 : 1;
        else if (typeof v === "string") {
          const t = v.toLowerCase();
          c = t.startsWith("v") || t === "true" ? 0 : t.startsWith("f") ? 1 : -1;
        } else if (typeof v === "number" && (v === 0 || v === 1)) c = v;
        if (c < 0) continue;
        preguntas.push({ tipo: "vf", enunciado: en, opciones: ["Verdadero", "Falso"], correcta: c, pista, explicacion });
        continue;
      }

      const ops = Array.isArray(p.opciones) ? (p.opciones as unknown[]).map((o) => String(o)).slice(0, 6) : [];
      const c = Number(p.correcta);
      if (ops.length < 2 || !Number.isInteger(c) || c < 0 || c >= ops.length) continue;
      preguntas.push({ tipo: "opcion", enunciado: en, opciones: ops, correcta: c, pista, explicacion });
    }
    if (!preguntas.length) return null;
    return { titulo: typeof d.titulo === "string" ? d.titulo : undefined, preguntas };
  } catch {
    return null;
  }
}

export function splitQuiz(content: string) {
  const m = FENCE.exec(content);
  if (!m) return null;
  const quiz = parseQuiz(m[1].trim());
  if (!quiz) return null;
  return {
    before: content.slice(0, m.index).trim(),
    quiz,
    after: content.slice(m.index + m[0].length).trim(),
  };
}

export function MarusaContent({ content, bot }: { content: string; bot: boolean }) {
  if (!bot && content.startsWith(RESULT_MARK)) {
    const first = content.slice(RESULT_MARK.length).split("\n")[0].trim();
    return <span>{first}</span>;
  }
  const pl = bot ? splitPlan(content) : null;
  if (pl) {
    return (
      <div>
        {pl.before && <TypedContent content={pl.before} bot={bot} />}
        <MarusaPlan plan={pl.plan} />
        {pl.after && <TypedContent content={pl.after} bot={bot} />}
      </div>
    );
  }
  const sp = bot ? splitQuiz(content) : null;
  if (!sp) return <TypedContent content={content} bot={bot} />;
  return (
    <div>
      {sp.before && <TypedContent content={sp.before} bot={bot} />}
      <MarusaQuiz quiz={sp.quiz} />
      {sp.after && <TypedContent content={sp.after} bot={bot} />}
    </div>
  );
}

const C = {
  card: "#262524",
  line: "#3d3b37",
  ink: "#ece9e1",
  mute: "#a39e93",
  accent: "#d97757",
  ok: "#5aa469",
  bad: "#d9695f",
};
const LETTERS = ["A", "B", "C", "D", "E", "F"];
const SERIF = 'Georgia, "Times New Roman", serif';

function norm(t: string) {
  return t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
function matches(text: string, q: QuizQ) {
  const t = norm(text);
  if (!t) return false;
  const targets = [q.respuesta ?? "", ...(q.aceptadas ?? [])].map(norm).filter(Boolean);
  return targets.some((o) => t === o || (o.length >= 4 && (" " + t + " ").includes(" " + o + " ")));
}

function ask(t: string) {
  window.dispatchEvent(new CustomEvent("marusa-ask", { detail: t }));
}

export default function MarusaQuiz({ quiz }: { quiz: Quiz }) {
  const qs = quiz.preguntas;
  const total = qs.length;
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(() => qs.map(() => null));
  const [texts, setTexts] = useState<(string | null)[]>(() => qs.map(() => null));
  const [draft, setDraft] = useState("");
  const [hint, setHint] = useState(false);
  const [done, setDone] = useState(false);

  const isDone = (k: number) => (qs[k].tipo === "completar" || qs[k].tipo === "abierta" ? texts[k] !== null : answers[k] !== null);
  const isOk = (k: number) =>
    qs[k].tipo === "abierta" ? false : qs[k].tipo === "completar" ? texts[k] !== null && matches(texts[k] as string, qs[k]) : answers[k] === qs[k].correcta;
  const given = (k: number) =>
    qs[k].tipo === "completar" ? texts[k] ?? "" : answers[k] !== null ? qs[k].opciones[answers[k] as number] : "";
  const rightText = (k: number) =>
    qs[k].tipo === "completar" ? qs[k].respuesta ?? "" : qs[k].opciones[qs[k].correcta];

  const q = qs[i];
  const answered = isDone(i);
  const ok = answered && isOk(i);
  const correct = qs.filter((_, k) => isOk(k)).length;
  const gtotal = qs.filter((x) => x.tipo !== "abierta").length;
  const opens = qs.map((qq, k) => ({ qq, k })).filter((x) => x.qq.tipo === "abierta");
  const nota = gtotal ? Math.round((correct / gtotal) * 200) / 10 : 0;
  const pct = gtotal ? Math.round((correct / gtotal) * 100) : 0;
  const wrong = qs.map((qq, k) => ({ qq, k })).filter((x) => x.qq.tipo !== "abierta" && isDone(x.k) && !isOk(x.k));

  const sent = useRef(false);
  useEffect(() => {
    if (!done || sent.current) return;
    sent.current = true;
    const okList = qs.map((_, k) => (isOk(k) ? k + 1 : 0)).filter((n) => n > 0);
    const openDetail = opens.length
      ? "\n" + opens.map((o) => "Pregunta " + (o.k + 1) + " (abierta): «" + o.qq.enunciado + "». Mi respuesta: «" + (texts[o.k] ?? "") + "»." + (o.qq.respuesta ? " Puntos clave esperados: " + o.qq.respuesta + "." : "")).join("\n") + "\nEvalúa mis respuestas abiertas como profesora: dime qué estuvo bien, qué me falta y corrígeme con claridad; si hay abiertas, al final dame mi nota global."
      : "";
    const detail = wrong
      .map((w) => "Pregunta " + (w.k + 1) + ": «" + w.qq.enunciado + "». Respondí «" + given(w.k) + "» y lo correcto era «" + rightText(w.k) + "».")
      .join("\n") + openDetail;
    ask(
      RESULT_MARK + " «" + (quiz.titulo ?? "de práctica") + "»: " + (gtotal ? nota + "/20 (" + correct + " de " + gtotal + " correctas).\n" : "(prueba de preguntas abiertas).\n") +
        (okList.length ? "Acerté las preguntas: " + okList.join(", ") + ".\n" : "") + detail
    );
  }, [done]);

  function pick(n: number) {
    if (answered) return;
    setAnswers((prev) => prev.map((a, k) => (k === i ? n : a)));
  }
  function submitText() {
    const t = draft.trim();
    if (!t || answered) return;
    setTexts((prev) => prev.map((x, k) => (k === i ? t : x)));
  }
  function next() {
    if (i + 1 >= total) {
      setDone(true);
    } else {
      setI(i + 1);
      setHint(false);
      setDraft("");
    }
  }
  function reset() {
    setI(0);
    setAnswers(qs.map(() => null));
    setTexts(qs.map(() => null));
    setDraft("");
    setHint(false);
    setDone(false);
    sent.current = false;
  }

  const box: React.CSSProperties = {
    background: C.card,
    border: "1px solid " + C.line,
    borderRadius: 20,
    padding: 18,
    width: "min(92vw, 30rem)",
    color: C.ink,
  };

  if (done) {
    const msg =
      !gtotal ? "Gracias por responder con tus palabras." : pct >= 90 ? "¡Excelente trabajo!" : pct >= 70 ? "Muy bien, vas por buen camino." : pct >= 50 ? "Buen intento, hay que reforzar algunos puntos." : "No pasa nada: vamos a repasar paso a paso.";
    return (
      <div style={box}>
        <p style={{ color: C.accent, fontSize: 11, letterSpacing: ".25em" }}>RESULTADO</p>
        <p style={{ fontFamily: SERIF, fontSize: 48, lineHeight: 1.1, marginTop: 6 }}>{gtotal ? nota + "/20" : "Listo"}</p>
        <p style={{ color: C.mute, fontSize: 14, marginTop: 4 }}>
          {gtotal ? correct + " de " + gtotal + " correctas · " + pct + " %" : opens.length + " respuestas abiertas"}
        </p>
        <p style={{ marginTop: 10, fontSize: 15 }}>{msg}</p>
        {wrong.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <p style={{ color: C.mute, fontSize: 12, letterSpacing: ".15em" }}>POR REFORZAR</p>
            {wrong.map((w) => (
              <div key={w.k} style={{ marginTop: 10, borderTop: "1px solid " + C.line, paddingTop: 10, fontSize: 14, lineHeight: 1.5 }}>
                <p>
                  {w.k + 1}. {w.qq.enunciado}
                </p>
                <p style={{ color: C.ok, marginTop: 2 }}>
                  Correcta: {w.qq.tipo === "opcion" ? LETTERS[w.qq.correcta] + ". " : ""}
                  {rightText(w.k)}
                </p>
                {w.qq.explicacion && <p style={{ color: C.mute, marginTop: 2 }}>{w.qq.explicacion}</p>}
              </div>
            ))}
          </div>
        )}
        <div style={{ marginTop: 14 }}>
          <p style={{ color: C.mute, fontSize: 13 }}>MARUSA está revisando tus respuestas y te escribe abajo…</p>
          <button type="button" onClick={reset} style={{ marginTop: 10, border: "1px solid " + C.line, color: C.ink, borderRadius: 999, padding: "8px 16px", fontSize: 13 }}>
            Repetir la prueba
          </button>
        </div>
      </div>
    );
  }

  const label =
    q.tipo === "completar" ? "«" + (q.respuesta ?? "") + "»" : q.tipo === "vf" ? q.opciones[q.correcta] : "la " + LETTERS[q.correcta];

  return (
    <div style={box}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <p style={{ color: C.accent, fontSize: 11, letterSpacing: ".2em", textTransform: "uppercase" }}>{quiz.titulo ?? "Prueba"}</p>
        <p style={{ color: C.mute, fontSize: 13, whiteSpace: "nowrap", flexShrink: 0 }}>
          {i + 1} de {total}
        </p>
      </div>
      <div style={{ height: 4, borderRadius: 4, background: C.line, marginTop: 10 }}>
        <div style={{ height: 4, borderRadius: 4, background: C.accent, width: ((i + (answered ? 1 : 0)) / total) * 100 + "%", transition: "width .3s" }} />
      </div>

      <p style={{ color: C.mute, fontSize: 11, letterSpacing: ".15em", marginTop: 14 }}>
        {q.tipo === "abierta" ? "RESPONDE CON TUS PALABRAS" : q.tipo === "completar" ? "COMPLETA LA FRASE" : q.tipo === "vf" ? "VERDADERO O FALSO" : "ELIGE UNA OPCIÓN"}
      </p>
      <p style={{ fontFamily: SERIF, fontSize: 19, lineHeight: 1.45, marginTop: 6 }}>{q.enunciado}</p>

      {q.tipo === "completar" || q.tipo === "abierta" ? (
        <div style={{ marginTop: 14 }}>
          <input
            value={answered ? texts[i] ?? "" : draft}
            disabled={answered}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submitText();
            }}
            placeholder={q.tipo === "abierta" ? "Escribe tu respuesta con tus palabras" : "Escribe tu respuesta"}
            className="select-text"
            style={{
              width: "100%",
              background: "#2d2c2a",
              border: "1px solid " + (answered ? (q.tipo === "abierta" ? C.accent : ok ? C.ok : C.bad) : C.line),
              borderRadius: 14,
              padding: "12px 14px",
              color: C.ink,
              fontSize: 16,
              userSelect: "text",
            }}
          />
          {!answered && (
            <button
              type="button"
              onClick={submitText}
              disabled={!draft.trim()}
              style={{ marginTop: 10, background: C.accent, color: "#1f1e1d", borderRadius: 999, padding: "10px 22px", fontSize: 14, fontWeight: 600, opacity: draft.trim() ? 1 : 0.5 }}
            >
              {q.tipo === "abierta" ? "Enviar respuesta" : "Comprobar"}
            </button>
          )}
        </div>
      ) : (
        <div style={{ display: "grid", gap: 8, marginTop: 14, gridTemplateColumns: q.tipo === "vf" ? "1fr 1fr" : "1fr" }}>
          {q.opciones.map((op, k) => {
            const isRight = answered && k === q.correcta;
            const isWrong = answered && k === answers[i] && k !== q.correcta;
            return (
              <button
                key={k}
                type="button"
                onClick={() => pick(k)}
                style={{
                  display: "flex",
                  gap: 10,
                  alignItems: "flex-start",
                  justifyContent: q.tipo === "vf" ? "center" : "flex-start",
                  textAlign: q.tipo === "vf" ? "center" : "left",
                  width: "100%",
                  padding: "12px 14px",
                  borderRadius: 14,
                  fontSize: 15,
                  lineHeight: 1.4,
                  color: C.ink,
                  border: "1px solid " + (isRight ? C.ok : isWrong ? C.bad : C.line),
                  background: isRight ? "rgba(90,164,105,.15)" : isWrong ? "rgba(217,105,95,.15)" : "#2d2c2a",
                  opacity: answered && !isRight && !isWrong ? 0.6 : 1,
                }}
              >
                {q.tipo === "opcion" && <span style={{ color: isRight ? C.ok : isWrong ? C.bad : C.mute, fontWeight: 600 }}>{LETTERS[k]}</span>}
                <span>{op}</span>
              </button>
            );
          })}
        </div>
      )}

      {!answered && q.pista && (
        <div style={{ marginTop: 12 }}>
          <button type="button" onClick={() => setHint(!hint)} style={{ color: C.accent, fontSize: 13 }}>
            {hint ? "Ocultar pista" : "Ver pista"}
          </button>
          {hint && <p style={{ color: C.mute, fontSize: 14, marginTop: 6, lineHeight: 1.5 }}>{q.pista}</p>}
        </div>
      )}

      {answered && (
        <div style={{ marginTop: 14, fontSize: 14, lineHeight: 1.55 }}>
          <p style={{ color: q.tipo === "abierta" ? C.accent : ok ? C.ok : C.bad, fontWeight: 600 }}>{q.tipo === "abierta" ? "Respuesta guardada. MARUSA la evaluará contigo al terminar." : ok ? "¡Correcto!" : "Casi. Lo correcto es " + label + "."}</p>
          {q.explicacion && q.tipo !== "abierta" && <p style={{ color: C.mute, marginTop: 4 }}>{q.explicacion}</p>}
          <button
            type="button"
            onClick={next}
            style={{ marginTop: 12, background: C.accent, color: "#1f1e1d", borderRadius: 999, padding: "10px 22px", fontSize: 14, fontWeight: 600 }}
          >
            {i + 1 >= total ? "Ver resultado" : "Siguiente"}
          </button>
        </div>
      )}
    </div>
  );
}
