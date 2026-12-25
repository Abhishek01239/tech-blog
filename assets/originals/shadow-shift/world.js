// Shadow Shift: the rules of the world. No drawing and no browser features, so the
// level checks in tests/shadow-shift.mjs can play every level outside a browser.
// Units are tiles and seconds. Rooms are 24 by 13 tiles.
export const W = 24, H = 13, STEP = 1 / 120;
const BW = .66, BH = 1.24, STATIC = '#=ul^';
const over = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** Does the segment p-q pass through rectangle r? */
function hits(px, py, qx, qy, r) {
  let t0 = 0, t1 = 1; const dx = qx - px, dy = qy - py;
  for (const [p, q] of [[-dx, px - r.x], [dx, r.x + r.w - px], [-dy, py - r.y], [dy, r.y + r.h - py]]) {
    if (p === 0) { if (q <= 0) return false; } else { const t = q / p; if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t); if (t0 >= t1) return false; }
  }
  return true;
}
const inside = (x, y, r) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;
/** Joins neighbouring tiles of one kind into as few rectangles as possible. */
function merge(cells) {
  const set = new Set(cells.map(([x, y]) => y * 100 + x)), out = [];
  for (const [x, y] of cells) {
    if (!set.has(y * 100 + x)) continue;
    let w = 1, h = 1; while (set.has(y * 100 + x + w)) w++;
    const row = (yy) => { for (let i = 0; i < w; i++) if (!set.has(yy * 100 + x + i)) return false; return true; };
    while (row(y + h)) h++;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set.delete((y + j) * 100 + x + i);
    out.push({ x, y, w, h });
  }
  return out;
}

export function mirror(lv) {
  const X = (x) => W - x;
  return { ...lv, mirrored: true, map: lv.map.map((r) => [...r].reverse().join('')),
    lamps: (lv.lamps || []).map((l) => ({ ...l, x: X(l.x), ...(l.to ? { to: [X(l.to[0]), l.to[1]] } : {}), ...(l.ang != null ? { ang: Math.PI - l.ang } : {}) })) };
}

export function createWorld(lv) {
  const cells = {}, w = {
    level: lv, t: 0, crates: [], lamps: [], plates: [], doors: [], seals: [], tiles: [], events: [], glyph: null, body: null, shade: null, exit: null,
    control: 'body', flames: lv.flames || 3, swaps: 0, casts: 0, burns: 0, won: false, lost: false, seal: 0, burn: 0, hurtAt: -9, invuln: 0,
  };
  lv.map.forEach((row, y) => [...row].forEach((ch, x) => {
    if (STATIC.includes(ch)) (cells[ch] ||= []).push([x, y]);
    if (ch === 'u' || ch === 'l') w.tiles.push({ x, y, w: 1, h: 1, kind: ch, solid: false, a: 0 });
    if (ch === 'S') w.body = actor(x + .5, y + 1, 'body');
    if (ch === 'E') w.exit = { x: x + .05, y: y - 1, w: .9, h: 2 };
    if (ch === 'G') w.glyph = { x: x + .1, y: y + .1, w: .8, h: .8, got: false };
    if (ch === 'Q') w.seals.push({ x: x + .1, y: y + .1, w: .8, h: .8, broken: false });
    if (ch === 'c' || ch === 'L') { const c = { x: x + .02, y: y + .02, w: .96, h: .98, vy: 0, lamp: null }; w.crates.push(c); if (ch === 'L') { c.lamp = { x: 0, y: 0, r: lv.carry || 7, on: true, crate: c }; w.lamps.push(c.lamp); } }
    if (/[1-3]/.test(ch)) w.plates.push({ id: +ch, x: x + .08, y: y + .8, w: .84, h: .2, down: false });
    if (/[A-C]/.test(ch)) { const id = ch.charCodeAt(0) - 64, d = w.doors.find((q) => q.id === id && q.x === x); if (d) d.h++; else w.doors.push({ id, x, y, w: 1, h: 1, open: false, a: 0 }); }
  }));
  w.stone = merge(cells['#'] || []); w.grille = merge(cells['='] || []); w.spikes = (cells['^'] || []).map(([x, y]) => ({ x: x + .12, y: y + .45, w: .76, h: .55 }));
  for (const l of lv.lamps || []) w.lamps.push({ on: true, r: 8, ...l, x0: l.x, y0: l.y, ang: l.ang ?? Math.PI / 2, clock: l.phase || 0, target: 'body', turn: 0 });
  w.safe = { x: w.body.x, y: w.body.y };
  function actor(cx, foot, who) { return { who, x: cx - BW / 2, y: foot - BH, w: BW, h: BH, vx: 0, vy: 0, ground: false, face: 1, coyote: 0, buffer: 0, heat: 0, walk: 0, push: false }; }
  const say = (type, x, y) => w.events.push({ type, x, y });

  /* Light. The body, crates, stone and closed doors block it. Grilles, the shade and hollow blocks do not. */
  function blockers(noBody) { const b = [...w.stone, ...w.doors.filter((d) => !d.open), ...w.crates]; if (!noBody) b.push(w.body); return b; }
  w.blockers = blockers;
  function lit(x, y, list, harmOnly) {
    for (const l of w.lamps) {
      if (!l.on || (harmOnly && !l.harm)) continue;
      const dx = x - l.x, dy = y - l.y; if (dx * dx + dy * dy > l.r * l.r) continue;
      if (l.spread) { let a = Math.atan2(dy, dx) - l.ang; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) > l.spread / 2) continue; }
      if (!list.some((r) => r !== l.crate && !inside(l.x, l.y, r) && hits(l.x, l.y, x, y, r))) return true;
    }
    return false;
  }
  w.lit = (x, y) => lit(x, y, blockers());
  const points = (a) => [[a.x + a.w / 2, a.y + .2], [a.x + a.w / 2, a.y + a.h / 2], [a.x + a.w / 2, a.y + a.h - .15]];

  function lamps(dt) {
    const broken = w.seal, rush = 1 + .22 * broken;
    for (const l of w.lamps) {
      if (l.crate) { l.x = l.crate.x + l.crate.w / 2; l.y = l.crate.y - .35; continue; }
      if (l.harm && w.sealed) { l.on = false; l.warn = 0; continue; }
      l.clock += dt * (l.harm ? rush : 1);
      if (l.to) { const k = (1 - Math.cos(l.clock / l.period * Math.PI * 2)) / 2; l.x = l.x0 + (l.to[0] - l.x0) * k; l.y = l.y0 + (l.to[1] - l.y0) * k; }
      if (l.blink) { // [lit, warning, dark] seconds; the warning comes before the light
        const [on, warn, off] = l.blink, p = l.clock % (on + warn + off), was = l.on; l.on = p >= off + warn; l.warn = p >= off && p < off + warn ? (p - off) / warn : 0;
        if (l.on && !was) say(l.harm ? 'blaze' : 'lampOn', l.x, l.y); if (!l.on && was) say('lampOff', l.x, l.y);
      } else if (l.id) { const p = w.plates.find((q) => q.id === l.id), on = (l.start !== false) !== !!p?.down; if (on !== l.on) say(on ? 'lampOn' : 'lampOff', l.x, l.y); l.on = on; }
      if (l.hunts) { // boss eye: follows you, and from the second seal on also your shade
        l.turn -= dt * rush;
        if (l.turn <= 0) { l.target = l.target === 'body' && w.shade && broken > 0 ? 'shade' : 'body'; l.turn = l.target === 'shade' ? 2.2 : 3.4; say(l.target === 'shade' ? 'huntShade' : 'huntBody', l.x, l.y); }
        if (l.target === 'shade' && !w.shade) { l.target = 'body'; l.turn = 3.4; }
        const a = w[l.target] || w.body, want = Math.atan2(a.y + a.h / 2 - l.y, a.x + a.w / 2 - l.x); let d = Math.atan2(Math.sin(want - l.ang), Math.cos(want - l.ang)); const m = l.hunts * rush * dt; l.ang += Math.max(-m, Math.min(m, d));
      }
    }
  }

  /* Solids for each kind of mover */
  function solids(who) {
    const s = [...w.stone, ...w.doors.filter((d) => !d.open), ...w.tiles.filter((t) => t.solid)];
    if (who !== 'shade') s.push(...w.grille); if (who === 'shade') s.push(...w.crates);
    return s;
  }
  const movers = () => [w.body, w.shade, ...w.crates].filter(Boolean);
  function moveCrate(c, dx, dy) {
    const list = [...solids('crate'), ...w.crates.filter((o) => o !== c), { x: -1, y: 0, w: 1, h: H }, { x: W, y: 0, w: 1, h: H }], old = [c.x, c.y];
    c.x += dx; if (list.some((r) => over(c, r))) c.x = old[0];
    c.y += dy; const f = list.filter((r) => over(c, r)); if (f.length) { c.y = dy > 0 ? Math.min(...f.map((r) => r.y)) - c.h : old[1]; return true; }
    return false;
  }
  function moveActor(a, dt, inp, active) {
    const shade = a.who === 'shade', g = shade ? 30 : 38, jump = shade ? 14.1 : 13.5, top = shade ? 6 : 5.2;
    const dir = active ? (inp.right ? 1 : 0) - (inp.left ? 1 : 0) : 0; if (dir) a.face = dir;
    const acc = (a.ground ? 60 : 38) * dt, want = dir * top; a.vx += Math.max(-acc, Math.min(acc, want - a.vx));
    a.coyote = a.ground ? .09 : a.coyote - dt; a.buffer = active && inp.jumpPress ? .12 : a.buffer - dt;
    if (a.buffer > 0 && a.coyote > 0) { a.vy = -jump; a.coyote = a.buffer = 0; a.ground = false; say(shade ? 'shadeJump' : 'jump', a.x + a.w / 2, a.y + a.h); }
    if (a.vy < 0 && !(active && inp.jump)) a.vy += g * 1.4 * dt; // let go early for a small hop
    a.vy = Math.min(17, a.vy + g * dt);
    const list = solids(a.who); a.push = false;
    let dx = a.vx * dt; const px = a.x; a.x += dx;
    if (!shade) for (const c of w.crates) if (over(a, c)) {
      a.x = px; const d = Math.sign(dx);
      if (a.ground && a.y + a.h > c.y + .3 && dir === d) { const was = c.x; moveCrate(c, dx * .5, 0); const m = c.x - was; a.x = px + m; a.push = Math.abs(m) > 0; a.vx = d * 2.6; } else a.vx = 0;
    }
    for (const r of list) if (over(a, r)) { a.x = dx > 0 ? r.x - a.w : r.x + r.w; a.vx = 0; }
    if (a.x < 0) { a.x = 0; a.vx = 0; } if (a.x + a.w > W) { a.x = W - a.w; a.vx = 0; }
    const py = a.y, wasGround = a.ground, fall = a.vy; a.y += a.vy * dt; a.ground = false;
    const mate = shade ? w.body : w.shade; // you can stand on each other
    if (a.vy > 0 && mate && py + a.h <= mate.y + .02 && over(a, mate)) { a.y = mate.y - a.h; a.vy = 0; a.ground = true; a.onMate = true; } else a.onMate = false;
    for (const r of shade ? list : [...list, ...w.crates]) if (over(a, r)) { if (a.vy > 0) { a.y = r.y - a.h; a.ground = true; } else a.y = r.y + r.h; a.vy = 0; }
    if (a.ground && !wasGround && fall > 5) say(shade ? 'shadeLand' : 'land', a.x + a.w / 2, a.y + a.h);
    if (a.ground) a.walk += Math.abs(a.vx) * dt;
  }
  function endShade(type) { if (!w.shade) return; say(type, w.shade.x + BW / 2, w.shade.y + BH / 2); w.shade = null; w.control = 'body'; w.burn = 0; }
  function hurt(why) {
    if (w.invuln > 0 || w.won) return; const b = w.body; say('hurt', b.x + b.w / 2, b.y + b.h / 2); w.flames--; w.why = why; w.hurtAt = w.t; w.glare = 0;
    if (w.flames <= 0) { w.lost = true; return; }
    endShade('recall'); Object.assign(b, { x: w.safe.x, y: w.safe.y, vx: 0, vy: 0 }); w.invuln = 1.6;
  }
  w.glare = 0;
  w.canSwap = () => !!w.shade && lv.swap !== false && ![...w.grille, ...solids('body'), ...w.crates].some((r) => over(w.shade, r));

  w.step = (dt, inp) => {
    if (w.won || w.lost) return;
    w.t += dt; w.invuln -= dt; const b = w.body;
    if (inp.castPress) {
      if (!w.shade) { w.shade = actor(b.x + b.w / 2, b.y + b.h, 'shade'); w.shade.face = b.face; w.control = 'shade'; w.casts++; say('cast', b.x + b.w / 2, b.y + b.h / 2); } else { w.control = w.control === 'body' ? 'shade' : 'body'; say('switch'); }
    }
    if (inp.recallPress) endShade('recall');
    if (inp.swapPress && w.shade && lv.swap !== false) {
      if (w.canSwap()) { const s = w.shade, [x, y] = [b.x, b.y]; say('swap', x + BW / 2, y + BH / 2); say('swap2', s.x + BW / 2, s.y + BH / 2); Object.assign(b, { x: s.x, y: s.y, vx: 0, vy: 0 }); Object.assign(s, { x, y, vx: 0, vy: 0, heat: 0 }); w.control = 'body'; w.swaps++; } else say('noSwap', w.shade.x + BW / 2, w.shade.y);
    }
    lamps(dt);
    const list = blockers();
    for (const t of w.tiles) { // hollow blocks: 'u' is firm in the dark, 'l' is firm in the light
      const firm = lit(t.x + .5, t.y + .5, list) === (t.kind === 'l'); if (firm !== t.solid && !(firm && movers().some((m) => over(m, t)))) { t.solid = firm; }
      t.a += ((t.solid ? 1 : 0) - t.a) * Math.min(1, dt * 14);
    }
    for (const p of w.plates) { const down = (p.down && lv.latch?.includes(p.id)) || movers().some((m) => over(m, p)); if (down !== p.down) { p.down = down; say(down ? 'plate' : 'plateUp', p.x + .4, p.y); } }
    for (const d of w.doors) { const open = w.plates.some((p) => p.id === d.id && p.down); if (open !== d.open && (open || !movers().some((m) => over(m, d)))) { d.open = open; say(open ? 'door' : 'doorShut', d.x + .5, d.y + d.h / 2); } d.a += ((d.open ? 1 : 0) - d.a) * Math.min(1, dt * 10); }
    for (const c of w.crates) { c.vy = Math.min(15, c.vy + 38 * dt); const f = c.vy; if (moveCrate(c, 0, c.vy * dt)) { c.vy = 0; if (f > 4) say('thud', c.x + .5, c.y + 1); } }
    moveActor(b, dt, inp, w.control === 'body'); if (w.shade) moveActor(w.shade, dt, inp, w.control === 'shade');
    const s = w.shade;
    if (s) { // light burns the shade away
      const n = points(s).filter(([x, y]) => lit(x, y, list)).length; s.heat = Math.max(0, s.heat + (n >= 2 ? dt / .38 : -dt * 2.5)); w.burn = s.heat;
      if (s.heat >= 1) { w.burns++; endShade('burn'); } else if (s.y > H || w.spikes.some((q) => over(s, q))) endShade('recall');
    }
    const seen = points(b).filter(([x, y]) => lit(x, y, blockers(true), true)).length; // only boss light hurts you
    w.glare = Math.max(0, w.glare + (seen >= 2 && w.invuln <= 0 ? dt / 1.15 : -dt * 1.2)); if (w.glare >= 1) hurt('glare');
    if (b.y > H + .5) { w.invuln = 0; hurt('fall'); } else if (w.spikes.some((q) => over(b, q))) hurt('spikes');
    if (b.ground && !b.onMate && w.stone.some((r) => Math.abs(r.y - b.y - b.h) < .02 && b.x + b.w / 2 > r.x + .2 && b.x + b.w / 2 < r.x + r.w - .2) && !w.lamps.some((l) => l.harm && l.on)) w.safe = { x: b.x, y: b.y };
    for (const a of [b, w.shade]) if (a) {
      if (w.glyph && !w.glyph.got && over(a, w.glyph)) { w.glyph.got = true; say('glyph', w.glyph.x + .4, w.glyph.y + .4); }
      for (const q of w.seals) if (!q.broken && over(a, q)) { q.broken = true; w.seal++; say('seal', q.x + .4, q.y + .4); if (w.seal === w.seals.length) { w.sealed = true; say('bossDown'); } }
    }
    w.ready = w.seal === w.seals.length;
    if (w.ready && b.ground && over({ x: b.x + b.w / 2 - .05, y: b.y, w: .1, h: b.h }, w.exit)) { w.won = true; say('win', w.exit.x + .45, w.exit.y + 1); }
  };
  lamps(0);
  return w;
}
