import { game, C, irnd, pick, shuffle, dot, oval, rr, text, face, sparks } from './kit.js';
const W = 480, H = 600, S = 52;
const D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
let map, mw, mh, hero, gems, total, exit, wisps, left, level, dir, touch, fx, cam, banner;

const wall = (x, y) => map[y]?.[x] !== 0;
function build(g) {
  mw = Math.min(25, 9 + level * 2); mh = Math.min(25, 11 + level * 2); map = Array.from({ length: mh }, () => Array(mw).fill(1));
  const stack = [[1, 1]]; map[1][1] = 0;
  while (stack.length) { const [x, y] = stack.at(-1), n = shuffle(Object.values(D).filter(([a, b]) => map[y + b * 2]?.[x + a * 2] === 1 && x + a * 2 > 0 && y + b * 2 > 0 && x + a * 2 < mw - 1 && y + b * 2 < mh - 1)); if (!n.length) { stack.pop(); continue; } const [a, b] = n[0]; map[y + b][x + a] = 0; map[y + b * 2][x + a * 2] = 0; stack.push([x + a * 2, y + b * 2]); }
  // Open a few extra gaps so there are loops to escape through.
  for (let i = 0; i < mw * mh / 22; i++) { const x = irnd(1, mw - 2), y = irnd(1, mh - 2); if (wall(x, y) && ((!wall(x - 1, y) && !wall(x + 1, y) && wall(x, y - 1) && wall(x, y + 1)) || (!wall(x, y - 1) && !wall(x, y + 1) && wall(x - 1, y) && wall(x + 1, y)))) map[y][x] = 0; }
  hero = { x: 1, y: 1, fx: 1, fy: 1, k: 1, safe: 1 }; exit = [mw - 2, mh - 2]; dir = null; total = 3 + level;
  const open = shuffle([].concat(...map.map((r, y) => r.flatMap((v, x) => (!v && x + y > 5 && (x !== exit[0] || y !== exit[1]) ? [[x, y]] : []))))); gems = open.splice(0, total);
  wisps = open.filter(([x, y]) => x + y > 9).slice(0, Math.min(6, level)).map(([x, y]) => ({ x, y, fx: x, fy: y, k: 1, d: pick(Object.values(D)) }));
  left = Math.min(99, 40 + level * 9); banner = 1.8; cam = null; g.hud('Level', level); g.hud('Crystals', `0 / ${total}`);
}
const pos = (o) => [o.fx + (o.x - o.fx) * o.k, o.fy + (o.y - o.fy) * o.k];
function go(o, d) { if (!d || wall(o.x + d[0], o.y + d[1])) return false; o.fx = o.x; o.fy = o.y; o.x += d[0]; o.y += d[1]; o.k = 0; return true; }
game({
  slug: 'lantern-maze', title: 'Lantern Maze', bg: '#1c0a5e', w: W, h: H, help: 'Explore the dark, collect every crystal, then find the open gate. Arrow keys or WASD to walk, or swipe to run until you hit a wall.',
  peek: () => ({ map, hero, gems, exit, level }),
  start(g) { level = 1; fx = sparks(); touch = null; build(g); },
  key(g, k, down) { if (D[k] && down) dir = null; },
  down(g, x, y) { touch = [x, y]; },
  move(g, x, y, held) { if (!held || !touch) return; const dx = x - touch[0], dy = y - touch[1]; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? D.right : D.left) : (dy > 0 ? D.down : D.up); touch = [x, y]; },
  up() { touch = null; },
  step(g, dt) {
    fx.step(dt); banner -= dt; hero.safe -= dt; left -= dt; g.hud('Time', Math.ceil(Math.max(0, left)));
    if (left <= 0) { g.beep(220, .5, 'sawtooth', .05, 60); return g.over('Out of light', `Your lantern went out on level ${level}.`); }
    hero.k = Math.min(1, hero.k + dt * 7.5);
    if (hero.k === 1) {
      const i = gems.findIndex(([x, y]) => x === hero.x && y === hero.y);
      if (i >= 0) { gems.splice(i, 1); g.add(25); left += 3; g.hud('Crystals', `${total - gems.length} / ${total}`); g.beep(660, .16, 'triangle', .08, 1100); fx.burst(hero.x * S, hero.y * S, C.cyan, 16); if (!gems.length) g.beep(440, .5, 'triangle', .08, 1320); }
      if (!gems.length && hero.x === exit[0] && hero.y === exit[1]) { g.add(100 + Math.ceil(left) * 2); level++; return build(g); }
      const held = Object.keys(D).filter((k) => g.keys.has(k)); const moved = held.reverse().some((k) => go(hero, D[k])); if (!moved && dir && !go(hero, dir)) dir = null;
    }
    const [hx, hy] = pos(hero);
    for (const w of wisps) {
      w.k = Math.min(1, w.k + dt * (2.2 + level * .15)); if (w.k === 1) { const o = Object.values(D).filter(([a, b]) => !wall(w.x + a, w.y + b)), f = o.filter(([a, b]) => a !== -w.d[0] || b !== -w.d[1]); w.d = pick(f.length ? f : o); go(w, w.d); }
      const [x, y] = pos(w); if (hero.safe <= 0 && Math.hypot(x - hx, y - hy) < .6) { left -= 8; hero.safe = 2; g.beep(200, .3, 'sawtooth', .06, 80); fx.burst(hx * S, hy * S, C.coral, 20); }
    }
  },
  draw(g, c) {
    rr(c, 0, 0, W, H, 0, '#1c0a5e'); const [hx, hy] = pos(hero), tx = hx * S, ty = hy * S; cam = cam ? [cam[0] + (tx - cam[0]) * .16, cam[1] + (ty - cam[1]) * .16] : [tx, ty];
    c.save(); c.translate(W / 2 - cam[0], H / 2 - cam[1]); const x0 = Math.floor((cam[0] - W / 2) / S) - 1, y0 = Math.floor((cam[1] - H / 2) / S) - 1;
    for (let y = y0; y < y0 + 15; y++) for (let x = x0; x < x0 + 13; x++) { if (y < 0 || x < 0 || y >= mh || x >= mw) continue; const px = x * S - S / 2, py = y * S - S / 2; rr(c, px, py, S + .5, S + .5, 0, (x + y) % 2 ? '#4a25b4' : '#5129c0'); if (map[y][x]) { rr(c, px + 1, py + 1, S - 2, S - 2, 12, '#6a3fe0'); rr(c, px + 1, py + 1, S - 2, S - 10, 12, '#9468ff'); rr(c, px + 10, py + 7, S - 20, 6, 3, '#b398ff'); } }
    const ex = exit[0] * S, ey = exit[1] * S, ok = !gems.length; rr(c, ex - 21, ey - 24, 42, 48, 14, ok ? '#fff' : '#a68bff'); rr(c, ex - 15, ey - 17, 30, 41, 10, ok ? C.green : '#3a1a94'); ok ? face(c, ex, ey - 2, 14, { mood: 'open' }) : rr(c, ex - 5, ey - 2, 10, 12, 3, C.amber);
    for (const [x, y] of gems) { const px = x * S, py = y * S + Math.sin(g.t * 3 + x) * 3; c.lineJoin = 'round'; c.lineWidth = 6; c.strokeStyle = '#fff'; c.fillStyle = '#35e6ff'; c.beginPath(); c.moveTo(px, py - 14); c.lineTo(px + 11, py); c.lineTo(px, py + 14); c.lineTo(px - 11, py); c.closePath(); c.stroke(); c.fill(); c.fillStyle = '#b9f7ff'; c.beginPath(); c.moveTo(px, py - 14); c.lineTo(px + 3, py); c.lineTo(px, py + 14); c.lineTo(px - 11, py); c.fill(); }
    for (const w of wisps) { const [x, y] = pos(w), flame = (k) => { c.beginPath(); c.moveTo(x * S + 3, y * S - 22 * k); c.bezierCurveTo(x * S + 19 * k, y * S - 4, x * S + 15 * k, y * S + 16 * k, x * S, y * S + 16 * k); c.bezierCurveTo(x * S - 16 * k, y * S + 16 * k, x * S - 17 * k, y * S - 4, x * S + 3, y * S - 22 * k); c.fill(); }; c.fillStyle = C.coral; flame(1 + Math.sin(g.t * 9 + x) * .05); c.fillStyle = C.orange; flame(.72); face(c, x * S, y * S + 1, 14, { lx: w.d[0], ly: w.d[1], mood: 'grit', brow: true }); }
    if (hero.safe <= 0 || Math.floor(g.t * 10) % 2) { dot(c, tx, ty, 30, '#ffe27a40'); const step = Math.sin(hero.k * 3.14) * 3; c.strokeStyle = C.orange; c.lineWidth = 4; c.beginPath(); c.arc(tx, ty - 21, 6, 0, 7); c.stroke(); oval(c, tx - 7, ty + 20 - step, 6, 4, C.coral); oval(c, tx + 7, ty + 17 + step, 6, 4, C.coral); dot(c, tx, ty, 16, '#ffe27a'); c.fillStyle = C.orange; c.beginPath(); c.moveTo(tx - 16, ty - 9); c.lineTo(tx - 7, ty - 18); c.lineTo(tx + 7, ty - 18); c.lineTo(tx + 16, ty - 9); c.fill(); rr(c, tx - 15, ty + 11, 30, 7, 3, C.orange); const d = dir || [hero.x - hero.fx, hero.y - hero.fy]; face(c, tx, ty - 1, 15, { lx: d[0], ly: d[1], mood: left < 12 ? 'grit' : 'smile' }); } fx.draw(c); c.restore();
    const sx = W / 2 + tx - cam[0], sy = H / 2 + ty - cam[1], r = left < 12 ? 150 + left * 6 : 225, f = c.createRadialGradient(sx, sy, r * .45, sx, sy, r); f.addColorStop(0, '#1c0a5e00'); f.addColorStop(1, '#1c0a5ef2'); c.fillStyle = f; c.fillRect(0, 0, W, H);
    if (!gems.length) { const a = Math.atan2(ey - ty, ex - tx), d = Math.hypot(ex - tx, ey - ty); if (d > 170) { c.save(); c.translate(sx + Math.cos(a) * 80, sy + Math.sin(a) * 80); c.rotate(a); c.fillStyle = C.amber; c.beginPath(); c.moveTo(16, 0); c.lineTo(-9, -12); c.lineTo(-9, 12); c.fill(); c.restore(); } }
    if (banner > 0) { c.globalAlpha = Math.min(1, banner); text(c, `Level ${level}`, W / 2, 130, 54, '#fff', C.ink); c.globalAlpha = 1; }
  },
});
