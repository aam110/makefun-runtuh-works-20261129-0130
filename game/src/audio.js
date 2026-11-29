// WebAudio oscillator sounds — all synthesized, no audio files, no network.
// Lazy: the context is created on the first user gesture; in headless shot
// mode there is no gesture, so every call is a safe no-op.
let ctx = null;
function ac() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') return null;
    return ctx;
  } catch { return null; }
}
function tone(freq, dur, type, vol, slideTo) {
  const c = ac(); if (!c) return;
  try {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), c.currentTime + dur);
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g); g.connect(c.destination);
    o.start(); o.stop(c.currentTime + dur);
  } catch { /* sound is decoration, never a failure */ }
}
export const sfx = {
  click() { tone(660, 0.06, 'square', 0.05); },
  place() { tone(220, 0.09, 'triangle', 0.12, 180); },
  snap() { tone(140, 0.22, 'sawtooth', 0.2, 50); tone(90, 0.3, 'square', 0.12, 40); },
  clank(stress) { tone(320 + stress * 500, 0.08, 'square', 0.05 + stress * 0.08); },
  rumble() { tone(55, 0.9, 'sawtooth', 0.16, 35); },
  win() { tone(523, 0.12, 'triangle', 0.12); setTimeout(() => tone(659, 0.12, 'triangle', 0.12), 120); setTimeout(() => tone(784, 0.25, 'triangle', 0.14), 240); },
  motor() { tone(90, 0.4, 'sawtooth', 0.05, 140); },
};
export function initAudio() { ac(); }
