// Rebuilds the 1200x630 social images and the touch icon from the SVG artwork.
// Run after adding a game with SVG artwork: node tests/og.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { playwright } from './lib.mjs';
const root = path.resolve(import.meta.dirname, '..'), games = `${root}/static/images/games`, og = `${root}/static/images/og`;
const uri = (f) => `data:image/svg+xml;base64,${readFileSync(f).toString('base64')}`;
const font = `@font-face{font-family:U;src:url(data:font/woff2;base64,${readFileSync(`${root}/static/fonts/unbounded-latin.woff2`).toString('base64')});font-weight:200 900}`;
const logo = uri(`${root}/static/favicon.svg`);
const browser = await playwright().chromium.launch(), page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const shot = async (html, out, opt = {}) => { await page.setContent(`<style>${font}*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;overflow:hidden;background:#0b0e16;color:#fff;font:800 60px/1.1 U}</style>${html}`); await page.evaluate(() => document.fonts.ready); await page.screenshot({ path: out, type: 'jpeg', quality: 82, ...opt }); };
const files = readdirSync(games).filter((f) => f.endsWith('.svg'));
for (const f of files) {
  const slug = f.slice(0, -4), title = /^title: "(.+)"$/m.exec(readFileSync(`${root}/content/games/${slug}.md`, 'utf8'))[1];
  await shot(`<img src="${uri(`${games}/${f}`)}" style="position:absolute;width:1200px;height:750px;top:-90px"><div style="position:absolute;inset:auto 0 0;padding:110px 56px 44px;background:linear-gradient(transparent,#080a12f2 60%);display:flex;align-items:center;gap:26px"><img src="${logo}" width=84><span>${title}</span></div>`, `${og}/${slug}.jpg`);
}
const pickOrder = ['space-defender', 'block-puzzle', 'neon-racer', 'mandala-studio', 'neon-snake', 'hoop-shot'];
await shot(`<div style="position:absolute;inset:0;display:grid;grid-template-columns:repeat(3,1fr);gap:14px;transform:rotate(-6deg) scale(1.2);opacity:.55">${pickOrder.map((s) => `<img style="width:100%;border-radius:22px" src="${uri(`${games}/${s}.svg`)}">`).join('')}</div><div style="position:absolute;inset:0;background:#0b0e1699;display:grid;place-content:center;justify-items:center;gap:26px;text-align:center"><div style="display:flex;gap:26px;align-items:center;font-size:104px"><img src="${logo}" width=120>NEXIVO</div><div style="font-size:38px;font-weight:600">Play. Explore. Have Fun.</div></div>`, `${og}/nexivo.jpg`);
await page.setViewportSize({ width: 180, height: 180 });
await page.setContent(`<body style="margin:0;background:#c8ff3e"><img src="${logo}" width=180 height=180>`); writeFileSync(`${root}/static/apple-touch-icon.png`, await page.screenshot());
await browser.close(); console.log(`${files.length + 1} social images written`);
