// Makes one vertical promo video from real gameplay: node tools/promo/make.mjs <game> [round] [out folder]
// An automated player plays the real game. Many runs are tried and the liveliest stretch is recorded frame by frame.
// The same game and round always give the same video. A new round gives new gameplay and other captions.
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { playwright, serve } from '../../tests/lib.mjs';
const here = import.meta.dirname, root = path.resolve(here, '../..'), { games } = JSON.parse(readFileSync(`${here}/games.json`, 'utf8'));
const [slug, roundArg = '1', out = path.join(root, 'promo-out')] = process.argv.slice(2), round = Number(roundArg), G = games[slug];
if (!G || !(round > 0)) { console.error(`Usage: node tools/promo/make.mjs <${Object.keys(games).join('|')}> [round] [out folder]`); process.exit(1); }
if (!existsSync(`${root}/public/games/${slug}/play.html`)) { console.error('Build the site first: bash tools/promo/setup.sh'); process.exit(1); }
const FPS = 60, CARD = 3.7, SPAN = 13.6, dt = 1 / FPS, WORKERS = 4, only = process.env.FRAMES?.split(',').map(Number), dir = path.join(out, `${slug}-${round}`), title = readFileSync(`${root}/content/games/${slug}.md`, 'utf8').match(/^title: "(.*)"/m)[1];
rmSync(dir, { recursive: true, force: true }); mkdirSync(`${dir}/frames`, { recursive: true });
const site = await serve(), browser = await playwright().chromium.launch(), problems = [];

async function open(seed) {
  const ctx = await browser.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 }), p = await ctx.newPage();
  p.on('pageerror', (e) => problems.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  await p.addInitScript((seed) => { // repeatable chance, and time that moves only when a frame is taken
    let a = seed; Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    let cb = null, now = 1000; window.requestAnimationFrame = (f) => { cb = f; return 1; }; window.advance = (dt) => { now += dt * 1000; const f = cb; cb = null; f?.(now); };
  }, seed);
  await p.goto(`${site.base}/games/${slug}/play.html`); await p.addStyleTag({ content: readFileSync(`${here}/video.css`, 'utf8') });
  await p.waitForFunction(() => window.nexivoGame); await p.evaluate(() => Promise.all([document.fonts.load('40px Lilita'), document.fonts.load('600 25px Fredoka')])); await p.waitForTimeout(250);
  await p.evaluate(readFileSync(`${here}/players.js`, 'utf8') + ';0');
  await p.evaluate((slug) => {
    const b = [...document.querySelectorAll('#over .go button')]; (b.find((x) => x.textContent === 'Standard') || b[0]).click();
    window.T = 0; window.sounds = []; nexivoGame.beep = (f = 440, d = .08, type = 'square', vol = .04, to = f) => sounds.push([T, f, d, type, vol, to]);
    const play = promoPlayers[slug](); window.go = (dt) => { if (nexivoGame.state === 'playing') play(dt); advance(dt); T += dt; };
  }, slug);
  return p;
}

/** Plays one run at full speed and returns its best stretch. */
async function scout(seed) {
  const p = await open(seed), r = await p.evaluate(({ dt, slug }) => {
    const g = nexivoGame, s = []; const ups = []; let done = 0, lost = 0, level = g.peek().level; const end = { 'four-line-duel': 45, 'mandala-studio': 14 }[slug] || 70;
    for (let f = 0; f < end / dt && g.state === 'playing'; f++) { go(dt); if (f % 15 === 0) s.push(g.score); const q = g.peek(); if (slug === 'four-line-duel' && q.done && !done) { done = T; lost = !g.score; } if (q.level > level) { level = q.level; ups.push(T); } }
    return { s, end: T, done, lost, ups, bad: sounds.filter((b) => b[3] === 'sawtooth').map((b) => b[0]) };
  }, { dt, slug }); await p.context().close();
  let best = null; const add = (from, play, v) => { if (!best || v > best.v) best = { seed, from, play, v }; };
  if (slug === 'mandala-studio') add(0, SPAN, 1 + seed % 7);
  else if (slug === 'four-line-duel') { if (r.done && !r.lost) { const from = Math.max(0, r.done + 1.15 - SPAN); add(from, r.done + 1.15 - from, 20 - Math.abs(r.done - 12.5)); } }
  else if (slug === 'lantern-maze') { r.ups.forEach((t, i) => { const from = r.ups[i - 1] ?? 0, d = t - from; if (d > 10 && d < 16.5) add(from + .02, d - .07, 20 - Math.abs(d - 14) - r.bad.filter((b) => b > from && b < t).length * 3); }); } // one whole maze
  else if (slug === 'memory-match') r.ups.forEach((t, i) => { const to = t + .62, from = Math.max(i ? r.ups[i - 1] + .75 : 0, to - SPAN); if (i < 3 && to - from > 11 && to < r.end) add(from, to - from, r.s[t * 4 | 0] - r.s[Math.ceil(from * 4)]); }); // ends as the board is finished
  else for (let i = 0; (i / 4) + SPAN < r.end - .5; i++) { const from = i / 4, hits = r.bad.filter((t) => t > from - .5 && t < from + SPAN - .8).length; add(from, SPAN, (r.s[i + SPAN * 4 | 0] - r.s[i]) * (1 - .4 * hits) * (slug === 'neon-racer' ? 1 + from / 15 : 1)); }
  return best;
}
const seeds = Array.from({ length: 24 }, (_, i) => round * 1000 + i), found = [];
await Promise.all(Array.from({ length: WORKERS }, async () => { while (seeds.length) { const b = await scout(seeds.shift()); if (b) found.push(b); } }));
const pick = found.sort((a, b) => b.v - a.v || a.seed - b.seed)[0]; if (!pick) { console.error(`No good run of ${slug} found for round ${round}`); process.exit(1); }
console.log(`${slug} round ${round}: best run`, JSON.stringify(pick), `of ${found.length}`);

const N = Math.round((pick.play + CARD) * FPS), art = `data:image/webp;base64,${readFileSync(`${root}/static/images/games/${slug}.webp`).toString('base64')}`;
const word = readFileSync(`${root}/layouts/partials/wordmark.html`, 'utf8').replace(/{{.*?}}/s, '').replace('class="word"', 'style="height:27px;width:auto;color:#1c1240;display:block"').replace('class="x"', 'fill="#ff3d6e"');
let last = null;
async function record(list) {
  const p = await open(pick.seed); await p.evaluate(({ G, art, word, title, from, dt, lines }) => {
    document.body.insertAdjacentHTML('beforeend', `<div class="promo" id="cap"><span></span></div><div class="promo" id="band">${word}<span>Free to play</span></div><div class="promo" id="card" hidden><div id="ask"></div><img id="pic" src="${art}" alt=""><div id="at">Play ${title} free at</div><div id="url">nexivo.org.in</div><div id="note">No download. No sign-up.</div></div>`);
    const pop = (x) => { x = Math.min(1, Math.max(0, x)); return 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2; }, $ = (i) => document.getElementById(i), cap = $('cap').firstChild;
    window.dress = (t, play) => {
      const i = Math.min(2, Math.floor(t / play * 3)), at = i * play / 3; if (cap.textContent !== lines[i]) cap.textContent = lines[i]; cap.style.transform = `scale(${i ? pop((t - at) / .3) : 1})`;
      const e = t - play; $('card').hidden = e < 0; if (e < 0) return; $('finger').hidden = true;
      if (!$('ask').innerHTML) $('ask').innerHTML = G.end.replace('|', '<br>').replace(/<br>(.*?)(\??)$/, '<br><b>$1</b>$2').replace('{score}', nexivoGame.score.toLocaleString('en'));
      $('card').style.clipPath = `circle(${Math.min(1, e / .3) * 1150}px at 270px 740px)`; $('ask').style.transform = `scale(${pop((e - .1) / .35)})`; $('pic').style.transform = `scale(${pop((e - .22) / .35)}) rotate(${Math.sin(e * 3.2) * 2.2}deg)`; for (const [k, d] of [['at', .4], ['url', .5], ['note', .62]]) $(k).style.transform = `scale(${pop((e - d) / .35)})`;
    };
    while (T < from - 1e-6) go(dt); sounds.length = 0; window.T0 = T;
  }, { G, art, word, title, from: pick.from, dt, lines: G.lines[(round - 1) % G.lines.length] });
  let at = 0; for (const f of list) { await p.evaluate(({ f, at, dt, play }) => { for (let i = at; i < f; i++) if (i * dt < play) go(dt); dress(f * dt, play); }, { f, at, dt, play: pick.play }); at = f; await p.screenshot({ path: `${dir}/frames/${String(f).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 94 }); }
  if (at === N - 1) last = await p.evaluate(() => ({ from: T0, sounds, score: nexivoGame.score })); await p.context().close();
}
if (only) { await record(only.map((x) => x < 0 ? N + x : x)); await browser.close(); site.close(); process.exit(); }
const q = Math.ceil(N / WORKERS); await Promise.all(Array.from({ length: WORKERS }, (_, i) => record(Array.from({ length: Math.min(q, N - i * q) }, (_, j) => i * q + j))));
await browser.close(); site.close();

writeFileSync(`${dir}/sound.json`, JSON.stringify({ ...last, play: pick.play, length: N / FPS, tune: Object.keys(games).indexOf(slug) + round * 3 }));
execFileSync('python3', [`${here}/sound.py`, `${dir}/sound.json`, `${dir}/sound.wav`], { stdio: 'inherit' });
const video = `${dir}/${slug}-${round}.mp4`;
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', `${FPS}`, '-i', `${dir}/frames/%05d.jpg`, '-i', `${dir}/sound.wav`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-af', 'loudnorm=I=-15:TP=-1.5', '-ar', '48000', '-ac', '2', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', video], { stdio: 'inherit' });
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', video, '-vf', 'fps=1,scale=216:-1,tile=9x2', '-frames:v', '1', `${dir}/sheet.png`]);

// Checks: a video that fails any of these must not be posted.
const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,width,height,duration', '-of', 'json', video])).streams, v = probe.find((x) => x.width), a = probe.find((x) => x.codec_name === 'aac');
const need = (ok, why) => { if (!ok) problems.push(why); };
need(v?.codec_name === 'h264' && v.width === 1080 && v.height === 1920, 'wrong picture format'); need(v && Math.abs(v.duration - N / FPS) < .2 && v.duration >= 12 && v.duration <= 25, 'wrong length'); need(!!a, 'no sound');
const log = execFileSync('sh', ['-c', 'ffmpeg -hide_banner -i "$1" -vf "freezedetect=n=0.0005:d=1.5,blackdetect=d=0.2" -af volumedetect -f null - 2>&1', 'sh', video]).toString();
need(!/freeze_start/.test(log), 'picture freezes'); need(!/black_start/.test(log), 'black picture'); const loud = Number(log.match(/mean_volume: (-?[\d.]+)/)?.[1]); need(loud > -26 && loud < -9, `sound level ${loud}`); if (G.end.includes('{score}')) need(last.score > 50 || slug === 'hoop-shot' && last.score > 12, `score too low: ${last.score}`);
rmSync(`${dir}/frames`, { recursive: true }); rmSync(`${dir}/sound.wav`);
const info = { game: slug, round, title, video, sheet: `${dir}/sheet.png`, seconds: Number(v.duration), score: last.score, hook: G.lines[(round - 1) % G.lines.length][0], link: `https://www.nexivo.org.in/games/${slug}/`, tag: G.category, ok: !problems.length, problems }; writeFileSync(`${dir}/info.json`, JSON.stringify(info, null, 2)); console.log(JSON.stringify(info, null, 2)); process.exit(problems.length ? 1 : 0);
