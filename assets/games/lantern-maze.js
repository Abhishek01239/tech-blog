import { game, C, irnd, pick, shuffle, dot, rr, text, sparks } from './kit.js';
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
  slug: 'lantern-maze', title: 'Lantern Maze', w: W, h: H, help: 'Explore the dark, collect every crystal, then find the open gate. Arrow keys or WASD to walk, or swipe to run until you hit a wall.',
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
    rr(c, 0, 0, W, H, 0, '#06080e'); const [hx, hy] = pos(hero), tx = hx * S, ty = hy * S; cam = cam ? [cam[0] + (tx - cam[0]) * .16, cam[1] + (ty - cam[1]) * .16] : [tx, ty];
    c.save(); c.translate(W / 2 - cam[0], H / 2 - cam[1]); const x0 = Math.floor((cam[0] - W / 2) / S) - 1, y0 = Math.floor((cam[1] - H / 2) / S) - 1;
    for (let y = y0; y < y0 + 15; y++) for (let x = x0; x < x0 + 13; x++) { if (y < 0 || x < 0 || y >= mh || x >= mw) continue; const px = x * S - S / 2, py = y * S - S / 2; if (map[y][x]) { rr(c, px, py, S + .5, S + .5, 0, '#1c3f3b'); rr(c, px + 4, py + 4, S - 8, S - 14, 7, '#2f665c'); } else rr(c, px, py, S + .5, S + .5, 0, (x + y) % 2 ? '#12181d' : '#151c22'); }
    const ex = exit[0] * S, ey = exit[1] * S, ok = !gems.length; rr(c, ex - 19, ey - 22, 38, 44, 10, ok ? C.lime : '#4a4f63'); rr(c, ex - 12, ey - 14, 24, 36, 7, ok ? '#f4ffd6' : '#23283a'); if (!ok) dot(c, ex, ey + 2, 4, '#8b94aa');
    for (const [x, y] of gems) { const px = x * S, py = y * S + Math.sin(g.t * 3 + x) * 3; dot(c, px, py, 19, '#3fe0ff26'); c.fillStyle = C.cyan; c.beginPath(); c.moveTo(px, py - 14); c.lineTo(px + 10, py - 3); c.lineTo(px, py + 14); c.lineTo(px - 10, py - 3); c.fill(); c.fillStyle = '#d5f8ff'; c.beginPath(); c.moveTo(px, py - 14); c.lineTo(px + 3, py - 3); c.lineTo(px, py + 14); c.lineTo(px - 10, py - 3); c.fill(); }
    for (const w of wisps) { const [x, y] = pos(w); dot(c, x * S, y * S, 20, '#ff5d7326'); c.fillStyle = C.coral; c.beginPath(); c.moveTo(x * S + 3, y * S - 19); c.bezierCurveTo(x * S + 16, y * S - 4, x * S + 12, y * S + 13, x * S, y * S + 13); c.bezierCurveTo(x * S - 13, y * S + 13, x * S - 14, y * S - 4, x * S + 3, y * S - 19); c.fill(); dot(c, x * S, y * S + 5, 5, C.amber); }
    if (hero.safe <= 0 || Math.floor(g.t * 10) % 2) { c.strokeStyle = '#c9d2e6'; c.lineWidth = 3; c.beginPath(); c.arc(tx, ty - 11, 8, 3.14, 0); c.stroke(); rr(c, tx - 13, ty - 12, 26, 5, 2, '#c9d2e6'); rr(c, tx - 11, ty - 7, 22, 20, 5, C.amber); rr(c, tx - 13, ty + 12, 26, 5, 2, '#c9d2e6'); dot(c, tx - 4, ty + 2, 2.2, '#20160a'); dot(c, tx + 4, ty + 2, 2.2, '#20160a'); } fx.draw(c); c.restore();
    const sx = W / 2 + tx - cam[0], sy = H / 2 + ty - cam[1], r = left < 12 ? 150 + left * 6 : 225, f = c.createRadialGradient(sx, sy, r * .35, sx, sy, r); f.addColorStop(0, '#06080e00'); f.addColorStop(1, '#06080ef4'); c.fillStyle = f; c.fillRect(0, 0, W, H);
    if (!gems.length) { const a = Math.atan2(ey - ty, ex - tx), d = Math.hypot(ex - tx, ey - ty); if (d > 170) { c.save(); c.translate(sx + Math.cos(a) * 80, sy + Math.sin(a) * 80); c.rotate(a); c.fillStyle = C.lime; c.beginPath(); c.moveTo(13, 0); c.lineTo(-8, -10); c.lineTo(-8, 10); c.fill(); c.restore(); } }
    if (banner > 0) { c.globalAlpha = Math.min(1, banner); text(c, `Level ${level}`, W / 2, 130, 42); c.globalAlpha = 1; }
  },
});
