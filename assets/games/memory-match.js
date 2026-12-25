import { game, C, shuffle, clamp, rr, text } from './kit.js';
const W = 480, H = 600, LEVELS = [[3, 4], [4, 4], [4, 5], [5, 6]];
const COL = ['#c2341f', '#1f6f5c', '#23507a', '#c47a12', '#6b3f7d', '#2b2d30', '#b0336b', '#3b7a2e', '#8a4b22', '#0f7f8c', '#a3231f', '#4a5a1f', '#94600d', '#4b4f9c', '#7a2f2a'];
let cards, cols, rows, level, moves, open, wait, streak, cur, size, ox, oy, note;

/** Fifteen simple original symbols, each drawn in a -1..1 box. */
const SYMBOL = [
  (c) => { for (let i = 0; i < 10; i++) { const r = i % 2 ? .42 : 1, a = i * .628 - 1.571; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } },
  (c) => { c.arc(0, 0, .85, 0, 7); c.moveTo(.45, 0); c.arc(0, 0, .45, 0, 7, true); },
  (c) => { c.moveTo(0, .9); c.bezierCurveTo(-1.6, -.2, -.7, -1.3, 0, -.45); c.bezierCurveTo(.7, -1.3, 1.6, -.2, 0, .9); },
  (c) => { c.moveTo(.2, -1); c.lineTo(-.7, .15); c.lineTo(-.05, .15); c.lineTo(-.2, 1); c.lineTo(.7, -.2); c.lineTo(.05, -.2); },
  (c) => { c.moveTo(0, -1); c.lineTo(.8, 0); c.lineTo(0, 1); c.lineTo(-.8, 0); },
  (c) => { c.arc(0, 0, .9, .6, 5.0); c.arc(.35, -.25, .68, 4.5, 1.15, true); },
  (c) => { c.moveTo(0, -.95); c.lineTo(.95, .75); c.lineTo(-.95, .75); },
  (c) => { c.rect(-.3, -.95, .6, 1.9); c.rect(-.95, -.3, 1.9, .6); },
  (c) => { for (let i = 0; i < 6; i++) c.lineTo(Math.cos(i * 1.047) * .92, Math.sin(i * 1.047) * .92); },
  (c) => { for (let i = 0; i < 5; i++) { const a = i * 1.257 - 1.571, x = Math.cos(a) * .52, y = Math.sin(a) * .52; c.moveTo(x + .42, y); c.arc(x, y, .42, 0, 7); } },
  (c) => { c.moveTo(0, -1); c.bezierCurveTo(1.1, .1, .8, .95, 0, .95); c.bezierCurveTo(-.8, .95, -1.1, .1, 0, -1); },
  (c) => { c.moveTo(-.9, .7); c.lineTo(-.9, -.6); c.lineTo(-.4, -.05); c.lineTo(0, -.85); c.lineTo(.4, -.05); c.lineTo(.9, -.6); c.lineTo(.9, .7); },
  (c) => { c.roundRect(-.85, -.85, .75, .75, .15); c.roundRect(.1, -.85, .75, .75, .15); c.roundRect(-.85, .1, .75, .75, .15); c.roundRect(.1, .1, .75, .75, .15); },
  (c) => { c.moveTo(0, -.95); c.lineTo(.85, -.05); c.lineTo(.32, -.05); c.lineTo(.32, .9); c.lineTo(-.32, .9); c.lineTo(-.32, -.05); c.lineTo(-.85, -.05); },
  (c) => { c.moveTo(-.95, -.8); c.lineTo(.95, -.8); c.lineTo(-.95, .8); c.lineTo(.95, .8); },
];
function deal(g) {
  [cols, rows] = LEVELS[Math.min(level, LEVELS.length - 1)]; const pairs = cols * rows / 2;
  cards = shuffle(Array.from({ length: pairs }, (_, i) => [i, i]).flat()).map((id) => ({ id, up: false, done: false, f: 0 }));
  moves = Math.round(pairs * 2.4) + 4 - Math.min(4, Math.max(0, level - 3)); open = []; wait = 0; streak = 0; cur = null; note = 1.6;
  size = Math.min((W - 24) / cols, (H - 24) / rows); ox = (W - size * cols) / 2; oy = (H - size * rows) / 2; g.hud('Level', level + 1); g.hud('Moves', moves);
}
function flip(g, i) {
  const k = cards[i]; if (!k || k.up || k.done || wait > 0) return;
  k.up = true; open.push(i); g.beep(420, .05, 'triangle', .06); if (open.length < 2) return;
  moves--; g.hud('Moves', moves); const [a, b] = open.map((n) => cards[n]);
  if (a.id === b.id) { a.done = b.done = true; open = []; streak++; g.add(50 * streak); g.beep(560, .18, 'triangle', .08, 900); if (cards.every((x) => x.done)) { g.add(moves * 20); level++; wait = -1; note = 0; g.later(.7, () => deal(g)); return; } } else { streak = 0; wait = .85; }
  if (moves <= 0) { wait = 99; g.later(.65, () => g.over('Out of moves', `You reached level ${level + 1}.`)); }
}
game({
  slug: 'memory-match', title: 'Memory Match', w: W, h: H, help: 'Turn over two cards at a time and find every pair before your moves run out. Click, tap, or use the arrows and Enter.',
  peek: () => ({ cards, open, wait, cols, rows, size, ox, oy, level, moves }),
  start(g) { level = 0; deal(g); },
  down(g, x, y) { cur = null; const cx = Math.floor((x - ox) / size), cy = Math.floor((y - oy) / size); if (cx >= 0 && cy >= 0 && cx < cols && cy < rows) flip(g, cy * cols + cx); },
  key(g, k, down) {
    if (!down) return; const d = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[k];
    if (d) cur = cur ? [clamp(cur[0] + d[0], 0, cols - 1), clamp(cur[1] + d[1], 0, rows - 1)] : [0, 0];
    if ((k === 'enter' || k === 'space') && cur) flip(g, cur[1] * cols + cur[0]);
  },
  step(g, dt) {
    note -= dt; if (wait > 0 && wait < 50 && (wait -= dt) <= 0) { wait = 0; open.forEach((i) => { cards[i].up = false; }); open = []; }
    for (const k of cards) k.f = clamp(k.f + (k.up ? 1 : -1) * dt * 6, 0, 1);
  },
  draw(g, c) {
    rr(c, 0, 0, W, H, 0, '#10231d');
    cards.forEach((k, i) => {
      const x = ox + (i % cols + .5) * size, y = oy + (Math.floor(i / cols) + .5) * size, s = size - 10, turn = Math.abs(1 - k.f * 2);
      c.save(); c.translate(x, y); c.scale(Math.max(.03, turn), 1);
      if (k.f > .5) { c.globalAlpha = k.done ? .5 : 1; rr(c, -s / 2, -s / 2, s, s, 14, '#f2efe9'); c.scale(s * .3, s * .3); c.beginPath(); SYMBOL[k.id](c); c.closePath(); c.fillStyle = COL[k.id]; c.fill('evenodd'); } else {
        rr(c, -s / 2, -s / 2, s, s, 14, '#a8372a'); rr(c, -s / 2 + 6, -s / 2 + 6, s - 12, s - 12, 9, '#00000026'); c.strokeStyle = '#f0c9a8'; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-s * .12, s * .15); c.lineTo(-s * .12, -s * .15); c.lineTo(s * .12, s * .15); c.lineTo(s * .12, -s * .15); c.stroke();
      }
      c.restore();
      if (cur && cur[1] * cols + cur[0] === i) { c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.roundRect(x - s / 2 - 2, y - s / 2 - 2, s + 4, s + 4, 15); c.stroke(); }
    });
    if (note > 0 && level > 0) { c.globalAlpha = Math.min(1, note); rr(c, W / 2 - 100, H / 2 - 34, 200, 68, 18, '#0a0c12'); text(c, `Level ${level + 1}`, W / 2, H / 2, 32); c.globalAlpha = 1; }
  },
});
