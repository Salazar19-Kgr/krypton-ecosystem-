"use client";

import { useEffect, useRef, useState } from "react";
import TypedContent from "@/components/chat/TypedContent";

export type QuizQ = {
  enunciado: string;
  opciones: string[];
  correcta: number;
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
      const ops = Array.isArray(p.opciones) ? (p.opciones as unknown[]).map((o) => String(o)).slice(0, 6) : [];
      const c = Number(p.correcta);
      if (typeof en !== "string" || ops.length < 2 || !Number.isInteger(c) || c < 0 || c >= ops.length) continue;
      preguntas.push({
        enunciado: en,
        opciones: ops,
        correcta: c,
        pista: typeof p.pista === "string" ? p.pista : undefined,
        explicacion: typeof p.explicacion === "string" ? p.explicacion : undefined,
      });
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

function ask(t: string) {
  window.dispatchEvent(new CustomEvent("marusa-ask", { detail: t }));
}

export default function MarusaQuiz({ quiz }: { quiz: Quiz }) {
  const qs = quiz.preguntas;
  const total = qs.length;
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(() => qs.map(() => null));
  const [hint, setHint] = useState(false);
  const [done, setDone] = useState(false);

  const q = qs[i];
  const chosen = answers[i];
  const answered = chosen !== null;
  const correct = answers.filter((a, k) => a === qs[k].correcta).length;
  const nota = Math.round((correct / total) * 200) / 10;
  const pct = Math.round((correct / total) * 100);
  const wrong = qs
    .map((qq, k) => ({ qq, k, a: answers[k] }))
    .filter((x) => x.a !== null && x.a !== x.qq.correcta);

  const sent = useRef(false);
  useEffect(() => {
    if (!done || sent.current) return;
    sent.current = true;
    const okList = qs.map((qq, k) => (answers[k] === qq.correcta ? k + 1 : 0)).filter((n) => n > 0);
    const detail = wrong
      .map((w) => "Pregunta " + (w.k + 1) + ": «" + w.qq.enunciado + "». Elegí «" + (w.a !== null ? w.qq.opciones[w.a] : "") + "» y la correcta era «" + w.qq.opciones[w.qq.correcta] + "».")
      .join("\n");
    ask(
      RESULT_MARK + " «" + (quiz.titulo ?? "de práctica") + "»: " + nota + "/20 (" + correct + " de " + total + " correctas).\n" +
        (okList.length ? "Acerté las preguntas: " + okList.join(", ") + ".\n" : "") + detail
    );
  }, [done]);

  function pick(n: number) {
    if (answered) return;
    setAnswers((prev) => prev.map((a, k) => (k === i ? n : a)));
  }
  function next() {
    if (i + 1 >= total) {
      setDone(true);
    } else {
      setI(i + 1);
      setHint(false);
    }
  }
  function reset() {
    setI(0);
    setAnswers(qs.map(() => null));
    setHint(false);
    setDone(false);
    sent.current = false;
  }
  function refuerzo() {
    const fails = wrong.map((w) => (w.k + 1) + ") " + w.qq.enunciado).join(" | ");
    ask(
      "Terminé la prueba «" + (quiz.titulo ?? "de práctica") + "» y saqué " + nota + "/20. Fallé: " + fails +
        ". Explícame lo que me falta y dame un plan de refuerzo corto."
    );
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
    const msg = pct >= 90 ? "¡Excelente trabajo!" : pct >= 70 ? "Muy bien, vas por buen camino." : pct >= 50 ? "Buen intento, hay que reforzar algunos puntos." : "No pasa nada: vamos a repasar paso a paso.";
    return (
      <div style={box}>
        <p style={{ color: C.accent, fontSize: 11, letterSpacing: ".25em" }}>RESULTADO</p>
        <p style={{ fontFamily: SERIF, fontSize: 48, lineHeight: 1.1, marginTop: 6 }}>{nota}/20</p>
        <p style={{ color: C.mute, fontSize: 14, marginTop: 4 }}>
          {correct} de {total} correctas · {pct} %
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
                  Correcta: {LETTERS[w.qq.correcta]}. {w.qq.opciones[w.qq.correcta]}
                </p>
                {w.qq.explicacion && <p style={{ color: C.mute, marginTop: 2 }}>{w.qq.explicacion}</p>}
              </div>
            ))}
          </div>
        )}
        <div style={{ marginTop: 14 }}>
          <p style={{ color: C.mute, fontSize: 13, whiteSpace: "nowrap", flexShrink: 0 }}>MARUSA está revisando tus respuestas y te escribe abajo…</p>
          <button type="button" onClick={reset} style={{ marginTop: 10, border: "1px solid " + C.line, color: C.ink, borderRadius: 999, padding: "8px 16px", fontSize: 13 }}>
            Repetir la prueba
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={box}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <p style={{ color: C.accent, fontSize: 11, letterSpacing: ".2em", textTransform: "uppercase" }}>{quiz.titulo ?? "Prueba"}</p>
        <p style={{ color: C.mute, fontSize: 13 }}>
          {i + 1} de {total}
        </p>
      </div>
      <div style={{ height: 4, borderRadius: 4, background: C.line, marginTop: 10 }}>
        <div style={{ height: 4, borderRadius: 4, background: C.accent, width: ((i + (answered ? 1 : 0)) / total) * 100 + "%", transition: "width .3s" }} />
      </div>

      <p style={{ fontFamily: SERIF, fontSize: 19, lineHeight: 1.45, marginTop: 16 }}>{q.enunciado}</p>

      <div style={{ display: "grid", gap: 8, marginTop: 14 }}>
        {q.opciones.map((op, k) => {
          const isRight = answered && k === q.correcta;
          const isWrong = answered && k === chosen && k !== q.correcta;
          return (
            <button
              key={k}
              type="button"
              onClick={() => pick(k)}
              style={{
                display: "flex",
                gap: 10,
                alignItems: "flex-start",
                textAlign: "left",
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
              <span style={{ color: isRight ? C.ok : isWrong ? C.bad : C.mute, fontWeight: 600 }}>{LETTERS[k]}</span>
              <span>{op}</span>
            </button>
          );
        })}
      </div>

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
          <p style={{ color: chosen === q.correcta ? C.ok : C.bad, fontWeight: 600 }}>
            {chosen === q.correcta ? "¡Correcto!" : "Casi. La correcta es la " + LETTERS[q.correcta] + "."}
          </p>
          {q.explicacion && <p style={{ color: C.mute, marginTop: 4 }}>{q.explicacion}</p>}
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
