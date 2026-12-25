// Rebuilds the 1200x630 social images and the touch icon from the game artwork.
// Run after adding a game: node tests/og.mjs
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { playwright } from './lib.mjs';
const root = path.resolve(import.meta.dirname, '..'), games = `${root}/static/images/games`, og = `${root}/static/images/og`;
const uri = (f) => `data:image/${f.endsWith('svg') ? 'svg+xml' : 'webp'};base64,${readFileSync(f).toString('base64')}`;
const font = `@font-face{font-family:U;src:url(data:font/woff2;base64,${readFileSync(`${root}/static/fonts/outfit-latin.woff2`).toString('base64')});font-weight:100 900}`;
const logo = uri(`${root}/static/favicon.svg`), portal = uri(`${root}/static/images/ui/portal.webp`);
const word = readFileSync(`${root}/layouts/partials/wordmark.html`, 'utf8').replace(/{{.*?}}/s, '').replace('class="word"', 'width="430" height="83"') + '<svg width=0 height=0 style="position:absolute"><linearGradient id="nx-g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#a78bfa"/><stop offset=".5" stop-color="#8b5cf6"/><stop offset="1" stop-color="#06d6f0"/></linearGradient></svg>';
const browser = await playwright().chromium.launch(), page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const shot = async (html, out, opt = {}) => { await page.setContent(`<style>${font}*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;overflow:hidden;background:#090b14;color:#fff;font:800 60px/1.1 U}</style>${html}`); await page.evaluate(() => document.fonts.ready); await page.screenshot({ path: out, type: 'jpeg', quality: 82, ...opt }); };
const files = readdirSync(games).filter((f) => f.endsWith('.webp') && !/-(tall|cut)\.webp$/.test(f));
for (const f of files) {
  const slug = f.slice(0, -5), title = /^title: "(.+)"$/m.exec(readFileSync(['games', 'originals'].map((d) => `${root}/content/${d}/${slug}.md`).find(existsSync), 'utf8'))[1];
  await shot(`<img src="${uri(`${games}/${f}`)}" style="position:absolute;width:1200px;height:750px;top:-70px"><div style="position:absolute;inset:auto 0 0;padding:120px 56px 40px;background:linear-gradient(transparent,#090b14f2 62%);display:flex;align-items:center;gap:26px;font-size:76px;font-weight:900;text-transform:uppercase;letter-spacing:-.02em"><img src="${logo}" width=92>${title}</div>`, `${og}/${slug}.jpg`);
}
const cut = (s, css) => `<img src="${uri(`${games}/${s}-cut.webp`)}" style="position:absolute;filter:drop-shadow(0 20px 24px #000a);${css}">`;
await shot(`<div style="position:absolute;inset:0;background:radial-gradient(60% 90% at 78% 40%,#ff2f6d88,transparent),radial-gradient(60% 90% at 0 100%,#5b2fd0aa,transparent),#0c0d1e"></div><div style="position:absolute;left:60px;top:150px;width:560px">${word}<div style="font-size:74px;font-weight:900;line-height:.95;text-transform:uppercase;letter-spacing:-.03em;margin-top:44px">Enter the<br>play zone.</div><div style="font-size:30px;font-weight:500;color:#cdd3e3;margin-top:26px">Free browser games. No downloads.</div></div><img src="${portal}" style="position:absolute;right:20px;top:60px;width:600px">${cut('space-defender', 'width:520px;right:50px;top:20px')}${cut('neon-racer', 'width:270px;right:380px;top:390px')}${cut('lantern-maze', 'width:190px;right:20px;top:420px')}`, `${og}/nexivo.jpg`);
await page.setViewportSize({ width: 180, height: 180 });
await page.setContent(`<body style="margin:0;background:#090b14"><img src="${logo}" width=180 height=180>`); writeFileSync(`${root}/static/apple-touch-icon.png`, await page.screenshot());
await browser.close(); console.log(`${files.length + 1} social images written`);
