// Shadow Shift: every room and every mirrored daily room can be finished, then real play in a browser.
// node tests/shadow-shift.mjs [rules|desktop|phone]
import { playwright, serve, check, finish, watch } from './lib.mjs';
import { SOLUTIONS, bot } from './shadow-shift-bot.mjs';
import { createWorld, mirror, STEP } from '../assets/originals/shadow-shift/world.js';
import { LEVELS } from '../assets/originals/shadow-shift/levels.js';
const only = process.argv[2], want = (k) => !only || only === k, sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function play(level, steps) {
  const w = createWorld(level), run = bot(w, steps, STEP); let idle = 0, stuck = '';
  for (let k = 0; k < 120 / STEP && !w.won && !w.lost && idle < 240 && !stuck; k++) { const n = run(); stuck = n.stuck || ''; idle += n.idle ? 1 : 0; w.step(STEP, n); w.events.length = 0; }
  return { won: w.won, coin: w.glyph.got, t: w.t, flames: w.flames, why: stuck || w.why || 'ended early' };
}
if (want('rules')) LEVELS.forEach((l, i) => {
  const n = `room ${i + 1} ${l.name}`, r = play(l, SOLUTIONS[i]);
  check(r.won, `${n}: can be finished`, r.why); check(r.coin, `${n}: sun coin can be reached`); check(r.t <= l.par, `${n}: star time is fair`, `${r.t.toFixed(1)} of ${l.par}`);
  if (i > 0 && !l.boss) { const m = play({ ...mirror(l), flames: 1 }, SOLUTIONS[i]); check(m.won && m.t < l.par * 2, `${n}: mirrored daily can be finished in time`, `${m.why} ${m.t.toFixed(1)}`); }
  const idle = createWorld(l); for (let k = 0; k < 20 / STEP; k++) idle.step(STEP, {}); check(!idle.won && !idle.lost, `${n}: standing still neither wins nor loses`, idle.why);
});

const KEY = 'nexivo:save:shadow-shift', done = JSON.stringify({ rooms: Object.fromEntries(LEVELS.map((_, i) => [i, { stars: [true, false, false], score: 1000, time: 40 }])), form: 0, feats: {}, daily: {}, last: 0, seen: 0 });
async function visit(site, browser, opt, name, seed) {
  const ctx = await browser.newContext(opt), page = await ctx.newPage(); watch(page, name); if (seed) await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, seed]);
  await page.goto(`${site.base}/originals/shadow-shift/`); await page.locator('[data-start]').click();
  const f = await (await page.waitForSelector('.player iframe')).contentFrame(); await f.waitForFunction(() => window.nexivoGame); await page.waitForSelector('.loading', { state: 'hidden' });
  return { ctx, page, f, state: () => f.evaluate(() => nexivoGame.state), is: (s) => f.waitForFunction((s) => nexivoGame.state === s, s, { timeout: 8000 }), btn: (n) => f.getByRole('button', { name: n, exact: typeof n === 'string' }), peek: () => f.evaluate(() => nexivoGame.peek()), saved: () => f.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY) };
}
/** Plays a room through real input: the bot reads positions, and only pad(name, down) touches the game. */
async function drive(v, room, pad) {
  const w = { level: {}, lamps: [] }; let last = 0, now = 0; Object.assign(w, await v.peek()); last = w.t;
  const run = bot(w, SOLUTIONS[room], () => { const d = now - last; last = now; return d; }, 12), on = {}, end = Date.now() + 30000;
  while (Date.now() < end) {
    const p = await v.peek(); if (!p || p.won || await v.state() !== 'playing') return; Object.assign(w, p); now = p.t; const n = run(); if (n.stuck) return check(false, `room ${room + 1} by hand`, n.stuck);
    for (const k of ['left', 'right', 'jump']) if (!!n[k] !== !!on[k]) { on[k] = !!n[k]; await pad(k, on[k]); }
    for (const k of ['castPress', 'swapPress', 'recallPress']) if (n[k]) { await pad(k, true); await pad(k, false); }
  }
}

if (want('desktop') || want('phone')) {
  const { chromium, devices } = playwright(), site = await serve(), browser = await chromium.launch();
  const desktop = async () => {
    let v = await visit(site, browser, { viewport: { width: 1280, height: 900 } }, 'desktop'); const { page } = v, K = { left: 'ArrowLeft', right: 'ArrowRight', jump: 'Space', castPress: 'e', swapPress: 'f', recallPress: 'q' }, pad = (k, down) => page.keyboard[down ? 'down' : 'up'](K[k]);
    check(await v.btn('Play').isVisible(), 'title screen'); await v.btn('Daily Trial').click(); check(/room 4/.test(await v.f.locator('#ui').textContent()) && await v.btn('Start').count() === 0, 'daily trial explains how to open it'); await page.keyboard.press('Escape');
    await v.btn('Rooms').click(); check(await v.f.locator('.room:disabled').count() === 11, 'only the first room is open at first'); await v.btn('Back').click();
    await v.btn('Play').click(); await v.is('playing'); await page.keyboard.down('ArrowRight'); await sleep(500); await page.keyboard.up('ArrowRight');
    await page.keyboard.press('p'); await v.is('paused'); const a = (await v.peek()).t; await sleep(300); check((await v.peek()).t === a, 'pause stops the clock'); await page.keyboard.press('Escape'); await v.is('playing');
    await page.setViewportSize({ width: 900, height: 700 }); await sleep(200); const c = await v.f.evaluate(() => { const b = document.querySelector('canvas').getBoundingClientRect(); return Math.abs(b.width - innerWidth) + Math.abs(b.height - innerHeight); }); check(c < 2 && (await v.peek()).t > a, 'resizing keeps the game running and filled', c);
    await page.keyboard.press('r'); await sleep(60); check((await v.peek()).t < .5, 'R restarts the room');
    await drive(v, 0, pad); await v.is('over'); const s = await v.saved(); check(/Room cleared/.test(await v.f.locator('#ui').textContent()) && s.rooms[0]?.stars[0], 'room 1 won with the keyboard and saved', await v.f.locator('#ui').textContent());
    await sleep(400); await page.keyboard.press('Enter'); await v.is('playing'); check((await v.peek()).at === 1, 'Enter goes on to room 2');
    await page.locator('[data-restart]').click(); await sleep(60); check((await v.peek()).at === 1 && await v.state() === 'playing', 'page restart button restarts the room');
    await page.reload(); await page.locator('[data-start]').click(); const f2 = await (await page.waitForSelector('.player iframe')).contentFrame(); check(await f2.getByRole('button', { name: 'Continue: Trade Places' }).isVisible().catch(() => false) || await f2.waitForSelector('text=Continue: Trade Places', { timeout: 5000 }).then(() => true, () => false), 'progress survives a reload'); await v.ctx.close();
    // Losing, the daily trial and the collection, with every room open
    v = await visit(site, browser, { viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' }, 'desktop, all open', done); const p2 = v.page;
    await v.btn('Rooms').click(); await v.f.locator('.room').nth(4).click(); await v.is('playing'); await sleep(300); await v.f.evaluate(() => { const w = nexivoGame.test.world(); w.flames = 1; w.body.x = 11; w.body.y = 11; }); await v.is('over'); check(/flame went out/.test(await v.f.locator('#ui').textContent()), 'losing the last flame ends the room', await v.f.locator('#ui').textContent());
    await p2.keyboard.press('r'); await v.is('playing'); check((await v.peek()).flames === 3, 'R tries again after losing'); await p2.keyboard.down('ArrowRight'); const x = (await v.peek()).body.x; await sleep(250); await p2.keyboard.up('ArrowRight'); check((await v.peek()).body.x > x, 'keys work straight after a retry');
    await p2.keyboard.press('p'); await v.btn('Main menu').click(); await v.btn('Daily Trial').click(); await v.btn('Start').click(); await v.is('playing'); const d = await v.peek(); check(d.daily && d.flames === 1, 'daily trial starts with one flame');
    await v.f.evaluate(() => { nexivoGame.test.world().t = 1e3; }); await v.is('over'); check(/Time ran out/.test(await v.f.locator('#ui').textContent()), 'daily trial has a time limit');
    await v.btn('Main menu').click(); await v.btn('Collection').click(); await v.btn(/Ember/).click(); check((await v.saved()).form === 1, 'a shade can be chosen'); p2.once('dialog', (q) => q.accept()); await v.btn('Erase progress').click(); check(await v.btn('Play').isVisible() && !Object.keys((await v.saved())?.rooms || {}).length, 'progress can be erased'); await v.ctx.close();
  };
  const phone = async () => {
    const v = await visit(site, browser, devices['Pixel 7'], 'phone', done), cdp = await v.ctx.newCDPSession(v.page), touches = new Map(); let id = 0;
    await v.btn('Rooms').tap(); await v.f.locator('.room').nth(1).tap(); await v.is('playing'); check(await v.f.locator('#pads').isVisible(), 'touch buttons are shown');
    const small = await v.f.evaluate(() => [...document.querySelectorAll('#pads button,.stick i')].filter((b) => { const r = b.getBoundingClientRect(); return Math.min(r.width, r.height) < 44 || r.right > innerWidth || r.bottom > innerHeight; }).length); check(small === 0, 'touch buttons are large enough and on screen', small);
    const frame = await v.page.locator('.player iframe').boundingBox(), spots = await v.f.evaluate(() => Object.fromEntries([['left', '.stick i:first-child'], ['right', '.stick i:last-child'], ['jump', '.p-jump'], ['castPress', '.p-shade'], ['swapPress', '.p-shift'], ['recallPress', '.p-recall']].map(([k, q]) => { const r = document.querySelector(q).getBoundingClientRect(); return [k, [r.x + r.width / 2, r.y + r.height / 2]]; })));
    const pad = async (k, down) => { if (down) touches.set(k, { x: frame.x + spots[k][0], y: frame.y + spots[k][1], id: id++ % 10 }); else touches.delete(k); await cdp.send('Input.dispatchTouchEvent', { type: down ? 'touchStart' : touches.size ? 'touchMove' : 'touchEnd', touchPoints: [...touches.values()] }); };
    await drive(v, 1, pad); await v.is('over'); check(/Room cleared/.test(await v.f.locator('#ui').textContent()), 'room 2 won by touch, shift included', await v.f.locator('#ui').textContent());
    await v.page.setViewportSize({ width: 863, height: 360 }); await sleep(300); check(await v.f.evaluate(() => [...document.querySelectorAll('#ui button')].every((b) => b.getBoundingClientRect().right <= innerWidth) && document.documentElement.scrollWidth <= innerWidth), 'turning the phone keeps the menu on screen'); await v.ctx.close();
  };
  await Promise.all([want('desktop') && desktop(), want('phone') && phone()]); await browser.close(); site.close();
}
finish('shadow-shift');
