import { game, C, pick, rr, text, face, sparks } from './kit.js';
const N = 8, S = 56, X = 16, Y = 16, TY = 484, W = 480, H = 640;
const SHAPES = [
  ['1'], ['11'], ['1', '1'], ['111'], ['1', '1', '1'], ['1111'], ['1', '1', '1', '1'], ['11', '11'], ['111', '111'], ['11', '11', '11'], ['111', '111', '111'],
  ['10', '11'], ['01', '11'], ['11', '10'], ['11', '01'], ['100', '111'], ['001', '111'], ['11', '10', '10'], ['11', '01', '01'], ['111', '010'], ['010', '111'], ['110', '011'], ['011', '110'], ['100', '100', '111'], ['111', '001', '001'],
].map((r) => r.map((l) => [...l].map(Number)));
const COLORS = [C.orange, C.cyan, C.coral, C.amber, C.violet, C.green];
let grid, tray, drag, cur, combo, fx, flash;

const cells = (p) => p.s.flatMap((row, y) => row.flatMap((v, x) => (v ? [[x, y]] : [])));
const fits = (p, gx, gy) => cells(p).every(([x, y]) => grid[gy + y]?.[gx + x] === null);
const anyFit = (p) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (fits(p, x, y)) return true; return false; };
const deal = () => { let t, tries = 0; do t = [0, 1, 2].map(() => ({ s: pick(SHAPES), c: pick(COLORS) })); while (!t.some(anyFit) && ++tries < 60); return t; };
function block(c, x, y, s, col) { rr(c, x + 1.5, y + 1.5, s - 3, s - 3, s * .22, col); rr(c, x + s * .08, y + s * .8, s * .84, s * .13, s * .07, 'rgba(28,18,64,.16)'); rr(c, x + s * .16, y + s * .1, s * .68, s * .13, s * .07, 'rgba(255,255,255,.45)'); }
function place(g, i, gx, gy) {
  const p = tray[i]; if (!p || !fits(p, gx, gy)) { g.beep(150, .1, 'sine', .05); return false; }
  cells(p).forEach(([x, y]) => { grid[gy + y][gx + x] = p.c; }); g.add(cells(p).length); tray[i] = null; g.beep(300, .06, 'triangle', .08);
  const rows = [], cols = []; for (let k = 0; k < N; k++) { if (grid[k].every(Boolean)) rows.push(k); if (grid.every((r) => r[k])) cols.push(k); }
  const lines = rows.length + cols.length;
  if (lines) {
    combo++; const pts = lines * lines * 10 * combo; g.add(pts); g.beep(520, .2, 'triangle', .08, 520 + 200 * lines); flash = { t: 1, s: `+${pts}${combo > 1 ? `  combo ${combo}` : ''}` };
    const wipe = (x, y) => { if (grid[y][x]) fx.burst(X + (x + .5) * S, Y + (y + .5) * S, grid[y][x], 6, 190); };
    rows.forEach((y) => { for (let x = 0; x < N; x++) wipe(x, y); }); cols.forEach((x) => { for (let y = 0; y < N; y++) wipe(x, y); });
    rows.forEach((y) => grid[y].fill(null)); cols.forEach((x) => grid.forEach((r) => { r[x] = null; }));
  } else combo = 0;
  g.hud('Combo', combo);
  if (tray.every((t) => !t)) tray = deal();
  if (!tray.some((t) => t && anyFit(t))) g.over('No room left', 'None of the remaining pieces fit on the board.');
  return true;
}
const slotX = (i) => 80 + i * 160;
const target = () => { const p = tray[drag.i]; return [Math.round((drag.x - p.s[0].length * S / 2 - X) / S), Math.round((drag.y - p.s.length * S - 30 - Y) / S)]; };
const nextSlot = () => { const i = tray.findIndex(Boolean); cur = i < 0 ? null : { ...cur, i }; };

game({
  slug: 'block-puzzle', title: 'Block Puzzle', bg: '#ff5fa2', ray: '#ff78b2', w: W, h: H, help: 'Drag pieces onto the grid. Fill a row or column to clear it. Keyboard: 1, 2, 3 choose, arrows move, Enter places.',
  peek: () => ({ grid, tray }),
  start() { grid = Array.from({ length: N }, () => Array(N).fill(null)); tray = deal(); drag = null; cur = null; combo = 0; fx = sparks(); flash = null; },
  down(g, x, y) { cur = null; if (y > TY - 20) { const i = Math.min(2, Math.floor(x / 160)); if (tray[i]) drag = { i, x, y }; } },
  move(g, x, y) { if (drag) { drag.x = x; drag.y = y; } },
  up(g, x, y, cancelled) { if (!drag) return; drag.x = x; drag.y = y; const [gx, gy] = target(), i = drag.i; drag = null; if (!cancelled && y < TY + 40) place(g, i, gx, gy); },
  key(g, k, down) {
    if (!down) return;
    if ('123'.includes(k)) { if (tray[k - 1]) cur = { i: k - 1, x: cur?.x ?? 2, y: cur?.y ?? 2 }; return; }
    if (!cur) { cur = { i: 0, x: 2, y: 2 }; nextSlot(); return; }
    const p = tray[cur.i]; if (!p) return nextSlot();
    if (k === 'left') cur.x--; if (k === 'right') cur.x++; if (k === 'up') cur.y--; if (k === 'down') cur.y++;
    cur.x = Math.max(0, Math.min(N - p.s[0].length, cur.x)); cur.y = Math.max(0, Math.min(N - p.s.length, cur.y));
    if ((k === 'enter' || k === 'space') && place(g, cur.i, cur.x, cur.y)) nextSlot();
  },
  step(g, dt) { fx.step(dt); if (flash && (flash.t -= dt) <= 0) flash = null; },
  draw(g, c) {
    rr(c, X - 10, Y - 10, N * S + 20, N * S + 20, 20, '#fff');
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) grid[y][x] ? block(c, X + x * S, Y + y * S, S, grid[y][x]) : rr(c, X + x * S + 1.5, Y + y * S + 1.5, S - 3, S - 3, 11, '#ffdbe9');
    const ghost = (p, gx, gy, strong) => { const ok = fits(p, gx, gy); if (!ok && !strong) return; c.globalAlpha = ok ? .5 : .35; cells(p).forEach(([x, y]) => rr(c, X + (gx + x) * S + 2, Y + (gy + y) * S + 2, S - 4, S - 4, 10, ok ? p.c : C.ink)); c.globalAlpha = 1; };
    const piece = (p, ox, oy, s, look) => { const l = cells(p); l.forEach(([x, y]) => block(c, ox + x * s, oy + y * s, s, p.c)); const [x, y] = l[Math.floor(l.length / 2)]; face(c, ox + (x + .5) * s, oy + (y + .42) * s, s * .56, look); };
    tray.forEach((p, i) => {
      if (!p || drag?.i === i) return; const s = Math.min(30, 130 / Math.max(p.s.length, p.s[0].length)), ox = slotX(i) - p.s[0].length * s / 2, oy = TY + 76 - p.s.length * s / 2, can = anyFit(p);
      if (cur?.i === i) { c.strokeStyle = C.white; c.lineWidth = 5; c.beginPath(); c.roundRect(slotX(i) - 74, TY + 4, 148, 146, 18); c.stroke(); }
      c.globalAlpha = can ? 1 : .4; piece(p, ox, oy, s, { ly: -1, mood: can ? 'smile' : 'grit' }); c.globalAlpha = 1;
    });
    if (cur && tray[cur.i]) ghost(tray[cur.i], cur.x, cur.y, true);
    if (drag) { const p = tray[drag.i]; ghost(p, ...target()); piece(p, drag.x - p.s[0].length * S / 2, drag.y - p.s.length * S - 30, S, { mood: 'open' }); }
    fx.draw(c); if (flash) { c.globalAlpha = Math.min(1, flash.t * 2); text(c, flash.s, W / 2, 230 + flash.t * 30, 46, '#fff', C.ink); c.globalAlpha = 1; }
  },
});
