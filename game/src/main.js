// RUNTUH WORKS — boot, game loop, HUD wiring, results overlay.
// Shot mode (?shot=0..3&seed=N): stage once, render one frame, set
// window.__shotReady. Interactive mode: full sandbox with tools.
import { buildArena, ARENAS, stability, W, H } from './world.js';
import { drawScene, makeDecor } from './render.js';
import { stageShot } from './shots.js';
import { bindInput, TOOLS } from './input.js';
import { sfx, initAudio } from './audio.js';

window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message || e.error)));
window.addEventListener('unhandledrejection', (e) => window.__errors.push(String(e.reason)));

const params = new URLSearchParams(location.search);
const shotParam = params.get('shot');
const seed = parseInt(params.get('seed') || '1', 10);

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;

const $ = (id) => document.getElementById(id);
const ui = {
  tool: 'beam', mat: 'wood', playing: true, wind: 0, quake: 0,
  arena: 'merapi', counts: {}, gravity: 1400,
};
for (const t of TOOLS) ui.counts[t.id] = t.count;

let built = null, view = null, particles = [], lastT = 0, acc = 0;
const DT = 1 / 60;

function freshView() {
  return {
    w: W, h: H, groundY: 600, t: 0,
    decor: makeDecor(7, W, H, 600),
    annotations: [], loadLines: null, water: null,
    showVectors: true, showCom: true, particles, results: null,
    arena: built.arena, sim: built.sim, built,
  };
}

function loadArena(id) {
  built = buildArena(id, seed);
  built.sim.setWind(ui.wind);
  view = freshView();
  if (id === 'brantas') view.water = { x0: 330, x1: 530, y: 640 };
  if (id === 'pantai') view.water = { x0: 640, x1: 720, y: 640 };
  for (const t of TOOLS) ui.counts[t.id] = t.count;
  ui.playing = true;
  document.querySelectorAll('.arena-tab').forEach((b) => b.classList.toggle('active', b.dataset.arena === id));
  refreshHud();
}

function refreshHud() {
  $('arena-name').textContent = built.arena.name;
  $('arena-goal').textContent = built.arena.goal;
  $('score-stability').textContent = stability(built.sim) + '%';
  $('score-stability2').textContent = stability(built.sim) + '%';
  $('score-broken').textContent = built.sim.brokenCount;
  $('score-time').textContent = built.sim.time.toFixed(1) + ' dtk';
  $('quake-meter').style.width = Math.round(ui.quake * 100) + '%';
  $('quake-label').textContent = 'GEMPA ' + (ui.quake * 9).toFixed(1) + ' SR';
  $('wind-label').textContent = 'ANGIN ' + Math.round(built.sim.wind) + ' px/dtk';
  document.querySelectorAll('.tool-btn').forEach((b) => {
    const c = ui.counts[b.dataset.tool];
    b.querySelector('.cnt').textContent = c === Infinity ? '∞' : '×' + c;
    b.classList.toggle('active', ui.tool === b.dataset.tool);
    b.classList.toggle('empty', c === 0);
  });
  document.querySelectorAll('.mat-btn').forEach((b) => b.classList.toggle('active', ui.mat === b.dataset.mat));
  $('play-btn').textContent = ui.playing ? '❚❚ Jeda' : '▶ Main';
  drawMinimap();
}

function drawMinimap() {
  const mc = $('minimap'); if (!mc) return;
  const m = mc.getContext('2d');
  m.clearRect(0, 0, mc.width, mc.height);
  m.fillStyle = '#12202e'; m.fillRect(0, 0, mc.width, mc.height);
  const sx = mc.width / W, sy = mc.height / H;
  m.fillStyle = '#5da24a'; m.fillRect(0, 600 * sy, mc.width, mc.height - 600 * sy);
  m.strokeStyle = '#ffd23d'; m.lineWidth = 1;
  for (const l of built.sim.liveLinks()) { m.beginPath(); m.moveTo(l.a.x * sx, l.a.y * sy); m.lineTo(l.b.x * sx, l.b.y * sy); m.stroke(); }
  m.fillStyle = '#ff2e88';
  const c = built.sim.centerOfMass();
  m.beginPath(); m.arc(c.x * sx, c.y * sy, 3, 0, Math.PI * 2); m.fill();
}

function showResults(res) {
  const ov = $('results');
  $('res-title').textContent = 'HASIL UJI — ' + built.arena.name.toUpperCase();
  $('res-score').textContent = res.score;
  $('res-medal').textContent = 'MEDALI ' + res.medal;
  $('res-rating').textContent = 'RATING ' + res.rating;
  $('res-stability').textContent = 'Stabilitas struktur: ' + res.stability + '%  ·  Runtuh: ' + (res.collapses ?? built.sim.brokenCount) + ' sambungan';
  ov.classList.remove('hidden');
}

function triggerQuake() {
  ui.quake = 0.85;
  built.sim.setQuake(0.85);
  sfx.rumble();
  refreshHud();
  setTimeout(() => { ui.quake = 0; built.sim.setQuake(0); refreshHud(); }, 2500);
}

const hooks = {
  refreshHud,
  triggerQuake,
  resetArena: () => { loadArena(ui.arena); $('results').classList.add('hidden'); },
};
// (input is bound once the sim exists: interactive mode below; shot mode is static)

// ---- toolbar + controls ----
document.querySelectorAll('.tool-btn').forEach((b) => b.addEventListener('click', () => { ui.tool = b.dataset.tool; sfx.click(); refreshHud(); }));
document.querySelectorAll('.mat-btn').forEach((b) => b.addEventListener('click', () => { ui.mat = b.dataset.mat; sfx.click(); refreshHud(); }));
document.querySelectorAll('.arena-tab').forEach((b) => b.addEventListener('click', () => { ui.arena = b.dataset.arena; loadArena(ui.arena); $('results').classList.add('hidden'); sfx.click(); }));
$('play-btn').addEventListener('click', () => { ui.playing = !ui.playing; refreshHud(); });
$('quake-btn').addEventListener('click', triggerQuake);
$('reset-btn').addEventListener('click', () => hooks.resetArena());
$('wind-range').addEventListener('input', (e) => { ui.wind = parseInt(e.target.value, 10); if (built) built.sim.setWind(ui.wind); refreshHud(); });
$('gravity-range').addEventListener('input', (e) => { ui.gravity = parseInt(e.target.value, 10); if (built) built.sim.gravity = ui.gravity; });
$('results-close').addEventListener('click', () => $('results').classList.add('hidden'));
$('results-next').addEventListener('click', () => {
  const i = ARENAS.findIndex((a) => a.id === ui.arena);
  ui.arena = ARENAS[(i + 1) % ARENAS.length].id;
  loadArena(ui.arena); $('results').classList.add('hidden');
});
canvas.addEventListener('pointerdown', initAudio, { once: true });

// ---- modes ----
// Input always reads the CURRENT sim (loadArena rebuilds it on reset/switch).
bindInput(canvas, () => built && built.sim, ui, hooks);
if (shotParam !== null) {
  const shot = parseInt(shotParam, 10) || 0;
  const staged = stageShot(shot, seed);
  built = staged.built; view = staged;
  // rebind input to the staged sim (shot mode is static, but keep handlers live)
  document.getElementById('arena-name').textContent = staged.arena.name;
  document.getElementById('arena-goal').textContent = staged.arena.goal;
  document.getElementById('score-stability').textContent = staged.stabilityPct + '%';
  document.getElementById('score-stability2').textContent = staged.stabilityPct + '%';
  document.getElementById('score-broken').textContent = staged.sim.brokenCount;
  document.getElementById('score-time').textContent = staged.sim.time.toFixed(1) + ' dtk';
  document.getElementById('quake-meter').style.width = '0%';
  document.getElementById('quake-label').textContent = 'GEMPA 0.0 SR';
  document.getElementById('wind-label').textContent = 'ANGIN ' + Math.round(staged.sim.wind) + ' px/dtk';
  document.querySelectorAll('.arena-tab').forEach((b) => b.classList.toggle('active', b.dataset.arena === staged.arena.id));
  drawScene(ctx, staged.sim, staged);
  drawMinimap();
  if (staged.results) showResults(staged.results);
  window.__shotReady = true;
  window.__shotInfo = { shot, seed, stability: staged.stabilityPct, broken: staged.sim.brokenCount };
} else {
  loadArena(ui.arena);
  function frame(ts) {
    requestAnimationFrame(frame);
    const now = ts / 1000;
    let dt = Math.min(0.1, now - (lastT || now)); lastT = now;
    if (ui.playing) {
      acc += dt;
      while (acc >= DT) { built.sim.step(DT); acc -= DT; }
    }
    view.t = built.sim.time;
    view.particles = particles;
    // spawn debris particles from new break events
    for (const ev of built.sim.events.splice(0)) {
      for (let i = 0; i < 6; i++) particles.push({ x: ev.x, y: ev.y, vx: (Math.random() - 0.5) * 120, vy: -Math.random() * 90, s: 3 + Math.random() * 4, life: 1, color: ['#b07a3e', '#9fb4c8', '#3a3a44'][i % 3] });
      sfx.snap();
    }
    for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; p.life -= dt * 0.9; }
    particles = particles.filter((p) => p.life > 0);
    drawScene(ctx, built.sim, view);
    if (Math.floor(built.sim.time * 2) !== Math.floor((built.sim.time - DT) * 2)) refreshHud();
  }
  requestAnimationFrame(frame);
}
