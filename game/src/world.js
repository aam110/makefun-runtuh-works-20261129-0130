// Arenas for RUNTUH WORKS — 4 named challenges, each a fresh Sim.
// Every builder is deterministic for a given seed (makeRng), so ?shot=
// staging renders the same frame every run.
import { makeRng } from './rng.js';
import { Sim } from './physics.js';

export const W = 860, H = 660;
const GROUND_Y = 600;

export const ARENAS = [
  { id: 'merapi', name: 'Menara Merapi', sub: 'Bangun menara tahan gempa', goal: 'Menara berdiri setelah gempa 8,2 SR' },
  { id: 'brantas', name: 'Jembatan Kali Brantas', sub: 'Jembatan tahan beban truk', goal: 'Truk sampai seberang, jembatan utuh' },
  { id: 'pantai', name: 'Landasan Pantai', sub: 'Kendaraan lompat ramp', goal: 'Lompat jurang, mendarat sejauh mungkin' },
  { id: 'gudang', name: 'Gudang Runtuh', sub: 'Free-build + hancurkan', goal: 'Runtuhkan gudang ≥ 80% dalam 20 detik' },
];

function flatGround() { return (x) => GROUND_Y; }
function riverGround() {
  return (x) => (x > 330 && x < 530 ? 660 : GROUND_Y); // riverbed between the banks
}
function rampGround() {
  return (x) => {
    if (x < 430) return GROUND_Y;
    if (x < 540) return GROUND_Y - (x - 430) * 0.55; // ramp up
    if (x < 640) return GROUND_Y - 60; // ramp lip
    if (x < 720) return 660; // the gap (sea)
    return 640; // far beach
  };
}

function tower(sim, rng) {
  // Ladder-style tower, 5 levels: verticals + rungs, diagonal braces only on
  // levels 1 and 3. A ladder sways and sheds load — it can actually collapse
  // under a quake, unlike a full truss. Base at x 390..470.
  const pts = [];
  const bx = 390, bw = 80, base = GROUND_Y, lh = 52;
  for (let lvl = 0; lvl < 5; lvl++) {
    const y = base - lvl * lh;
    const a = sim.addPoint(bx, y, { label: lvl === 0 ? 'Fondasi' : '' });
    const b = sim.addPoint(bx + bw, y, {});
    pts.push([a, b]);
    if (lvl > 0) {
      sim.addLink(pts[lvl - 1][0], a, { mat: 'wood', label: 'Tiang' });
      sim.addLink(pts[lvl - 1][1], b, { mat: 'wood' });
      if (lvl === 1 || lvl === 3) {
        sim.addLink(pts[lvl - 1][0], b, { mat: 'steel', label: 'Bracing' });
        sim.addLink(pts[lvl - 1][1], a, { mat: 'steel' });
      }
    }
    sim.addLink(a, b, { mat: lvl === 0 ? 'steel' : 'wood', label: lvl === 0 ? 'Balok dasar' : '' });
  }
  const top = sim.addPoint(bx + bw / 2, base - 5 * lh, { label: 'Puncak' });
  sim.addLink(pts[4][0], top, { mat: 'wood' });
  sim.addLink(pts[4][1], top, { mat: 'wood' });
  // flag + balloon at the top
  const bal = sim.addBalloon(bx + bw / 2 + 46, base - 5 * lh - 70, { lift: 420 });
  sim.addRope(bal.p, top, {});
  return { focus: { x: bx + bw / 2, y: base - 2 * lh } };
}

function bridge(sim, rng) {
  // Two bank towers + suspended deck of planks across the river (x 330..530).
  const deck = [];
  const mkTower = (x) => {
    const a = sim.addPoint(x, GROUND_Y, { pinned: true, label: 'Jangkar' });
    const b = sim.addPoint(x, GROUND_Y - 150, { label: 'Menara' });
    // background plane: the truck drives in FRONT of the towers (side view),
    // so tower links must not collide with wheels — only the deck is drivable.
    sim.addLink(a, b, { mat: 'steel', struct: false });
    return b;
  };
  const tL = mkTower(300), tR = mkTower(560);
  for (let i = 0; i <= 8; i++) {
    const x = 300 + i * (260 / 8);
    const p = sim.addPoint(x, GROUND_Y - 2, { m: 2, pinned: i === 0 || i === 8, label: i === 4 ? 'Dek' : '' });
    deck.push(p);
    if (i > 0) sim.addLink(deck[i - 1], p, { mat: 'wood', label: i === 1 ? 'Plank' : '' });
  }
  // suspension ropes from towers to deck (every other deck point)
  for (const [tp, d] of [[tL, 2], [tL, 3], [tL, 4], [tR, 4], [tR, 5], [tR, 6]]) sim.addRope(tp, deck[d], {});
  sim.addLink(tL, deck[2], { mat: 'steel', struct: false });
  sim.addLink(tR, deck[6], { mat: 'steel', struct: false });
  // truck: chassis + 2 wheels + motor, starts on the left bank
  const w1 = sim.addWheel(250, GROUND_Y - 26, 24, { m: 1.5, label: 'Roda truk' });
  const w2 = sim.addWheel(310, GROUND_Y - 26, 24, { m: 1.5 });
  const ch1 = sim.addPoint(250, GROUND_Y - 62, { label: 'Bak truk' });
  const ch2 = sim.addPoint(310, GROUND_Y - 62, {});
  sim.addLink(w1.c, ch1, { mat: 'steel', struct: false });
  sim.addLink(w2.c, ch2, { mat: 'steel', struct: false });
  sim.addLink(ch1, ch2, { mat: 'steel', struct: false });
  sim.addLink(w1.c, ch2, { mat: 'wood', struct: false });
  sim.addLink(w2.c, ch1, { mat: 'wood', struct: false });
  const motor = sim.addMotor(250, GROUND_Y - 62, { power: 8, wheel: w1 });
  return { focus: { x: 430, y: GROUND_Y - 80 }, truck: { w1, w2, ch1 }, motor };
}

function vehicle(sim, rng) {
  // Buggy: 2 wheels + beam chassis + motor + helper balloon, at the ramp foot.
  const w1 = sim.addWheel(180, GROUND_Y - 26, 26, { label: 'Roda depan' });
  const w2 = sim.addWheel(252, GROUND_Y - 26, 26, { label: 'Roda belakang' });
  const ch1 = sim.addPoint(180, GROUND_Y - 66, { label: 'Sasis' });
  const ch2 = sim.addPoint(252, GROUND_Y - 66, {});
  const nose = sim.addPoint(300, GROUND_Y - 46, { label: 'Moncong' });
  sim.addLink(w1.c, ch1, { mat: 'steel', struct: false });
  sim.addLink(w2.c, ch2, { mat: 'steel', struct: false });
  sim.addLink(ch1, ch2, { mat: 'steel', struct: false });
  sim.addLink(w1.c, ch2, { mat: 'wood', struct: false });
  sim.addLink(w2.c, ch1, { mat: 'wood', struct: false });
  sim.addLink(ch2, nose, { mat: 'wood', struct: false });
  sim.addLink(w1.c, nose, { mat: 'steel', struct: false });
  const motor = sim.addMotor(252, GROUND_Y - 66, { power: 14, wheel: w2 });
  const bal = sim.addBalloon(216, GROUND_Y - 150, { lift: 300 });
  sim.addRope(bal.p, ch1, {});
  return { focus: { x: 240, y: GROUND_Y - 80 }, vehicle: { w1, w2, ch1, nose }, motor };
}

function warehouse(sim, rng) {
  // Warehouse: two walls + roof + crates, and a wrecking ball on a crane rope.
  const wall = (x) => {
    const pts = [];
    for (let i = 0; i < 4; i++) {
      const p = sim.addPoint(x, GROUND_Y - i * 46, { label: i === 0 ? 'Dinding' : '' });
      pts.push(p);
      if (i > 0) sim.addLink(pts[i - 1], p, { mat: 'wood' });
    }
    return pts;
  };
  const wl = wall(300), wr = wall(560);
  // roof: two slope planks meeting at a ridge, plus a steel top beam
  const ridgeL = sim.addPoint(370, GROUND_Y - 3 * 46 - 30, { label: 'Atap' });
  const ridgeR = sim.addPoint(490, GROUND_Y - 3 * 46 - 30, {});
  sim.addLink(wl[3], ridgeL, { mat: 'wood' });
  sim.addLink(ridgeL, ridgeR, { mat: 'wood' });
  sim.addLink(ridgeR, wr[3], { mat: 'wood' });
  sim.addLink(wl[3], wr[3], { mat: 'steel', label: 'Balok atap' });
  // crates inside
  for (let i = 0; i < 3; i++) {
    const x = 380 + i * 52;
    const a = sim.addPoint(x, GROUND_Y, { label: i === 0 ? 'Peti' : '' });
    const b = sim.addPoint(x + 34, GROUND_Y, {});
    const c = sim.addPoint(x, GROUND_Y - 34, {});
    const d = sim.addPoint(x + 34, GROUND_Y - 34, {});
    sim.addLink(a, b, { mat: 'wood' }); sim.addLink(c, d, { mat: 'wood' });
    sim.addLink(a, c, { mat: 'wood' }); sim.addLink(b, d, { mat: 'wood' });
    sim.addLink(a, d, { mat: 'wood' });
  }
  // wrecking ball on a crane rope from a high anchor
  const crane = sim.addPoint(640, 120, { pinned: true, label: 'Derek' });
  const ball = sim.addPoint(560, 300, { m: 14, r: 22, kind: 'ball', label: 'Bola penghancur' });
  sim.addRope(crane, ball, {});
  return { focus: { x: 430, y: GROUND_Y - 120 }, ball, crane };
}

export function buildArena(id, seed = 1) {
  const rng = makeRng(seed);
  let sim, built;
  if (id === 'merapi') { sim = new Sim({ w: W, h: H, ground: flatGround() }); built = tower(sim, rng); }
  else if (id === 'brantas') { sim = new Sim({ w: W, h: H, ground: riverGround() }); built = bridge(sim, rng); }
  else if (id === 'pantai') { sim = new Sim({ w: W, h: H, ground: rampGround() }); built = vehicle(sim, rng); }
  else { sim = new Sim({ w: W, h: H, ground: flatGround() }); built = warehouse(sim, rng); }
  const arena = ARENAS.find((a) => a.id === id);
  return { sim, arena, rng, ...built };
}

export function stability(sim) {
  const total = sim.links.length || 1;
  const live = sim.liveLinks().length;
  return Math.round((live / total) * 100);
}
