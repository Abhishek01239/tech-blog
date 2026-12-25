// Checks every built page: links, metadata, headings, images, console errors, overflow, search, menu, player behaviour.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { playwright, serve, check, finish, watch } from './lib.mjs';
const { chromium, devices } = playwright(), site = await serve(), browser = await chromium.launch();
const pub = path.resolve(import.meta.dirname, '..', process.env.PUBLIC || 'public'), SHOTS = process.env.SHOTS;
const urls = readdirSync(pub, { recursive: true }).filter((f) => f.endsWith('index.html') && !f.startsWith('admin') && !f.includes('page/')).map((f) => `/${f.slice(0, -10)}`);
const each = async (list, n, fn) => { const q = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); })); };

async function statics() {
  const seen = { title: new Map(), desc: new Map() }, links = new Map();
  for (const u of urls) {
    const h = readFileSync(path.join(pub, u, 'index.html'), 'utf8'), get = (re) => re.exec(h)?.[1];
    if (/http-equiv=.?refresh/.test(h)) continue;
    const title = get(/<title>([^<]*)/), desc = get(/name=description content="([^"]*)/), canon = get(/rel=canonical href=([^ >]*)/);
    for (const [k, v] of [['title', title], ['desc', desc]]) { check(v && !seen[k].has(v), `${u}: unique ${k}`, `${v} also on ${seen[k].get(v)}`); seen[k].set(v, u); }
    check(desc?.length <= 200, `${u}: description length`, desc?.length); check(canon === `https://www.nexivo.org.in${u}`, `${u}: canonical`, canon);
    for (const p of ['og:title', 'og:description', 'og:image"', 'og:url', 'twitter:card', 'twitter:image']) check(h.includes(p), `${u}: ${p}`);
    check((h.match(/<h1/g) || []).length === 1, `${u}: exactly one h1`);
    for (const m of h.matchAll(/<img [^>]*>/g)) check(/ alt(=|\s|>)/.test(m[0]) && /width=/.test(m[0]), `${u}: image has alt and size`, m[0]);
    for (const m of h.matchAll(/<script type=application\/ld\+json>(.*?)<\/script>/gs)) try { JSON.parse(m[1]); } catch (e) { check(false, `${u}: structured data`, e.message); }
    for (const m of h.matchAll(/(?:href|src|content)=["']?([^"' >]+)/g)) { let l = m[1].replace(/^https:\/\/www\.nexivo\.org\.in/, ''); if (l.startsWith('/') && !l.startsWith('//')) links.set(l, u); }
    for (const m of h.matchAll(/<a [^>]*target=_blank[^>]*>/g)) check(/noopener/.test(m[0]), `${u}: external link is safe`, m[0]);
    check(!/wallpaper/i.test(h) || ['/about/'].includes(u), `${u}: no wallpaper wording left`);
  }
  for (const [l, from] of links) { const p = path.join(pub, decodeURIComponent(l.split(/[?#]/)[0])); check(existsSync(p), `broken link ${l}`, `on ${from}`); const id = l.split('#')[1]; if (id && p.endsWith('/')) check(new RegExp(`id=["']?${id}\\b`).test(readFileSync(path.join(p, 'index.html'), 'utf8')), `missing anchor ${l}`, `on ${from}`); }
  const map = readFileSync(`${pub}/sitemap.xml`, 'utf8'), locs = [...map.matchAll(/<loc>https:\/\/www\.nexivo\.org\.in([^<]*)/g)].map((m) => m[1]);
  for (const u of urls) { const h = readFileSync(path.join(pub, u, 'index.html'), 'utf8'); check(locs.includes(u) === !/noindex/.test(h), `${u}: sitemap matches robots tag`); }
  for (const l of locs) check(urls.includes(l), `sitemap entry exists ${l}`);
  check(/Sitemap: https:\/\/www\.nexivo\.org\.in\/sitemap\.xml/.test(readFileSync(`${pub}/robots.txt`, 'utf8')), 'robots.txt names the sitemap');
  check(readFileSync(`${pub}/ads.txt`, 'utf8').startsWith('google.com, pub-1455389319625277, DIRECT'), 'ads.txt unchanged');
}
async function layouts() {
  const sizes = { 320: { viewport: { width: 320, height: 640 } }, iphone: devices['iPhone 14'], ipad: devices['iPad Mini'], 1280: { viewport: { width: 1280, height: 800 } } };
  await each(Object.entries(sizes), 2, async ([name, o]) => {
    const { defaultBrowserType, ...opt } = o, ctx = await browser.newContext(opt), page = await ctx.newPage();
    for (const u of [...urls, '/nope/']) {
      page.allowErrors = u === '/nope/' || u === '/vuln-watch/'; watchOnce(page, name); await page.goto(site.base + u);
      const r = await page.evaluate(() => { scrollTo(0, 1e6); const w = Math.min(document.documentElement.clientWidth, innerWidth, screen.width); return { over: document.documentElement.scrollWidth - w, bad: [...document.querySelectorAll('body *')].filter((e) => { const b = e.getBoundingClientRect(); return b.right > w + 1 && b.width && !e.closest('.skip,.hero,.chero,.rail,.tiles,.reel,.shortcuts,.chips,.fan,.vuln-table-wrap,dialog'); }).slice(0, 2).map((e) => e.className || e.tagName) }; });
      check(r.over <= 0, `${u} at ${name}: no sideways scroll`, JSON.stringify(r));
      await page.waitForFunction(() => [...document.images].filter((i) => i.getBoundingClientRect().top < innerHeight && i.getBoundingClientRect().bottom > 0).every((i) => i.complete), null, { timeout: 5000 }).catch(() => {});
      check(await page.evaluate(() => [...document.images].every((i) => !i.complete || i.naturalWidth > 0 || i.loading === 'lazy' && !i.currentSrc)), `${u} at ${name}: images load`);
      if (SHOTS && ['/', '/games/', '/games/neon-snake/', '/categories/'].includes(u)) { await page.evaluate(() => { document.querySelectorAll('img').forEach((i) => { i.loading = 'eager'; }); scrollTo(0, 0); }); await page.waitForTimeout(250); await page.screenshot({ path: `${SHOTS}/page-${u.replace(/\//g, '_')}-${name}.png`, fullPage: true }); }
    }
    await ctx.close();
  });
}
const watched = new WeakSet(); function watchOnce(page, n) { if (!watched.has(page)) { watched.add(page); watch(page, `page at ${n}`); } }

async function behaviour() {
  let ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), p = await ctx.newPage(); watch(p, 'desktop');
  const list = '#list strong', cards = (n) => p.waitForFunction((n) => document.querySelector('#count').textContent.startsWith(`${n} game`), n);
  await p.goto(site.base); await p.keyboard.press('/'); const box = p.locator('#search input'); await p.waitForSelector('#suggest a'); check(await p.locator('#suggest a').count() === 3, 'search: offers games before typing');
  await box.fill('puz'); await p.waitForFunction(() => /found/.test(document.querySelector('.search-status').textContent)); check(await p.locator('#suggest a').count() >= 3, 'search: genre finds games');
  await box.fill('snke'); await p.waitForSelector('.search-none'); check(await p.locator('.search-none [data-random]').isVisible(), 'search: no results offers a way on'); await p.locator('[data-clear]').click(); check(await box.inputValue() === '' && !(await p.locator('.search-none').isVisible()), 'search: clear button');
  await p.keyboard.press('Escape'); check(!(await p.locator('#search').isVisible()), 'search: Escape closes'); await p.locator('.find').click();
  await box.fill('sna'); await p.waitForFunction(() => document.querySelectorAll('#suggest a').length === 1); await box.press('ArrowDown'); await box.press('Enter'); await p.waitForURL('**/games/neon-snake/'); check(true, 'search: keyboard opens a game');
  await p.locator('.find').click(); await box.fill('<img src=x onerror=alert(1)>'); await box.press('Enter'); await p.waitForURL('**/games/?q=*'); await p.waitForSelector('.none'); check(await p.locator('#count').textContent() === '0 games' && await p.locator('main img[src=x]').count() === 0, 'search: odd input is shown as text');
  await p.goto(`${site.base}/games/?q=race`); await p.waitForFunction(() => document.querySelector('#count').textContent !== '11 games'); check((await p.locator(list).first().textContent()) === 'Neon Racer', 'search results page');
  await p.goto(`${site.base}/games/`); await p.locator('#filters .chip', { hasText: 'Puzzle' }).click(); await cards(6); check(/category=puzzle-games/.test(p.url()), 'filter: category updates address');
  await p.locator('[name=show]').selectOption('featured'); await cards(3); await p.locator('[name=show]').selectOption(''); await p.locator('#filters .chip', { hasText: 'All' }).click(); await cards(11); check(await p.locator('#list .card').count() === 11, 'filter: clearing restores all');
  await p.locator('[name=sort]').selectOption('az'); await p.waitForFunction(() => document.querySelector('#list strong').textContent === 'Block Puzzle'); check(true, 'sort by name');
  await p.goto(site.base); await p.locator('.drop summary').click(); check(await p.locator('.mega .cat-tile').count() === 12, 'categories menu lists all'); await p.keyboard.press('Escape'); check(!(await p.locator('.mega').isVisible()), 'categories menu: Escape closes');
  await p.locator('.picker button').nth(1).click(); const pick = await p.locator('.show-card:visible h2').textContent(); check(pick !== 'Space Defender' && (await p.locator('[data-hero-play]').getAttribute('href')) === await p.locator('.show-card:visible .show-play').getAttribute('href'), 'hero: choosing a game updates every play button');
  await p.locator('[data-spin]').click(); await p.waitForSelector('[data-reel-play]:visible'); const spun = await p.locator('[data-reel-play]').getAttribute('href'); check(/^\/(games|originals)\/[a-z-]+\/#play$/.test(spun), 'reel: lands on a real game', spun);
  await p.waitForTimeout(150); const shown = await p.evaluate(() => { const w = document.querySelector('.reel-win').getBoundingClientRect(); return document.elementsFromPoint(w.x + w.width / 2, w.y + w.height / 2).map((e) => e.closest('[data-u]')?.dataset.u).find(Boolean); }); check(spun === `${shown}#play`, 'reel: the framed game is the one offered', `${shown} vs ${spun}`);
  check(await p.locator('.s-continue').isVisible() === false, 'continue playing is hidden for new visitors'); await p.locator('[data-fav=hoop-shot]:visible').first().click(); check(await p.locator('[data-fav=hoop-shot]:not([aria-pressed=true])').count() === 0, 'favourite marks every card of the game');
  await p.locator('[data-reel-play]').click(); await p.waitForSelector('.player iframe'); await p.waitForSelector('.loading', { state: 'hidden' }); check(true, 'play links start the game straight away');
  const slug = spun.split('/')[2]; await p.goto(`${site.base}/my-zone/`); await p.waitForSelector('[data-list=recent] .card'); check(await p.locator('[data-list=recent] .card').getAttribute('data-slug') === slug && await p.locator('[data-list=fav] .card').getAttribute('data-slug') === 'hoop-shot' && /Played 1 time/.test(await p.locator('[data-list=most] li').first().textContent()), 'My Zone shows recent, favourite and most played');
  await p.goto(site.base); await p.waitForSelector('.s-continue .card'); check(true, 'continue playing appears after a game'); p.on('dialog', (d) => d.accept()); await p.goto(`${site.base}/my-zone/`); await p.locator('[data-forget]').click(); await p.waitForFunction(() => document.querySelectorAll('.zone .none').length === 2 && document.querySelectorAll('.top5 .slot').length === 5); check(true, 'My Zone can be cleared');
  await p.goto(site.base); await p.locator('header [data-random]').click(); await p.waitForURL(/\/(games|originals)\/[a-z-]+\/$/); check(true, 'random game button');
  const reqs = []; p.on('request', (r) => reqs.push(r.url())); await p.goto(site.base); await p.waitForLoadState('networkidle'); check(!reqs.some((r) => r.includes('game-') || r.includes('play.html')), 'homepage loads no game code'); check(reqs.every((r) => r.startsWith(site.base)), 'homepage makes no third-party requests', reqs.filter((r) => !r.startsWith(site.base)).join());
  await p.goto(`${site.base}/games/block-puzzle/`); await p.locator('[data-full]').click(); await p.waitForFunction(() => document.fullscreenElement === document.querySelector('[data-player]') && /Exit fullscreen/.test(document.querySelector('[data-full]').textContent)); check(true, 'fullscreen: enters'); await p.locator('[data-start]').click(); await p.waitForSelector('.loading', { state: 'hidden' }); await p.locator('[data-full]').click(); await p.waitForFunction(() => !document.fullscreenElement); check(true, 'fullscreen: exits');
  p.allowErrors = true; await p.route('**/play.html', (r) => r.abort()); await p.goto(`${site.base}/games/hoop-shot/`); await p.clock.install(); await p.locator('[data-start]').click(); await p.clock.fastForward(16000); check(await p.locator('.failed').isVisible(), 'player: shows an error when a game cannot load'); await p.unroute('**/play.html'); await p.locator('[data-retry]').click(); await p.waitForSelector('.loading', { state: 'hidden' }); check(await p.locator('.player iframe').count() === 1, 'player: Try again recovers');
  const nf = await ctx.request.get(`${site.base}/wallpapers/2026-12-25-above-the-clouds/`); check(nf.status() === 404, 'old wallpaper pages return 404'); await ctx.close();
  ctx = await browser.newContext({ ...devices['iPhone 14'], defaultBrowserType: undefined }); p = await ctx.newPage(); watch(p, 'phone'); await p.addInitScript(() => { delete Element.prototype.requestFullscreen; });
  await p.goto(site.base); await p.locator('[data-menu]').tap(); await p.locator('#menu a', { hasText: 'Popular Games' }).tap(); await p.waitForURL('**/popular-games/'); check(true, 'phone menu works');
  const hidden = await p.evaluate(() => [...document.querySelectorAll('.fav,.card-play')].filter((e) => getComputedStyle(e).display !== 'none' && getComputedStyle(e).opacity === '0').length); check(hidden === 0, 'phone: no card control waits for hover', hidden);
  await p.locator('.dock [data-search]').tap(); await p.locator('#search input').fill('maze'); await p.waitForFunction(() => document.querySelectorAll('#suggest a').length === 1); await p.locator('#suggest a').first().tap(); await p.waitForURL('**/lantern-maze/'); check(true, 'phone search works');
  await p.locator('[data-start]').tap(); await p.waitForSelector('.loading', { state: 'hidden' }); await p.locator('[data-full]').tap(); const b = await p.locator('.player-wrap').boundingBox(); check(b.x === 0 && b.y === 0 && b.height >= 600, 'iPhone fullscreen fallback fills the screen', JSON.stringify(b)); if (SHOTS) await p.screenshot({ path: `${SHOTS}/iphone-full.png` }); await p.locator('[data-full]').tap(); check(!(await p.locator('.player-wrap').getAttribute('class')).includes('is-full'), 'iPhone fullscreen fallback closes');
  const small = await p.evaluate(() => [...document.querySelectorAll('.btn,.player-bar button,.icon-btn,.fav,.dock a,.chip')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height < 44; }).length); check(small === 0, 'phone: buttons are at least 44px tall', small); await ctx.close();
}
await Promise.all([statics(), layouts(), behaviour()].map((x) => x.catch((e) => check(false, 'suite crashed', e.stack.split('\n').slice(0, 4).join(' ')))));
await browser.close(); site.close(); finish('site');
