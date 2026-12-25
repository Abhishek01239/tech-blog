import { game, C, rnd, irnd, clamp, dot, oval, rr, text, face, sparks } from './kit.js';
const W = 480, H = 640;
let ship, shots, foes, bolts, drops, stars, fx, wave, toSpawn, gap, cool, banner, power, shake, combo;

function nextWave(g) { wave++; toSpawn = 6 + wave * 2; gap = 1.2; banner = 1.8; g.hud('Wave', wave); }
function spawn() {
  const r = Math.random(), type = wave >= 3 && r < .18 ? 'tank' : wave >= 2 && r < .5 ? 'weaver' : 'drone';
  const base = { drone: { hp: 1, r: 17, v: 80, pts: 10 }, weaver: { hp: 1, r: 15, v: 100, pts: 20 }, tank: { hp: 5, r: 26, v: 42, pts: 60 } }[type];
  const x = rnd(50, W - 50); foes.push({ type, ...base, x, x0: x, y: -30, v: base.v + wave * 6, a: rnd(0, 6), fire: rnd(1, 3), hit: 0 });
}
function hurt(g) {
  if (ship.safe > 0) return; ship.lives--; ship.safe = 2; shake = .4; combo = 0; power = 0; g.hud('Lives', ship.lives); fx.burst(ship.x, ship.y, C.orange, 30, 260); g.beep(200, .35, 'sawtooth', .06, 60);
  if (ship.lives <= 0) g.over('Ship destroyed', `You held the line until wave ${wave}.`);
}
game({
  slug: 'space-defender', title: 'Space Defender', bg: '#3527c9', w: W, h: H, help: 'Move with the arrow keys or WASD and hold Space to fire. On a touchscreen, drag to fly: the ship fires on its own.',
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
        if (f.hp <= 0 && !f.dead) { f.dead = true; combo++; g.add(f.pts * (1 + Math.min(4, Math.floor(combo / 10)))); fx.burst(f.x, f.y, f.type === 'tank' ? C.pink : C.amber, f.type === 'tank' ? 30 : 14, 220); g.beep(260, .12, 'square', .04, 80); if (Math.random() < (f.type === 'tank' ? .5 : .07)) drops.push({ x: f.x, y: f.y, kind: Math.random() < .25 && ship.lives < 3 ? 'life' : 'power' }); }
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
    rr(c, 0, 0, W, H, 0, '#3527c9'); dot(c, 366, 104, 84, '#ff7ad1'); dot(c, 346, 84, 52, '#ff93dc'); if (shake > 0) c.translate(irnd(-5, 5), irnd(-5, 5));
    for (const s of stars) dot(c, s.x, s.y, 2.2 * s.z, '#fff');
    for (const s of shots) rr(c, s.x - 3.5, s.y - 10, 7, 20, 4, C.amber);
    for (const b of bolts) { dot(c, b.x, b.y, 8, '#fff'); dot(c, b.x, b.y, 5.5, C.pink); }
    for (const d of drops) { dot(c, d.x, d.y, 18, '#fff'); dot(c, d.x, d.y, 15, d.kind === 'life' ? C.green : C.cyan); text(c, d.kind === 'life' ? '+1' : '×3', d.x, d.y + 1, 15, C.ink); }
    for (const f of foes) { // one-eyed aliens: green drones, orange weavers, big pink tanks
      const col = f.hit > 0 ? '#fff' : { drone: '#59e04b', weaver: C.orange, tank: C.pink }[f.type], r = f.r * 1.12, dx = ship.x - f.x, dy = ship.y - f.y, d = Math.hypot(dx, dy) || 1;
      c.save(); c.translate(f.x, f.y); if (f.type === 'weaver') c.rotate(Math.sin(f.a) * .4); c.strokeStyle = col; c.lineWidth = r * .16; c.lineCap = 'round';
      for (const k of [-1, 1]) { c.beginPath(); c.moveTo(k * r * .4, -r * .6); c.lineTo(k * r * .7, -r * 1.2); c.stroke(); dot(c, k * r * .7, -r * 1.22, r * .18, col); dot(c, k * r * .6, r * .8, r * .28, col); }
      oval(c, 0, 0, r, r * .88, col); oval(c, 0, -r * .1, r * .46, r * .5, '#fff'); dot(c, dx / d * r * .16, -r * .1 + dy / d * r * .18, r * .24, C.ink); rr(c, -r * .28, r * .48, r * .56, r * .16, r * .05, C.ink); c.restore();
    }
    if (ship.lives > 0 && (ship.safe <= 0 || Math.floor(g.t * 12) % 2)) {
      c.save(); c.translate(ship.x, ship.y); const j = Math.sin(g.t * 40) * 4; oval(c, 0, 25, 9, 14 + j, C.orange); oval(c, 0, 23, 5, 9 + j, '#ffe14d');
      c.fillStyle = C.coral; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(k * 10, 0); c.quadraticCurveTo(k * 26, 6, k * 25, 23); c.lineTo(k * 9, 16); c.fill(); }
      const hull = () => { c.beginPath(); c.moveTo(0, -32); c.bezierCurveTo(20, -14, 18, 10, 10, 20); c.lineTo(-10, 20); c.bezierCurveTo(-18, 10, -20, -14, 0, -32); }; hull(); c.fillStyle = '#fff'; c.fill(); c.save(); hull(); c.clip(); c.fillStyle = C.coral; c.fillRect(-20, -34, 40, 18); c.restore(); face(c, 0, -3, 15, { ly: -1, mood: 'open', brow: true }); c.restore();
    }
    fx.draw(c); if (banner > 0) { c.globalAlpha = Math.min(1, banner); text(c, `Wave ${wave}`, W / 2, H * .38, 56, '#fff', C.ink); c.globalAlpha = 1; }
    if (power > 0) rr(c, 16, H - 16, (W - 32) * power / 8, 8, 4, C.amber);
  },
});
