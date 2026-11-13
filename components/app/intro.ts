export type IntroControl = { stop: () => void; skip: () => void; step: (dt: number) => void };
export type IntroOptions = { seed?: number; manual?: boolean; lite?: boolean; cine?: boolean };

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  h: number;
  s: number;
  l: number;
  gv: number;
};
type Puff = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  grow: number;
  a: number;
  drag: number;
  buoy: number;
  ramp: number;
  c0: number;
};
type Star = { x: number; y: number; r: number; ph: number; sp: number; d: number; tint: number };
type Trail = { x: number; y: number; r: number; t: number };
type Ray = { a: number; len: number; w: number; sp: number };
type Stop = [number, number, number, number];

const TAU = Math.PI * 2;
const T_START = 0.4;
const T_IMPACT = 2.3;
const T_WORD = 2.8;
const T_FADE = 4.7;
const T_END = 5.4;
const TRAIL_LIFE = 0.4;
const TINTS = ["210,232,255", "170,205,255", "255,226,190"];

const RN = 16;
const RAMP_FIRE: Stop[] = [
  [0, 255, 255, 240],
  [0.12, 255, 225, 140],
  [0.3, 255, 160, 60],
  [0.55, 225, 85, 30],
  [0.8, 120, 35, 20],
  [1, 30, 24, 26],
];
const RAMP_PLASMA: Stop[] = [
  [0, 245, 252, 255],
  [0.3, 150, 215, 255],
  [0.7, 70, 140, 255],
  [1, 30, 60, 160],
];
const RAMP_SMOKE: Stop[] = [
  [0, 150, 95, 60],
  [0.35, 70, 50, 48],
  [1, 36, 32, 38],
];

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeOut = (v: number) => 1 - Math.pow(1 - clamp(v), 3);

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

function detectLite(): boolean {
  try {
    const nav = navigator as Navigator & { deviceMemory?: number };
    const cores = nav.hardwareConcurrency || 8;
    const mem = nav.deviceMemory || 8;
    return cores <= 4 || mem <= 3;
  } catch {
    return false;
  }
}

function rampColor(ramp: Stop[], u: number): [number, number, number] {
  for (let i = 1; i < ramp.length; i++) {
    const b = ramp[i];
    if (u <= b[0]) {
      const a = ramp[i - 1];
      const k = (u - a[0]) / (b[0] - a[0] || 1);
      return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
    }
  }
  const l = ramp[ramp.length - 1];
  return [l[1], l[2], l[3]];
}

function makeSprite(c: [number, number, number]): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = 64;
  cv.height = 64;
  const x = cv.getContext("2d")!;
  const rgb = Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]);
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(" + rgb + ",1)");
  gr.addColorStop(0.3, "rgba(" + rgb + ",0.6)");
  gr.addColorStop(0.65, "rgba(" + rgb + ",0.18)");
  gr.addColorStop(1, "rgba(" + rgb + ",0)");
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  return cv;
}

let SPRITES: { fire: HTMLCanvasElement[]; plasma: HTMLCanvasElement[]; smoke: HTMLCanvasElement[] } | null = null;
function getSprites() {
  if (!SPRITES) {
    const fire: HTMLCanvasElement[] = [];
    const plasma: HTMLCanvasElement[] = [];
    const smoke: HTMLCanvasElement[] = [];
    for (let i = 0; i < RN; i++) {
      const u = i / (RN - 1);
      fire.push(makeSprite(rampColor(RAMP_FIRE, u)));
      plasma.push(makeSprite(rampColor(RAMP_PLASMA, u)));
      smoke.push(makeSprite(rampColor(RAMP_SMOKE, u)));
    }
    SPRITES = { fire, plasma, smoke };
  }
  return SPRITES;
}

export function playIntro(
  canvas: HTMLCanvasElement,
  onDone: () => void,
  opts: IntroOptions = {}
): IntroControl {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    onDone();
    return { stop() {}, skip() {}, step() {} };
  }
  const g = ctx;
  const rnd = mulberry32(opts.seed ?? (Date.now() & 0x7fffffff));
  const calm = prefersReduced();
  let lite = opts.lite ?? (calm || detectLite());
  const cineOn = opts.cine === true && !calm;
  const cine = () => cineOn && !lite;
  const spr = getSprites();
  let W = 0;
  let H = 0;
  let t = 0;
  let last = 0;
  let raf = 0;
  let slowFrames = 0;
  let stopped = false;
  let impacted = false;
  let fadeStart = T_FADE;
  let fadeEnd = T_END;
  let stars: Star[] = [];
  let rays: Ray[] = [];
  const parts: Particle[] = [];
  const puffs: Puff[] = [];
  const smokes: Puff[] = [];
  const trail: Trail[] = [];
  const pf = () => (lite ? 0.5 : cine() ? 1.25 : 1);

  // forma irregular de la roca y grietas incandescentes
  const ROCK: number[] = [];
  for (let i = 0; i < 12; i++) ROCK.push(0.74 + rnd() * 0.46);
  const CRACK: number[][] = [];
  for (let i = 0; i < 6; i++) {
    const a1 = rnd() * TAU;
    CRACK.push([a1, 0.1 + rnd() * 0.3, a1 + (rnd() - 0.5) * 1.3, 0.65 + rnd() * 0.3]);
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, lite ? 1.5 : 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round(clamp((W * H) / 5200, 90, 230) * (lite ? 0.6 : 1));
    stars = [];
    for (let i = 0; i < count; i++) {
      const k = rnd();
      stars.push({
        x: rnd() * W,
        y: rnd() * H,
        r: 0.3 + rnd() * rnd() * 1.7,
        ph: rnd() * 6.28,
        sp: 0.8 + rnd() * 2.4,
        d: 0.2 + rnd() * 0.8,
        tint: k < 0.2 ? 2 : k < 0.5 ? 1 : 0,
      });
    }
  }
  resize();
  window.addEventListener("resize", resize);

  const unit = () => Math.min(W, H) / 412;
  const IX = () => W * 0.5;
  const IY = () => H * 0.44;
  const SX = () => W * 0.9;
  const SY = () => H * 0.05;

  function meteorAt(time: number) {
    const u = clamp((time - T_START) / (T_IMPACT - T_START));
    const p = Math.pow(u, 2.0);
    const x = SX() + (IX() - SX()) * p;
    const y = SY() + (IY() - SY()) * p;
    const r = 1.6 + Math.min(W, H) * 0.085 * Math.pow(p, 1.2);
    return { u, p, x, y, r };
  }

  function spawn(x: number, y: number, vx: number, vy: number, life: number, size: number, kind: number, gv = 0) {
    let h = 195;
    let s = 90;
    let l = 68;
    if (kind === 1) {
      h = 40 + rnd() * 15;
      s = 100;
      l = 90;
    } else if (kind === 2) {
      h = 18 + rnd() * 22;
      s = 100;
      l = 58;
    } else {
      h = 188 + rnd() * 20;
    }
    parts.push({ x, y, vx, vy, life, max: life, size, h, s, l, gv });
  }

  function addPuff(
    x: number,
    y: number,
    vx: number,
    vy: number,
    life: number,
    size: number,
    grow: number,
    a: number,
    ramp: number,
    drag: number,
    buoy: number,
    c0 = 0
  ) {
    puffs.push({ x, y, vx, vy, life, max: life, size, grow, a, drag, buoy, ramp, c0 });
  }

  function explode() {
    const u = unit();
    const f = pf();
    const big = Math.max(W, H);
    // núcleo blanco incandescente
    addPuff(IX(), IY(), 0, 0, 0.6, 105 * u, 0.6, 0.9, 0, 1, 0);
    addPuff(IX(), IY(), 0, 0, 1.2, 80 * u, 1.1, 0.6, 0, 1, 0, 0.08);
    // bola de fuego turbulenta
    const nf = Math.round(80 * f);
    for (let i = 0; i < nf; i++) {
      const a = rnd() * TAU;
      const d = rnd() * 46 * u;
      const sp = (30 + Math.pow(rnd(), 0.7) * 270) * u;
      const life = 0.9 + rnd() * 1.6;
      addPuff(
        IX() + Math.cos(a) * d,
        IY() + Math.sin(a) * d,
        Math.cos(a) * sp,
        Math.sin(a) * sp,
        life,
        (16 + rnd() * 52) * u,
        0.9,
        0.5,
        0,
        0.955,
        22 * u,
        0.1 + rnd() * 0.12
      );
    }
    // chispas largas
    const n1 = Math.round(340 * f);
    for (let i = 0; i < n1; i++) {
      const a = rnd() * TAU;
      const sp = (70 + Math.pow(rnd(), 1.5) * 900) * u;
      const k = rnd();
      spawn(IX(), IY(), Math.cos(a) * sp, Math.sin(a) * sp, 0.7 + rnd() * 1.5, 0.8 + rnd() * 2.2, k < 0.4 ? 1 : k < 0.8 ? 2 : 0, 150 * u);
    }
    // fragmentos incandescentes
    const n2 = Math.round(46 * f);
    for (let i = 0; i < n2; i++) {
      const a = rnd() * TAU;
      const sp = (60 + rnd() * 420) * u;
      spawn(IX(), IY(), Math.cos(a) * sp, Math.sin(a) * sp, 1.3 + rnd() * 1.2, 2.4 + rnd() * 3, 2, 220 * u);
    }
    // rayos de luz
    rays = [];
    const nr = lite ? 16 : 28;
    for (let i = 0; i < nr; i++) {
      rays.push({ a: rnd() * TAU, len: 0.35 + rnd() * 0.75, w: 0.002 + rnd() * 0.005, sp: (rnd() - 0.5) * 0.12 });
    }
    if (cine()) {
      for (let i = 0; i < 22; i++) {
        const a = rnd() * TAU;
        const sp = (120 + rnd() * 520) * u;
        addPuff(IX(), IY(), Math.cos(a) * sp, Math.sin(a) * sp, 0.9 + rnd() * 1.1, (26 + rnd() * 54) * u, 1.6, 0.16 + rnd() * 0.14, 0, 0.97, 0, 0.25 + rnd() * 0.2);
      }
      for (let i = 0; i < 26; i++) {
        const a = rnd() * TAU;
        const sp = (20 + rnd() * 120) * u;
        const life = 2.2 + rnd() * 1.6;
        smokes.push({
          x: IX() + Math.cos(a) * 20 * u,
          y: IY() + Math.sin(a) * 20 * u,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life,
          max: life,
          size: (36 + rnd() * 60) * u,
          grow: 1.3,
          a: 0.4,
          drag: 0.96,
          buoy: 14 * u,
          ramp: 2,
          c0: 0,
        });
      }
    }
    void big;
  }

  function drawStars() {
    const inA = clamp(t / 0.6);
    const cx = W / 2;
    const cy = H / 2;
    for (const st of stars) {
      const tw = 0.55 + 0.45 * Math.sin(st.ph + t * st.sp);
      const a = tw * (0.3 + 0.7 * st.d) * inA;
      const sc = 1 + 0.035 * t * st.d;
      const sx = cx + (st.x - cx) * sc;
      const sy = cy + (st.y - cy) * sc;
      g.fillStyle = "rgba(" + TINTS[st.tint] + "," + a.toFixed(3) + ")";
      g.beginPath();
      g.arc(sx, sy, st.r, 0, TAU);
      g.fill();
      if (st.r > 1.25) {
        const L = st.r * 5 * a;
        g.strokeStyle = "rgba(" + TINTS[st.tint] + "," + (a * 0.5).toFixed(3) + ")";
        g.lineWidth = 0.6;
        g.beginPath();
        g.moveTo(sx - L, sy);
        g.lineTo(sx + L, sy);
        g.moveTo(sx, sy - L);
        g.lineTo(sx, sy + L);
        g.stroke();
      }
    }
  }

  function drawNebula() {
    const inA = clamp(t / 0.9);
    let gr = g.createRadialGradient(W * 0.2, H * 0.3, 0, W * 0.2, H * 0.3, W * 0.8);
    gr.addColorStop(0, "rgba(30,64,150," + (0.2 * inA).toFixed(3) + ")");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    gr = g.createRadialGradient(W * 0.88, H * 0.78, 0, W * 0.88, H * 0.78, W * 0.7);
    gr.addColorStop(0, "rgba(96,44,150," + (0.13 * inA).toFixed(3) + ")");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    gr = g.createRadialGradient(IX(), IY(), 0, IX(), IY(), W * 0.75);
    gr.addColorStop(0, "rgba(20,90,140," + (0.1 * inA).toFixed(3) + ")");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
  }

  function drawVignette() {
    const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.8);
    gr.addColorStop(0, "rgba(0,0,0,0)");
    gr.addColorStop(1, "rgba(0,0,0,0.55)");
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
  }

  function glow(x: number, y: number, r: number, rgb: string, a: number) {
    if (a <= 0.003) return;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(" + rgb + "," + a.toFixed(3) + ")");
    gr.addColorStop(1, "rgba(" + rgb + ",0)");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }

  // la luz del meteorito ilumina el cielo a medida que se acerca
  function drawIllum() {
    if (t < T_START || t >= T_IMPACT) return;
    const m = meteorAt(t);
    const k = Math.pow(m.p, 1.4);
    glow(m.x, m.y, Math.max(W, H) * 0.9, "255,170,110", 0.11 * k);
    glow(m.x, m.y, Math.max(W, H) * 0.5, "110,180,255", 0.12 * k);
  }

  // hilo de plasma pegado a la cabeza
  function drawBeam() {
    if (trail.length < 2) return;
    const head = trail[trail.length - 1];
    const tail = trail[0];
    const dx = head.x - tail.x;
    const dy = head.y - tail.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const passes = [
      { w: 0.9, a: 0.14, rgb: "60,150,255" },
      { w: 0.3, a: 0.7, rgb: "235,248,255" },
    ];
    for (const ps of passes) {
      const gr = g.createLinearGradient(head.x, head.y, tail.x, tail.y);
      gr.addColorStop(0, "rgba(" + ps.rgb + "," + ps.a.toFixed(3) + ")");
      gr.addColorStop(0.5, "rgba(" + ps.rgb + "," + (ps.a * 0.35).toFixed(3) + ")");
      gr.addColorStop(1, "rgba(" + ps.rgb + ",0)");
      g.fillStyle = gr;
      g.beginPath();
      for (let i = 0; i < trail.length; i++) {
        const p = trail[i];
        const k = clamp(1 - (t - p.t) / TRAIL_LIFE);
        const w = p.r * ps.w * k;
        if (i === 0) g.moveTo(p.x + nx * w, p.y + ny * w);
        else g.lineTo(p.x + nx * w, p.y + ny * w);
      }
      for (let i = trail.length - 1; i >= 0; i--) {
        const p = trail[i];
        const k = clamp(1 - (t - p.t) / TRAIL_LIFE);
        const w = p.r * ps.w * k;
        g.lineTo(p.x - nx * w, p.y - ny * w);
      }
      g.closePath();
      g.fill();
    }
  }

  // nubes de fuego, plasma y humo (sprites suaves, mezcla aditiva)
  function drawPuffs(dt: number) {
    const fd = dt * 60;
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.life -= dt;
      if (p.life <= 0) {
        puffs.splice(i, 1);
        continue;
      }
      const d = Math.pow(p.drag, fd);
      p.vx *= d;
      p.vy *= d;
      p.vy -= p.buoy * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const u = 1 - p.life / p.max;
      const r = p.size * (1 + p.grow * u);
      const a = p.a * Math.pow(1 - u, 1.4) * Math.min(1, 0.35 + u * 10);
      if (a < 0.01 || r < 0.6) continue;
      const uc = p.c0 + (1 - p.c0) * u;
      const s = (p.ramp === 0 ? spr.fire : spr.plasma)[Math.min(RN - 1, Math.floor(uc * RN))];
      g.globalAlpha = a > 1 ? 1 : a;
      g.drawImage(s, p.x - r, p.y - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
  }

  function drawMeteor() {
    if (t < T_START || t >= T_IMPACT) return;
    const m = meteorAt(t);
    const r = m.r * (1 + 0.05 * Math.sin(t * 41) + 0.03 * Math.sin(t * 97));
    const ang = Math.atan2(IY() - SY(), IX() - SX());
    const spin = t * 1.7;
    glow(m.x, m.y, r * 8, "70,150,255", 0.2);
    glow(m.x, m.y, r * 4.4, "255,150,70", 0.3);

    // cono de plasma al frente (onda de choque atmosférica)
    g.save();
    g.translate(m.x, m.y);
    g.rotate(ang);
    g.scale(1, 0.6);
    const cone = g.createRadialGradient(r * 0.8, 0, 0, r * 0.8, 0, r * 2.3);
    cone.addColorStop(0, "rgba(220,245,255,0.7)");
    cone.addColorStop(0.4, "rgba(120,200,255,0.25)");
    cone.addColorStop(1, "rgba(60,120,255,0)");
    g.fillStyle = cone;
    g.beginPath();
    g.arc(r * 0.8, 0, r * 2.3, 0, TAU);
    g.fill();
    g.restore();

    // la roca: irregular, gira, caliente por delante y oscura por detrás
    g.globalCompositeOperation = "source-over";
    g.save();
    g.translate(m.x, m.y);
    g.rotate(spin);
    g.beginPath();
    for (let i = 0; i < ROCK.length; i++) {
      const a = (i / ROCK.length) * TAU;
      const rr = r * ROCK[i];
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    const la = ang - spin;
    const rg = g.createLinearGradient(Math.cos(la) * r * 1.1, Math.sin(la) * r * 1.1, -Math.cos(la) * r * 1.1, -Math.sin(la) * r * 1.1);
    rg.addColorStop(0, "rgb(255,236,190)");
    rg.addColorStop(0.35, "rgb(255,150,60)");
    rg.addColorStop(0.7, "rgb(120,50,28)");
    rg.addColorStop(1, "rgb(28,16,16)");
    g.fillStyle = rg;
    g.fill();
    g.lineJoin = "round";
    g.lineWidth = Math.max(1, r * 0.12);
    g.strokeStyle = "rgba(255,190,110,0.9)";
    g.stroke();
    g.lineWidth = Math.max(0.6, r * 0.05);
    g.strokeStyle = "rgba(255,170,70,0.85)";
    g.beginPath();
    for (const c of CRACK) {
      g.moveTo(Math.cos(c[0]) * r * c[1], Math.sin(c[0]) * r * c[1]);
      g.lineTo(Math.cos(c[2]) * r * c[3], Math.sin(c[2]) * r * c[3]);
    }
    g.stroke();
    g.restore();

    g.globalCompositeOperation = "lighter";
    const fx = m.x + Math.cos(ang) * r * 0.55;
    const fy = m.y + Math.sin(ang) * r * 0.55;
    glow(fx, fy, r * 1.6, "255,240,210", 0.65);
    glow(fx, fy, r * 0.7, "255,255,255", 0.9);

    // destello horizontal de lente
    const sl = r * (1.8 + 2.4 * m.p);
    const sg = g.createLinearGradient(m.x - sl, m.y, m.x + sl, m.y);
    sg.addColorStop(0, "rgba(120,200,255,0)");
    sg.addColorStop(0.5, "rgba(210,240,255," + (0.22 + 0.25 * m.p).toFixed(3) + ")");
    sg.addColorStop(1, "rgba(120,200,255,0)");
    g.fillStyle = sg;
    g.fillRect(m.x - sl, m.y - 0.6, sl * 2, 1.2);

    // reflejos de lente al otro lado de la pantalla
    const cols = ["120,255,200", "200,120,255", "255,170,90"];
    const ks = [1.25, 1.7, 2.3];
    for (let i = 0; i < 3; i++) {
      const gx = m.x + (W / 2 - m.x) * ks[i];
      const gy = m.y + (IY() - m.y) * ks[i];
      glow(gx, gy, (16 + 9 * i) * unit(), cols[i], 0.11 * m.p * m.p);
    }
  }

  function drawParticles(dt: number) {
    const f = Math.pow(0.965, dt * 60);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt;
      if (p.life <= 0) {
        parts.splice(i, 1);
        continue;
      }
      p.vx *= f;
      p.vy *= f;
      p.vy += p.gv * dt;
      const px = p.x;
      const py = p.y;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const k = Math.pow(p.life / p.max, 1.2);
      g.strokeStyle = "hsla(" + p.h.toFixed(0) + "," + p.s + "%," + p.l + "%," + k.toFixed(3) + ")";
      g.lineWidth = p.size * (0.5 + 0.5 * k);
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(px - p.vx * 0.022, py - p.vy * 0.022);
      g.lineTo(p.x, p.y);
      g.stroke();
    }
  }

  function ring(R: number, th: number, rgb: string, a: number) {
    if (a <= 0.004 || R <= th) return;
    const o = R + th * 0.35;
    const gr = g.createRadialGradient(IX(), IY(), Math.max(0, R - th), IX(), IY(), o);
    gr.addColorStop(0, "rgba(" + rgb + ",0)");
    gr.addColorStop(0.74, "rgba(" + rgb + "," + a.toFixed(3) + ")");
    gr.addColorStop(1, "rgba(" + rgb + ",0)");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(IX(), IY(), o, 0, TAU);
    g.fill();
  }

  function drawImpact() {
    if (t < T_IMPACT) return;
    const e = t - T_IMPACT;
    const fl = calm ? 0.35 : 1;
    const big = Math.max(W, H);
    const fa = Math.pow(clamp(1 - e / 0.45), 1.5) * fl;
    if (fa > 0) {
      g.fillStyle = "rgba(255,255,255," + (fa * fa * 0.3).toFixed(3) + ")";
      g.fillRect(0, 0, W, H);
      glow(IX(), IY(), big * (0.35 + 1.1 * e), "255,250,235", fa * 0.95);
    }

    // rayos de luz que salen del impacto
    const ra = 0.3 * Math.exp(-e * 2.1) * (calm ? 0.5 : 1);
    if (ra > 0.01) {
      const grow = easeOut(e / 0.35);
      for (const ry of rays) {
        const aa = ry.a + e * ry.sp;
        const L = big * ry.len * (0.3 + 0.7 * grow);
        const wv = big * ry.w;
        const ex = IX() + Math.cos(aa) * L;
        const ey = IY() + Math.sin(aa) * L;
        const gr = g.createLinearGradient(IX(), IY(), ex, ey);
        gr.addColorStop(0, "rgba(255,238,200," + ra.toFixed(3) + ")");
        gr.addColorStop(1, "rgba(255,190,120,0)");
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(IX() + Math.cos(aa + 1.5708) * wv, IY() + Math.sin(aa + 1.5708) * wv);
        g.lineTo(ex, ey);
        g.lineTo(IX() + Math.cos(aa - 1.5708) * wv, IY() + Math.sin(aa - 1.5708) * wv);
        g.closePath();
        g.fill();
      }
    }

    // destello anamórfico horizontal
    const sa = Math.exp(-e * 3.2);
    if (sa > 0.01) {
      const hw = W * (0.25 + 1.0 * easeOut(e / 0.5));
      const lg = g.createLinearGradient(IX() - hw, 0, IX() + hw, 0);
      lg.addColorStop(0, "rgba(140,210,255,0)");
      lg.addColorStop(0.5, "rgba(230,248,255," + (0.85 * sa).toFixed(3) + ")");
      lg.addColorStop(1, "rgba(140,210,255,0)");
      g.fillStyle = lg;
      g.fillRect(IX() - hw, IY() - 2, hw * 2, 4);
      g.globalAlpha = 0.35 * sa;
      g.fillRect(IX() - hw, IY() - 9, hw * 2, 18);
      g.globalAlpha = 1;
    }

    // ondas de choque suaves (no líneas duras)
    ring(big * 0.95 * (1 - Math.exp(-e * 2.6)), big * 0.04 * Math.exp(-e * 1.4) + 3, "120,205,255", 0.5 * Math.exp(-e * 1.8));
    const e2 = e - 0.12;
    if (e2 > 0) {
      ring(big * 0.66 * (1 - Math.exp(-e2 * 2.4)), big * 0.03 * Math.exp(-e2 * 1.5) + 2, "255,180,100", 0.3 * Math.exp(-e2 * 2.0));
    }

    // resplandor cálido del núcleo y energía azul que queda detrás del título
    glow(IX(), IY(), big * 0.4, "255,150,70", 0.5 * Math.exp(-e * 1.8));
    glow(IX(), IY(), big * 0.62, "70,170,255", 0.26 * (1 - Math.exp(-e * 4)));
  }

  // ---- versión cinematográfica (solo web) ----
  const FRAGS: { lat: number; lead: number; s: number }[] = [];
  for (let i = 0; i < 6; i++) FRAGS.push({ lat: (rnd() - 0.5) * 2, lead: rnd() - 0.35, s: 0.18 + rnd() * 0.22 });
  const T_FRAG = 1.45;
  let carryM = 0;
  let bloomA: HTMLCanvasElement | null = null;
  let bloomB: HTMLCanvasElement | null = null;
  let snap: HTMLCanvasElement | null = null;

  function emitSmoke(m: { r: number; p: number; x: number; y: number }, bx: number, by: number, nx: number, ny: number, u: number, dt: number) {
    carryM += (1.2 + 3 * m.p) * dt * 60;
    const n = Math.floor(carryM);
    carryM -= n;
    for (let i = 0; i < n; i++) {
      const off = (rnd() - 0.5) * m.r * 1.2;
      const life = 0.9 + rnd() * 0.9;
      smokes.push({
        x: m.x + nx * off,
        y: m.y + ny * off,
        vx: bx * (10 + rnd() * 30) * u + nx * (rnd() - 0.5) * 30 * u,
        vy: by * (10 + rnd() * 30) * u + ny * (rnd() - 0.5) * 30 * u,
        life,
        max: life,
        size: m.r * (0.9 + rnd() * 0.8),
        grow: 2.2,
        a: 0.5,
        drag: 0.97,
        buoy: 0,
        ramp: 2,
        c0: 0,
      });
    }
  }

  function drawSmoke(dt: number) {
    const fd = dt * 60;
    for (let i = smokes.length - 1; i >= 0; i--) {
      const p = smokes[i];
      p.life -= dt;
      if (p.life <= 0) {
        smokes.splice(i, 1);
        continue;
      }
      const d = Math.pow(p.drag, fd);
      p.vx *= d;
      p.vy *= d;
      p.vy -= p.buoy * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const u = 1 - p.life / p.max;
      const r = p.size * (1 + p.grow * u);
      const a = p.a * Math.pow(1 - u, 1.2) * Math.min(1, u * 8 + 0.1);
      if (a < 0.01) continue;
      g.globalAlpha = a > 1 ? 1 : a;
      g.drawImage(spr.smoke[Math.min(RN - 1, Math.floor(u * RN))], p.x - r, p.y - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
  }

  function drawFragments() {
    if (t < T_FRAG || t >= T_IMPACT) return;
    const m = meteorAt(t);
    const dx = IX() - SX();
    const dy = IY() - SY();
    const len = Math.hypot(dx, dy) || 1;
    const dirx = dx / len;
    const diry = dy / len;
    const nx = -diry;
    const ny = dirx;
    const k = easeOut((t - T_FRAG) / 0.6);
    const u = unit();
    const fk = clamp(1 - (t - T_FRAG) / 0.18);
    if (fk > 0) glow(m.x, m.y, m.r * 7, "255,230,190", 0.55 * fk);
    for (const f of FRAGS) {
      const sp = (m.r * 2.4 + 26 * u) * k;
      const x = m.x + nx * f.lat * sp + dirx * f.lead * sp * 0.8;
      const y = m.y + ny * f.lat * sp + diry * f.lead * sp * 0.8;
      const r = m.r * f.s * 1.3;
      glow(x, y, r * 5, "255,150,70", 0.35);
      glow(x, y, r * 2, "255,235,200", 0.8);
      g.fillStyle = "rgba(255,250,235,0.95)";
      g.beginPath();
      g.arc(x, y, r * 0.7, 0, TAU);
      g.fill();
      if (rnd() < 0.5) {
        addPuff(x, y, -dirx * 40 * u + (rnd() - 0.5) * 30 * u, -diry * 40 * u + (rnd() - 0.5) * 30 * u, 0.35 + rnd() * 0.3, r * (1.2 + rnd()), 1.2, 0.5, 0, 0.95, 0, 0.1);
      }
    }
  }

  function drawShock() {
    const e = t - T_IMPACT;
    if (e < 0 || e > 1.1) return;
    const big = Math.max(W, H);
    const R = big * 0.8 * (1 - Math.exp(-e * 3));
    const th = big * 0.05 * Math.exp(-e * 1.5) + 6;
    const k = 0.05 * Math.exp(-e * 2.2);
    if (R <= th || k < 0.002) return;
    const cw = canvas.width;
    const ch = canvas.height;
    if (!snap) snap = document.createElement("canvas");
    if (snap.width !== cw || snap.height !== ch) {
      snap.width = cw;
      snap.height = ch;
    }
    const sc = snap.getContext("2d")!;
    sc.setTransform(1, 0, 0, 1, 0, 0);
    sc.globalCompositeOperation = "copy";
    sc.drawImage(canvas, 0, 0);
    g.save();
    g.beginPath();
    g.arc(IX(), IY(), R + th, 0, TAU);
    g.arc(IX(), IY(), Math.max(0, R - th), 0, TAU, true);
    g.clip();
    g.translate(IX(), IY());
    g.scale(1 + k, 1 + k);
    g.translate(-IX(), -IY());
    g.drawImage(snap, 0, 0, W, H);
    g.restore();
  }

  function drawBloom() {
    const cw = canvas.width;
    const ch = canvas.height;
    let A = bloomA;
    let B = bloomB;
    if (!A || !B) {
      A = document.createElement("canvas");
      B = document.createElement("canvas");
      bloomA = A;
      bloomB = B;
    }
    const aw = Math.max(1, Math.round(cw / 5));
    const ah = Math.max(1, Math.round(ch / 5));
    const bw = Math.max(1, Math.round(cw / 14));
    const bh = Math.max(1, Math.round(ch / 14));
    if (A.width !== aw || A.height !== ah) {
      A.width = aw;
      A.height = ah;
    }
    if (B.width !== bw || B.height !== bh) {
      B.width = bw;
      B.height = bh;
    }
    const a = A.getContext("2d")!;
    const b = B.getContext("2d")!;
    a.imageSmoothingQuality = "high";
    b.imageSmoothingQuality = "high";
    a.globalCompositeOperation = "copy";
    a.drawImage(canvas, 0, 0, aw, ah);
    a.globalCompositeOperation = "multiply";
    a.drawImage(A, 0, 0);
    a.drawImage(A, 0, 0);
    b.globalCompositeOperation = "copy";
    b.drawImage(A, 0, 0, bw, bh);
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "lighter";
    g.imageSmoothingQuality = "high";
    const e = t - T_IMPACT;
    const damp = e > 0 && e < 0.8 ? 0.3 + 0.7 * clamp(e / 0.8) : 1;
    g.globalAlpha = 0.28 * damp;
    g.drawImage(A, 0, 0, cw, ch);
    g.globalAlpha = 0.34 * damp;
    g.drawImage(B, 0, 0, cw, ch);
    g.restore();
  }

  function drawWordmark() {
    const start = T_WORD;
    if (t < start) return;
    const fs = clamp(W * 0.115, 34, 64);
    const title = "KRYPTON";
    g.font = "300 " + fs + "px Inter, system-ui, -apple-system, sans-serif";
    g.textBaseline = "middle";
    g.textAlign = "left";
    const gap = fs * 0.42;
    const widths = title.split("").map((c) => g.measureText(c).width);
    const total = widths.reduce((s, w) => s + w, 0) + gap * (title.length - 1);
    let x = IX() - total / 2;
    const a = easeOut((t - start) / 0.9);
    const pulse = 1 + 0.12 * Math.sin(t * 2.2);
    const blurMax = lite ? 14 : 26;
    for (let i = 0; i < title.length; i++) {
      const la = clamp(a * 1.7 - i * 0.1);
      g.shadowColor = "rgba(90,200,255," + la.toFixed(3) + ")";
      g.shadowBlur = (8 + (blurMax - 8) * la) * pulse;
      g.fillStyle = "rgba(255,255,255," + la.toFixed(3) + ")";
      g.fillText(title[i], x, IY() + (1 - la) * 8);
      x += widths[i] + gap;
    }
    g.shadowBlur = 0;

    // línea de luz bajo el título
    const la2 = easeOut((t - start - 0.4) / 0.8);
    if (la2 > 0) {
      const half = total * 0.32 * la2;
      const ly = IY() + fs * 0.62;
      const lg = g.createLinearGradient(IX() - half, ly, IX() + half, ly);
      lg.addColorStop(0, "rgba(120,215,255,0)");
      lg.addColorStop(0.5, "rgba(170,230,255," + (0.7 * la2).toFixed(3) + ")");
      lg.addColorStop(1, "rgba(120,215,255,0)");
      g.fillStyle = lg;
      g.fillRect(IX() - half, ly - 0.5, half * 2, 1);
    }

    const sa = easeOut((t - start - 0.55) / 0.7);
    if (sa > 0) {
      const sfs = fs * 0.28;
      g.font = "400 " + sfs + "px Inter, system-ui, -apple-system, sans-serif";
      const sub = "ECOSYSTEM";
      const sg = sfs * 0.7;
      const sw = sub.split("").map((c) => g.measureText(c).width);
      const st = sw.reduce((s, w) => s + w, 0) + sg * (sub.length - 1);
      let sx = IX() - st / 2;
      g.fillStyle = "rgba(160,222,255," + (0.85 * sa).toFixed(3) + ")";
      for (let i = 0; i < sub.length; i++) {
        g.fillText(sub[i], sx, IY() + fs * 0.95);
        sx += sw[i] + sg;
      }
    }
  }

  let carryP = 0;
  let carryS = 0;
  function step(dt: number) {
    if (stopped) return;
    t += dt;
    const dpr = canvas.width / W;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.fillStyle = "#000";
    g.fillRect(0, 0, W, H);

    g.save();
    if (!calm) {
      let amp = 0;
      if (t >= T_START && t < T_IMPACT) amp = 2.2 * unit() * Math.pow(meteorAt(t).p, 2);
      else if (t >= T_IMPACT) amp = 16 * unit() * Math.exp(-(t - T_IMPACT) * 5.5);
      if (amp > 0.05) g.translate((rnd() - 0.5) * amp * 2, (rnd() - 0.5) * amp * 2);
    }
    drawNebula();
    drawStars();

    if (t >= T_START && t < T_IMPACT) {
      const m = meteorAt(t);
      const u = unit();
      trail.push({ x: m.x, y: m.y, r: m.r, t });
      const dx = IX() - SX();
      const dy = IY() - SY();
      const len = Math.hypot(dx, dy) || 1;
      const bx = -dx / len;
      const by = -dy / len;
      const nx = -by;
      const ny = bx;
      if (cine()) emitSmoke(m, bx, by, nx, ny, u, dt);

      // estela de fuego y plasma
      carryP += (3 + 8 * m.p) * dt * 60 * pf();
      const n = Math.floor(carryP);
      carryP -= n;
      for (let i = 0; i < n; i++) {
        const off = (rnd() - 0.5) * m.r * 1.0;
        const px = m.x + nx * off;
        const py = m.y + ny * off;
        const sp = (15 + rnd() * 60) * u;
        const sv = (rnd() - 0.5) * 50 * u;
        const vx = bx * sp + nx * sv;
        const vy = by * sp + ny * sv;
        if (rnd() < 0.7) {
          addPuff(px, py, vx, vy, 0.5 + rnd() * 0.7, m.r * (0.5 + rnd() * 0.6), 1.4, 0.5 + 0.3 * m.p, 0, 0.96, 0, 0.14);
        } else {
          addPuff(px, py, vx, vy, 0.3 + rnd() * 0.3, m.r * (0.4 + rnd() * 0.4), 0.7, 0.5, 1, 0.96, 0);
        }
      }

      // chispas y fragmentos que se desprenden de la roca
      carryS += (2 + 6 * m.p) * dt * 60 * pf();
      const ns = Math.floor(carryS);
      carryS -= ns;
      for (let i = 0; i < ns; i++) {
        const sp = (90 + rnd() * 260) * u;
        spawn(
          m.x,
          m.y,
          bx * sp + (rnd() - 0.5) * 100 * u,
          by * sp + (rnd() - 0.5) * 100 * u,
          0.5 + rnd() * 0.7,
          0.8 + rnd() * 1.5 * (0.4 + m.p),
          rnd() < 0.55 ? 2 : 1,
          90 * u
        );
      }
      if (rnd() < 0.05 * dt * 60 * pf()) {
        const sp = (40 + rnd() * 100) * u;
        spawn(m.x, m.y, bx * sp + (rnd() - 0.5) * 120 * u, by * sp + (rnd() - 0.5) * 120 * u, 1 + rnd() * 0.8, 2.4 + rnd() * 2.2, 2, 160 * u);
      }
    }
    while (trail.length && t - trail[0].t > TRAIL_LIFE) trail.shift();

    if (!impacted && t >= T_IMPACT) {
      impacted = true;
      explode();
    }

    if (cine()) drawSmoke(dt);
    g.globalCompositeOperation = "lighter";
    drawIllum();
    drawBeam();
    drawPuffs(dt);
    drawParticles(dt);
    drawMeteor();
    if (cine()) drawFragments();
    drawImpact();
    g.globalCompositeOperation = "source-over";
    g.restore();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (cine()) {
      drawShock();
      drawBloom();
    }
    drawVignette();
    drawWordmark();

    if (t >= fadeStart) {
      canvas.style.opacity = String(clamp(1 - (t - fadeStart) / (fadeEnd - fadeStart)));
    }
    if (t >= fadeEnd) {
      stop();
      onDone();
    }
  }

  function frame(now: number) {
    if (stopped) return;
    const raw = last ? (now - last) / 1000 : 0.016;
    // si el teléfono va justo de rendimiento, se aligera solo y sigue fluida
    if (!lite && t > 0.2 && t < 2.8 && raw > 0.034) {
      slowFrames++;
      if (slowFrames > 12) lite = true;
    }
    const dt = Math.min(0.05, raw);
    last = now;
    step(dt);
    if (!stopped) raf = requestAnimationFrame(frame);
  }

  function stop() {
    stopped = true;
    if (raf) cancelAnimationFrame(raf);
    window.removeEventListener("resize", resize);
  }

  function skip() {
    if (t < fadeStart) {
      fadeStart = t;
      fadeEnd = t + 0.35;
    }
  }

  if (!opts.manual) raf = requestAnimationFrame(frame);
  return { stop, skip, step };
}
