// Verlet point-mass physics for RUNTUH WORKS.
// Points + distance links (beam/plank/rope), springs, wheels, motors, balloons.
// Stress per link drives the heat colour (green -> yellow -> red) and breakage.
export const MATERIALS = {
  wood:  { name: 'Kayu',  color: '#b07a3e', dark: '#7a5222', breakStrain: 0.16, stiff: 0.85, width: 7 },
  steel: { name: 'Baja',  color: '#9fb4c8', dark: '#5d7488', breakStrain: 0.07, stiff: 0.95, width: 5 },
  rubber:{ name: 'Karet', color: '#3a3a44', dark: '#23232b', breakStrain: 0.55, stiff: 0.45, width: 5 },
};

export class Sim {
  constructor(opts) {
    this.w = opts.w; this.h = opts.h;
    this.gravity = opts.gravity ?? 1400;
    this.points = []; this.links = []; this.wheels = []; this.motors = []; this.balloons = [];
    this.wind = 0; this.windBase = opts.windBase ?? 0;
    this.quake = 0; this.quakeT = 0; this.time = 0;
    this.ground = opts.ground; // (x) => y of ground surface
    this.events = []; // {type:'break'|'snap', x, y, t}
    this.brokenCount = 0; this.maxStress = 0;
  }
  addPoint(x, y, o = {}) {
    const p = { x, y, px: x, py: y, fx: 0, fy: 0, m: o.m ?? 1, pinned: !!o.pinned, r: o.r ?? 4, label: o.label ?? '', kind: o.kind ?? 'joint' };
    p.inv = p.pinned ? 0 : 1 / p.m;
    this.points.push(p); return p;
  }
  addLink(a, b, o = {}) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const l = { a, b, rest: o.rest ?? Math.hypot(dx, dy), type: o.type ?? 'beam', mat: o.mat ?? 'wood', stress: 0, over: 0, broken: false, label: o.label ?? '', struct: o.struct ?? true };
    this.links.push(l); return l;
  }
  addRope(a, b, o = {}) { return this.addLink(a, b, { ...o, type: 'rope' }); }
  addSpring(a, b, o = {}) { return this.addLink(a, b, { ...o, type: 'spring', mat: 'rubber' }); }
  addWheel(x, y, r, o = {}) {
    const c = this.addPoint(x, y, { m: o.m ?? 2.5, r, kind: 'wheel', label: o.label ?? 'Roda' });
    const w = { c, r, angle: o.angle ?? 0, angVel: 0, drive: o.drive ?? 0 };
    this.wheels.push(w); return w;
  }
  addMotor(x, y, o = {}) {
    const p = this.addPoint(x, y, { pinned: true, kind: 'motor', label: o.label ?? 'Motor' });
    const m = { p, power: o.power ?? 6, wheel: o.wheel ?? null, phase: 0 };
    this.motors.push(m); return m;
  }
  addBalloon(x, y, o = {}) {
    const p = this.addPoint(x, y, { m: o.m ?? 0.4, r: 6, kind: 'balloon', label: o.label ?? 'Balon' });
    const b = { p, lift: o.lift ?? 950, sway: o.sway ?? 0 };
    this.balloons.push(b); return b;
  }
  setWind(v) { this.windBase = v; }
  setQuake(v) { this.quake = v; this.quakeT = 0; }
  centerOfMass() {
    let sx = 0, sy = 0, sm = 0;
    for (const p of this.points) { if (p.pinned) continue; sx += p.x * p.m; sy += p.y * p.m; sm += p.m; }
    if (sm === 0) return { x: this.w / 2, y: this.h / 2 };
    return { x: sx / sm, y: sy / sm };
  }
  liveLinks() { return this.links.filter((l) => !l.broken); }
  step(dt) {
    this.time += dt;
    // wind: base + slow gusts (deterministic: pure function of time)
    this.wind = this.windBase + 160 * Math.sin(this.time * 0.9) + 90 * Math.sin(this.time * 2.3 + 1.7);
    // quake: the GROUND displaces laterally and drags the base while the top
    // lags (a uniform force just translates a rigid truss, building no stress).
    const qEnv = this.quake > 0 ? Math.min(1, this.quakeT / 0.4) : 0;
    const qoff = this.quake * 34 * Math.sin(this.time * 11.0) * qEnv;
    const qd = qoff - (this.quakeOffPrev ?? 0);
    this.quakeOffPrev = qoff;
    if (this.quake > 0) this.quakeT += dt;
    // --- forces ---
    for (const p of this.points) { p.fx = 0; p.fy = 0; if (p.pinned) continue; p.fy += p.m * this.gravity; p.fx += this.wind * p.m * 0.35; }
    for (const b of this.balloons) { b.p.fy -= b.lift; b.p.fx += Math.sin(this.time * 1.3 + b.sway) * 60; }
    for (const l of this.links) {
      if (l.broken || l.type !== 'spring') continue;
      const dx = l.b.x - l.a.x, dy = l.b.y - l.a.y, d = Math.hypot(dx, dy) || 0.0001;
      const f = -2600 * (d - l.rest) / d;
      l.a.fx -= dx * f; l.a.fy -= dy * f; l.b.fx += dx * f; l.b.fy += dy * f;
    }
    for (const m of this.motors) {
      if (m.wheel) {
        m.wheel.angVel += m.power * dt * 2.2;
        // drive force: a motor only pushes its wheel while it touches ground
        // or a structure (w.grounded is set by last step's collision pass)
        if (m.wheel.grounded !== false) m.wheel.c.fx += m.power * 300;
      }
      m.phase += dt * m.power;
    }
    // --- integrate (Verlet, damping 0.999) ---
    const dt2 = dt * dt;
    for (const p of this.points) {
      if (p.pinned) { p.px = p.x; p.py = p.y; continue; }
      const vx = (p.x - p.px) * 0.999, vy = (p.y - p.py) * 0.999;
      p.px = p.x; p.py = p.y;
      p.x += vx + p.fx * p.inv * dt2;
      p.y += vy + p.fy * p.inv * dt2;
    }
    // --- constraints x4 ---
    for (let it = 0; it < 4; it++) {
      for (const l of this.links) {
        if (l.broken) continue;
        const dx = l.b.x - l.a.x, dy = l.b.y - l.a.y, d = Math.hypot(dx, dy) || 0.0001;
        if (l.type === 'rope' && d <= l.rest) continue; // slack rope
        const mat = MATERIALS[l.mat];
        const diff = (d - l.rest) / d * mat.stiff * (l.type === 'spring' ? 0.35 : 1);
        const wsum = l.a.inv + l.b.inv; if (wsum === 0) continue;
        const fa = l.a.inv / wsum, fb = l.b.inv / wsum;
        l.a.x += dx * diff * fa; l.a.y += dy * diff * fa;
        l.b.x -= dx * diff * fb; l.b.y -= dy * diff * fb;
      }
    }
    // --- stress + breakage ---
    this.maxStress = 0;
    for (const l of this.links) {
      if (l.broken) continue;
      const d = Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y);
      const strain = Math.abs(d - l.rest) / l.rest;
      // ropes stretch far before snapping; springs too; beams/planks use material
      const bs = l.type === 'rope' ? 0.9 : l.type === 'spring' ? 0.55 : MATERIALS[l.mat].breakStrain;
      l.stress = Math.min(1, strain / bs);
      if (l.stress > this.maxStress) this.maxStress = l.stress;
      if (strain > bs) { l.over++; if (l.over >= 2) { l.broken = true; this.brokenCount++; this.events.push({ type: 'break', x: (l.a.x + l.b.x) / 2, y: (l.a.y + l.b.y) / 2, t: this.time }); } }
      else l.over = 0;
    }
    // --- ground + walls (wheels skip the point friction: they roll).
    // During a quake the ground drags everything touching it sideways.
    for (const p of this.points) {
      if (p.pinned) continue;
      const gy = this.ground(p.x);
      if (p.y + p.r > gy) { p.y = gy - p.r; if (p.kind !== 'wheel') p.px = p.x - (p.x - p.px) * 0.55; if (this.quake > 0) p.x += qd; }
      if (p.x < p.r) { p.x = p.r; } if (p.x > this.w - p.r) { p.x = this.w - p.r; }
      if (p.y < p.r) { p.y = p.r; }
    }
    // --- wheels: roll on ground, and on structures (deck, ramps) ---
    for (const w of this.wheels) {
      const c = w.c, gy = this.ground(c.x);
      w.angle += w.angVel * dt;
      if (c.y + w.r >= gy - 0.5) {
        c.y = gy - w.r;
        const vx = c.x - c.px;
        w.angVel = w.angVel * 0.94 + (vx / w.r) * 0.35;
        c.px = c.x - vx * 0.985; // light rolling friction
        w.grounded = true;
      } else w.grounded = false;
      // rest on structural beams/planks (never the wheel's own chassis links)
      for (const l of this.links) {
        if (!l.struct || l.broken || l.type === 'rope' || l.type === 'spring') continue;
        if (l.a === c || l.b === c) continue;
        const dx = l.b.x - l.a.x, dy = l.b.y - l.a.y, len2 = dx * dx + dy * dy || 1;
        let t = ((c.x - l.a.x) * dx + (c.y - l.a.y) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        const qx = l.a.x + dx * t, qy = l.a.y + dy * t;
        const ddx = c.x - qx, ddy = c.y - qy, d = Math.hypot(ddx, ddy);
        const minD = w.r + 2;
        if (d < minD && d > 0.001) {
          const nx = ddx / d, ny = ddy / d;
          c.x += nx * (minD - d); c.y += ny * (minD - d);
          // the wheel's weight sags the structure a little (heat shows the load)
          l.a.y += (minD - d) * 0.05; l.b.y += (minD - d) * 0.05;
          w.grounded = true;
          const vx = c.x - c.px, vy = c.y - c.py, vn = vx * nx + vy * ny;
          if (vn < 0) { c.px += nx * vn * 0.5; c.py += ny * vn * 0.5; }
        }
      }
      w.angVel *= 0.985;
    }
  }
}
