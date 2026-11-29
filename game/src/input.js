// Pointer + keyboard input for RUNTUH WORKS.
// Click places parts, drag between two joints draws a link, erase removes.
// Inventory counts come from ui.counts; a tool at 0 is disabled.
import { sfx } from './audio.js';

export const TOOLS = [
  { id: 'beam', name: 'Beam', key: '1', count: 12 },
  { id: 'plank', name: 'Plank', key: '2', count: 8 },
  { id: 'rope', name: 'Rope', key: '3', count: 6 },
  { id: 'spring', name: 'Spring', key: '4', count: 3 },
  { id: 'wheel', name: 'Wheel', key: '5', count: 4 },
  { id: 'anchor', name: 'Anchor', key: '6', count: 4 },
  { id: 'motor', name: 'Motor', key: '7', count: 2 },
  { id: 'balloon', name: 'Balloon', key: '8', count: 2 },
  { id: 'erase', name: 'Erase', key: '9', count: Infinity },
];

export function bindInput(canvas, getSim, ui, hooks) {
  let dragFrom = null, dragPos = null;
  const toSim = (e) => {
    const r = canvas.getBoundingClientRect();
    const sx = canvas.width / r.width, sy = canvas.height / r.height;
    return { x: (e.clientX - r.left) * sx, y: (e.clientY - r.top) * sy };
  };
  const nearestPoint = (p, maxD = 26) => {
    const sim = getSim();
    let best = null, bd = maxD;
    for (const q of sim.points) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; best = q; } }
    return best;
  };
  const useCount = (tool) => {
    if (ui.counts[tool] === Infinity) return true;
    if (ui.counts[tool] <= 0) return false;
    ui.counts[tool]--; hooks.refreshHud(); return true;
  };
  canvas.addEventListener('pointerdown', (e) => {
    const sim = getSim();
    const p = toSim(e);
    if (ui.tool === 'erase') { eraseAt(p); return; }
    const near = nearestPoint(p);
    if (ui.tool === 'wheel') {
      if (!useCount('wheel')) return;
      sim.addWheel(p.x, p.y, 24, { label: 'Roda' }); sfx.place(); hooks.refreshHud(); return;
    }
    if (ui.tool === 'anchor') {
      if (!useCount('anchor')) return;
      sim.addPoint(p.x, p.y, { pinned: true, label: 'Jangkar' }); sfx.place(); hooks.refreshHud(); return;
    }
    if (ui.tool === 'motor') {
      const w = nearestWheel(p);
      if (w && useCount('motor')) { sim.addMotor(w.c.x, w.c.y, { power: 9, wheel: w }); sfx.motor(); hooks.refreshHud(); }
      return;
    }
    if (ui.tool === 'balloon') {
      if (!useCount('balloon')) return;
      const b = sim.addBalloon(p.x, p.y, {});
      const anchor = near ?? sim.addPoint(p.x, p.y + 60, {});
      sim.addRope(b.p, anchor, {}); sfx.place(); hooks.refreshHud(); return;
    }
    // beam / plank / rope / spring: drag from a joint
    dragFrom = near ?? (useCount(ui.tool) ? sim.addPoint(p.x, p.y, {}) : null);
    if (dragFrom && near === null) sfx.place();
    dragPos = p;
  });
  canvas.addEventListener('pointermove', (e) => { if (dragFrom) dragPos = toSim(e); });
  canvas.addEventListener('pointerup', (e) => {
    if (!dragFrom) return;
    const sim = getSim();
    const p = toSim(e);
    const near = nearestPoint(p);
    const end = near ?? (useCount(ui.tool) ? sim.addPoint(p.x, p.y, {}) : null);
    if (end && end !== dragFrom) {
      const type = ui.tool === 'plank' ? 'beam' : ui.tool;
      const mat = ui.tool === 'plank' ? 'wood' : ui.mat;
      if (type === 'rope') sim.addRope(dragFrom, end, {});
      else if (type === 'spring') sim.addSpring(dragFrom, end, {});
      else sim.addLink(dragFrom, end, { type, mat, struct: true });
      sfx.place(); hooks.refreshHud();
    }
    dragFrom = null; dragPos = null;
  });
  function nearestWheel(p, maxD = 60) {
    const sim = getSim();
    let best = null, bd = maxD;
    for (const w of sim.wheels) { const d = Math.hypot(w.c.x - p.x, w.c.y - p.y); if (d < bd) { bd = d; best = w; } }
    return best;
  }
  function eraseAt(p) {
    const sim = getSim();
    let best = null, bd = 30;
    for (const l of sim.links) {
      if (l.broken) continue;
      const mx = (l.a.x + l.b.x) / 2, my = (l.a.y + l.b.y) / 2;
      const d = Math.hypot(mx - p.x, my - p.y);
      if (d < bd) { bd = d; best = l; }
    }
    if (best) { best.broken = true; sfx.click(); hooks.refreshHud(); return; }
    const pt = nearestPoint(p, 22);
    if (pt && !pt.pinned) {
      for (const l of sim.links) if (l.a === pt || l.b === pt) l.broken = true;
      sim.points.splice(sim.points.indexOf(pt), 1);
      sfx.click(); hooks.refreshHud();
    }
  }
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const t = TOOLS.find((x) => x.key === e.key);
    if (t) { ui.tool = t.id; hooks.refreshHud(); return; }
    if (e.key === ' ') { e.preventDefault(); ui.playing = !ui.playing; hooks.refreshHud(); }
    if (e.key === 'g' || e.key === 'G') { hooks.triggerQuake(); }
    if (e.key === 'r' || e.key === 'R') { hooks.resetArena(); }
  });
  return { getDrag: () => (dragFrom ? { from: dragFrom, pos: dragPos } : null) };
}
