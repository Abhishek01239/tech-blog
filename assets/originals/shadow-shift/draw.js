// Shadow Shift picture: a paper wall, lamps that cast true shadows, ink puppets.
import { W, H } from './world.js';
import { calm } from '../core.js';
const INK = '#0c0911', TAU = Math.PI * 2;
export const FORMS = [
  { name: 'Ink', stars: 0, body: '#1b1030', eye: '#8ff5e4', glow: '#5cdcc8' }, { name: 'Ember', stars: 8, body: '#33100f', eye: '#ffc25c', glow: '#ff7a3c' },
  { name: 'Moth', stars: 16, body: '#1d2440', eye: '#f7e8ff', glow: '#b79bff', wings: true }, { name: 'Comet', stars: 26, body: '#07263a', eye: '#ffffff', glow: '#5cc4ff', tail: true }, { name: 'Eclipse', stars: 36, body: '#050308', eye: '#ffde8a', glow: '#ffde8a', ring: true },
];
const box = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Distance along a ray to a rectangle, or Infinity. */
function reach(x, y, dx, dy, r) {
  let a = -Infinity, b = Infinity;
  if (dx) { const p = (r.x - x) / dx, q = (r.x + r.w - x) / dx; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)); } else if (x <= r.x || x >= r.x + r.w) return Infinity;
  if (dy) { const p = (r.y - y) / dy, q = (r.y + r.h - y) / dy; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)); } else if (y <= r.y || y >= r.y + r.h) return Infinity;
  return b > a && a > 1e-6 ? a : Infinity;
}
/** Outline of everything a lamp can see. */
export function sight(x, y, r, rects, ang, spread) {
  const near = rects.filter((q) => !(x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h) && q.x < x + r && q.x + q.w > x - r && q.y < y + r && q.y + q.h > y - r), dirs = [];
  const add = (a) => { if (spread) { const d = Math.atan2(Math.sin(a - ang), Math.cos(a - ang)); if (Math.abs(d) > spread / 2) return; dirs.push(d); } else dirs.push(Math.atan2(Math.sin(a), Math.cos(a))); };
  if (spread) { dirs.push(-spread / 2, spread / 2); for (let i = 1; i < 8; i++) dirs.push(-spread / 2 + spread * i / 8); } else for (let i = 0; i < 36; i++) add(i / 36 * TAU);
  for (const q of near) for (const [cx, cy] of [[q.x, q.y], [q.x + q.w, q.y], [q.x, q.y + q.h], [q.x + q.w, q.y + q.h]]) { const a = Math.atan2(cy - y, cx - x); add(a - 1e-4); add(a); add(a + 1e-4); }
  dirs.sort((a, b) => a - b); const out = spread ? [[x, y]] : [];
  for (const d of dirs) { const a = spread ? d + ang : d, c = Math.cos(a), s = Math.sin(a); let t = r; for (const q of near) t = Math.min(t, reach(x, y, c, s, q)); out.push([x + c * t, y + s * t]); }
  return out;
}

export function createView(canvas, clear = false) {
  const c = canvas.getContext('2d', { alpha: clear }); let top = 2, slow = 0, frames = 0, T = 40, ox = 0, oy = 0, d = 1, cw = 1, ch = 1, light, lc, paper, room, roomFor, edges = [], edgeAt = 0, shake = 0, time = 0;
  const bits = [], motes = Array.from({ length: 26 }, () => ({ x: rnd() * W, y: rnd() * H, s: .3 + rnd(), p: rnd() * 9 }));
  function resize(w, h, padTop, padBottom, padRight = 0) {
    d = Math.min(devicePixelRatio || 1, top); cw = w; ch = h; canvas.width = Math.round(w * d); canvas.height = Math.round(h * d);
    T = Math.max(6, Math.min(w / W, (h - padTop - padBottom) / H)); ox = Math.max(0, Math.min((w - T * W) / 2, w - padRight - T * W)); oy = padTop + Math.max(0, (h - padTop - padBottom - T * H) / 2);
    light = box(Math.ceil(T * W * d / 2), Math.ceil(T * H * d / 2)); lc = light.getContext('2d'); makePaper(); roomFor = null;
  }
  function makePaper() { // the lit wall: warm paper with fibres and faint theatre arches
    seed = 7; paper = box(light.width, light.height); const p = paper.getContext('2d'), k = paper.width / W; p.scale(k, k);
    const g = p.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f6cf8a'); g.addColorStop(.6, '#eeb466'); g.addColorStop(1, '#d9873f'); p.fillStyle = g; p.fillRect(0, 0, W, H);
    p.strokeStyle = 'rgba(120,48,20,.13)'; p.lineWidth = .05; for (let i = 0; i < 5; i++) for (const o of [0, .35]) { p.beginPath(); p.moveTo(i * 5 + .4 + o, H); p.lineTo(i * 5 + .4 + o, 6); p.arc(i * 5 + 2.4, 6, 2 - o, Math.PI, 0); p.lineTo(i * 5 + 4.4 - o, H); p.stroke(); }
    for (let i = 0; i < 420; i++) { p.strokeStyle = rnd() < .5 ? 'rgba(255,244,214,.16)' : 'rgba(110,50,20,.1)'; p.lineWidth = .02; const x = rnd() * W, y = rnd() * H, a = rnd() * TAU; p.beginPath(); p.moveTo(x, y); p.lineTo(x + Math.cos(a) * .4, y + Math.sin(a) * .4); p.stroke(); }
  }
  const world = (g, s = 1) => g.setTransform(T * d * s, 0, 0, T * d * s, 0, 0);
  function makeRoom(w) { // stone, bars and spikes never move, so they are painted once
    roomFor = w; room = box(Math.ceil(T * W * d), Math.ceil(T * H * d)); const p = room.getContext('2d'); world(p); seed = 11; edges = [];
    p.strokeStyle = '#5b4a63'; p.lineCap = 'round';
    for (const g of w.grille) {
      p.fillStyle = 'rgba(20,12,24,.35)'; p.fillRect(g.x, g.y, g.w, g.h); p.strokeStyle = '#8d7687'; p.lineWidth = .09; p.beginPath();
      if (g.h > g.w || g.h > 1) for (let x = .25; x < g.w; x += .5) { p.moveTo(g.x + x, g.y + .05); p.lineTo(g.x + x, g.y + g.h - .05); } else for (let x = .25; x < g.w; x += .5) { p.moveTo(g.x + x, g.y + .1); p.lineTo(g.x + x, g.y + g.h - .1); }
      p.stroke(); p.lineWidth = .13; p.beginPath(); p.moveTo(g.x, g.y + .1); p.lineTo(g.x + g.w, g.y + .1); p.moveTo(g.x, g.y + g.h - .1); p.lineTo(g.x + g.w, g.y + g.h - .1); p.stroke();
    }
    for (const s of w.spikes) { p.fillStyle = '#c23b4e'; p.beginPath(); for (let i = 0; i < 3; i++) { const x = s.x - .12 + i / 3; p.moveTo(x, s.y + .56); p.lineTo(x + .167, s.y - .1 - rnd() * .12); p.lineTo(x + .333, s.y + .56); } p.fill(); }
    const solid = (x, y) => w.level.map[y]?.[x] === '#' || x < 0 || y < 0 || x >= W || y >= H;
    p.fillStyle = INK; p.strokeStyle = INK; p.lineWidth = .06; p.lineJoin = 'round';
    for (const s of w.stone) { p.beginPath(); p.rect(s.x, s.y, s.w, s.h); p.fill(); p.stroke(); }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (solid(x, y)) {
      if (rnd() < .5) { p.fillStyle = `rgba(90,62,104,${.05 + rnd() * .12})`; const a = rnd() * .5, b = rnd() * .5; p.fillRect(x + a, y + b, .3 + rnd() * .4, .1 + rnd() * .3); }
      if (!solid(x, y - 1)) { edges.push([x, y, 0]); if (rnd() < .35 && y > 1) { p.strokeStyle = INK; p.lineWidth = .05; p.beginPath(); for (let i = 0; i < 4; i++) { const q = x + .15 + rnd() * .7; p.moveTo(q, y + .03); p.quadraticCurveTo(q + .03, y - .12, q + (rnd() - .5) * .3, y - .12 - rnd() * .2); } p.stroke(); } }
      if (!solid(x - 1, y)) edges.push([x, y, 1]); if (!solid(x + 1, y)) edges.push([x, y, 2]); if (!solid(x, y + 1)) edges.push([x, y, 3]);
    }
  }
  function cast(lamps, rects, flick) { // paints lamp light into the half-size buffer, three times each for soft edges
    lc.setTransform(1, 0, 0, 1, 0, 0); lc.globalCompositeOperation = 'source-over'; lc.clearRect(0, 0, light.width, light.height); world(lc, .5);
    for (const l of lamps) {
      const g = lc.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r), k = l.power * flick(l); g.addColorStop(0, `rgba(255,255,255,${.8 * k})`); g.addColorStop(.55, `rgba(255,255,255,${.6 * k})`); g.addColorStop(.93, `rgba(255,255,255,${.4 * k})`); g.addColorStop(1, 'rgba(255,255,255,0)'); lc.fillStyle = g;
      for (const [jx, jy] of [[0, 0], [.09, .05], [-.09, -.05]]) { const p = sight(l.x + jx, l.y + jy, l.r, l.own ? rects.filter((r) => r !== l.own) : rects, l.ang, l.spread); lc.beginPath(); p.forEach(([x, y], i) => i ? lc.lineTo(x, y) : lc.moveTo(x, y)); lc.closePath(); lc.fill(); }
    }
    lc.setTransform(1, 0, 0, 1, 0, 0); lc.globalCompositeOperation = 'source-in'; lc.drawImage(paper, 0, 0);
  }
  function lantern(l, on, warn = 0) {
    c.save(); c.translate(l.x, l.y);
    if (on) { const g = c.createRadialGradient(0, 0, 0, 0, 0, 1.5); g.addColorStop(0, 'rgba(255,236,180,.9)'); g.addColorStop(.3, 'rgba(255,190,90,.35)'); g.addColorStop(1, 'rgba(255,160,60,0)'); c.fillStyle = g; c.fillRect(-1.5, -1.5, 3, 3); }
    c.strokeStyle = INK; c.lineWidth = .08; if (!l.crate) { c.beginPath(); c.moveTo(0, -.42); c.lineTo(0, -.9); c.stroke(); c.beginPath(); c.arc(0, -.98, .1, 0, TAU); c.stroke(); }
    c.fillStyle = on ? '#fff3c9' : warn ? `rgba(255,${120 + warn * 100},70,${.3 + warn * .6})` : '#3a2b3e'; c.beginPath(); c.roundRect(-.22, -.3, .44, .56, .12); c.fill(); c.lineWidth = .07; c.stroke();
    c.fillStyle = INK; c.beginPath(); c.moveTo(-.32, -.28); c.lineTo(0, -.5); c.lineTo(.32, -.28); c.closePath(); c.fill(); c.fillRect(-.28, .24, .56, .1); c.fillRect(-.02, -.3, .04, .56); c.restore();
  }
  function boss(l, w) {
    const sun = !l.spread, on = l.on, dead = w.sealed, R = sun ? 1.05 : .78; c.save(); c.translate(l.x, l.y);
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, R * 2.6); glow.addColorStop(0, `rgba(255,214,120,${dead ? 0 : on ? .85 : .12 + (l.warn || 0) * .5})`); glow.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = glow; c.fillRect(-3, -3, 6, 6);
    if (sun) { c.fillStyle = dead ? '#2a1f2d' : on ? '#ffcf66' : `hsl(${18 + (l.warn || 0) * 24} 70% ${22 + (l.warn || 0) * 34}%)`; c.save(); c.rotate(calm() ? 0 : time * (on ? .5 : .12)); c.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, r = i % 2 ? R : R * (1.3 + (l.warn || 0) * .2); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); c.strokeStyle = INK; c.lineWidth = .07; c.stroke(); c.restore(); } else { c.strokeStyle = INK; c.lineWidth = .12; c.beginPath(); c.moveTo(0, -R); c.lineTo(0, -3); c.stroke(); for (let i = 0; i < 9; i++) { const a = Math.PI + (i + .5) / 9 * Math.PI, k = R * 1.35; c.beginPath(); c.moveTo(Math.cos(a) * R * .9, Math.sin(a) * R * .9); c.lineTo(Math.cos(a) * k, Math.sin(a) * k); c.stroke(); } }
    c.fillStyle = INK; c.beginPath(); c.arc(0, 0, R * .92, 0, TAU); c.fill(); c.fillStyle = dead ? '#4b3b49' : '#ffe9b8'; c.beginPath();
    const open = dead ? .06 : sun ? (on ? .62 : .2 + (l.warn || 0) * .42) : .56 - .5 * Math.max(0, Math.sin(time * .9 + l.x0) - .97) * 33; c.ellipse(0, 0, R * .74, R * Math.max(.04, open), 0, 0, TAU); c.fill();
    if (!dead) { c.save(); c.clip(); const a = sun ? Math.atan2(w.body.y - l.y, w.body.x - l.x) : l.ang, ix = Math.cos(a) * R * .3, iy = Math.sin(a) * R * .24; c.fillStyle = l.target === 'shade' ? '#7a4dff' : '#d4432f'; c.beginPath(); c.arc(ix, iy, R * .36, 0, TAU); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(ix * 1.2, iy * 1.2, R * .17, 0, TAU); c.fill(); c.restore(); }
    c.restore();
  }
  function hero(b, w, active) { // Wick: a paper puppet with a tall hood and a red scarf
    if (w.invuln > 0 && w.t % .2 < .08) return; const x = b.x + b.w / 2, y = b.y + b.h, run = Math.min(1, Math.abs(b.vx) / 4), p = b.walk * 3.4, f = b.face, air = !b.ground;
    c.save(); c.translate(x, y); c.scale(f, 1); const bob = air ? 0 : Math.abs(Math.sin(p)) * .05 * run;
    c.strokeStyle = '#f7dca6'; c.lineWidth = .05; c.lineJoin = c.lineCap = 'round';
    c.fillStyle = INK; for (const s of [0, 1]) { const a = air ? (s ? .5 : -.3) : Math.sin(p + s * Math.PI) * .75 * run; c.save(); c.translate(0, -.34); c.rotate(a); c.beginPath(); c.roundRect(-.07, 0, .14, .34, .05); c.fill(); c.stroke(); c.restore(); }
    c.translate(0, -bob); c.rotate(run * .07 + (b.push ? .16 : 0)); c.beginPath(); c.moveTo(-.3, -.24); c.quadraticCurveTo(-.24, -.72, -.16, -.86); c.lineTo(.16, -.86); c.quadraticCurveTo(.24, -.7, .27, -.24); c.quadraticCurveTo(0, -.14, -.3, -.24); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-.24, -.82); c.quadraticCurveTo(-.3, -1.16, -.02, -1.22); c.quadraticCurveTo(-.2, -1.42, -.36, -1.3 + Math.sin(time * 4) * .02); c.quadraticCurveTo(.02, -1.52, .22, -1.1); c.quadraticCurveTo(.28, -.92, .2, -.82); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#ffe9b8'; c.beginPath(); c.ellipse(.09, -.98, .12, .13, 0, 0, TAU); c.fill(); c.fillStyle = INK; const blink = time % 3.7 < .1 ? .2 : 1; c.beginPath(); c.ellipse(.07, -.99, .022, .04 * blink, 0, 0, TAU); c.ellipse(.15, -.99, .022, .04 * blink, 0, 0, TAU); c.fill();
    c.fillStyle = '#e8413a'; c.beginPath(); c.roundRect(-.2, -.86, .42, .13, .06); c.fill(); const wv = Math.sin(time * 7) * .06, lg = .3 + run * .3; c.beginPath(); c.moveTo(-.14, -.84); c.quadraticCurveTo(-.14 - lg * .5, -.86 + wv - b.vy * .01, -.16 - lg, -.74 - wv + run * -.1); c.lineTo(-.12 - lg, -.6 - wv); c.quadraticCurveTo(-.3, -.7 + wv, -.12, -.72); c.fill();
    c.restore(); if (active && w.shade) mark(x, b.y - .5, '#ffcf66');
  }
  const mark = (x, y, col) => { const k = calm() ? 0 : Math.sin(time * 5) * .06; c.fillStyle = col; c.beginPath(); c.moveTo(x - .14, y + k); c.lineTo(x + .14, y + k); c.lineTo(x, y + .18 + k); c.fill(); };
  function shade(s, w, form, active) {
    const x = s.x + s.w / 2, y = s.y + s.h, f = s.face, sway = Math.sin(time * 5) * .05, h = s.heat; c.save(); c.translate(x, y); c.scale(f, 1); if (h > 0) c.translate((Math.random() - .5) * h * .12, 0);
    const g = c.createRadialGradient(0, -.6, .1, 0, -.6, 1.1); g.addColorStop(0, form.glow + (active ? '66' : '38')); g.addColorStop(1, form.glow + '00'); c.fillStyle = g; c.fillRect(-1.1, -1.7, 2.2, 2.2);
    if (form.tail) { c.fillStyle = form.glow + '55'; c.beginPath(); c.moveTo(0, -1); c.quadraticCurveTo(-.7 - Math.abs(s.vx) * .1, -.8 + sway, -1 - Math.abs(s.vx) * .14, -.5 - sway); c.quadraticCurveTo(-.5, -.4, 0, -.3); c.fill(); }
    if (form.wings) { const a = .5 + Math.sin(time * (s.ground ? 4 : 16)) * .25; c.fillStyle = form.glow + '88'; for (const k of [-1, .6]) { c.beginPath(); c.ellipse(k * .34, -.72, .36 * a + .08, .3, k * -.5, 0, TAU); c.fill(); } }
    if (form.ring) { c.strokeStyle = form.glow; c.lineWidth = .05; c.beginPath(); c.arc(0, -.92, .42, 0, TAU); c.stroke(); }
    c.fillStyle = form.body; c.strokeStyle = active ? form.glow : form.glow + '99'; c.lineWidth = .055; c.beginPath(); c.moveTo(-.33, 0);
    c.quadraticCurveTo(-.4, -.55 + sway, -.27, -.95); c.quadraticCurveTo(-.2, -1.28, .04 - s.vx * f * .02, -1.42 - sway - Math.max(0, s.vy) * .01); c.quadraticCurveTo(.32, -1.16, .3, -.9); c.quadraticCurveTo(.36, -.5 - sway, .33, 0); for (let i = 0; i < 4; i++) c.quadraticCurveTo(.25 - i * .165, -.16 + Math.sin(time * 8 + i * 2 + s.walk * 3) * .05, .165 - i * .165, 0); c.fill(); c.stroke();
    c.fillStyle = form.eye; for (const e of [.02, .19]) { c.beginPath(); c.ellipse(e, -.93, .045, h > .2 ? .02 : .085, 0, 0, TAU); c.fill(); }
    c.restore(); if (h > .05) { c.strokeStyle = '#fff2cc'; c.lineWidth = .09; c.beginPath(); c.arc(x, y - .7, .85, -Math.PI / 2, -Math.PI / 2 + TAU * h); c.stroke(); } if (active) mark(x, s.y - .52, form.eye);
  }
  function burst(x, y, n, col, sp = 3, up = 1) { if (calm()) n = Math.ceil(n / 3); for (let i = 0; i < n && bits.length < 140; i++) { const a = Math.random() * TAU, v = sp * (.3 + Math.random()); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, l: .4 + Math.random() * .5, t: 0, col, s: .05 + Math.random() * .1 }); } }
  const view = {
    /** Steps the drawing resolution down when a device cannot keep up; says when a new layout is needed. */
    pace(dt) { if (dt > .2) return false; slow += dt; if (++frames < 45) return false; const mean = slow / frames; slow = frames = 0; if (mean < .024 || d <= 1) return false; top = Math.max(1, d - .5); return true; },
    resize, burst, kick(n) { if (!calm()) shake = Math.max(shake, n); }, clear() { bits.length = 0; roomFor = null; },
    event(e, form) {
      const m = { cast: [18, form.glow, 2.5], recall: [12, form.glow, 2], burn: [26, '#ffb35c', 3.5], swap: [16, '#ffcf66', 3], swap2: [16, form.glow, 3], hurt: [22, '#e8413a', 4], glyph: [22, '#ffde8a', 3.5], seal: [34, '#b79bff', 5], land: [4, '#d9a066', 1], thud: [10, '#a9835c', 2], win: [36, '#ffde8a', 4] }[e.type];
      if (m) burst(e.x, e.y, m[0], m[1], m[2]); if (/hurt|seal|thud/.test(e.type)) view.kick(.16); if (e.type === 'bossDown') view.kick(.35);
    },
    draw(dt, w, form) {
      time += dt; shake = Math.max(0, shake - dt * .9); const k = d;
      c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#120b18'; c.fillRect(0, 0, canvas.width, canvas.height); if (roomFor !== w) makeRoom(w);
      const sx = shake ? (Math.random() - .5) * shake * T : 0, sy = shake ? (Math.random() - .5) * shake * T : 0, X = Math.round((ox + sx) * k), Y = Math.round((oy + sy) * k);
      c.save(); c.beginPath(); c.rect(Math.round(ox * k), Math.round(oy * k), T * W * k, T * H * k); c.clip();
      const base = c.createLinearGradient(0, Y, 0, Y + T * H * k); base.addColorStop(0, '#2a1a3c'); base.addColorStop(1, '#1d1230'); c.fillStyle = base; c.fillRect(X, Y, T * W * k, T * H * k);
      const rects = w.blockers(true).concat({ x: w.body.x + .08, y: w.body.y + .06, w: w.body.w - .16, h: w.body.h - .06 });
      const lamps = w.lamps.filter((l) => l.on || l.warn > 0).map((l) => ({ x: l.x, y: l.y, r: l.r, ang: l.ang, spread: l.spread, own: l.crate, power: l.on ? 1 : l.warn * .16, p: l.x0 || 3 }));
      cast(lamps, rects, (l) => calm() ? 1 : .96 + Math.sin(time * 9 + l.p) * .02 + Math.sin(time * 23 + l.p) * .02);
      c.drawImage(light, X, Y, light.width * 2, light.height * 2); c.setTransform(T * k, 0, 0, T * k, X, Y);
      // hollow blocks
      for (const t of w.tiles) { const u = t.kind === 'u', a = t.a, col = u ? '139,92,246' : '255,176,72'; c.fillStyle = `rgba(${col},${.1 + a * .75})`; c.beginPath(); c.roundRect(t.x + .04, t.y + .04, .92, .92, .14); c.fill(); c.strokeStyle = `rgba(${u ? '205,180,255' : '255,232,170'},${.45 + a * .55})`; c.lineWidth = .06; c.setLineDash(a > .6 ? [] : [.16, .13]); c.stroke(); c.setLineDash([]);
        c.fillStyle = `rgba(${u ? '24,10,48' : '110,44,8'},${.25 + a * .6})`; if (u) { c.beginPath(); c.arc(t.x + .5, t.y + .5, .2, .6, .6 + Math.PI * 1.35); c.arc(t.x + .58, t.y + .43, .16, Math.PI * 1.75, .9, true); c.fill(); } else { c.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? .13 : .25, q = i / 16 * TAU; c.lineTo(t.x + .5 + Math.cos(q) * r, t.y + .5 + Math.sin(q) * r); } c.fill(); } }
      // exit: a stage door
      const e = w.exit, open = w.ready; c.fillStyle = open ? '#ffdf9a' : '#2c1c33'; c.strokeStyle = INK; c.lineWidth = .12; c.beginPath(); c.moveTo(e.x, e.y + 2); c.lineTo(e.x, e.y + .75); c.arc(e.x + .45, e.y + .75, .45, Math.PI, 0); c.lineTo(e.x + .9, e.y + 2); c.closePath(); c.fill(); c.stroke();
      if (open) { const g = c.createRadialGradient(e.x + .45, e.y + 1.1, .1, e.x + .45, e.y + 1.1, 1.7); g.addColorStop(0, 'rgba(255,230,160,.55)'); g.addColorStop(1, 'rgba(255,200,100,0)'); c.fillStyle = g; c.fillRect(e.x - 1.4, e.y - .8, 3.7, 3.6); c.fillStyle = '#e8413a'; c.beginPath(); c.moveTo(e.x + .06, e.y + 2); c.quadraticCurveTo(e.x + .3, e.y + 1.2, e.x + .1, e.y + .5); c.lineTo(e.x + .06, e.y + .6); c.fill(); c.beginPath(); c.moveTo(e.x + .84, e.y + 2); c.quadraticCurveTo(e.x + .6, e.y + 1.2, e.x + .8, e.y + .5); c.lineTo(e.x + .84, e.y + .6); c.fill(); }
      for (const q of w.doors) { const hh = q.h * (1 - q.a * .92); const g = c.createLinearGradient(q.x, 0, q.x + 1, 0); g.addColorStop(0, '#3b2230'); g.addColorStop(.5, '#6b3b3f'); g.addColorStop(1, '#321c2a'); c.fillStyle = g; c.fillRect(q.x + .12, q.y, .76, hh); c.strokeStyle = INK; c.lineWidth = .08; c.strokeRect(q.x + .12, q.y, .76, hh); if (q.a < .5) { c.fillStyle = '#ffcf66'; c.beginPath(); c.arc(q.x + .5, q.y + q.h / 2, .14, 0, TAU); c.fill(); } }
      for (const q of w.plates) { c.fillStyle = q.down ? '#ffcf66' : '#b8763a'; c.fillRect(q.x, q.y + (q.down ? .12 : 0), q.w, q.down ? .08 : .2); c.strokeStyle = INK; c.lineWidth = .05; c.strokeRect(q.x, q.y + (q.down ? .12 : 0), q.w, q.down ? .08 : .2); }
      for (const q of w.crates) { c.fillStyle = '#7a4a2c'; c.fillRect(q.x, q.y, q.w, q.h); c.strokeStyle = INK; c.lineWidth = .09; c.strokeRect(q.x + .04, q.y + .04, q.w - .08, q.h - .08); c.lineWidth = .06; c.beginPath(); c.moveTo(q.x + .1, q.y + .1); c.lineTo(q.x + .86, q.y + .88); c.moveTo(q.x + .86, q.y + .1); c.lineTo(q.x + .1, q.y + .88); c.stroke(); }
      c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(room, X, Y); c.setTransform(T * k, 0, 0, T * k, X, Y);
      if (++edgeAt % 3 === 1 || !edges.lit) edges.lit = edges.map(([x, y, s]) => w.lit(x + [.5, -.12, 1.12, .5][s], y + [-.12, .5, .5, 1.12][s]));
      c.strokeStyle = 'rgba(255,214,140,.8)'; c.lineWidth = .06; c.beginPath(); edges.forEach(([x, y, s], i) => { if (!edges.lit[i]) return; if (s === 0) { c.moveTo(x, y + .02); c.lineTo(x + 1, y + .02); } else if (s === 1) { c.moveTo(x + .02, y); c.lineTo(x + .02, y + 1); } else if (s === 2) { c.moveTo(x + .98, y); c.lineTo(x + .98, y + 1); } else { c.moveTo(x, y + .98); c.lineTo(x + 1, y + .98); } }); c.stroke();
      if (!calm()) { c.fillStyle = 'rgba(255,240,200,.5)'; for (const m of motes) { m.x = (m.x + dt * .12 * m.s + W) % W; m.y = (m.y - dt * .1 * m.s + H) % H; if (m.seen == null || Math.random() < .1) m.seen = w.lit(m.x, m.y); if (m.seen) c.fillRect(m.x, m.y, .04 + m.s * .03, .04 + m.s * .03); } }
      for (const q of w.seals) { const x = q.x + .4, y = q.y + .4, z = calm() ? 0 : Math.sin(time * 3 + x) * .05; c.strokeStyle = q.broken ? '#5b4a63' : '#d9c4ff'; c.fillStyle = q.broken ? 'rgba(0,0,0,.2)' : '#7a4dff'; c.lineWidth = .07; c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(x + Math.cos(i / 6 * TAU + .5) * (.36 + z), y + Math.sin(i / 6 * TAU + .5) * (.36 + z)); c.closePath(); c.fill(); c.stroke(); if (!q.broken) { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x, y, .08, .16, 0, 0, TAU); c.fill(); } }
      const G = w.glyph; if (G && !G.got) { const x = G.x + .4, y = G.y + .4 + (calm() ? 0 : Math.sin(time * 2.4) * .08), q = calm() ? 1 : Math.cos(time * 2.2); c.fillStyle = '#ffde8a'; c.strokeStyle = '#7a3c10'; c.lineWidth = .06; c.beginPath(); c.ellipse(x, y, .32 * Math.max(.15, Math.abs(q)), .32, 0, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#c56a1c'; c.beginPath(); c.ellipse(x, y, .13 * Math.abs(q), .13, 0, 0, TAU); c.fill(); }
      for (const l of w.lamps) if (l.harm) boss(l, w); else lantern(l, l.on, l.warn);
      hero(w.body, w, w.control === 'body'); if (w.shade) shade(w.shade, w, form, w.control === 'shade');
      if (w.glare > .02) { const x = w.body.x + .33, y = w.body.y + .5; c.strokeStyle = '#ff5a3c'; c.lineWidth = .1; c.beginPath(); c.arc(x, y, 1, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, w.glare)); c.stroke(); }
      for (let i = bits.length; i--;) { const b = bits[i]; b.t += dt; if (b.t > b.l) { bits.splice(i, 1); continue; } b.vy += dt * 4; b.x += b.vx * dt; b.y += b.vy * dt; c.globalAlpha = 1 - b.t / b.l; c.fillStyle = b.col; c.fillRect(b.x - b.s / 2, b.y - b.s / 2, b.s, b.s); } c.globalAlpha = 1;
      if (w.t - w.hurtAt < .35) { c.fillStyle = `rgba(232,65,58,${.4 * (1 - (w.t - w.hurtAt) / .35)})`; c.fillRect(0, 0, W, H); }
      c.restore();
    },
    /** Artwork for tools/originals-art.mjs: only the two puppets and a lamp, on a clear background. */
    puppets(w, form) { resize(cw, ch, 0, 0); c.setTransform(T * d, 0, 0, T * d, ox * d, oy * d); for (const l of w.lamps) lantern(l, true); hero(w.body, { ...w, shade: null }, false); shade(w.shade, w, form, false); },
    /** Title: the logo is built from stone letters, and a lamp you can move casts their shadows. */
    title(dt, ptr) {
      time += dt; const k = d, U = Math.min(cw / 39, ch / 24), cx = cw / 2, top = Math.max(ch * .1, 18), gx = (x) => cx + (x - 18) * U, S = (lx, ly) => [lx, ly];
      const auto = [18 + Math.sin(time * .4) * 12, 15.4 + Math.sin(time * .7) * 1.2], want = ptr ? [18 + (ptr[0] - cx) / U, (ptr[1] - top) / U] : calm() ? [11, 15.4] : auto; view.lx = (view.lx ?? 12) + (want[0] - (view.lx ?? 12)) * Math.min(1, dt * 5); view.ly = (view.ly ?? 15.4) + (want[1] - (view.ly ?? 15.4)) * Math.min(1, dt * 5);
      c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#1d1230'; c.fillRect(0, 0, canvas.width, canvas.height);
      const [lx, ly] = S(view.lx, view.ly), R = 32; c.setTransform(U * k, 0, 0, U * k, gx(0) * k, top * k);
      const g = c.createRadialGradient(lx, ly, 0, lx, ly, R); g.addColorStop(0, '#ffe2a6'); g.addColorStop(.25, '#efae5c'); g.addColorStop(.6, '#8f4a3a'); g.addColorStop(1, '#1d1230'); c.fillStyle = g; c.globalAlpha = .55;
      for (const [jx, jy] of [[0, 0], [.18, .1], [-.18, -.1]]) { const p = sight(lx + jx, ly + jy, 80, LETTERS, 0, 0); c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); } c.globalAlpha = 1;
      for (const r of LETTERS) { c.fillStyle = r.row ? '#7a4dff' : '#fff0cd'; c.strokeStyle = INK; c.lineWidth = .34; c.strokeRect(r.x, r.y, r.w, r.h); } for (const r of LETTERS) { c.fillStyle = r.row ? '#8b5cf6' : '#fff0cd'; c.fillRect(r.x - .02, r.y - .02, r.w + .04, r.h + .04); }
      c.fillStyle = '#8ff5e4'; for (const x of EYES) { c.beginPath(); c.ellipse(x, 9.55, .19, time % 4 < .12 ? .04 : .34, 0, 0, TAU); c.fill(); }
      c.save(); c.scale(1.7, 1.7); lantern({ x: lx / 1.7, y: ly / 1.7 }, true); c.restore();
    },
  };
  return view;
}
const FONT = { S: ['11111', '10000', '11111', '00001', '11111'], H: ['10001', '10001', '11111', '10001', '10001'], A: ['01110', '10001', '11111', '10001', '10001'], D: ['11110', '10001', '10001', '10001', '11110'], O: ['01110', '10001', '10001', '10001', '01110'], W: ['10001', '10001', '10101', '11011', '10001'], I: ['111', '010', '010', '010', '111'], F: ['11111', '10000', '11110', '10000', '10000'], T: ['11111', '00100', '00100', '00100', '00100'] };
const EYES = [];
const LETTERS = ['SHADOW', 'SHIFT'].flatMap((word, row) => {
  const width = [...word].reduce((n, l) => n + FONT[l][0].length + 1, -1); let x = 18 - width / 2; const out = [];
  for (const l of word) { FONT[l].forEach((line, y) => { for (let i = 0; i < line.length; i++) if (line[i] === '1') { let n = i; while (line[n] === '1') n++; out.push({ x: x + i, y: row * 7.4 + y, w: n - i, h: 1.01, row }); i = n; } }); if (l === 'H' && row) EYES.push(x + 1.9, x + 3.1); x += FONT[l][0].length + 1; }
  return out;
});
