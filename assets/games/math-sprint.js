import { game, C, irnd, pick, shuffle, rr, text } from './kit.js';
const W = 480, H = 600, BX = [24, 246], BY = [330, 460];
let q, left, level, streak, lock, picked, right, asked;

const TYPES = {
  starter: [() => { const a = irnd(1, 12), b = irnd(1, 12); return [`${a} + ${b}`, a + b]; }, () => { const a = irnd(4, 18), b = irnd(1, a); return [`${a} − ${b}`, a - b]; }],
  standard: [() => { const a = irnd(12, 79), b = irnd(8, 60); return [`${a} + ${b}`, a + b]; }, () => { const a = irnd(30, 99), b = irnd(8, a - 5); return [`${a} − ${b}`, a - b]; }, () => { const a = irnd(2, 12), b = irnd(2, 12); return [`${a} × ${b}`, a * b]; }, () => { const a = irnd(2, 12), b = irnd(2, 12); return [`${a * b} ÷ ${a}`, b]; }],
  expert: [() => { const a = irnd(11, 25), b = irnd(3, 9), d = irnd(5, 40); return [`${a} × ${b} + ${d}`, a * b + d]; }, () => { const a = irnd(3, 12), b = irnd(3, 12), d = irnd(2, 9); return [`(${a} + ${b}) × ${d}`, (a + b) * d]; }, () => { const a = irnd(11, 20); return [`${a}²`, a * a]; }, () => { const p = pick([10, 20, 25, 50, 75]), n = irnd(2, 15) * 20; return [`${p}% of ${n}`, p * n / 100]; }],
};
function ask() {
  const [s, a] = pick(TYPES[level])(), set = new Set([a]); while (set.size < 4) { const v = a + pick([-10, -3, -2, -1, 1, 2, 3, 10, irnd(-9, 9)]); if (v >= 0) set.add(v); }
  q = { s, a, opts: shuffle([...set]) }; lock = 0; picked = -1;
}
function answer(g, i) {
  if (lock > 0 || !q.opts[i] && q.opts[i] !== 0) return; picked = i; asked++;
  if (q.opts[i] === q.a) { right++; streak++; g.add(10 + Math.min(10, streak - 1) * 2); left = Math.min(60, left + 1); lock = .22; g.beep(500 + streak * 25, .1, 'triangle', .08); } else { streak = 0; left -= 3; lock = .9; g.beep(170, .25, 'sawtooth', .05, 110); }
  g.hud('Streak', streak);
}
game({
  slug: 'math-sprint', title: 'Math Sprint', w: W, h: H, help: 'Answer as many questions as you can in 60 seconds. Tap an answer or press 1 to 4. A wrong answer costs three seconds.',
  peek: () => ({ q, left, lock, BX, BY }),
  options: [{ id: 'starter', label: 'Starter' }, { id: 'standard', label: 'Standard' }, { id: 'expert', label: 'Expert' }],
  start(g, o) { level = o; left = 60; streak = 0; right = 0; asked = 0; ask(); g.hud('Streak', 0); },
  down(g, x, y) { BX.forEach((bx, i) => BY.forEach((by, j) => { if (x > bx && x < bx + 210 && y > by && y < by + 114) answer(g, j * 2 + i); })); },
  key(g, k, down) { if (down && /^[1-4]$/.test(k)) answer(g, k - 1); },
  step(g, dt) { left -= dt; if (lock > 0 && (lock -= dt) <= 0) ask(); if (left <= 0) { left = 0; g.over('Time!', `${right} right out of ${asked}. ${right > 20 ? 'Superb speed.' : 'Every round makes the next one quicker.'}`); } },
  draw(g, c) {
    rr(c, 0, 0, W, H, 0, '#0f1424'); rr(c, 24, 24, W - 48, 14, 7, '#222b44'); rr(c, 24, 24, Math.max(14, (W - 48) * left / 60), 14, 7, left < 10 ? C.coral : C.lime); text(c, `${Math.ceil(left)}s`, W / 2, 68, 24, C.dim);
    text(c, q.s, W / 2, 190, q.s.length > 11 ? 50 : 68);
    q.opts.forEach((o, i) => { const x = BX[i % 2], y = BY[Math.floor(i / 2)], good = lock > 0 && o === q.a, bad = lock > 0 && i === picked && !good; rr(c, x, y, 210, 114, 18, good ? C.lime : bad ? C.coral : '#26314f'); text(c, String(o), x + 105, y + 60, 42, good || bad ? '#10140a' : C.white); text(c, String(i + 1), x + 20, y + 22, 15, good || bad ? '#10140a' : C.dim); });
  },
});
