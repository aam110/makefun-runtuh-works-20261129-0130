# RUNTUH WORKS — 12 Parts · 5 Tools · 4 Arenas

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/aam110/makefun-runtuh-works-20261129-0130/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/aam110/makefun-runtuh-works-20261129-0130/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

Bounty: https://make.fun/bounty/best-physics-sandbox-game-20261129-0300

A 2D physics sandbox game: build structures from counted parts, then shake them
with wind and earthquakes and watch them hold — or collapse. Every beam shows
its stress as heat (green → yellow → red), velocity vectors and the centre of
mass are always visible, and every collapse is a system you can read.

## How to play

- **Build:** pick a tool from the left toolbar (Beam ×12, Plank ×8, Rope ×6,
  Spring ×3, Wheel ×4, Anchor ×4, Motor ×2, Balloon ×2), click empty space to
  drop a joint, drag joint-to-joint to connect them. Pick a material first:
  Kayu (wood), Baja (steel) or Karet (rubber). Motors attach to wheels; balloons
  lift what they are tied to.
- **Test:** press play, crank the wind, or hit GEMPA! to shake the world. Links
  over their breaking strain snap — heat colour tells you which joint is next.
- **Keys:** 1–9 tools · Space play/pause · G earthquake · R reset.

## The campaign — 4 named arenas

1. **Menara Merapi** — build a tower that survives an 8.2 SR quake.
2. **Jembatan Kali Brantas** — span the river; get the truck across while the
   deck sags under load.
3. **Landasan Pantai** — motor buggy + balloon vs the ramp jump over the sea gap.
4. **Gudang Runtuh** — free-build, then swing the 25-tonne wrecking ball.

Each arena ends on a results screen with a stability score, a medal and a
STRUKTUR rating. Sound is synthesized WebAudio oscillators (clanks, snaps,
rumble) — no audio files. All art is procedural Canvas 2D; the game runs fully
offline, zero network.

## Tech

- Canvas 2D + Verlet point-mass physics (distance links, ropes, springs,
  wheels, motors, balloons), fixed 1/60 s steps, seeded RNG for deterministic
  staging (`?shot=0..3&seed=1` renders the four screenshots).
- Wheels rest on structures, not just terrain: a truck can drive across a
  player-built bridge deck, and the deck sags under its weight — load lines
  and heat colour show where it hurts before it snaps.
- Quakes displace the ground itself: the base is dragged sideways while the
  top lags, so a tall tower bends and sheds joints instead of sliding as one
  rigid block. That is why the Merapi tower can actually fall.
- `game/index.html` + `game/style.css` + `game/src/*.js` (ES modules, no
  libraries). `main.ts` hands the game in per harness program/v1.
