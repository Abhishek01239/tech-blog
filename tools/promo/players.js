// Automated players used to record promo clips. They run inside the real game page and use the
// same input a person does: key presses and pointer drags. Nothing in the game itself is changed.
window.promoPlayers = (() => {
  const g = window.nexivoGame, stage = document.getElementById('stage'), canvas = g.canvas, finger = Object.assign(document.createElement('div'), { id: 'finger', hidden: true });
  document.body.append(finger);
  const send = (type, x, y) => { const r = canvas.getBoundingClientRect(), k = r.width / g.w, X = r.left + x * k, Y = r.top + y * k; finger.style.left = `${X}px`; finger.style.top = `${Y}px`; canvas.dispatchEvent(new PointerEvent(type, { clientX: X, clientY: Y, buttons: type === 'pointerup' ? 0 : 1, pointerId: 1, bubbles: true, cancelable: true })); };
  const press = (k) => { dispatchEvent(new KeyboardEvent('keydown', { key: k })); dispatchEvent(new KeyboardEvent('keyup', { key: k })); };
  const hold = (want) => { for (const k of ['left', 'right', 'up', 'down', 'space']) want.includes(k) ? g.keys.add(k) : g.keys.delete(k); };
  const ease = (t) => t * t * (3 - 2 * t);
  // A queue of timed actions: wait, tap, or drag along points.
  const hand = () => { let q = [], t = 0; const add = (d, fn) => q.push([d, fn]); return {
    get busy() { return q.length > 0; },
    wait: (d) => add(d, () => {}),
    tap: (x, y) => { add(.09, (k, s) => { finger.hidden = false; if (s) send('pointerdown', x, y); }); add(.02, (k, s) => { if (s) { send('pointerup', x, y); finger.hidden = true; } }); },
    drag: (pts, d) => { add(d, (k, s) => { finger.hidden = false; if (s) send('pointerdown', ...pts[0]); const f = ease(k) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), u = f - i; send('pointermove', pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u); }); add(.02, (k, s) => { if (s) { send('pointerup', ...pts.at(-1)); finger.hidden = true; } }); },
    run(dt) { if (!q.length) return; const [d, fn] = q[0], first = t === 0; t += dt; fn(Math.min(1, t / d), first); if (t >= d) { q.shift(); t = 0; } },
  }; };
  const D4 = [[1, 0], [0, 1], [-1, 0], [0, -1]], NAME = { '1,0': 'ArrowRight', '-1,0': 'ArrowLeft', '0,1': 'ArrowDown', '0,-1': 'ArrowUp' };
  const route = (from, to, blocked) => { const seen = new Map([[`${from}`, null]]), q = [from]; while (q.length) { const c = q.shift(); if (`${c}` === `${to}`) { let k = c, prev; while ((prev = seen.get(`${k}`)) && `${prev}` !== `${from}`) k = prev; return `${k}` === `${from}` ? null : [k[0] - from[0], k[1] - from[1]]; } for (const [a, b] of D4) { const n = [c[0] + a, c[1] + b]; if (!seen.has(`${n}`) && !blocked(...n)) { seen.set(`${n}`, c); q.push(n); } } } return null; };
  const h = hand();

  return {
    'neon-racer'() {
      const Y = 540, L = 45, R = 375;
      return () => {
        const { car, cars, cells } = g.peek(), live = cars.filter((o) => o.y < Y + 78), near = live.slice().sort((a, b) => b.y - a.y), row = near.filter((o) => near[0].y - o.y < 170);
        let best = car.x, bc = 1e9; for (let x = L + 21; x <= R - 21; x += 3) { let k = Math.abs(x - car.x) * .12; for (const o of row) { const d = Math.abs(o.x - x); if (d < 43) k += 900; else if (d > 45 && d < 56) k -= 26; if (Math.abs(o.y - Y) < 92 && (o.x - car.x) * (o.x - x) < 0) k += 5000; } for (const o of live) if (!row.includes(o) && o.y > Y - 420 && Math.abs(o.x - x) < 43) k += 12; for (const o of cells) if (o.y < Y + 20 && o.y > 40 && Math.abs(o.x - x) < 26) k -= 40; if (k < bc) { bc = k; best = x; } }
        const e = best - (car.x + car.v * .07); hold(e < -5 ? ['left'] : e > 5 ? ['right'] : []);
      };
    },
    'neon-snake'() {
      let last = '';
      return () => {
        const p = g.peek(), s = p.snake, head = s[0]; if (`${head}` === last) return; last = `${head}`;
        const body = new Set(s.slice(0, -1).map(String)), bad = (x, y) => x < 0 || y < 0 || x > 19 || y > 19 || body.has(`${x},${y}`);
        const room = (x, y) => { const seen = new Set([`${x},${y}`]), q = [[x, y]]; while (q.length && seen.size < 420) { const c = q.pop(); for (const [a, b] of D4) { const n = [c[0] + a, c[1] + b]; if (!bad(...n) && !seen.has(`${n}`)) { seen.add(`${n}`); q.push(n); } } } return seen.size; };
        const near = p.bonus && p.bonus.left > 2.2 ? p.bonus.p : p.food; let d = route(head, near, bad) || route(head, p.food, bad);
        const opts = D4.filter(([a, b]) => !bad(head[0] + a, head[1] + b)).map((o) => [o, room(head[0] + o[0], head[1] + o[1])]).sort((a, b) => b[1] - a[1]);
        if (!opts.length) return; if (!d || (opts.find(([o]) => `${o}` === `${d}`)?.[1] ?? 0) < Math.min(opts[0][1], s.length + 6)) d = opts[0][0];
        if (`${d}` !== `${p.dir}`) press(NAME[`${d}`]);
      };
    },
    'hoop-shot'() {
      return (dt) => {
        h.run(dt); const p = g.peek(); if (h.busy || p.ball.fly) return; const PULL = .62, moving = p.made >= 5, v0 = moving ? p.hoop.dir * Math.min(150, 40 + p.made * 5) : 0;
        const at = (t) => { let x = p.hoop.x + v0 * t; if (x > 390) x = 780 - x; if (x < 90) x = 180 - x; return x; };
        let best = null; for (let a = -2.5; a < -.64; a += .012) for (let q = .45; q <= 1; q += .012) { const v = 480 + q * 720; let { x, y } = p.ball, vx = Math.cos(a) * v, vy = Math.sin(a) * v, py; for (let t = 0; t < 400; t++) { py = y; vy += 1150 / 240; x += vx / 240; y += vy / 240; if (x < 24 || x > 456) break; if (vy > 0 && py < p.hoop.y && y >= p.hoop.y) { const e = Math.abs(x - at(PULL + .32 + t / 240)) - vy / 160; if (!best || e < best.e) best = { e, a, q }; break; } } }
        const d = best.q * 190, bx = p.ball.x, by = Math.min(p.ball.y - 40, 420); h.wait(.28); h.drag([[bx, by], [bx - Math.cos(best.a) * d, by - Math.sin(best.a) * d]], PULL);
      };
    },
    'space-defender'() {
      return () => {
        const { ship, foes, bolts } = g.peek(), t = foes.slice().sort((a, b) => (b.y + b.v * .8) - (a.y + a.v * .8))[0]; let x = t ? t.x + (t.type === 'weaver' ? Math.cos(t.a) * 70 * 3 * .35 : 0) : 240;
        const danger = [...bolts.map((b) => [b.x + b.vx * .25, b.y + b.vy * .25, 34]), ...foes.filter((f) => f.y > 420).map((f) => [f.x, f.y + f.v * .3, f.r + 26])].filter(([a, b, r]) => Math.abs(b - ship.y) < r + 26 && Math.abs(a - ship.x) < r).sort((a, b) => b[1] - a[1])[0];
        if (danger) x = ship.x + (danger[0] >= ship.x ? -1 : 1) * 60 * (ship.x < 60 ? -1 : ship.x > 420 ? -1 : 1);
        hold(['space', ...(x > ship.x + 6 ? ['right'] : x < ship.x - 6 ? ['left'] : [])]);
      };
    },
    'block-puzzle'() {
      return (dt) => {
        h.run(dt); if (h.busy) return; const p = g.peek(); let move = null;
        const fit = (gr, q, X, Y) => q.s.every((r, y) => r.every((v, x) => !v || gr[Y + y]?.[X + x] === null));
        p.tray.forEach((q, k) => { if (q) for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (fit(p.grid, q, x, y)) {
          const n = p.grid.map((r) => r.slice()); q.s.forEach((r, b) => r.forEach((v, a) => { if (v) n[y + b][x + a] = 1; })); const rows = [], cols = []; for (let j = 0; j < 8; j++) { if (n[j].every(Boolean)) rows.push(j); if (n.every((r) => r[j])) cols.push(j); }
          rows.forEach((j) => n[j].fill(null)); cols.forEach((j) => n.forEach((r) => { r[j] = null; })); let v = (rows.length + cols.length) * 60, holes = 0, edges = 0; for (let b = 0; b < 8; b++) for (let a = 0; a < 8; a++) { const e = n[b][a] === null; if (e && D4.every(([i, j]) => n[b + j]?.[a + i] !== null)) holes++; if (a < 7 && e !== (n[b][a + 1] === null)) edges++; if (b < 7 && e !== (n[b + 1][a] === null)) edges++; }
          v -= holes * 14 + edges * 2; const S5 = [[1, 1, 1], [1, 1, 1], [1, 1, 1]]; let big = false; for (let b = 0; b < 6; b++) for (let a = 0; a < 6; a++) big ||= fit(n, { s: S5 }, a, b); if (!big) v -= 25; if (!move || v > move.v) move = { v, k, x, y, q };
        } });
        if (!move) return; const { k, x, y, q } = move, w = q.s[0].length * 56, t = q.s.length * 56; h.wait(.12); h.drag([[80 + k * 160, 560], [80 + k * 160, 500], [16 + x * 56 + w / 2, 16 + y * 56 + t + 30]], .56); h.wait(.1);
      };
    },
    'math-sprint'() {
      let seen = null; return (dt) => { h.run(dt); const p = g.peek(); if (h.busy || p.lock > 0 || p.q === seen) return; seen = p.q; const k = p.q.opts.indexOf(p.q.a); h.wait(.95); h.tap(p.BX[k % 2] + 105, p.BY[k >> 1] + 62); };
    },
    'lantern-maze'() {
      return () => { const p = g.peek(), H = [p.hero.x, p.hero.y], wall = (x, y) => p.map[y]?.[x] !== 0; const len = (to) => { let c = H, n = 0; while (`${c}` !== `${to}` && n < 200) { const d = route(c, to, wall); if (!d) return 999; c = [c[0] + d[0], c[1] + d[1]]; n++; } return n; };
        if (p.hero.k < .85) return; const goal = p.gems.length ? p.gems.map((q) => [q, len(q)]).sort((a, b) => a[1] - b[1])[0][0] : p.exit, d = route(H, goal, wall); hold(d ? [{ '1,0': 'right', '-1,0': 'left', '0,1': 'down', '0,-1': 'up' }[`${d}`]] : []); };
    },
    'memory-match'() {
      const known = new Map(); let deck = null; // it only remembers cards it has already turned over
      return (dt) => { h.run(dt); const p = g.peek(); if (p.cards !== deck) { deck = p.cards; known.clear(); } p.cards.forEach((c, i) => { if (c.up) known.set(i, c.id); }); if (h.busy || p.wait !== 0) return;
        const idle = p.cards.map((c, i) => i).filter((i) => !p.cards[i].done && !p.cards[i].up); if (!idle.length) return; const fresh = idle.filter((i) => !known.has(i)); let k;
        if (p.open.length) { const id = p.cards[p.open[0]].id; k = idle.find((i) => known.get(i) === id) ?? fresh[Math.floor(fresh.length / 2)]; } else k = idle.find((i) => known.has(i) && idle.some((j) => j !== i && known.get(j) === known.get(i))) ?? fresh[0] ?? idle[0];
        h.wait(.16); h.tap(p.ox + (k % p.cols + .5) * p.size, p.oy + (Math.floor(k / p.cols) + .5) * p.size); };
    },
    'four-line-duel'() {
      const win = (b, v) => { for (let y = 0; y < 6; y++) for (let x = 0; x < 7; x++) for (const [a, c] of [[1, 0], [0, 1], [1, 1], [1, -1]]) if ([0, 1, 2, 3].every((i) => b[y + c * i]?.[x + a * i] === v)) return true; return false; };
      const drop = (b, x, v) => { for (let y = 5; y >= 0; y--) if (!b[y][x]) { const n = b.map((r) => r.slice()); n[y][x] = v; return n; } return null; }, ORDER = [3, 2, 4, 1, 5, 0, 6];
      const val = (b) => { let s = 0; for (let y = 0; y < 6; y++) for (let x = 0; x < 7; x++) for (const [a, c] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const l = [0, 1, 2, 3].map((i) => b[y + c * i]?.[x + a * i]); if (l.includes(undefined)) continue; const m = l.filter((v) => v === 1).length, o = l.filter((v) => v === 2).length; if (!o) s += [0, 1, 6, 30, 999][m]; if (!m) s -= [0, 1, 7, 34, 999][o]; } return s; };
      const search = (b, n, v, a, z) => { if (win(b, v === 1 ? 2 : 1)) return v === 1 ? -9e4 - n : 9e4 + n; if (!n) return val(b); let best = v === 1 ? -1e9 : 1e9; for (const x of ORDER) { const m = drop(b, x, v); if (!m) continue; const s = search(m, n - 1, 3 - v, a, z); if (v === 1) { best = Math.max(best, s); a = Math.max(a, s); } else { best = Math.min(best, s); z = Math.min(z, s); } if (a >= z) break; } return Math.abs(best) === 1e9 ? 0 : best; };
      return (dt) => { h.run(dt); const p = g.peek(); if (h.busy || p.done || p.turn !== 1 || p.fall) return; let pick = null; for (const x of ORDER) { const m = drop(p.b, x, 1); if (m) { const s = search(m, 4, 2, -1e9, 1e9); if (!pick || s > pick[1]) pick = [x, s]; } } h.wait(.32); h.tap(16 + (pick[0] + .5) * 64, 250); };
    },
    'mandala-studio'() {
      const ink = (n) => [...document.querySelectorAll('#bar button')].find((b) => b.getAttribute('aria-label') === `${n} ink`)?.click(), button = (s) => [...document.querySelectorAll('#bar button')].find((b) => b.textContent.startsWith(s))?.click();
      const all = ['Pink', 'Violet', 'Blue', 'Green', 'Yellow', 'Orange', 'Red'].sort(() => Math.random() - .5), R = () => Math.random(); let i = 0;
      return (dt) => { h.run(dt); if (h.busy || i > 13) return; ink(all[i % all.length]); if (i % 3 === 2) button('Brush'); const a0 = R() * 6.28, r0 = [40, 150, 95, 215, 60, 180, 120][i % 7], span = [.5, .42, .7, .4][i % 4], amp = 18 + R() * 40, out = 35 + R() * 45, waves = 1 + Math.floor(R() * 3), pts = [];
        for (let k = 0; k <= 26; k++) { const u = k / 26, r = Math.min(285, r0 + out * u + Math.sin(u * Math.PI * waves) * amp), a = a0 + (u - .5) * span * (i % 2 ? 1 : -1); pts.push([300 + Math.cos(a) * r, 300 + Math.sin(a) * r]); } h.wait(.12); h.drag(pts, .86); i++; };
    },
  };
})();
