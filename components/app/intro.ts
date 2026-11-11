export type IntroControl = { stop: () => void; skip: () => void; step: (dt: number) => void };
export type IntroOptions = { seed?: number; manual?: boolean };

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
};
type Star = { x: number; y: number; r: number; ph: number; sp: number; d: number };
type Trail = { x: number; y: number; r: number; t: number };

const T_START = 0.45;
const T_IMPACT = 2.15;
const T_FADE = 3.95;
const T_END = 4.6;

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
  let W = 0;
  let H = 0;
  let t = 0;
  let last = 0;
  let raf = 0;
  let stopped = false;
  let impacted = false;
  let fadeStart = T_FADE;
  let fadeEnd = T_END;
  let stars: Star[] = [];
  const parts: Particle[] = [];
  const trail: Trail[] = [];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round(clamp((W * H) / 5200, 90, 230));
    stars = [];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rnd() * W,
        y: rnd() * H,
        r: 0.3 + rnd() * rnd() * 1.5,
        ph: rnd() * 6.28,
        sp: 0.8 + rnd() * 2.4,
        d: 0.2 + rnd() * 0.8,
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
    const p = Math.pow(u, 2.3);
    const x = SX() + (IX() - SX()) * p;
    const y = SY() + (IY() - SY()) * p;
    const r = 1.4 + Math.min(W, H) * 0.06 * Math.pow(p, 1.3);
    return { u, p, x, y, r };
  }

  function spawn(x: number, y: number, vx: number, vy: number, life: number, size: number, kind: number) {
    let h = 195;
    let s = 90;
    let l = 68;
    if (kind === 1) {
      h = 205;
      s = 30;
      l = 96;
    } else if (kind === 2) {
      h = 28 + rnd() * 14;
      s = 100;
      l = 60;
    } else {
      h = 188 + rnd() * 20;
    }
    parts.push({ x, y, vx, vy, life, max: life, size, h, s, l });
  }

  function explode() {
    const u = unit();
    for (let i = 0; i < 260; i++) {
      const a = rnd() * Math.PI * 2;
      const sp = (60 + Math.pow(rnd(), 1.6) * 720) * u;
      const k = rnd();
      spawn(IX(), IY(), Math.cos(a) * sp, Math.sin(a) * sp, 0.7 + rnd() * 1.4, 0.8 + rnd() * 2.6, k < 0.45 ? 1 : k < 0.8 ? 0 : 2);
    }
    for (let i = 0; i < 34; i++) {
      const a = rnd() * Math.PI * 2;
      const sp = (30 + rnd() * 160) * u;
      spawn(IX(), IY(), Math.cos(a) * sp, Math.sin(a) * sp, 1.2 + rnd() * 1.1, 2.4 + rnd() * 2.4, 2);
    }
  }

  function drawStars() {
    const inA = clamp(t / 0.6);
    const cx = W / 2;
    const cy = H / 2;
    for (const st of stars) {
      const tw = 0.55 + 0.45 * Math.sin(st.ph + t * st.sp);
      const a = tw * (0.3 + 0.7 * st.d) * inA;
      const sc = 1 + 0.035 * t * st.d;
      g.fillStyle = "rgba(210,232,255," + a.toFixed(3) + ")";
      g.beginPath();
      g.arc(cx + (st.x - cx) * sc, cy + (st.y - cy) * sc, st.r, 0, 6.2832);
      g.fill();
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
  }

  function glow(x: number, y: number, r: number, rgb: string, a: number) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(" + rgb + "," + a.toFixed(3) + ")");
    gr.addColorStop(1, "rgba(" + rgb + ",0)");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, 6.2832);
    g.fill();
  }

  function drawTrail() {
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1];
      const b = trail[i];
      const k = clamp(1 - (t - b.t) / 0.6);
      if (k <= 0) continue;
      g.strokeStyle = "rgba(120,215,255," + (0.5 * k * k).toFixed(3) + ")";
      g.lineWidth = Math.max(0.6, b.r * 1.5 * k);
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.stroke();
    }
  }

  function drawMeteor() {
    const m = meteorAt(t);
    if (t < T_START || t >= T_IMPACT) return;
    const flick = 1 + 0.08 * Math.sin(t * 45);
    const r = m.r * flick;
    glow(m.x, m.y, r * 6, "90,190,255", 0.35);
    glow(m.x, m.y, r * 3.2, "255,170,90", 0.22);
    glow(m.x, m.y, r * 2, "190,235,255", 0.75);
    g.fillStyle = "rgba(255,255,255,0.98)";
    g.beginPath();
    g.arc(m.x, m.y, r * 0.72, 0, 6.2832);
    g.fill();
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
      const px = p.x;
      const py = p.y;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const k = Math.pow(p.life / p.max, 1.2);
      g.strokeStyle = "hsla(" + p.h.toFixed(0) + "," + p.s + "%," + p.l + "%," + k.toFixed(3) + ")";
      g.lineWidth = p.size * (0.5 + 0.5 * k);
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(px - p.vx * 0.018, py - p.vy * 0.018);
      g.lineTo(p.x, p.y);
      g.stroke();
    }
  }

  function drawImpact() {
    if (t < T_IMPACT) return;
    const e = t - T_IMPACT;
    const fa = Math.pow(clamp(1 - e / 0.4), 1.5);
    const big = Math.max(W, H);
    if (fa > 0) {
      glow(IX(), IY(), big * (0.3 + 0.9 * e), "255,255,255", fa * 0.95);
      g.fillStyle = "rgba(255,255,255," + (fa * fa * 0.32).toFixed(3) + ")";
      g.fillRect(0, 0, W, H);
    }
    glow(IX(), IY(), big * 0.5, "70,170,255", 0.22 * Math.exp(-e * 1.1));
    for (let i = 0; i < 3; i++) {
      const d = e - i * 0.14;
      if (d <= 0) continue;
      const a = clamp(1 - d / 1.1) * 0.5;
      if (a <= 0) continue;
      g.strokeStyle = "rgba(140,220,255," + a.toFixed(3) + ")";
      g.lineWidth = 0.8 + 1.8 * clamp(1 - d / 1.2);
      g.beginPath();
      g.arc(IX(), IY(), d * big * 1.0, 0, 6.2832);
      g.stroke();
    }
  }

  function drawWordmark() {
    const start = T_IMPACT + 0.3;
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
    for (let i = 0; i < title.length; i++) {
      const la = clamp(a * 1.7 - i * 0.1);
      g.shadowColor = "rgba(90,200,255," + la.toFixed(3) + ")";
      g.shadowBlur = 26 * la;
      g.fillStyle = "rgba(255,255,255," + la.toFixed(3) + ")";
      g.fillText(title[i], x, IY() + (1 - la) * 8);
      x += widths[i] + gap;
    }
    g.shadowBlur = 0;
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

  let carry = 0;
  function step(dt: number) {
    if (stopped) return;
    t += dt;
    const dpr = canvas.width / W;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.fillStyle = "#000";
    g.fillRect(0, 0, W, H);

    g.save();
    if (t > T_IMPACT) {
      const amp = 12 * unit() * Math.exp(-(t - T_IMPACT) * 7);
      g.translate((rnd() - 0.5) * amp * 2, (rnd() - 0.5) * amp * 2);
    }
    drawNebula();
    drawStars();

    if (t >= T_START && t < T_IMPACT) {
      const m = meteorAt(t);
      trail.push({ x: m.x, y: m.y, r: m.r, t });
      const dx = IX() - SX();
      const dy = IY() - SY();
      const len = Math.hypot(dx, dy) || 1;
      carry += (2 + 5 * m.p) * dt * 60;
      const n = Math.floor(carry);
      carry -= n;
      for (let i = 0; i < n; i++) {
        const sp = (30 + rnd() * 120) * unit();
        const k = rnd();
        spawn(
          m.x,
          m.y,
          (-dx / len) * sp + (rnd() - 0.5) * 70 * unit(),
          (-dy / len) * sp + (rnd() - 0.5) * 70 * unit(),
          0.5 + rnd() * 0.6,
          0.7 + rnd() * 1.4 * (0.4 + m.p),
          k < 0.25 ? 2 : 0
        );
      }
    }
    while (trail.length && t - trail[0].t > 0.7) trail.shift();

    if (!impacted && t >= T_IMPACT) {
      impacted = true;
      explode();
    }

    g.globalCompositeOperation = "lighter";
    drawTrail();
    drawMeteor();
    drawParticles(dt);
    drawImpact();
    g.globalCompositeOperation = "source-over";
    g.restore();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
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
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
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
