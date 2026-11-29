// Canvas 2D renderer for RUNTUH WORKS — dense, warm, procedural art only.
// Background (sky, sun, clouds, mountains, trees, textured ground), stress-heat
// beams, wheels, motors, balloons, velocity vectors, centre of mass, load lines,
// debris particles and in-scene annotation callouts. No images, no network.
import { MATERIALS } from './physics.js';
import { makeRng } from './rng.js';

export function heatColor(s) {
  const t = Math.max(0, Math.min(1, s));
  const lerp = (a, b, k) => Math.round(a + (b - a) * k);
  if (t < 0.5) { const k = t / 0.5; return `rgb(${lerp(55, 255, k)},${lerp(201, 210, k)},${lerp(120, 61, k)})`; }
  const k = (t - 0.5) / 0.5;
  return `rgb(${lerp(255, 255, k)},${lerp(210, 59, k)},${lerp(61, 48, k)})`;
}

// Deterministic background decor per arena (clouds, trees, speckles, birds).
export function makeDecor(seed, w, h, groundY) {
  const rng = makeRng(seed);
  const clouds = []; for (let i = 0; i < 7; i++) clouds.push({ x: rng.range(0, w), y: rng.range(24, 130), s: rng.range(0.6, 1.5) });
  const trees = []; for (let i = 0; i < 9; i++) trees.push({ x: rng.range(10, w - 10), s: rng.range(0.7, 1.3), hue: rng.pick(['#2f7d4a', '#3a9155', '#26703f']) });
  const speckles = []; for (let i = 0; i < 260; i++) speckles.push({ x: rng.range(0, w), y: rng.range(groundY, h), c: rng.pick(['#00000022', '#ffffff18', '#7a5a2e33']) });
  const birds = []; for (let i = 0; i < 5; i++) birds.push({ x: rng.range(40, w - 40), y: rng.range(50, 150), f: rng.range(0, 6) });
  return { clouds, trees, speckles, birds, seed };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export function drawScene(ctx, sim, view) {
  const { w, h, groundY, decor, t } = view;
  ctx.save();
  // quake shake (deterministic: sine of time)
  if (sim.quake > 0) {
    const s = sim.quake * 5;
    ctx.translate(Math.sin(t * 31) * s, Math.cos(t * 27) * s * 0.5);
  }
  // --- sky ---
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#7ec8f7'); sky.addColorStop(0.55, '#bfe6fb'); sky.addColorStop(0.78, '#ffe9b8'); sky.addColorStop(1, '#ffd9a0');
  ctx.fillStyle = sky; ctx.fillRect(-10, -10, w + 20, h + 20);
  // sun with rays
  const sx = w - 120, sy = 84;
  ctx.save(); ctx.translate(sx, sy);
  ctx.strokeStyle = '#ffd23d88'; ctx.lineWidth = 4;
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + t * 0.05; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 44, Math.sin(a) * 44); ctx.lineTo(Math.cos(a) * 60, Math.sin(a) * 60); ctx.stroke(); }
  const sun = ctx.createRadialGradient(0, 0, 6, 0, 0, 46);
  sun.addColorStop(0, '#fff7c0'); sun.addColorStop(0.6, '#ffd23d'); sun.addColorStop(1, '#ffb70300');
  ctx.fillStyle = sun; ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // clouds
  ctx.fillStyle = '#ffffffd9';
  for (const c of decor.clouds) {
    const cx = ((c.x + t * 6 * c.s) % (w + 160)) - 80;
    ctx.beginPath();
    ctx.ellipse(cx, c.y, 46 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 28 * c.s, c.y + 6, 28 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 30 * c.s, c.y + 5, 30 * c.s, 13 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // birds
  ctx.strokeStyle = '#2b3a4a'; ctx.lineWidth = 2;
  for (const b of decor.birds) {
    const bx = ((b.x + t * 22) % (w + 80)) - 40, by = b.y + Math.sin(t * 2 + b.f) * 6;
    ctx.beginPath(); ctx.moveTo(bx - 8, by); ctx.quadraticCurveTo(bx, by - 6, bx + 8, by); ctx.stroke();
  }
  // distant mountains
  ctx.fillStyle = '#8fb8d8';
  ctx.beginPath(); ctx.moveTo(0, groundY);
  for (let x = 0; x <= w; x += 60) ctx.lineTo(x, groundY - 90 - 50 * Math.abs(Math.sin(x * 0.011 + 2)));
  ctx.lineTo(w, groundY); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7aa8cc';
  ctx.beginPath(); ctx.moveTo(0, groundY);
  for (let x = 0; x <= w; x += 50) ctx.lineTo(x, groundY - 46 - 34 * Math.abs(Math.sin(x * 0.017 + 5)));
  ctx.lineTo(w, groundY); ctx.closePath(); ctx.fill();
  // trees
  for (const tr of decor.trees) {
    const tx = tr.x, ty = groundY, s = tr.s;
    ctx.fillStyle = '#6b4a26'; ctx.fillRect(tx - 3 * s, ty - 34 * s, 6 * s, 34 * s);
    ctx.fillStyle = tr.hue;
    ctx.beginPath(); ctx.arc(tx, ty - 44 * s, 22 * s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(tx - 14 * s, ty - 30 * s, 14 * s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(tx + 14 * s, ty - 30 * s, 14 * s, 0, Math.PI * 2); ctx.fill();
  }
  // --- ground ---
  ctx.fillStyle = '#8a6a42'; ctx.fillRect(-10, groundY, w + 20, h - groundY + 10);
  ctx.fillStyle = '#5da24a'; ctx.fillRect(-10, groundY - 4, w + 20, 12);
  ctx.fillStyle = '#4c8a3e'; ctx.fillRect(-10, groundY + 8, w + 20, 4);
  for (const s of decor.speckles) { ctx.fillStyle = s.c; ctx.fillRect(s.x, s.y, 3, 2); }
  // river / sea for arenas with a gap
  if (view.water) {
    const { x0, x1, y } = view.water;
    const wg = ctx.createLinearGradient(0, y, 0, y + 60);
    wg.addColorStop(0, '#4db2e8'); wg.addColorStop(1, '#1d6fb8');
    ctx.fillStyle = wg; ctx.fillRect(x0, y, x1 - x0, h - y);
    ctx.strokeStyle = '#ffffff88'; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const wy = y + 12 + i * 14, off = (t * 30 + i * 53) % (x1 - x0);
      ctx.beginPath(); ctx.moveTo(x0 + off - 24, wy); ctx.quadraticCurveTo(x0 + off, wy - 5, x0 + off + 24, wy); ctx.stroke();
    }
  }
  // --- links ---
  for (const l of sim.links) {
    if (l.broken) continue;
    const mat = MATERIALS[l.mat];
    if (l.type === 'rope') {
      const mx = (l.a.x + l.b.x) / 2, my = (l.a.y + l.b.y) / 2 + Math.max(0, (Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y) - l.rest) * 0.12 + 6);
      ctx.strokeStyle = '#5b4632'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(l.a.x, l.a.y); ctx.quadraticCurveTo(mx, my, l.b.x, l.b.y); ctx.stroke();
    } else if (l.type === 'spring') {
      ctx.strokeStyle = '#c9ced6'; ctx.lineWidth = 3; ctx.beginPath();
      const segs = 7, dx = (l.b.x - l.a.x) / segs, dy = (l.b.y - l.a.y) / segs;
      const nx = -dy / (Math.hypot(dx, dy) || 1), ny = dx / (Math.hypot(dx, dy) || 1);
      ctx.moveTo(l.a.x, l.a.y);
      for (let i = 1; i < segs; i++) { const off = (i % 2 ? 7 : -7); ctx.lineTo(l.a.x + dx * i + nx * off, l.a.y + dy * i + ny * off); }
      ctx.lineTo(l.b.x, l.b.y); ctx.stroke();
    } else {
      ctx.strokeStyle = heatColor(l.stress);
      ctx.lineWidth = mat.width + l.stress * 2;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(l.a.x, l.a.y); ctx.lineTo(l.b.x, l.b.y); ctx.stroke();
      if (l.stress > 0.55) { // hot glow
        ctx.strokeStyle = `rgba(255,80,40,${(l.stress - 0.55) * 0.8})`; ctx.lineWidth = mat.width + 7;
        ctx.beginPath(); ctx.moveTo(l.a.x, l.a.y); ctx.lineTo(l.b.x, l.b.y); ctx.stroke();
      }
      // wood grain ticks
      if (l.mat === 'wood') {
        ctx.strokeStyle = mat.dark; ctx.lineWidth = 1;
        const mx = (l.a.x + l.b.x) / 2, my = (l.a.y + l.b.y) / 2;
        ctx.beginPath(); ctx.moveTo(mx - 6, my); ctx.lineTo(mx + 6, my); ctx.stroke();
      }
    }
  }
  // --- balloons ---
  for (const b of sim.balloons) {
    const p = b.p;
    ctx.fillStyle = '#e84a6f';
    ctx.beginPath(); ctx.ellipse(p.x, p.y - 16, 17, 21, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff88';
    ctx.beginPath(); ctx.ellipse(p.x - 6, p.y - 24, 5, 8, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7a2440'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(p.x - 4, p.y + 5); ctx.lineTo(p.x - 2, p.y + 12); ctx.lineTo(p.x + 2, p.y + 5); ctx.closePath(); ctx.stroke();
  }
  // --- wheels ---
  for (const w of sim.wheels) {
    const c = w.c;
    ctx.fillStyle = '#22242c';
    ctx.beginPath(); ctx.arc(c.x, c.y, w.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3d414e';
    ctx.beginPath(); ctx.arc(c.x, c.y, w.r - 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e8ecf2'; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const a = w.angle + (i * Math.PI * 2) / 3;
      ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + Math.cos(a) * (w.r - 4), c.y + Math.sin(a) * (w.r - 4)); ctx.stroke();
    }
    ctx.fillStyle = '#ffd23d'; ctx.beginPath(); ctx.arc(c.x, c.y, 4, 0, Math.PI * 2); ctx.fill();
  }
  // --- motors ---
  for (const m of sim.motors) {
    const p = m.p;
    ctx.fillStyle = '#2b3a4a'; roundRect(ctx, p.x - 14, p.y - 14, 28, 28, 5); ctx.fill();
    ctx.fillStyle = '#ffd23d'; ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
    const a = m.phase;
    ctx.strokeStyle = '#ffd23d'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(a) * 12, p.y + Math.sin(a) * 12); ctx.stroke();
  }
  // --- points / joints ---
  for (const p of sim.points) {
    if (p.kind === 'wheel' || p.kind === 'motor' || p.kind === 'balloon') continue;
    if (p.pinned) {
      ctx.fillStyle = '#4a5a6a';
      ctx.beginPath(); ctx.moveTo(p.x - 8, p.y); ctx.lineTo(p.x + 8, p.y); ctx.lineTo(p.x, p.y + 10); ctx.closePath(); ctx.fill();
      continue;
    }
    ctx.fillStyle = p.kind === 'ball' ? '#3a3f4a' : '#fff';
    ctx.strokeStyle = '#2b3a4a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.kind === 'ball' ? p.r : 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (p.kind === 'ball') { ctx.fillStyle = '#ffd23d'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('25t', p.x, p.y + 4); }
  }
  // --- velocity vectors ---
  if (view.showVectors) {
    ctx.strokeStyle = '#00b3ff'; ctx.fillStyle = '#00b3ff'; ctx.lineWidth = 2;
    for (const p of sim.points) {
      if (p.pinned) continue;
      const vx = (p.x - p.px) * 4, vy = (p.y - p.py) * 4;
      if (Math.hypot(vx, vy) < 6) continue;
      const ex = p.x + vx, ey = p.y + vy, a = Math.atan2(vy, vx);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex - 8 * Math.cos(a - 0.4), ey - 8 * Math.sin(a - 0.4)); ctx.lineTo(ex - 8 * Math.cos(a + 0.4), ey - 8 * Math.sin(a + 0.4)); ctx.closePath(); ctx.fill();
    }
  }
  // --- centre of mass ---
  if (view.showCom) {
    const c = sim.centerOfMass();
    ctx.strokeStyle = '#ff2e88'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(c.x, c.y, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(c.x - 16, c.y); ctx.lineTo(c.x + 16, c.y); ctx.moveTo(c.x, c.y - 16); ctx.lineTo(c.x, c.y + 16); ctx.stroke();
    label(ctx, 'PUSAT MASSA', c.x + 16, c.y - 14, '#ff2e88');
  }
  // --- load lines (dashed, from load points down to supports) ---
  if (view.loadLines) {
    ctx.strokeStyle = '#ff8c00'; ctx.setLineDash([6, 5]); ctx.lineWidth = 2;
    for (const [x1, y1, x2, y2] of view.loadLines) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
    ctx.setLineDash([]);
  }
  // --- particles ---
  for (const pt of view.particles ?? []) {
    ctx.globalAlpha = Math.max(0, pt.life);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.s / 2, pt.y - pt.s / 2, pt.s, pt.s);
  }
  ctx.globalAlpha = 1;
  // --- wind streaks ---
  if (Math.abs(sim.wind) > 60) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const wy = 60 + i * 90, wx = ((i * 173 + t * (sim.wind * 0.6)) % (w + 200)) - 100;
      ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + Math.sign(sim.wind) * 46, wy); ctx.stroke();
    }
  }
  // --- annotations ---
  for (const an of view.annotations ?? []) callout(ctx, an.x, an.y, an.tx, an.ty, an.text, an.color);
  ctx.restore();
}

export function label(ctx, text, x, y, color = '#2b3a4a') {
  ctx.font = 'bold 12px sans-serif';
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  roundRect(ctx, x - 4, y - 13, tw + 8, 18, 5); ctx.fill();
  ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y - 4);
}

export function callout(ctx, x, y, tx, ty, text, color = '#d23c1e') {
  ctx.strokeStyle = color; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke();
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
  ctx.font = 'bold 13px sans-serif';
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = 'rgba(20,28,38,0.92)';
  roundRect(ctx, tx - 6, ty - 22, tw + 12, 24, 6); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(text, tx, ty - 10);
}
