// Rebuilds the 1200x630 social images and the touch icon from the game artwork.
// Run after adding a game: node tests/og.mjs
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { playwright } from './lib.mjs';
const root = path.resolve(import.meta.dirname, '..'), games = `${root}/static/images/games`, og = `${root}/static/images/og`;
const uri = (f) => `data:image/${f.endsWith('svg') ? 'svg+xml' : 'webp'};base64,${readFileSync(f).toString('base64')}`;
const face = (n, f, w) => `@font-face{font-family:${n};src:url(data:font/woff2;base64,${readFileSync(`${root}/static/fonts/${f}`).toString('base64')});font-weight:${w}}`;
const font = face('L', 'lilita-latin.woff2', 400) + face('F', 'fredoka-latin.woff2', '300 700');
const word = (h) => readFileSync(`${root}/layouts/partials/wordmark.html`, 'utf8').replace(/{{.*?}}/s, '').replace('class="word"', `height="${h}"`).replace('class="x"', 'fill="#ff3d6e"');
const browser = await playwright().chromium.launch(), page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const shot = async (html, out) => { await page.setContent(`<style>${font}*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;overflow:hidden;background:#fff;color:#1c1240}.pic{position:absolute;inset:14px;width:1172px;height:602px;object-fit:cover;object-position:50% 85%;border-radius:36px}b{font:400 92px/1 L}p{font:600 34px/1.3 F}.bar{position:absolute;left:44px;bottom:44px;background:#fff;border-radius:28px;padding:22px 34px}.logo{position:absolute;right:44px;top:44px;background:#ffd23a;border-radius:22px;padding:20px 26px 14px}</style>${html}`); await page.evaluate(() => document.fonts.ready); await page.screenshot({ path: out, type: 'jpeg', quality: 84 }); };
const files = readdirSync(games).filter((f) => f.endsWith('.webp') && !f.endsWith('-wide.webp')), pics = {};
for (const f of files) {
  const slug = f.slice(0, -5), wide = `${games}/${slug}-wide.webp`, title = /^title: "(.+)"$/m.exec(readFileSync(['games', 'originals'].map((d) => `${root}/content/${d}/${slug}.md`).find(existsSync), 'utf8'))[1];
  pics[slug] = uri(`${games}/${f}`);
  await shot(`<img class="pic" src="${existsSync(wide) ? uri(wide) : pics[slug]}"><div class="bar"><b>${title}</b></div><div class="logo">${word(34)}</div>`, `${og}/${slug}.jpg`);
}
const first = ['neon-racer', 'shadow-shift', 'neon-snake', 'hoop-shot', 'block-puzzle', 'space-defender', 'lantern-maze', 'four-line-duel'].filter((n) => pics[n]);
await shot(`<body style="background:repeating-conic-gradient(from 0deg at 50% 40%,#ffd94f 0 7.5deg,#ffcd2b 7.5deg 15deg)"><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;padding:20px 24px 0">${first.map((n) => `<img src="${pics[n]}" style="width:100%;height:205px;object-fit:cover;border:6px solid #fff;border-radius:28px">`).join('')}</div><div style="display:flex;align-items:center;justify-content:space-between;padding:34px 34px 0">${word(74)}<p>Free games. Tap one and play.</p></div>`, `${og}/nexivo.jpg`);
await page.setViewportSize({ width: 180, height: 180 });
await page.setContent(`<body style="margin:0;background:#ffd23a"><img src="${uri(`${root}/static/favicon.svg`)}" width=180 height=180>`); writeFileSync(`${root}/static/apple-touch-icon.png`, await page.screenshot());
await browser.close(); console.log(`${files.length + 1} social images written`);
