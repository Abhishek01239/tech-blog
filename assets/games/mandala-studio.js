import { game, C, clamp } from './kit.js';
const W = 600, INK = ['#ff4fa0', C.violet, C.cyan, C.green, C.amber, C.orange, C.coral, C.ink];
let strokes = [], live = null, color = INK[0], size = 5, petals = 12, pen = null, layer, api;

function trace(c, s) {
  c.strokeStyle = s.color; c.lineWidth = s.size; c.lineCap = c.lineJoin = 'round';
  for (let i = 0; i < s.petals; i++) for (const m of [1, -1]) {
    c.save(); c.translate(W / 2, W / 2); c.rotate(i * 6.28318 / s.petals); c.scale(1, m); c.beginPath(); s.pts.forEach(([x, y], n) => (n ? c.lineTo(x, y) : c.moveTo(x, y))); if (s.pts.length === 1) c.lineTo(s.pts[0][0] + .1, s.pts[0][1]); c.stroke(); c.restore();
  }
}
function bake() { layer ||= Object.assign(document.createElement('canvas'), { width: W * 2, height: W * 2 }); const c = layer.getContext('2d'); c.setTransform(2, 0, 0, 2, 0, 0); c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, W); strokes.forEach((s) => trace(c, s)); }
const add = (x, y) => live.pts.push([x - W / 2, y - W / 2]);
const begin = (x, y) => { live = { color, size, petals, pts: [] }; add(x, y); };
const end = () => { if (live) { strokes.push(live); live = null; bake(); api.hud('Strokes', strokes.length); } };

game({
  slug: 'mandala-studio', title: 'Mandala Studio', bg: '#a94bff', ray: '#b664ff', w: W, h: W, noScore: true, help: 'Draw anywhere and watch your line repeat around the circle. Pick colours and brush sizes below, then save your picture.',
  peek: () => ({ strokes }),
  bar(g, bar) {
    const btn = (label, on, cls) => { const e = Object.assign(document.createElement('button'), { type: 'button', textContent: cls ? '' : label, onclick: on, className: cls || '' }); if (cls) e.setAttribute('aria-label', label); bar.append(e); return e; };
    const names = ['Pink', 'Violet', 'Blue', 'Green', 'Yellow', 'Orange', 'Red', 'Navy'];
    const sw = INK.map((k, i) => { const e = btn(`${names[i]} ink`, () => { color = k; sw.forEach((o) => o.setAttribute('aria-pressed', o === e)); }, 'sw'); e.style.background = k; e.setAttribute('aria-pressed', i === 0); return e; });
    const b = btn('Brush: medium', () => { size = { 2.5: 5, 5: 11, 11: 2.5 }[size]; b.textContent = `Brush: ${{ 2.5: 'fine', 5: 'medium', 11: 'bold' }[size]}`; });
    const p = btn('Petals: 12', () => { petals = { 6: 8, 8: 12, 12: 16, 16: 6 }[petals]; p.textContent = `Petals: ${petals}`; });
    btn('Undo', () => { strokes.pop(); bake(); g.hud('Strokes', strokes.length); });
    btn('Clear', () => { strokes = []; bake(); g.hud('Strokes', 0); });
    btn('Save picture', () => layer.toBlob((f) => { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(f), download: 'nexivo-mandala.png' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }));
  },
  start(g) { api = g; strokes = []; live = null; pen = null; bake(); g.hud('Strokes', 0); },
  down(g, x, y) { pen = null; begin(x, y); }, move(g, x, y, held) { if (held && live) add(x, y); }, up() { end(); },
  key(g, k, down) { if (down && ['up', 'down', 'left', 'right'].includes(k)) pen ||= { x: W / 2, y: W / 2 - 80 }; if (down && k === 'z') { strokes.pop(); bake(); g.hud('Strokes', strokes.length); } if (!down && k === 'space' && pen) end(); },
  step(g, dt) {
    if (!pen) return; const k = g.keys, v = 190 * dt, dx = (k.has('right') - k.has('left')) * v, dy = (k.has('down') - k.has('up')) * v; pen.x = clamp(pen.x + dx, 0, W); pen.y = clamp(pen.y + dy, 0, W);
    if (k.has('space')) { if (!live) begin(pen.x, pen.y); else if (dx || dy) add(pen.x, pen.y); }
  },
  draw(g, c) {
    c.drawImage(layer, 0, 0, W, W); if (!strokes.length) { c.strokeStyle = '#1c12401f'; c.lineWidth = 2; for (let i = 0; i < petals; i++) { c.beginPath(); c.moveTo(W / 2, W / 2); const a = i * 6.28318 / petals; c.lineTo(W / 2 + Math.cos(a) * 280, W / 2 + Math.sin(a) * 280); c.stroke(); } for (const r of [90, 180, 270]) { c.beginPath(); c.arc(W / 2, W / 2, r, 0, 7); c.stroke(); } }
    if (live) trace(c, live); if (pen) { c.strokeStyle = C.ink; c.lineWidth = 3; c.beginPath(); c.arc(pen.x, pen.y, 10, 0, 7); c.stroke(); }
  },
});
