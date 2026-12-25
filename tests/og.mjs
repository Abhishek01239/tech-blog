// Rebuilds the 1200x630 social images and the touch icon from the game artwork.
// Run after adding a game: node tests/og.mjs
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { playwright } from './lib.mjs';
const root = path.resolve(import.meta.dirname, '..'), games = `${root}/static/images/games`, og = `${root}/static/images/og`;
const uri = (f) => `data:image/${f.endsWith('svg') ? 'svg+xml' : 'webp'};base64,${readFileSync(f).toString('base64')}`;
const face = (n, f, w) => `@font-face{font-family:${n};src:url(data:font/woff2;base64,${readFileSync(`${root}/static/fonts/${f}`).toString('base64')});font-weight:${w}}`;
const font = face('A', 'archivo-latin.woff2', '500 800') + face('I', 'inter-latin.woff2', '400 700');
const word = (h) => readFileSync(`${root}/layouts/partials/wordmark.html`, 'utf8').replace(/{{.*?}}/s, '').replace('class="word"', `height="${h}"`).replace('class="x"', 'fill="#f0593a"');
const browser = await playwright().chromium.launch(), page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const shot = async (html, out) => { await page.setContent(`<style>${font}*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;overflow:hidden;background:#0f1011;color:#f2efe9}img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.shade{position:absolute;inset:0}b{font:800 84px/1 A;letter-spacing:-.025em}p{font:500 28px/1.4 I;color:#d8d2c7}</style>${html}`); await page.evaluate(() => document.fonts.ready); await page.screenshot({ path: out, type: 'jpeg', quality: 84 }); };
const files = readdirSync(games).filter((f) => f.endsWith('.webp') && !/-(tall|feature)\.webp$/.test(f));
for (const f of files) {
  const slug = f.slice(0, -5), title = /^title: "(.+)"$/m.exec(readFileSync(['games', 'originals'].map((d) => `${root}/content/${d}/${slug}.md`).find(existsSync), 'utf8'))[1];
  await shot(`<img src="${uri(`${games}/${f}`)}"><div class="shade" style="background:linear-gradient(0deg,#0b0a0af2 4%,#0b0a0a00 48%)"></div><div style="position:absolute;inset:auto 56px 44px;display:flex;justify-content:space-between;align-items:end"><b>${title}</b>${word(30)}</div>`, `${og}/${slug}.jpg`);
}
await shot(`<img src="${uri(`${games}/shadow-shift-feature.webp`)}" style="object-position:86% 50%"><div class="shade" style="background:linear-gradient(90deg,#0b0808 8%,#0b080800 52%)"></div><div style="position:absolute;left:60px;bottom:60px;width:480px">${word(58)}<p style="margin-top:26px">Original games for your browser. Nothing to install.</p></div>`, `${og}/nexivo.jpg`);
await page.setViewportSize({ width: 180, height: 180 });
await page.setContent(`<body style="margin:0;background:#0f1011"><img src="${uri(`${root}/static/favicon.svg`)}" width=180 height=180>`); writeFileSync(`${root}/static/apple-touch-icon.png`, await page.screenshot());
await browser.close(); console.log(`${files.length + 1} social images written`);
