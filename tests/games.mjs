// Plays every original game with real input (keyboard/mouse on desktop, touch on a phone).
// node tests/games.mjs [slug ...]   SHOTS=dir saves screenshots.
import { playwright, serve, check, finish, watch } from './lib.mjs';
const { chromium, devices } = playwright();
const site = await serve(), browser = await chromium.launch();
const only = process.argv.slice(2), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = { '0,-1': 'ArrowUp', '0,1': 'ArrowDown', '-1,0': 'ArrowLeft', '1,0': 'ArrowRight' };
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

async function open(slug, mobile, option) {
  const ctx = await browser.newContext(mobile ? devices['Pixel 7'] : { viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage(); watch(page, `${slug}${mobile ? ' (phone)' : ''}`);
  await page.goto(`${site.base}/games/${slug}/`);
  check(await page.locator('.player iframe').count() === 0, `${slug}: nothing loads before Play`);
  await page.locator('[data-start]').click();
  const el = await page.waitForSelector('.player iframe'), f = await el.contentFrame();
  await f.waitForFunction(() => window.nexivoGame); await page.waitForSelector('.loading', { state: 'hidden' });
  const start = option ? f.getByRole('button', { name: option }) : f.locator('#over .go button').first();
  await start[mobile ? 'tap' : 'click'](); await f.waitForFunction(() => nexivoGame.state === 'playing');
  const cdp = await ctx.newCDPSession(page);
  const s = {
    page, f, ctx, slug,
    peek: () => f.evaluate(() => ({ ...nexivoGame.peek(), score: nexivoGame.score, state: nexivoGame.state, t: nexivoGame.t })),
    key: (k) => page.keyboard.press(k),
    // logical game coordinates to page coordinates
    async at(x, y) { const b = await f.locator('canvas').boundingBox(), w = await f.evaluate(() => nexivoGame.w); return [b.x + x * b.width / w, b.y + y * b.width / w]; },
    async drag(pts, touch = mobile, pause = 8) {
      const p = []; for (const q of pts) p.push(await s.at(...q));
      const go = (type, q) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q[0], y: q[1] }] : [] });
      if (touch) { await go('touchStart', p[0]); for (const q of p.slice(1)) { await go('touchMove', q); await sleep(pause); } await go('touchEnd'); } else { await page.mouse.move(...p[0]); await page.mouse.down(); for (const q of p.slice(1)) await page.mouse.move(...q, { steps: 3 }); await page.mouse.up(); }
    },
    async tap(x, y) { const p = await s.at(x, y); mobile ? await page.touchscreen.tap(...p) : await page.mouse.click(...p); },
    async shot(n) { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${slug}-${n}.png` }); },
  };
  return s;
}
/** Every game: pause, resume, restart from the page button, and game over screen when it has one. */
async function common(s) {
  const st = () => s.f.evaluate(() => nexivoGame.state);
  if (await st() !== 'playing') { await sleep(400); await s.f.evaluate(() => document.activeElement?.blur()); await s.page.locator('[data-restart]').click(); await sleep(60); }
  await s.f.locator('canvas').focus(); await s.key('p'); check(await st() === 'paused', `${s.slug}: pauses`); await sleep(400);
  await s.key('p'); check(await st() === 'playing', `${s.slug}: resumes`);
  await s.page.locator('[data-restart]').click(); await sleep(60);
  const r = await s.f.evaluate(() => ({ s: nexivoGame.state, n: nexivoGame.score, t: nexivoGame.t }));
  check(r.s === 'playing' && r.t < 1 && r.n < 5, `${s.slug}: page Restart button restarts`, JSON.stringify(r));
}
async function over(s, name, rate = 1) {
  await s.f.evaluate((r) => { nexivoGame.rate = r; }, rate);
  const ok = await s.f.waitForFunction(() => nexivoGame.state === 'over', null, { timeout: 30000 }).then(() => true, () => false);
  await s.f.evaluate(() => { nexivoGame.rate = 1; });
  check(ok && await s.f.locator('#over .go button').first().isVisible(), `${s.slug}: ${name}`);
}
const path = (from, to, blocked) => { const seen = new Map([[`${from}`, null]]), q = [from]; while (q.length) { const c = q.shift(); if (`${c}` === `${to}`) { let k = c, prev; while ((prev = seen.get(`${k}`)) && `${prev}` !== `${from}`) k = prev; return `${k}` === `${from}` ? null : [k[0] - from[0], k[1] - from[1]]; } for (const [a, b] of DIRS) { const n = [c[0] + a, c[1] + b]; if (!seen.has(`${n}`) && !blocked(...n)) { seen.set(`${n}`, c); q.push(n); } } } return null; };

async function snake(s, mobile) {
  await s.f.evaluate(() => { nexivoGame.rate = 0.5; }); // half speed, so a busy test machine cannot miss a turn
  for (let i = 0, last = ''; i < 1500; i++) {
    const p = await s.peek(); if (p.state !== 'playing' || p.score >= 60) break;
    const body = new Set(p.snake.slice(0, -1).map(String)), free = (x, y) => x < 0 || y < 0 || x > 19 || y > 19 || body.has(`${x},${y}`);
    const h = p.snake[0]; if (`${h}` === last) { await sleep(8); continue; } last = `${h}`;
    const d = path(h, p.food, free) || DIRS.find(([a, b]) => !free(h[0] + a, h[1] + b)); if (!d || `${d}` === `${p.dir}`) continue;
    if (mobile) await s.drag([[240, 240], [240 + d[0] * 40, 240 + d[1] * 40]], true, 0); else await s.key(KEY[`${d}`]);
  }
  const p = await s.peek(); check(p.score >= 30, `${s.slug}: eats food with ${mobile ? 'swipes' : 'keys'}`, `score ${p.score}`); await s.shot(mobile ? 'phone' : 'play');
  if (!mobile) await over(s, 'ends at a wall');
}
async function blocks(s, mobile) {
  let n = 0, best = 0;
  for (let i = 0; i < 90; i++) {
    const p = await s.peek(); if (p.state !== 'playing') break; best = p.score; let move = null;
    const fit = (q, X, Y) => q.s.every((r, y) => r.every((v, x) => !v || p.grid[Y + y]?.[X + x] === null));
    p.tray.forEach((q, k) => { if (!q) return; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (fit(q, x, y)) { const g = p.grid.map((r) => r.slice()); q.s.forEach((r, b) => r.forEach((v, a) => { if (v) g[y + b][x + a] = 1; })); let l = 0; for (let j = 0; j < 8; j++) l += g[j].every(Boolean) + g.every((r) => r[j]); const v = l * 100 + (p.score > 250 || i > 40 ? -1 : 1) * (y * 2 + q.s.length); if (!move || v > move.v) move = { v, k, x, y, q }; } });
    if (!move) break; const { k, x, y, q } = move, w = q.s[0].length * 56, h = q.s.length * 56; n++;
    await s.drag([[80 + k * 160, 560], [80 + k * 160, 500], [16 + x * 56 + w / 2, 16 + y * 56 + h + 30]]);
    const a = await s.peek(); if (a.score <= p.score) { check(false, `${s.slug}: dropped piece is placed`, JSON.stringify([k, x, y, q.s])); break; }
    if (i === 14) await s.shot(mobile ? 'phone' : 'play'); if (mobile && i > 12) break;
  }
  check(n > 8 && best > 20, `${s.slug}: places pieces by drag`, `${n} moves, score ${best}`);
  if (mobile) return; if (n < 90) await over(s, 'ends when nothing fits');
  await sleep(400); await s.key('Enter'); await sleep(50); await s.f.locator('canvas').focus(); await s.key('1'); await s.key('ArrowDown'); await s.key('Enter'); check((await s.peek()).score > 0, `${s.slug}: keyboard placement`);
}
async function defender(s, mobile) {
  if (mobile) { const pts = []; for (let i = 0; i < 160; i++) pts.push([240 + Math.sin(i / 9) * 190, 540]); await s.drag(pts, true, 45); await s.shot('phone'); const p = await s.peek(); check(p.score > 0, `${s.slug}: drag flies and fires`, `score ${p.score}`); return; }
  await s.page.keyboard.down('Space'); let held = '';
  for (let i = 0; i < 500; i++) { const p = await s.peek(); if (p.state !== 'playing' || p.wave > 2) break; const t = [...p.foes].sort((a, b) => b.y - a.y)[0]; const want = !t ? '' : t.x > p.ship.x + 9 ? 'ArrowRight' : t.x < p.ship.x - 9 ? 'ArrowLeft' : ''; if (want !== held) { if (held) await s.page.keyboard.up(held); if (want) await s.page.keyboard.down(want); held = want; } await sleep(25); if (i === 200) await s.shot('play'); }
  if (held) await s.page.keyboard.up(held); await s.page.keyboard.up('Space'); const p = await s.peek(); check(p.score > 100 && p.wave >= 2, `${s.slug}: clears a wave`, `score ${p.score} wave ${p.wave}`); await over(s, 'ends when lives run out');
}
async function memory(s, mobile) {
  for (let i = 0; i < 40; i++) {
    const p = await s.peek(); if (p.level > 0) break; if (p.wait > 0) { await sleep(60); continue; }
    const a = p.cards.findIndex((c) => !c.done), b = p.cards.findIndex((c, k) => k > a && !c.done && c.id === p.cards[a].id); if (a < 0) { await sleep(100); continue; }
    for (const k of [a, b]) await s.tap(p.ox + (k % p.cols + .5) * p.size, p.oy + (Math.floor(k / p.cols) + .5) * p.size); await sleep(60); if (i === 3) { await sleep(200); await s.shot(mobile ? 'phone' : 'play'); }
  }
  const p = await s.peek(); check(p.level === 1 && p.score > 1000, `${s.slug}: clears level one`, JSON.stringify([p.level, p.score])); if (mobile) return;
  await s.key('ArrowRight'); await s.key('Enter'); check((await s.peek()).cards.some((c) => c.up), `${s.slug}: keyboard flips a card`);
  for (const end = Date.now() + 25000; Date.now() < end;) { const q = await s.peek(); if (q.state !== 'playing' || q.moves <= 0) break; if (q.wait > 0) { await sleep(40); continue; } const o = q.open.length ? q.cards[q.open[0]].id : -1, k = q.cards.findIndex((c, n) => !c.up && c.id !== o); await s.tap(q.ox + (k % q.cols + .5) * q.size, q.oy + (Math.floor(k / q.cols) + .5) * q.size); }
  await over(s, 'ends when moves run out');
}
async function racer(s, mobile) {
  let held = 0; const cdp = await s.ctx.newCDPSession(s.page), L = await s.at(90, 500), R = await s.at(330, 500);
  const steer = async (d) => { if (d === held) return; if (mobile) { if (held) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); if (d) { const q = d < 0 ? L : R; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: q[0], y: q[1] }] }); } } else { if (held) await s.page.keyboard.up(held < 0 ? 'a' : 'd'); if (d) await s.page.keyboard.down(d < 0 ? 'a' : 'd'); } held = d; };
  let p; for (let i = 0; i < 3000; i++) { p = await s.peek(); if (p.state !== 'playing' || p.dist > (mobile ? 3500 : 6000)) break; const lanes = [86, 169, 251, 334], risk = (x) => p.cars.filter((c) => Math.abs(c.x - x) < 45 && c.y > 60 && c.y < 620).length * 500 + Math.abs(x - p.car.x); const t = lanes.sort((a, b) => risk(a) - risk(b))[0]; await steer(Math.abs(t - p.car.x) < 12 ? 0 : Math.sign(t - p.car.x)); await sleep(20); if (i === 220) await s.shot(mobile ? 'phone' : 'play'); }
  await steer(0); check(p.dist > 3000 && p.score > 20, `${s.slug}: drives and dodges`, `dist ${Math.round(p.dist)} score ${p.score} hull ${p.car.hull}`); if (!mobile) await over(s, 'ends after three crashes', 4);
}
async function maze(s, mobile) {
  let last = ''; for (let i = 0; i < 1600; i++) {
    const p = await s.peek(); if (p.state !== 'playing' || p.level > 1) break; const h = [p.hero.x, p.hero.y]; if (p.hero.k < .8 && !mobile) { await sleep(8); continue; }
    const wall = (x, y) => p.map[y]?.[x] !== 0, goal = p.gems[0] || p.exit, d = path(h, goal, wall); if (!d) { await sleep(10); continue; }
    if (mobile) { if (`${d}${h}` !== last) { last = `${d}${h}`; await s.drag([[240, 300], [240 + d[0] * 50, 300 + d[1] * 50]], true, 0); } else await sleep(15); } else { await s.page.keyboard.down(KEY[`${d}`]); await sleep(20); await s.page.keyboard.up(KEY[`${d}`]); } if (i === 25) await s.shot(mobile ? 'phone' : 'play');
  }
  const p = await s.peek(); check(p.level === 2 && p.score >= 200, `${s.slug}: collects crystals and finishes level one with ${mobile ? 'swipes' : 'keys'}`, JSON.stringify([p.level, p.score, p.gems.length])); if (!mobile) await over(s, 'ends when time runs out', 8);
}
async function duel(s, mobile) {
  for (let i = 0; i < 400; i++) { const p = await s.peek(); if (p.done || p.state !== 'playing') break; if (p.turn !== 1 || p.fall) { await sleep(80); continue; } const col = [3, 2, 4, 1, 5, 0, 6].find((x) => !p.b[0][x]); await s.tap(16 + (col + .5) * 64, 250); await sleep(60); if (p.b.flat().filter(Boolean).length === 6) await s.shot(mobile ? 'phone' : 'play'); }
  const p = await s.peek(); check(p.b.flat().filter((v) => v === 2).length >= 2, `${s.slug}: computer answers`); await over(s, 'round ends with a result', 4); if (mobile) return; await s.shot('over');
  await sleep(400); await s.f.getByRole('button', { name: 'Two players' }).click(); await s.f.locator('canvas').focus(); for (const k of [1, 2, 1, 2, 1, 2, 1]) { await s.key(`${k}`); await sleep(120); for (let i = 0; i < 60 && (await s.peek()).fall; i++) await sleep(80); } await over(s, 'two-player round'); check((await s.f.locator('#over h1').textContent()) === 'Player 1 wins', `${s.slug}: detects a vertical line`);
}
async function hoop(s, mobile) {
  let shots = 0; for (let i = 0; i < 300 && shots < (mobile ? 2 : 4); i++) {
    const p = await s.peek(); if (p.state !== 'playing') break; if (p.ball.fly) { await sleep(60); continue; }
    let best = null; for (let a = -2.4; a < -.7; a += .01) for (let q = .3; q <= 1; q += .02) { const v = 480 + q * 720; let x = p.ball.x, y = p.ball.y, vx = Math.cos(a) * v, vy = Math.sin(a) * v, py; for (let t = 0; t < 180; t++) { py = y; vy += 1150 / 120; x += vx / 120; y += vy / 120; if (x < 24 || x > 456) break; if (vy > 0 && py < p.hoop.y && y >= p.hoop.y) { const e = Math.abs(x - p.hoop.x) - vy / 200; if (!best || e < best.e) best = { e, a, q }; break; } } }
    const bx = 240, by = 380, d = best.q * 190; await s.drag([[bx, by], [bx - Math.cos(best.a) * d / 2, by - Math.sin(best.a) * d / 2], [bx - Math.cos(best.a) * d, by - Math.sin(best.a) * d]]); shots++; await sleep(500); if (shots === 2) await s.shot(mobile ? 'phone' : 'play');
  }
  await sleep(2500); const p = await s.peek(); check(p.made >= (mobile ? 1 : 2), `${s.slug}: aimed shots go in`, `${p.made}/${shots}`); if (mobile) return;
  for (let i = 0; i < 12; i++) { if ((await s.peek()).state !== 'playing') break; await s.page.keyboard.down('ArrowDown'); await sleep(900); await s.page.keyboard.up('ArrowDown'); await s.key('Space'); await sleep(1500); } await over(s, 'ends after three misses');
}
async function maths(s, mobile) {
  for (let i = 0; i < 12; i++) { const p = await s.peek(); if (p.lock > 0) { await sleep(60); i--; continue; } const k = p.q.opts.indexOf(p.q.a); if (mobile) await s.tap(p.BX[k % 2] + 100, p.BY[k >> 1] + 50); else await s.key(`${k + 1}`); await sleep(260); if (i === 5) await s.shot(mobile ? 'phone' : 'play'); }
  let p = await s.peek(); check(p.score >= 200, `${s.slug}: right answers score`, `${p.score}`); if (mobile) return;
  const was = p.left; await sleep(300); p = await s.peek(); await s.key(`${p.q.opts.findIndex((o) => o !== p.q.a) + 1}`); await sleep(50); check((await s.peek()).left < was - 2.9, `${s.slug}: wrong answer costs time`); await over(s, 'ends when the clock runs out', 8);
}
async function mandala(s, mobile) {
  await s.drag([[300, 260], [340, 200], [300, 120], [260, 60]]); await s.f.getByRole('button', { name: 'Blue ink' }).click(); await s.drag([[330, 290], [420, 260], [470, 300]]); check((await s.peek()).strokes.length === 2, `${s.slug}: draws`); await s.shot(mobile ? 'phone' : 'play');
  await s.f.getByRole('button', { name: 'Undo' }).click(); check((await s.peek()).strokes.length === 1, `${s.slug}: undo`);
  const [d] = await Promise.all([s.page.waitForEvent('download'), s.f.getByRole('button', { name: 'Save picture' }).click()]); check(d.suggestedFilename() === 'nexivo-mandala.png', `${s.slug}: saves a picture`);
  if (!mobile) { await s.f.locator('canvas').focus(); await s.page.keyboard.down('ArrowUp'); await s.page.keyboard.down('Space'); await sleep(200); await s.page.keyboard.up('Space'); await s.page.keyboard.up('ArrowUp'); check((await s.peek()).strokes.length === 2, `${s.slug}: keyboard pen`); }
}
const all = { 'neon-snake': [snake], 'block-puzzle': [blocks], 'space-defender': [defender], 'memory-match': [memory], 'neon-racer': [racer], 'lantern-maze': [maze], 'four-line-duel': [duel, 'Easy computer'], 'hoop-shot': [hoop], 'math-sprint': [maths, 'Standard'], 'mandala-studio': [mandala] };
const jobs = Object.entries(all).filter(([k]) => !only.length || only.includes(k)).flatMap(([slug, [play, option]]) => [false, true].map((m) => async () => {
  const t = Date.now(); try { const s = await open(slug, m, option); await play(s, m); await common(s); await s.ctx.close(); } catch (e) { check(false, `${slug}${m ? ' (phone)' : ''} crashed`, e.message.split('\n').slice(0, 3).join(' ')); } if (process.env.TIME) console.log(slug, m, Date.now() - t);
}));
const size = Number(process.env.WORKERS) || 4; await Promise.all(Array.from({ length: size }, async () => { while (jobs.length) await jobs.shift()(); }));
await browser.close(); site.close(); finish('games');
