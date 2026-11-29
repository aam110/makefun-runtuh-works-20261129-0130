// Deterministic ?shot= staging for RUNTUH WORKS.
// Each shot builds one arena fresh, runs the sim a FIXED number of 1/60 s steps
// with a seeded RNG, and returns the view config for the renderer. Same seed
// => same frame, every run. The staging script waits for window.__shotReady.
import { buildArena, stability, W, H } from './world.js';
import { makeRng } from './rng.js';
import { makeDecor } from './render.js';

const DT = 1 / 60;

function debrisFromEvents(sim, rng) {
  const pts = [];
  for (const ev of sim.events) {
    for (let i = 0; i < 7; i++) {
      pts.push({
        x: ev.x + rng.range(-8, 8), y: ev.y + rng.range(-8, 8),
        s: rng.range(3, 7), life: rng.range(0.5, 1),
        color: rng.pick(['#b07a3e', '#7a5222', '#9fb4c8', '#5d7488', '#3a3a44']),
      });
    }
  }
  return pts;
}
function dust(sim, rng, n = 26) {
  const pts = [];
  for (let i = 0; i < n; i++) pts.push({ x: rng.range(0, W), y: rng.range(380, 640), s: rng.range(2, 4), life: rng.range(0.25, 0.6), color: '#d8c9a3' });
  return pts;
}

function hottestLink(sim) {
  let best = null;
  for (const l of sim.links) if (!l.broken && (!best || l.stress > best.stress)) best = l;
  return best;
}
function linkMid(l) { return { x: (l.a.x + l.b.x) / 2, y: (l.a.y + l.b.y) / 2 }; }

export function stageShot(shot, seed = 1) {
  const rng = makeRng(seed * 7919 + shot * 131);
  let built, steps = 0, quake = 0, wind = 0, annotations = [], loadLines = null, water = null, showVectors = true, showCom = true, results = null;
  if (shot === 0) {
    // Menara Merapi mid-collapse: staged pre-damage (collapse already underway)
    // + strong quake. Probe-tuned: q 0.85, 190 steps => top leans 142 px right.
    built = buildArena('merapi', seed);
    const braces = built.sim.links.filter((l) => l.mat === 'steel');
    if (braces[0]) braces[0].broken = true;
    if (braces[1]) braces[1].broken = true;
    const uprights = built.sim.links.filter((l) => l.mat === 'wood' && l.label === 'Tiang');
    if (uprights[0]) uprights[0].broken = true;
    built.sim.setQuake(0.85); built.sim.setWind(120);
    steps = 190;
    water = null;
  } else if (shot === 1) {
    // Landasan Pantai: buggy mid-flight over the sea gap.
    // Probe-tuned: 90 steps => vehicle airborne over the middle of the gap.
    built = buildArena('pantai', seed);
    built.sim.setWind(60);
    steps = 90;
    water = { x0: 640, x1: 720, y: 640 };
    showCom = true;
  } else if (shot === 2) {
    // Jembatan Kali Brantas: truck mid-bridge, deck sagging, heat on the beams.
    // Probe-tuned: 40 steps => truck at mid-bridge (x ~433) on the deck.
    built = buildArena('brantas', seed);
    built.sim.setWind(40);
    steps = 40;
    water = { x0: 330, x1: 530, y: 640 };
  } else {
    // Results screen: tower survived a light quake, results panel on top.
    built = buildArena('merapi', seed);
    built.sim.setQuake(0.35); built.sim.setWind(50);
    steps = 120;
    showVectors = false; showCom = false;
    results = { score: 872, stability: 94, medal: 'EMAS', rating: 'STRUKTUR A', collapses: 0, best: 'Menara Merapi' };
  }
  for (let i = 0; i < steps; i++) built.sim.step(DT);
  const sim = built.sim;
  // --- dynamic annotation anchors from the actual final state ---
  if (shot === 0) {
    const firstBroken = sim.links.find((l) => l.broken);
    const hot = hottestLink(sim);
    const top = sim.points.find((p) => p.label === 'Puncak');
    const fb = firstBroken ? linkMid(firstBroken) : { x: 430, y: 600 };
    const hm = hot ? linkMid(hot) : { x: 400, y: 420 };
    annotations = [
      { x: fb.x, y: fb.y, tx: 600, ty: 150, text: 'TITIK RUNTUH', color: '#d23c1e' },
      { x: hm.x, y: hm.y, tx: 110, ty: 300, text: 'JOINT LEMAH', color: '#d23c1e' },
      { x: top.x, y: top.y, tx: 620, ty: 330, text: 'JALUR BEBAN', color: '#ff8c00' },
      { x: 380, y: 500, tx: 90, ty: 470, text: 'VEKTOR ANGIN', color: '#00b3ff' },
    ];
    loadLines = [[top.x, top.y, 390, 600], [top.x, top.y, 470, 600]];
  } else if (shot === 1) {
    const v = built.vehicle || {};
    const vx = v.w2 ? v.w2.c.x : 640, vy = v.w2 ? v.w2.c.y : 480;
    const bal = sim.balloons[0] ? sim.balloons[0].p : { x: vx - 40, y: vy - 140 };
    annotations = [
      { x: vx, y: vy - 40, tx: 560, ty: 180, text: 'LOMPATAN 12 m', color: '#d23c1e' },
      { x: vx - 20, y: vy + 10, tx: 640, ty: 330, text: 'MOTOR 14 kW', color: '#ff8c00' },
      { x: bal.x, y: bal.y, tx: 120, ty: 300, text: 'BALON ANGKAT', color: '#00b3ff' },
    ];
  } else if (shot === 2) {
    const hot = hottestLink(sim);
    const hm = hot ? linkMid(hot) : { x: 390, y: 580 };
    const t = built.truck || {};
    const tx = t.w2 ? t.w2.c.x : 430, ty = t.w2 ? t.w2.c.y : 560;
    const deckMid = sim.points.find((p) => p.label === 'Dek');
    annotations = [
      { x: tx, y: ty, tx: 560, ty: 180, text: 'JALUR BEBAN', color: '#ff8c00' },
      { x: hm.x, y: hm.y, tx: 110, ty: 300, text: 'TEGANGAN MAKS', color: '#d23c1e' },
      { x: deckMid ? deckMid.x : 430, y: deckMid ? deckMid.y : 598, tx: 600, ty: 340, text: 'DEK MELENDUNG', color: '#d23c1e' },
    ];
    loadLines = [[tx, ty, 300, 450], [tx, ty, 560, 450]];
  } else {
    // results panel is centred: anchor the label to the tower base, visible
    // below the panel, with the label at bottom-left, clear of the card
    annotations = [{ x: 390, y: 600, tx: 60, ty: 520, text: 'MENARA BERTAHAN', color: '#2e9e4f' }];
  }
  const parts = [...debrisFromEvents(sim, rng), ...dust(sim, rng)];
  const view = {
    w: W, h: H, groundY: 600, t: steps * DT,
    decor: makeDecor(seed * 31 + shot * 7, W, H, 600),
    annotations, loadLines, water, showVectors, showCom,
    particles: parts, results,
    arena: built.arena, sim, built,
  };
  // stability after the run (for the results panel / HUD)
  view.stabilityPct = stability(sim);
  if (results) {
    results.stability = view.stabilityPct;
    results.score = 620 + view.stabilityPct * 3;
    results.collapses = sim.brokenCount; // real count, matches the HUD
  }
  return view;
}
