import { game, C, dot, text, face } from './kit.js';
const COLS = 7, ROWS = 6, S = 64, X = 16, Y = 80, W = 480, H = 480;
const ORDER = [3, 2, 4, 1, 5, 0, 6];
let b, turn, mode, hover, fall, think, line, wins, done;

const row = (g, x) => { for (let y = ROWS - 1; y >= 0; y--) if (!g[y][x]) return y; return -1; };
function winLine(g, p) {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    const cells = [0, 1, 2, 3].map((i) => [x + dx * i, y + dy * i]); if (cells.every(([a, d]) => g[d]?.[a] === p)) return cells;
  }
  return null;
}
function rate(g) {
  let s = 0; for (let y = 0; y < ROWS; y++) { if (g[y][3] === 2) s += 3; if (g[y][3] === 1) s -= 3; }
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    if (x + dx * 3 >= COLS || y + dy * 3 >= ROWS || y + dy * 3 < 0) continue; let me = 0, you = 0;
    for (let i = 0; i < 4; i++) { const v = g[y + dy * i][x + dx * i]; if (v === 2) me++; else if (v === 1) you++; }
    if (!you) s += [0, 1, 5, 25][me] || 0; if (!me) s -= [0, 1, 6, 30][you] || 0;
  }
  return s;
}
function search(g, depth, a, z, p) {
  if (winLine(g, 3 - p)) return p === 2 ? -10000 - depth : 10000 + depth; if (!depth) return rate(g); let best = p === 2 ? -1e9 : 1e9, any = false;
  for (const x of ORDER) { const y = row(g, x); if (y < 0) continue; any = true; g[y][x] = p; const v = search(g, depth - 1, a, z, 3 - p); g[y][x] = 0; if (p === 2) { best = Math.max(best, v); a = Math.max(a, v); } else { best = Math.min(best, v); z = Math.min(z, v); } if (a >= z) break; }
  return any ? best : 0;
}
function choose() {
  const depth = mode === 'easy' ? 1 : 4; let best = -1e9, move = -1;
  for (const x of ORDER) { const y = row(b, x); if (y < 0) continue; b[y][x] = 2; const v = search(b, depth, -1e9, 1e9, 1) + Math.random() * (mode === 'easy' ? 40 : 2); b[y][x] = 0; if (v > best) { best = v; move = x; } } return move;
}
function drop(g, x) { if (done || fall) return; const y = row(b, x); if (y < 0) return g.beep(140, .1); fall = { x, y, py: Y - 40, v: 0, p: turn }; }
const human = () => turn === 1 || mode === 'two';
const label = (g) => g.hud('Turn', mode === 'two' ? `Player ${turn}` : turn === 1 ? 'You' : 'Computer');
function settle(g) {
  const { x, y, p } = fall; b[y][x] = p; fall = null; g.beep(p === 1 ? 330 : 260, .08, 'triangle', .09); line = winLine(b, p); const full = b[0].every(Boolean);
  if (!line && !full) { turn = 3 - p; think = .35; return label(g); }
  done = true; let title = "It's a draw", note = 'The board is full with no line of four.';
  if (line) { if (mode === 'two') { title = `Player ${p} wins`; note = 'Swap seats and play the next round.'; } else if (p === 1) { wins++; title = 'You win'; note = `Win streak: ${wins}. Can you keep it going?`; } else { wins = 0; title = 'Computer wins'; note = 'Watch for lines building on the diagonals.'; } g.beep(p === 1 || mode === 'two' ? 520 : 240, .4, 'triangle', .08, p === 1 || mode === 'two' ? 1040 : 120); }
  g.add(mode === 'two' ? 0 : wins); g.later(1.3, () => g.over(title, note));
}
wins = 0;
game({
  slug: 'four-line-duel', title: 'Four Line Duel', bg: '#5cc0ff', ray: '#78ccff', w: W, h: H, help: 'Take turns dropping discs. First to line up four wins. Choose a rival, or pass the screen to a friend.',
  peek: () => ({ b, turn, fall, done, line }),
  options: [{ id: 'easy', label: 'Easy computer' }, { id: 'hard', label: 'Hard computer' }, { id: 'two', label: 'Two players' }],
  start(g, option) { if (mode !== option) wins = 0; mode = option; b = Array.from({ length: ROWS }, () => Array(COLS).fill(0)); turn = 1; hover = 3; fall = null; line = null; done = false; think = 0; label(g); },
  move(g, x) { hover = Math.max(0, Math.min(COLS - 1, Math.floor((x - X) / S))); },
  down(g, x) { hover = Math.max(0, Math.min(COLS - 1, Math.floor((x - X) / S))); if (human()) drop(g, hover); },
  key(g, k, down) { if (!down) return; if (k === 'left') hover = Math.max(0, hover - 1); if (k === 'right') hover = Math.min(COLS - 1, hover + 1); if (/^[1-7]$/.test(k)) hover = k - 1; if ((k === 'space' || k === 'enter' || k === 'down' || /^[1-7]$/.test(k)) && human()) drop(g, hover); },
  step(g, dt) { if (fall) { fall.v += 2600 * dt; fall.py += fall.v * dt; if (fall.py >= Y + (fall.y + .5) * S) settle(g); } else if (!done && !human() && (think -= dt) <= 0) drop(g, choose()); },
  draw(g, c) {
    const col = [null, C.coral, C.amber], rim = [null, '#d4202b', '#e59a00'], disc = (x, y, p, o) => { dot(c, x, y, 27, rim[p]); dot(c, x, y, 22.5, col[p]); face(c, x, y - 3, 22, p === 1 ? { mood: 'open', ...o } : { mood: 'smile', brow: true, ...o }); };
    if (!done && !fall && human()) disc(X + (hover + .5) * S, Y - 40, turn, { ly: 1 });
    if (fall) disc(X + (fall.x + .5) * S, fall.py, fall.p, { ly: 1, mood: 'open' });
    c.fillStyle = '#1c45e0'; c.beginPath(); c.roundRect(X - 12, Y - 8, COLS * S + 24, ROWS * S + 16, 24); for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const cx = X + (x + .5) * S, cy = Y + (y + .5) * S; c.moveTo(cx + 26, cy); c.arc(cx, cy, 26, 0, 7); } c.fill('evenodd');
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (b[y][x]) { const won = line?.some(([a, d]) => a === x && d === y); disc(X + (x + .5) * S, Y + (y + .5) * S, b[y][x], line ? { mood: won ? 'open' : 'grit', brow: !won } : {}); }
    if (line) { c.lineCap = 'round'; for (const [w, k] of [[14, C.ink], [7, '#fff']]) { c.strokeStyle = k; c.lineWidth = w; c.globalAlpha = .85; c.beginPath(); for (const i of [0, 3]) c.lineTo(X + (line[i][0] + .5) * S, Y + (line[i][1] + .5) * S); c.stroke(); } c.globalAlpha = 1; }
    if (!human() && !fall && !done) text(c, 'Computer is thinking…', W / 2, 36, 26, C.ink);
  },
});
