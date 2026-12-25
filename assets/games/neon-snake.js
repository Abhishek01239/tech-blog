import { game, C, irnd, dot, oval, rr, face, sparks } from './kit.js';
const N = 20, S = 24, W = N * S;
const DIR = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
let snake, dir, queue, food, bonus, clock, eaten, fx, touch, prevTail;

const free = () => { let p; do p = [irnd(0, N - 1), irnd(0, N - 1)]; while (snake.some((s) => s[0] === p[0] && s[1] === p[1]) || (food && p[0] === food[0] && p[1] === food[1])); return p; };
const pace = () => 1 / Math.min(15, 7 + eaten * .22);
function turn(name) {
  const d = DIR[name], ref = queue.at(-1) || dir;
  if (d && queue.length < 2 && d[0] !== -ref[0] && d[1] !== -ref[1] && (d[0] !== ref[0] || d[1] !== ref[1])) queue.push(d);
}
game({
  slug: 'neon-snake', title: 'Neon Snake', bg: '#ffb300', ray: '#ffbe26', w: W, h: W, help: 'Steer with the arrow keys, WASD or a swipe. Eat, grow, and stay off the walls and your own tail.',
  peek: () => ({ snake, food, dir, bonus }),
  start() { snake = [[8, 10], [7, 10], [6, 10], [5, 10]]; prevTail = [4, 10]; dir = [1, 0]; queue = []; food = null; food = free(); bonus = null; clock = 0; eaten = 0; fx = sparks(); },
  key(g, k, down) { if (down) turn(k); },
  down(g, x, y) { touch = [x, y]; },
  move(g, x, y, held) {
    if (!held || !touch) return;
    const dx = x - touch[0], dy = y - touch[1];
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
    turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')); touch = [x, y];
  },
  up() { touch = null; },
  step(g, dt) {
    fx.step(dt); clock += dt;
    if (bonus && (bonus.left -= dt) <= 0) bonus = null;
    if (clock < pace()) return;
    clock -= pace(); if (queue.length) dir = queue.shift();
    const h = [snake[0][0] + dir[0], snake[0][1] + dir[1]];
    const onFood = h[0] === food[0] && h[1] === food[1];
    const bodyHit = snake.some((s, i) => s[0] === h[0] && s[1] === h[1] && (onFood || i < snake.length - 1));
    if (h[0] < 0 || h[1] < 0 || h[0] >= N || h[1] >= N || bodyHit) { g.beep(180, .4, 'sawtooth', .05, 50); return g.over('Snake down', `You ate ${eaten} and reached a length of ${snake.length}.`); }
    snake.unshift(h);
    if (onFood) {
      eaten++; g.add(10); g.beep(520 + eaten * 8, .07); fx.burst((h[0] + .5) * S, (h[1] + .5) * S, C.coral); food = free();
      if (eaten % 5 === 0) bonus = { p: free(), left: 6 };
    } else prevTail = snake.pop();
    if (bonus && h[0] === bonus.p[0] && h[1] === bonus.p[1]) { g.add(10 + Math.ceil(bonus.left) * 10); g.beep(700, .18, 'triangle', .07, 1300); fx.burst((h[0] + .5) * S, (h[1] + .5) * S, C.pink, 22); bonus = null; }
    g.hud('Length', snake.length);
  },
  draw(g, c) {
    rr(c, 0, 0, W, W, 0, '#ffd94f'); c.fillStyle = '#ffd03a'; for (let y = 0; y < N; y++) for (let x = y % 2; x < N; x += 2) c.fillRect(x * S, y * S, S, S);
    c.strokeStyle = '#fff'; c.lineWidth = 6; c.strokeRect(3, 3, W - 6, W - 6);
    const mid = (p) => [(p[0] + .5) * S, (p[1] + .5) * S], beat = Math.sin(g.t * 6);
    const [ax, ay] = mid(food), r = 13 + beat; dot(c, ax - 4, ay + 1, r * .8, C.coral); dot(c, ax + 4, ay + 1, r * .8, C.coral); c.save(); c.translate(ax + 5, ay - 13); c.rotate(-.4); oval(c, 0, 0, 6, 3, '#0f9a43'); c.restore(); face(c, ax, ay - 1, 10, { mood: 'smile' });
    if (bonus) { const [x, y] = mid(bonus.p); c.save(); c.translate(x, y); c.fillStyle = C.pink; c.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? 6 : 12, a = i * .628 - 1.571; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.fill(); c.restore(); c.strokeStyle = C.pink; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, 17, -1.57, -1.57 + 6.283 * bonus.left / 6); c.stroke(); }
    // Smooth movement: the head slides out of the neck cell and the tail slides forward.
    const k = Math.min(1, clock / pace()), mix = (a, b) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    const pts = [mix(snake[1], snake[0]), ...snake.slice(1)].map(mid), tail = mid(mix(prevTail, snake.at(-1)));
    pts.push(tail);
    c.lineCap = c.lineJoin = 'round';
    const path = () => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.stroke(); };
    c.strokeStyle = '#0f9a43'; c.lineWidth = 23; path(); c.strokeStyle = C.green; c.lineWidth = 18; path();
    c.strokeStyle = '#0f9a43'; c.lineWidth = 6; c.setLineDash([.1, 24]); path(); c.setLineDash([]);
    const [hx, hy] = pts[0], bite = Math.hypot(ax - hx, ay - hy) < 75; dot(c, hx, hy, 19, '#0f9a43'); dot(c, hx, hy, 16.5, C.green); face(c, hx, hy - 3, 18, { lx: dir[0], ly: dir[1], mood: bite ? 'open' : 'smile' });
    fx.draw(c);
  },
});
