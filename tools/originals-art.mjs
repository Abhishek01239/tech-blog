// Draws the three room pictures for Shadow Shift with the game's own graphics code, so they always match the game.
// PUBLIC=. node tools/originals-art.mjs OUT_DIR   writes PNG masters. The key art is in tools/keyart.py.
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
  const pics = {};
  const make = (w, T) => { const c = document.createElement('canvas'), v = createView(c); v.resize(24 * T, 13 * T, 0, 0); return [c, v]; };
  for (const [i, l] of rooms) { const w = createWorld(LEVELS[i - 1]), [c, v] = make(w, 60); for (const n of l) { w.step(STEP, n); w.events.length = 0; } v.draw(.3, w, FORMS[0]); v.draw(.4, w, FORMS[0]); pics[`room-${i}`] = c.toDataURL(); }
  return pics;
}, [[3, 3.6], [5, 4.4], [12, 8.75]].map(log));
for (const [n, d] of Object.entries(res)) writeFileSync(`${out}/${n}.png`, Buffer.from(d.split(',')[1], 'base64'));
await browser.close(); site.close();
