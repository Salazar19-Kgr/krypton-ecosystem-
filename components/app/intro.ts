export type IntroControl = { stop: () => void; skip: () => void; step: (dt: number) => void };
export type IntroOptions = { seed?: number; manual?: boolean; lite?: boolean; cine?: boolean };

/* Intro de Krypton: una red de nodos se arma en un orbe mientras los modulos llegan en espiral,
   explota en una onda de choque y los modulos quedan orbitando. Todo en un solo canvas. */

const TAU = Math.PI * 2;
const VW = 720;
const VH = 1280;
const T_IMPACT = 2.3;
const T_FADE = 5.9;
const T_END = 6.6;
const BG = "#1b1a19";
const INK = "236,232,225";
const OR = "217,119,87";
const SERIF = '"Source Serif 4", Georgia, serif';
const SANS = 'Inter, "Helvetica Neue", Arial, sans-serif';
const MODS: [string, string][] = [
  ["Core", "spark"],
  ["Health", "heart"],
  ["Marusa", "book"],
  ["Code", "code"],
  ["Platform", "grid"],
  ["Sentinel", "shield"],
];

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const eo = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
const eio = (t: number) => {
  const k = clamp(t);
  return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
};
const back = (t: number) => {
  const k = clamp(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
};

function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function prefersReduced(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

type Pt = { x: number; y: number; z: number; sx: number; sy: number; sz: number };
const R1 = mulberry32(7);
const PTS: Pt[] = [];
for (let i = 0; i < 78; i++) {
  const y = 1 - (2 * (i + 0.5)) / 78;
  const r = Math.sqrt(1 - y * y);
  const ph = i * 2.399963 + (R1() - 0.5) * 0.35;
  PTS.push({
    x: Math.cos(ph) * r,
    y: y + (R1() - 0.5) * 0.08,
    z: Math.sin(ph) * r,
    sx: (R1() - 0.5) * 1900,
    sy: (R1() - 0.5) * 2300,
    sz: (R1() - 0.5) * 900,
  });
}
const EDGES: [number, number][] = [];
for (let i = 0; i < PTS.length; i++) {
  const near = PTS.map((p, j) => [j, (p.x - PTS[i].x) ** 2 + (p.y - PTS[i].y) ** 2 + (p.z - PTS[i].z) ** 2] as [number, number])
    .filter((a) => a[0] !== i)
    .sort((a, b) => a[1] - b[1])
    .slice(0, 3);
  for (const [j] of near) {
    if (!EDGES.some((e) => (e[0] === i && e[1] === j) || (e[0] === j && e[1] === i))) EDGES.push([i, j]);
  }
}

const R2 = mulberry32(99);
const DUST = Array.from({ length: 56 }, () => ({ x: R2() * VW, y: R2() * VH, r: 0.6 + R2() * 1.7, s: 6 + R2() * 16, p: R2() * 6.28, a: 0.1 + R2() * 0.25 }));
const R3 = mulberry32(31);
const STREAKS = Array.from({ length: 44 }, () => ({ a: R3() * TAU, d: R3() * 0.45, len: 60 + R3() * 170, w: 0.8 + R3() * 1.6, hot: R3() < 0.4 }));
const R4 = mulberry32(5);
const SPARKS = Array.from({ length: 90 }, () => ({ a: R4() * TAU, v: 260 + R4() * 620, life: 0.7 + R4() * 0.9, s: 1.2 + R4() * 2.6, hot: R4() < 0.5 }));

export function playIntro(canvas: HTMLCanvasElement, onDone: () => void, opts: IntroOptions = {}): IntroControl {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    onDone();
    return { stop() {}, skip() {}, step() {} };
  }
  const g = ctx;
  const calm = prefersReduced();
  let lite = opts.lite ?? calm;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let S = 1;
  let t = calm ? 4.9 : 0;
  let last = 0;
  let raf = 0;
  let slow = 0;
  let done = false;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, lite ? 1.5 : 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    S = Math.min(W / VW, H / VH);
  }

  const glow = (x: number, y: number, r: number, a: number, rgb = OR) => {
    if (r <= 0 || a <= 0) return;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${rgb},${a})`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  };

  const ring = (cx: number, cy: number, tt: number, t0: number, r0: number, r1: number, rgb = OR, dur = 0.9, w = 3) => {
    const k = seg(tt, t0, t0 + dur);
    if (k <= 0 || k >= 1) return;
    g.strokeStyle = `rgba(${rgb},${0.8 * (1 - k)})`;
    g.lineWidth = w * (1 - k * 0.6);
    g.beginPath();
    g.arc(cx, cy, lerp(r0, r1, eo(k)), 0, TAU);
    g.stroke();
  };

  function icon(n: string, x: number, y: number, s: number, color: string, lw = 2.4) {
    g.save();
    g.translate(x, y);
    g.scale(s / 30, s / 30);
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineWidth = lw;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    switch (n) {
      case "book":
        g.moveTo(0, -9); g.bezierCurveTo(-6, -13, -13, -12, -16, -10); g.lineTo(-16, 11); g.bezierCurveTo(-13, 9, -6, 8, 0, 12);
        g.bezierCurveTo(6, 8, 13, 9, 16, 11); g.lineTo(16, -10); g.bezierCurveTo(13, -12, 6, -13, 0, -9); g.moveTo(0, -9); g.lineTo(0, 12);
        break;
      case "spark":
        g.moveTo(0, -15); g.quadraticCurveTo(2, -2, 15, 0); g.quadraticCurveTo(2, 2, 0, 15); g.quadraticCurveTo(-2, 2, -15, 0); g.quadraticCurveTo(-2, -2, 0, -15);
        break;
      case "heart":
        g.moveTo(0, 13); g.bezierCurveTo(-18, 0, -14, -14, -6, -12); g.bezierCurveTo(-3, -11, 0, -8, 0, -6);
        g.bezierCurveTo(0, -8, 3, -11, 6, -12); g.bezierCurveTo(14, -14, 18, 0, 0, 13);
        break;
      case "code":
        g.moveTo(-6, -9); g.lineTo(-15, 0); g.lineTo(-6, 9); g.moveTo(6, -9); g.lineTo(15, 0); g.lineTo(6, 9); g.moveTo(2, -12); g.lineTo(-2, 12);
        break;
      case "shield":
        g.moveTo(0, -14); g.bezierCurveTo(5, -11, 10, -10, 13, -9); g.lineTo(13, 0); g.bezierCurveTo(13, 8, 7, 13, 0, 16);
        g.bezierCurveTo(-7, 13, -13, 8, -13, 0); g.lineTo(-13, -9); g.bezierCurveTo(-10, -10, -5, -11, 0, -14);
        break;
      default:
        for (const [a, b] of [[-13, -13], [1, -13], [-13, 1], [1, 1]]) g.roundRect(a, b, 12, 12, 3);
    }
    g.stroke();
    g.restore();
  }

  function badge(n: string, x: number, y: number, r: number, k: number, alpha = 1) {
    if (k <= 0 || alpha <= 0) return;
    g.save();
    g.globalAlpha *= alpha;
    g.translate(x, y);
    g.scale(k, k);
    glow(0, 0, r * 2.1, 0.4);
    g.fillStyle = "#262421";
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.fill();
    g.strokeStyle = `rgb(${OR})`;
    g.lineWidth = 2.4;
    g.stroke();
    icon(n, 0, 0, r * 1.05, `rgb(${INK})`);
    g.restore();
  }

  function orb(cx: number, cy: number, R: number, rot: number, build: number, alpha: number) {
    g.save();
    glow(cx, cy, R * 1.7, 0.24 * alpha * build);
    const cr = Math.cos(rot);
    const sr = Math.sin(rot);
    const tilt = 0.38;
    const ct = Math.cos(tilt);
    const st = Math.sin(tilt);
    const k = eio(build);
    const P = PTS.map((p) => {
      const x = lerp(p.sx, p.x * R, k);
      const y = lerp(p.sy, p.y * R, k);
      const z = lerp(p.sz, p.z * R, k);
      const x1 = x * cr + z * sr;
      const z1 = -x * sr + z * cr;
      const y2 = y * ct - z1 * st;
      const z2 = y * st + z1 * ct;
      return { x: cx + x1, y: cy + y2, z: clamp(z2 / R, -1, 1) };
    });
    g.lineWidth = 1.5;
    for (const [i, j] of EDGES) {
      const a = P[i];
      const b = P[j];
      const dz = (a.z + b.z) / 2;
      g.strokeStyle = `rgba(${INK},${alpha * (0.12 + 0.34 * ((dz + 1) / 2)) * build})`;
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.stroke();
    }
    for (const p of P) {
      const s = 1.7 + 2.6 * ((p.z + 1) / 2);
      g.fillStyle = `rgba(${INK},${alpha * (0.45 + 0.55 * ((p.z + 1) / 2))})`;
      g.beginPath();
      g.arc(p.x, p.y, s, 0, TAU);
      g.fill();
    }
    g.restore();
  }

  /* anillos tipo HUD: marcas, arcos de energia y circulos punteados que giran en sentidos opuestos */
  function hud(cx: number, cy: number, R: number, tt: number, a: number) {
    if (a <= 0) return;
    g.save();
    g.globalAlpha *= a;
    g.translate(cx, cy);
    g.save();
    g.rotate(tt * 0.22);
    g.strokeStyle = `rgba(${INK},0.22)`;
    g.lineWidth = 1.3;
    g.setLineDash([3, 9]);
    g.beginPath();
    g.arc(0, 0, R + 34, 0, TAU);
    g.stroke();
    g.setLineDash([]);
    for (let i = 0; i < 60; i++) {
      const an = (i / 60) * TAU;
      const l = i % 5 === 0 ? 11 : 5;
      g.strokeStyle = `rgba(${INK},${i % 5 === 0 ? 0.4 : 0.2})`;
      g.beginPath();
      g.moveTo(Math.cos(an) * (R + 48), Math.sin(an) * (R + 48));
      g.lineTo(Math.cos(an) * (R + 48 + l), Math.sin(an) * (R + 48 + l));
      g.stroke();
    }
    g.restore();
    g.save();
    g.rotate(-tt * 0.5);
    g.strokeStyle = `rgba(${OR},0.85)`;
    g.lineWidth = 3;
    g.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      const a0 = (i / 3) * TAU;
      g.beginPath();
      g.arc(0, 0, R + 20, a0, a0 + 0.55);
      g.stroke();
    }
    g.restore();
    g.restore();
  }

  function draw(tt: number) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalAlpha = 1;
    g.fillStyle = BG;
    g.fillRect(0, 0, W, H);
    const wg = g.createRadialGradient(W / 2, H * 0.4, 20, W / 2, H * 0.4, Math.max(W, H) * 0.7);
    wg.addColorStop(0, "rgba(217,119,87,0.09)");
    wg.addColorStop(1, "rgba(0,0,0,0.4)");
    g.fillStyle = wg;
    g.fillRect(0, 0, W, H);

    const shake = Math.max(0, 1 - (tt - T_IMPACT) / 0.45) * (tt >= T_IMPACT ? 1 : 0);
    const ox = (W - VW * S) / 2 + Math.sin(tt * 90) * 6 * shake * S;
    const oy = (H - VH * S) / 2 + 36 * S + Math.cos(tt * 77) * 6 * shake * S;
    g.save();
    g.translate(ox, oy);
    g.scale(S, S);

    const cx = VW / 2;
    const cy = 470;

    // polvo del fondo
    for (const d of DUST) {
      const y = (d.y - tt * d.s + VH * 10) % VH;
      const x = d.x + Math.sin(tt * 0.4 + d.p) * 8;
      g.fillStyle = `rgba(${INK},${d.a * (0.6 + 0.4 * Math.sin(tt + d.p))})`;
      g.beginPath();
      g.arc(x, y, d.r, 0, TAU);
      g.fill();
    }

    // estelas que convergen al centro (viaje por el hiperespacio)
    const wa = 1 - seg(tt, 1.5, 2.3);
    if (wa > 0) {
      const n = lite ? 20 : STREAKS.length;
      for (let i = 0; i < n; i++) {
        const s = STREAKS[i];
        const k = eo(clamp((tt - s.d) / 1.8));
        const r = lerp(920, 150, k);
        const x1 = cx + Math.cos(s.a) * r;
        const y1 = cy + Math.sin(s.a) * r;
        const x2 = cx + Math.cos(s.a) * (r + s.len * (1 - k * 0.7));
        const y2 = cy + Math.sin(s.a) * (r + s.len * (1 - k * 0.7));
        g.strokeStyle = s.hot ? `rgba(255,190,150,${0.55 * wa})` : `rgba(${INK},${0.3 * wa})`;
        g.lineWidth = s.w;
        g.beginPath();
        g.moveTo(x1, y1);
        g.lineTo(x2, y2);
        g.stroke();
      }
    }

    // orbe
    const build = seg(tt, 0.2, 2.3);
    const pulse = tt >= T_IMPACT ? Math.exp(-(tt - T_IMPACT) * 4) * 0.07 * Math.sin((tt - T_IMPACT) * 22) : 0;
    const R = lerp(250, 190, eo(seg(tt, 0, 2.4))) * (1 + pulse);
    hud(cx, cy, R, tt, eo(seg(tt, 2.4, 3.2)));
    orb(cx, cy, R, tt * 0.35 + (1 - build) * 1.2, build, 1);

    // modulos que llegan en espiral y son absorbidos
    MODS.forEach(([, ico], i) => {
      const k = eio(seg(tt, 0.15 + i * 0.05, 1.95));
      const ang = -Math.PI / 2 + (i * TAU) / 6 + (1 - k) * 5.5;
      const rad = lerp(560, 0, k);
      badge(ico, cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad * 0.92, 34, back(seg(tt, 0.15 + i * 0.05, 0.7)), 1 - seg(tt, 1.75, 2.15));
    });

    // impacto: flash, ondas de choque, linea de energia y chispas
    if (tt >= T_IMPACT - 0.05) {
      const k = tt - T_IMPACT;
      glow(cx, cy, 120 + 560 * eo(seg(k, 0, 0.7)), 0.6 * (1 - seg(k, 0, 0.7)), "255,226,200");
      ring(cx, cy, tt, T_IMPACT, R, R * 3.4, OR, 1.1, 4);
      ring(cx, cy, tt, T_IMPACT + 0.12, R, R * 2.7, INK, 1, 2.4);
      ring(cx, cy, tt, T_IMPACT + 0.3, R, R * 2.1, OR, 0.9, 2);
      const lk = seg(k, 0, 0.8);
      if (lk > 0 && lk < 1) {
        const half = VW * 0.7 * eo(lk);
        const lg = g.createLinearGradient(cx - half, 0, cx + half, 0);
        lg.addColorStop(0, "rgba(255,200,160,0)");
        lg.addColorStop(0.5, `rgba(255,236,220,${0.9 * (1 - lk)})`);
        lg.addColorStop(1, "rgba(255,200,160,0)");
        g.fillStyle = lg;
        g.fillRect(cx - half, cy - 2, half * 2, 4);
      }
      g.save();
      g.globalCompositeOperation = "lighter";
      const n = lite ? 40 : SPARKS.length;
      for (let i = 0; i < n; i++) {
        const sp = SPARKS[i];
        const kk = k / sp.life;
        if (kk <= 0 || kk >= 1) continue;
        const d = sp.v * eo(kk) * 0.55 + R * 0.6;
        g.fillStyle = sp.hot ? `rgba(255,214,170,${1 - kk})` : `rgba(${OR},${1 - kk})`;
        g.beginPath();
        g.arc(cx + Math.cos(sp.a) * d, cy + Math.sin(sp.a) * d, sp.s * (1 - kk * 0.5), 0, TAU);
        g.fill();
      }
      g.restore();
    }

    // modulos en orbita con enlaces y paquetes de datos
    MODS.forEach(([name, ico], i) => {
      const t0 = T_IMPACT + 0.2 + i * 0.12;
      const p = eo(seg(tt, t0, t0 + 0.9));
      if (p <= 0) return;
      const ang = -Math.PI / 2 + (i * TAU) / 6 + tt * 0.12;
      const rad = 275 * p;
      const x = cx + Math.cos(ang) * rad;
      const y = cy + Math.sin(ang) * rad * 0.92;
      g.strokeStyle = `rgba(${OR},${0.45 * p})`;
      g.lineWidth = 1.3;
      g.setLineDash([4, 7]);
      g.beginPath();
      g.moveTo(cx + Math.cos(ang) * (R + 6), cy + Math.sin(ang) * (R + 6) * 0.92);
      g.lineTo(x, y);
      g.stroke();
      g.setLineDash([]);
      const kk = (tt * 0.7 + i * 0.37) % 1;
      g.fillStyle = `rgba(${OR},${0.9 * p * (1 - Math.abs(kk - 0.5) * 0.8)})`;
      g.beginPath();
      g.arc(lerp(x, cx, kk), lerp(y, cy, kk), 3.4, 0, TAU);
      g.fill();
      badge(ico, x, y, 30, back(seg(tt, t0, t0 + 0.6)));
      g.save();
      g.globalAlpha *= p;
      g.font = `600 22px ${SANS}`;
      g.fillStyle = `rgb(${INK})`;
      g.textAlign = "center";
      (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "1px";
      g.fillText(name, x, y + (Math.sin(ang) > 0 ? 62 : -46));
      g.restore();
    });

    // titulo y lema
    const ep = eo(seg(tt, 3.0, 3.6));
    g.save();
    g.globalAlpha *= ep;
    g.font = `600 22px ${SANS}`;
    g.textAlign = "center";
    g.fillStyle = `rgb(${OR})`;
    (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "7px";
    g.fillText("ECOSISTEMA DE INTELIGENCIA", cx + 3, 846 + (1 - ep) * 12);
    g.restore();

    const title = "Krypton Ecosystem";
    g.font = `500 72px ${SERIF}`;
    (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "0px";
    const ws = [...title].map((ch) => g.measureText(ch).width);
    const tot = ws.reduce((a, b) => a + b, 0);
    let px = cx - tot / 2;
    [...title].forEach((ch, i) => {
      const p = eo(seg(tt, 3.1 + i * 0.035, 3.1 + i * 0.035 + 0.45));
      g.save();
      g.globalAlpha *= p;
      g.font = `500 72px ${SERIF}`;
      g.fillStyle = `rgb(${INK})`;
      g.textAlign = "left";
      g.fillText(ch, px, 925 + (1 - p) * 26);
      g.restore();
      px += ws[i];
    });

    const sh = seg(tt, 4.3, 5.1);
    if (sh > 0 && sh < 1) {
      g.save();
      g.beginPath();
      g.rect(0, 865, VW, 80);
      g.clip();
      const sx = lerp(-100, VW + 100, sh);
      const gr = g.createLinearGradient(sx - 60, 0, sx + 60, 0);
      gr.addColorStop(0, "rgba(255,255,255,0)");
      gr.addColorStop(0.5, "rgba(255,230,210,0.5)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.fillRect(0, 865, VW, 80);
      g.restore();
    }

    const tag = "Inteligencia para todo lo que haces.";
    const tp = seg(tt, 3.9, 5.1);
    if (tp > 0) {
      g.save();
      g.font = `400 31px ${SANS}`;
      g.textAlign = "center";
      g.fillStyle = "rgba(236,232,225,0.66)";
      (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "0px";
      g.fillText(tag.slice(0, Math.floor(tag.length * tp)), cx, 990);
      g.restore();
    }
    g.restore();

    // vineta de pelicula
    const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(0,0,0,0.55)");
    g.fillStyle = vg;
    g.fillRect(0, 0, W, H);

    // destello de la camara en el impacto
    const fl = tt >= T_IMPACT ? Math.max(0, 1 - (tt - T_IMPACT) / 0.35) : 0;
    if (fl > 0) {
      g.fillStyle = `rgba(255,236,220,${0.16 * fl})`;
      g.fillRect(0, 0, W, H);
    }
  }

  function finish() {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    onDone();
  }

  function advance(dt: number) {
    if (done) return;
    t += dt;
    canvas.style.opacity = String(1 - seg(t, T_FADE, T_END));
    draw(t);
    if (t >= T_END) finish();
  }

  function tick(now: number) {
    if (done) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    if (!lite && dt > 0.034) {
      if (++slow > 12) {
        lite = true;
        resize();
      }
    }
    advance(dt);
  }

  resize();
  const onResize = () => resize();
  window.addEventListener("resize", onResize);
  if (!opts.manual) {
    last = performance.now();
    raf = requestAnimationFrame(tick);
  } else {
    draw(t);
  }

  return {
    stop() {
      done = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    },
    skip() {
      if (t < T_FADE) t = T_FADE;
    },
    step(dt: number) {
      advance(dt);
    },
  };
}
