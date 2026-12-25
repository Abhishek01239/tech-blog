import { game, C, rnd, clamp, dot, rr, text, face, sparks } from './kit.js';
const W = 480, H = 640, G = 1150, R = 23, RIM = 46;
let ball, hoop, aim, misses, streak, fx, trail, flash, made;

const reset = () => { ball = { x: rnd(90, W - 90), y: H - 90, vx: 0, vy: 0, fly: false, spin: 0 }; trail = []; aim = { a: Math.atan2(-420, hoop.x - ball.x) , p: .72, on: false }; };
const velocity = () => { const s = 480 + aim.p * 720; return [Math.cos(aim.a) * s, Math.sin(aim.a) * s]; };
function shoot(g) { if (ball.fly) return; [ball.vx, ball.vy] = velocity(); ball.fly = true; ball.t = 0; ball.touched = false; ball.scored = false; aim.on = false; g.beep(260, .12, 'sine', .08, 480); }
function bounce(px, py, r, g) {
  const dx = ball.x - px, dy = ball.y - py, d = Math.hypot(dx, dy) || 1; if (d >= R + r) return; const nx = dx / d, ny = dy / d, dotp = ball.vx * nx + ball.vy * ny;
  ball.x = px + nx * (R + r); ball.y = py + ny * (R + r); if (dotp < 0) { ball.vx -= 1.62 * dotp * nx; ball.vy -= 1.62 * dotp * ny; ball.touched = true; g.beep(170, .05, 'square', .04); }
}
game({
  slug: 'hoop-shot', title: 'Hoop Shot', bg: '#25cdee', ray: '#4fdcf6', w: W, h: H, help: 'Pull back from the ball and let go to shoot, like a slingshot. Keyboard: left and right aim, up and down set power, Space shoots. Three misses end the run.',
  peek: () => ({ ball, hoop, aim, misses, made }),
  start(g) { hoop = { x: W / 2, y: 210, dir: 1 }; misses = 0; streak = 0; made = 0; fx = sparks(); flash = null; reset(); g.hud('Misses', '0 / 3'); },
  down(g, x, y) { if (!ball.fly) aim = { ...aim, on: true, sx: x, sy: y, moved: false }; },
  move(g, x, y) { if (!aim.on) return; const dx = aim.sx - x, dy = aim.sy - y, d = Math.hypot(dx, dy); if (d < 12) { aim.moved = false; return; } aim.moved = true; aim.a = clamp(Math.atan2(dy > 0 ? -dy : dy, dx), -3.0, -.14); aim.p = clamp(d / 190, .05, 1); },
  up(g, x, y, cancelled) { if (!aim.on) return; aim.on = false; if (aim.moved && !cancelled) shoot(g); },
  key(g, k, down) { if (down && (k === 'space' || k === 'enter')) shoot(g); },
  step(g, dt) {
    fx.step(dt); if (flash && (flash.t -= dt) <= 0) flash = null; const k = g.keys;
    if (!ball.fly) { aim.a = clamp(aim.a + (k.has('right') - k.has('left')) * dt * .9, -3.0, -.14); aim.p = clamp(aim.p + (k.has('up') - k.has('down')) * dt * .6, .05, 1); }
    if (made >= 5) { hoop.x += hoop.dir * Math.min(150, 40 + made * 5) * dt; if (hoop.x > W - 90 || hoop.x < 90) { hoop.dir *= -1; hoop.x = clamp(hoop.x, 90, W - 90); } }
    if (!ball.fly) return; ball.t += dt;
    for (let i = 0; i < 4; i++) { // small steps so the ball never tunnels through the rim
      const d = dt / 4, py = ball.y; ball.vy += G * d; ball.x += ball.vx * d; ball.y += ball.vy * d; ball.spin += ball.vx * d * .03;
      if (ball.x < R || ball.x > W - R) { ball.x = clamp(ball.x, R, W - R); ball.vx *= -.75; }
      if (ball.vy > -200) { bounce(hoop.x - RIM, hoop.y, 5, g); bounce(hoop.x + RIM, hoop.y, 5, g); }
      if (!ball.scored && py < hoop.y && ball.y >= hoop.y && Math.abs(ball.x - hoop.x) < RIM - 8) {
        ball.scored = true; made++; streak++; const clean = !ball.touched, pts = (clean ? 3 : 2) * Math.min(5, streak); g.add(pts); flash = { t: 1.1, s: clean ? `Clean! +${pts}` : `+${pts}` }; fx.burst(hoop.x, hoop.y + 20, clean ? C.pink : C.amber, 24); g.beep(520, .25, 'triangle', .09, 1040); g.hud('Streak', streak);
      }
    }
    trail.push([ball.x, ball.y]); if (trail.length > 12) trail.shift();
    if (ball.y > H + 60 || ball.t > 6) {
      if (!ball.scored) { misses++; streak = 0; g.hud('Misses', `${misses} / 3`); g.hud('Streak', 0); g.beep(200, .25, 'sine', .07, 90); if (misses >= 3) return g.over('Final buzzer', `You made ${made} ${made === 1 ? 'shot' : 'shots'}.`); } reset();
    }
  },
  draw(g, c) {
    rr(c, 8, H - 58, W - 16, 52, 20, '#d8650a'); rr(c, 8, H - 58, W - 16, 45, 20, C.orange);
    rr(c, hoop.x - 86, hoop.y - 122, 172, 116, 16, C.ink); rr(c, hoop.x - 81, hoop.y - 117, 162, 106, 12, '#fff'); c.strokeStyle = C.coral; c.lineWidth = 6; c.lineJoin = 'round'; c.strokeRect(hoop.x - 30, hoop.y - 68, 60, 46);
    if (!ball.fly) { let [vx, vy] = velocity(), x = ball.x, y = ball.y; for (let i = 0; i < 15; i++) { for (let j = 0; j < 3; j++) { vy += G * .014; x += vx * .014; y += vy * .014; } if (x < 0 || x > W) break; c.globalAlpha = 1 - i / 16; dot(c, x, y, 7, '#fff'); dot(c, x, y, 4.5, C.pink); } c.globalAlpha = 1; }
    trail.forEach(([x, y], i) => { c.globalAlpha = i / 30; dot(c, x, y, R * i / 13, '#fff'); }); c.globalAlpha = 1;
    const front = ball.fly && ball.vy > 0 && ball.y > hoop.y - 30;
    const net = () => { c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i <= 5; i++) { const a = -RIM + i * RIM * .4; c.moveTo(hoop.x + a, hoop.y); c.lineTo(hoop.x + a * .55, hoop.y + 54); } for (const q of [.35, .7]) { c.moveTo(hoop.x - RIM * (1 - q * .45), hoop.y + 54 * q); c.lineTo(hoop.x + RIM * (1 - q * .45), hoop.y + 54 * q); } c.stroke(); c.strokeStyle = C.coral; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.moveTo(hoop.x - RIM, hoop.y); c.lineTo(hoop.x + RIM, hoop.y); c.stroke(); };
    if (!front) net();
    c.save(); c.translate(ball.x, ball.y); c.save(); c.rotate(ball.spin); dot(c, 0, 0, R + 1, '#ff8a1f'); c.strokeStyle = '#5a2a10'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-R, 0); c.lineTo(R, 0); c.moveTo(0, -R); c.lineTo(0, R); c.stroke(); c.beginPath(); c.arc(-R * 1.1, 0, R * .95, -.75, .75); c.stroke(); c.beginPath(); c.arc(R * 1.1, 0, R * .95, 2.39, 3.89); c.stroke(); c.restore();
    const lx = clamp((hoop.x - ball.x) / 120, -1, 1); face(c, 0, -3, R * 1.05, { lx, ly: ball.y > hoop.y ? -1 : 1, mood: ball.fly ? 'open' : 'smile' }); c.restore();
    if (front) net();
    if (!ball.fly) { rr(c, W / 2 - 84, H - 47, 168, 20, 10, '#fff'); rr(c, W / 2 - 80, H - 43, Math.max(12, 160 * aim.p), 12, 6, C.pink); }
    fx.draw(c); if (flash) { c.globalAlpha = Math.min(1, flash.t * 2); text(c, flash.s, W / 2, 330, 52, '#fff', C.ink); c.globalAlpha = 1; }
  },
});
