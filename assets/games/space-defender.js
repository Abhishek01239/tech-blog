import { game, C, rnd, irnd, clamp, dot, rr, text, sparks } from './kit.js';
const W = 480, H = 640;
let ship, shots, foes, bolts, drops, stars, fx, wave, toSpawn, gap, cool, banner, power, shake, combo;

function nextWave(g) { wave++; toSpawn = 6 + wave * 2; gap = 1.2; banner = 1.8; g.hud('Wave', wave); }
function spawn() {
  const r = Math.random(), type = wave >= 3 && r < .18 ? 'tank' : wave >= 2 && r < .5 ? 'weaver' : 'drone';
  const base = { drone: { hp: 1, r: 17, v: 80, pts: 10 }, weaver: { hp: 1, r: 15, v: 100, pts: 20 }, tank: { hp: 5, r: 26, v: 42, pts: 60 } }[type];
  const x = rnd(50, W - 50); foes.push({ type, ...base, x, x0: x, y: -30, v: base.v + wave * 6, a: rnd(0, 6), fire: rnd(1, 3), hit: 0 });
}
function hurt(g) {
  if (ship.safe > 0) return; ship.lives--; ship.safe = 2; shake = .4; combo = 0; power = 0; g.hud('Lives', ship.lives); fx.burst(ship.x, ship.y, C.cyan, 30, 260); g.beep(200, .35, 'sawtooth', .06, 60);
  if (ship.lives <= 0) g.over('Ship destroyed', `You held the line until wave ${wave}.`);
}
game({
  slug: 'space-defender', title: 'Space Defender', w: W, h: H, help: 'Move with the arrow keys or WASD and hold Space to fire. On a touchscreen, drag to fly: the ship fires on its own.',
  peek: () => ({ ship, foes, bolts, wave }),
  start(g) { ship = { x: W / 2, y: H - 80, lives: 3, safe: 1.5, auto: false }; shots = []; foes = []; bolts = []; drops = []; fx = sparks(); wave = 0; cool = 0; power = 0; shake = 0; combo = 0; stars = Array.from({ length: 70 }, () => ({ x: rnd(0, W), y: rnd(0, H), z: rnd(.3, 1) })); g.hud('Lives', 3); nextWave(g); },
  down(g, x, y) { ship.auto = true; ship.grab = [x - ship.x, y - ship.y]; },
  move(g, x, y, held) { if (held && ship.grab) { ship.x = clamp(x - ship.grab[0], 22, W - 22); ship.y = clamp(y - ship.grab[1], H * .35, H - 30); } },
  up() { ship.auto = false; ship.grab = null; },
  step(g, dt) {
    const k = g.keys, v = 330 * dt;
    ship.x = clamp(ship.x + (k.has('right') - k.has('left')) * v, 22, W - 22); ship.y = clamp(ship.y + (k.has('down') - k.has('up')) * v, H * .35, H - 30);
    ship.safe -= dt; cool -= dt; power -= dt; banner -= dt; shake -= dt; fx.step(dt);
    for (const s of stars) { s.y += (40 + wave * 5) * s.z * dt * 2; if (s.y > H) { s.y = 0; s.x = rnd(0, W); } }
    if ((k.has('space') || ship.auto) && cool <= 0) { cool = .19; for (const a of power > 0 ? [-.16, 0, .16] : [0]) shots.push({ x: ship.x, y: ship.y - 22, vx: a * 620, vy: -620 }); g.beep(880, .05, 'square', .015, 440); }
    if (toSpawn > 0) { gap -= dt; if (gap <= 0) { spawn(); toSpawn--; gap = Math.max(.28, 1 - wave * .07); } } else if (!foes.length) { g.add(50 * wave); g.beep(440, .3, 'triangle', .06, 880); nextWave(g); }
    for (const s of shots) { s.x += s.vx * dt; s.y += s.vy * dt; }
    for (const f of foes) {
      f.y += f.v * dt; f.a += dt * 3; f.hit -= dt; if (f.type === 'weaver') f.x = clamp(f.x0 + Math.sin(f.a) * 70, 20, W - 20);
      if (f.type !== 'drone' && (f.fire -= dt) <= 0 && f.y < H * .6) { f.fire = rnd(1.6, 3.2); const d = Math.atan2(ship.y - f.y, ship.x - f.x); bolts.push({ x: f.x, y: f.y, vx: Math.cos(d) * 190, vy: Math.sin(d) * 190 }); }
      for (const s of shots) if (!s.dead && Math.hypot(s.x - f.x, s.y - f.y) < f.r + 6) {
        s.dead = true; f.hp--; f.hit = .08;
        if (f.hp <= 0 && !f.dead) { f.dead = true; combo++; g.add(f.pts * (1 + Math.min(4, Math.floor(combo / 10)))); fx.burst(f.x, f.y, f.type === 'tank' ? C.violet : C.coral, f.type === 'tank' ? 30 : 14, 220); g.beep(260, .12, 'square', .04, 80); if (Math.random() < (f.type === 'tank' ? .5 : .07)) drops.push({ x: f.x, y: f.y, kind: Math.random() < .25 && ship.lives < 3 ? 'life' : 'power' }); }
      }
      if (!f.dead && Math.hypot(ship.x - f.x, ship.y - f.y) < f.r + 14) { f.dead = true; fx.burst(f.x, f.y, C.coral, 16); hurt(g); }
      if (!f.dead && f.y > H + 30) { f.dead = true; combo = 0; hurt(g); }
    }
    for (const b of bolts) { b.x += b.vx * dt; b.y += b.vy * dt; if (Math.hypot(ship.x - b.x, ship.y - b.y) < 16) { b.dead = true; hurt(g); } }
    for (const d of drops) { d.y += 110 * dt; if (Math.hypot(ship.x - d.x, ship.y - d.y) < 34) { d.dead = true; if (d.kind === 'life') { ship.lives++; g.hud('Lives', ship.lives); } else power = 8; g.beep(600, .2, 'triangle', .07, 1200); } }
    const live = (o) => !o.dead && o.y > -60 && o.y < H + 60 && o.x > -40 && o.x < W + 40;
    shots = shots.filter(live); foes = foes.filter((f) => !f.dead); bolts = bolts.filter(live); drops = drops.filter(live);
  },
  draw(g, c) {
    rr(c, 0, 0, W, H, 0, '#0a0d18'); if (shake > 0) c.translate(irnd(-5, 5), irnd(-5, 5));
    for (const s of stars) { c.globalAlpha = s.z * .8; c.fillStyle = '#b9c8ff'; c.fillRect(s.x, s.y, 2 * s.z, 5 * s.z); } c.globalAlpha = 1;
    for (const s of shots) rr(c, s.x - 2.5, s.y - 9, 5, 18, 3, C.lime);
    for (const b of bolts) { dot(c, b.x, b.y, 9, 'rgba(255,185,56,.25)'); dot(c, b.x, b.y, 5, C.amber); }
    for (const d of drops) { dot(c, d.x, d.y, 15, d.kind === 'life' ? C.green : C.cyan); text(c, d.kind === 'life' ? '+1' : '×3', d.x, d.y + 1, 13, '#08101a'); }
    for (const f of foes) {
      c.save(); c.translate(f.x, f.y); const col = f.hit > 0 ? '#fff' : { drone: C.coral, weaver: C.amber, tank: C.violet }[f.type]; c.fillStyle = col; c.beginPath();
      if (f.type === 'drone') { c.moveTo(0, 18); c.lineTo(17, -8); c.lineTo(7, -13); c.lineTo(0, -5); c.lineTo(-7, -13); c.lineTo(-17, -8); }
      else if (f.type === 'weaver') { c.rotate(f.a); for (let i = 0; i < 8; i++) { const r = i % 2 ? 7 : 17, a = i * .785; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } }
      else for (let i = 0; i < 6; i++) c.lineTo(Math.cos(i * 1.047) * 27, Math.sin(i * 1.047) * 27);
      c.closePath(); c.fill(); dot(c, 0, 0, f.type === 'tank' ? 10 : 4.5, '#0a0d18'); if (f.type === 'tank') dot(c, 0, 0, 5, C.coral); c.restore();
    }
    if (ship.lives > 0 && (ship.safe <= 0 || Math.floor(g.t * 12) % 2)) {
      const { x, y } = ship; c.fillStyle = C.amber; c.beginPath(); c.moveTo(x - 6, y + 14); c.lineTo(x, y + 26 + Math.sin(g.t * 40) * 5); c.lineTo(x + 6, y + 14); c.fill();
      c.fillStyle = C.cyan; c.beginPath(); c.moveTo(x, y - 24); c.lineTo(x + 9, y + 2); c.lineTo(x + 23, y + 15); c.lineTo(x, y + 11); c.lineTo(x - 23, y + 15); c.lineTo(x - 9, y + 2); c.closePath(); c.fill(); dot(c, x, y - 3, 4, '#0a0d18');
    }
    fx.draw(c); if (banner > 0) { c.globalAlpha = Math.min(1, banner); text(c, `Wave ${wave}`, W / 2, H * .38, 44); c.globalAlpha = 1; }
    if (power > 0) rr(c, 16, H - 14, (W - 32) * power / 8, 5, 3, C.cyan);
  },
});
