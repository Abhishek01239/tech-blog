import { game, C, rnd, irnd, pick, clamp, dot, rr, text, face, sparks } from './kit.js';
const W = 420, H = 640, L = 45, R = 375, LANE = (R - L) / 4;
let car, cars, cells, dist, speed, next, nextCell, fx, trees, near, flash, hold, shake;
const laneX = (i) => L + LANE * (i + .5);

function drawCar(c, x, y, col, tilt, own) {
  c.save(); c.translate(x, y); c.rotate(tilt || 0);
  for (const [a, b] of [[-21, -26], [15, -26], [-21, 12], [15, 12]]) rr(c, a - 2, b, 10, 18, 4, C.ink);
  rr(c, -19, -36, 38, 72, 14, col); if (own) { c.fillStyle = '#fff'; c.fillRect(-7, -34, 5, 68); c.fillRect(2, -34, 5, 68); }
  rr(c, -15, -8, 30, 27, 9, own ? '#6cc3ff' : '#ffffff66'); rr(c, -13, -8, 26, 9, 5, C.ink); rr(c, -11, 16, 22, 6, 3, C.ink); rr(c, -15, 30, 9, 5, 2, '#ff3b46'); rr(c, 6, 30, 9, 5, 2, '#ff3b46'); if (own) rr(c, -21, 24, 42, 6, 3, C.amber);
  face(c, 0, -24, 23, { ly: own ? -1 : 0, mood: '' }); c.restore();
}
function crash(g, o) {
  if (car.safe > 0) return; car.hull--; car.safe = 1.6; shake = .35; o.dead = true; near = 0; speed *= .6; g.hud('Shields', car.hull); fx.burst(o.x, o.y, o.col, 30, 280); g.beep(160, .4, 'sawtooth', .07, 45);
  if (car.hull <= 0) g.over('Wrecked', `You covered ${(dist / 1000).toFixed(1)} km.`);
}
game({
  slug: 'neon-racer', title: 'Neon Racer', bg: '#4fcf5e', w: W, h: H, help: 'Steer with the left and right arrows or A and D. On a touchscreen, hold the side you want to move to. Dodge traffic and grab energy cells.',
  peek: () => ({ car, cars, cells, dist }),
  start(g) { car = { x: laneX(1), v: 0, hull: 3, safe: 1 }; cars = []; cells = []; dist = 0; speed = 260; next = 300; nextCell = 700; fx = sparks(); near = 0; flash = null; hold = 0; shake = 0; trees = Array.from({ length: 14 }, (_, i) => ({ x: i % 2 ? 18 : W - 18, y: i * 50 })); g.hud('Shields', 3); },
  down(g, x) { hold = x < W / 2 ? -1 : 1; }, move(g, x, y, held) { if (held && hold) hold = x < W / 2 ? -1 : 1; }, up() { hold = 0; },
  step(g, dt) {
    const want = clamp(hold + g.keys.has('right') - g.keys.has('left'), -1, 1);
    car.v += (want * 340 - car.v) * Math.min(1, dt * 12); car.x = clamp(car.x + car.v * dt, L + 20, R - 20); car.safe -= dt; shake -= dt; fx.step(dt); if (flash && (flash.t -= dt) <= 0) flash = null;
    speed = Math.min(720, speed + dt * 9); const go = speed * dt, before = Math.floor(dist / 100); dist += go; g.add(Math.floor(dist / 100) - before); g.hud('Speed', `${Math.round(speed / 3.2)}`);
    for (const t of trees) { t.y += go; if (t.y > H + 30) t.y -= 700; }
    if (dist > next) {
      // Always leave at least one lane open in every row of traffic.
      const open = irnd(0, 3), n = dist > 9000 ? irnd(1, 3) : dist > 3000 ? irnd(1, 2) : 1, lanes = [0, 1, 2, 3].filter((l) => l !== open).sort(() => Math.random() - .5).slice(0, n);
      for (const l of lanes) cars.push({ x: laneX(l), y: -60, v: rnd(.38, .46), col: pick([C.pink, C.amber, C.violet, C.coral]) }); next = dist + rnd(330, 430) + speed * .35;
    }
    if (dist > nextCell) { cells.push({ x: laneX(irnd(0, 3)), y: -40 }); nextCell = dist + rnd(700, 1300); }
    for (const o of cars) {
      o.y += go * (1 - o.v); const dx = Math.abs(o.x - car.x), dy = Math.abs(o.y - (H - 100));
      if (dx < 33 && dy < 62) crash(g, o); else if (!o.passed && o.y > H - 100) { o.passed = true; if (dx < 62 && car.safe <= 0) { near++; g.add(5 * near); flash = { t: .9, s: `Close pass +${5 * near}` }; g.beep(700, .1, 'triangle', .05, 1000); } else near = 0; }
    }
    for (const o of cells) { o.y += go; if (Math.hypot(o.x - car.x, o.y - (H - 100)) < 42) { o.dead = true; g.add(25); fx.burst(o.x, o.y, C.green, 14); g.beep(620, .15, 'triangle', .07, 1240); } }
    cars = cars.filter((o) => !o.dead && o.y < H + 80); cells = cells.filter((o) => !o.dead && o.y < H + 40);
  },
  draw(g, c) {
    rr(c, 0, 0, W, H, 0, '#4fcf5e'); if (shake > 0) c.translate(irnd(-5, 5), irnd(-5, 5)); rr(c, L - 10, -10, R - L + 20, H + 20, 0, '#fff');
    c.fillStyle = C.coral; for (let y = (dist % 60) - 60; y < H; y += 60) { c.fillRect(L - 10, y, 8, 30); c.fillRect(R + 2, y, 8, 30); }
    rr(c, L - 2, -10, R - L + 4, H + 20, 0, '#4a4f6e'); for (let l = 1; l < 4; l++) for (let y = (dist % 80) - 80; y < H; y += 80) rr(c, L + l * LANE - 3, y, 6, 40, 3, '#fff');
    for (const t of trees) { dot(c, t.x, t.y + 3, 15, '#1f8f3c'); dot(c, t.x, t.y, 14, '#2fb552'); dot(c, t.x - 4, t.y - 5, 5, '#6fe082'); }
    for (const o of cells) { dot(c, o.x, o.y, 19, '#fff'); dot(c, o.x, o.y, 16, C.green); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(o.x + 3, o.y - 11); c.lineTo(o.x - 8, o.y + 2); c.lineTo(o.x - 1, o.y + 2); c.lineTo(o.x - 3, o.y + 11); c.lineTo(o.x + 8, o.y - 2); c.lineTo(o.x + 1, o.y - 2); c.fill(); }
    for (const o of cars) drawCar(c, o.x, o.y, o.col); if (car.safe <= 0 || Math.floor(g.t * 12) % 2) drawCar(c, car.x, H - 100, '#1497ff', car.v / 1500, true);
    fx.draw(c); if (flash) { c.globalAlpha = Math.min(1, flash.t * 2); text(c, flash.s, W / 2, 210, 34, '#fff', C.ink); c.globalAlpha = 1; }
  },
});
