// Draws the pictures for Shadow Shift with the game's own graphics code, so the art always matches the game.
// PUBLIC=. node tools/originals-art.mjs OUT_DIR   writes PNG masters: NAME-wide, NAME-tall, NAME-cut and three room pictures.
import { playwright, serve } from '../tests/lib.mjs';
import { writeFileSync } from 'node:fs';
import { SOLUTIONS, bot } from '../tests/shadow-shift-bot.mjs';
import { createWorld, STEP } from '../assets/originals/shadow-shift/world.js';
import { LEVELS } from '../assets/originals/shadow-shift/levels.js';
const out = process.argv[2], site = await serve(), browser = await playwright().chromium.launch(), page = await browser.newPage(); page.on('pageerror', (e) => console.log(e.stack));
await page.route('**/art', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' })); await page.goto(`${site.base}/art`);
const log = ([i, sec]) => { const w = createWorld(LEVELS[i - 1]), run = bot(w, SOLUTIONS[i - 1], STEP), l = []; for (let k = 0; k < sec * 120; k++) { const n = run(); l.push(n); w.step(STEP, n); w.events.length = 0; } return [i, l]; };
const res = await page.evaluate(async (rooms) => {
  const { createWorld, STEP } = await import('/assets/originals/shadow-shift/world.js'), { LEVELS } = await import('/assets/originals/shadow-shift/levels.js'), { createView, FORMS } = await import('/assets/originals/shadow-shift/draw.js');
  const wall = '########################', gap = '#......................#', pics = {};
  const scene = { map: [wall, gap, gap, gap, gap, gap, gap, gap, gap, gap, gap, '#....S.....E.......G...#', wall], lamps: [{ x: 7.3, y: 11.25, r: 30 }] };
  const make = (w, T, clear) => { const c = document.createElement('canvas'), v = createView(c, clear); v.resize(24 * T, 13 * T, 0, 0); return [c, v]; };
  const crop = (c, k, x, y, w, h, W, H) => { const o = document.createElement('canvas'); o.width = W; o.height = H; o.getContext('2d').drawImage(c, x * k, y * k, w * k, h * k, 0, 0, W, H); return o.toDataURL(); };
  const pose = () => { const w = createWorld(scene); w.exit.x = -9; w.glyph.got = true; Object.assign(w.body, { x: 8.9, face: 1, vx: 3, walk: .5, ground: true }); w.shade = { ...w.body, who: 'shade', x: 10.75, vx: 1, heat: 0, face: 1, walk: 0 }; w.control = ''; return w; };
  { const w = pose(), T = 170, [c, v] = make(w, T); v.draw(.3, w, FORMS[0]); v.draw(.5, w, FORMS[0]);
    pics['shadow-shift-wide'] = crop(c, T, 5.85, 8.95, 5.76, 3.6, 1280, 800); pics['shadow-shift-tall'] = crop(c, T, 8.35, 7.85, 3.45, 4.6, 810, 1080); }
  { const w = pose(); w.lamps = []; const T = 190, [c, v] = make(w, T, true); w.shade.x = 9.95; v.draw(.5, w, FORMS[0]); v.puppets(w, FORMS[0]); pics['shadow-shift-cut'] = crop(c, T, 8.42, 10.1, 2.5, 2.5, 720, 720); }
  for (const [i, l] of rooms) { const w = createWorld(LEVELS[i - 1]), [c, v] = make(w, 60); for (const n of l) { w.step(STEP, n); w.events.length = 0; } v.draw(.3, w, FORMS[0]); v.draw(.4, w, FORMS[0]); pics[`room-${i}`] = c.toDataURL(); }
  return pics;
}, [[3, 3.6], [5, 4.4], [12, 8.75]].map(log));
for (const [n, d] of Object.entries(res)) writeFileSync(`${out}/${n}.png`, Buffer.from(d.split(',')[1], 'base64'));
await browser.close(); site.close();
