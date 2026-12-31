// Picks the next game, makes its video and posts it to YouTube (with the owner's Google login) and Facebook (through Composio).
// node tools/promo/publish.mjs            posts for real; needs BUFFER_API_KEY and COMPOSIO_API_KEY, and the three YOUTUBE_ secrets for YouTube
// node tools/promo/publish.mjs --dry-run  makes the video and shows the texts, but posts nothing
// There is no database: the posts already on the two platforms are the record of what has been done.
import { readFileSync, appendFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { buffer, facebook, youtube } from './services.mjs';
const here = import.meta.dirname, root = path.resolve(here, '../..'), out = path.join(root, 'promo-out'), dry = process.argv.includes('--dry-run');
const { queue, games } = JSON.parse(readFileSync(`${here}/games.json`, 'utf8'));
const PER_DAY = 2, GAP_HOURS = 3, HOUR = 3600e3, wait = (s) => new Promise((ok) => setTimeout(ok, s * 1000));
const notes = [], problems = [], say = (t) => { console.log(t); notes.push(t); }, fail = (t) => { console.log(`PROBLEM: ${t}`); problems.push(t); };
const done = () => { if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Promo video\n\n${[...notes, ...problems.map((p) => `**Problem:** ${p}`)].join('\n\n')}\n`); process.exit(problems.length ? 1 : 0); };
const day = (t) => new Date(t + 5.5 * HOUR).toISOString().slice(0, 10); // days are counted in India time
const gameOf = (text) => text?.match(/\/games\/([a-z0-9-]+)\//)?.[1], count = (list, g) => list.filter((p) => p.game === g).length;

/** The next games to try on one platform, fewest videos there first, and the round for each. A video a platform missed is therefore made again later. */
export function choose(posts) {
  return queue.map((g, i) => ({ game: g, i, posted: count(posts, g) })).sort((a, b) => a.posted - b.posted || a.i - b.i).map(({ game, posted }) => ({ game, round: posted + 1 }));
}
/** Why a platform should get nothing now, or an empty string. */
export function hold(posts, now) {
  const times = posts.filter((p) => p.game).map((p) => p.at);
  if (times.filter((t) => day(t) === day(now)).length >= PER_DAY) return `today already has ${PER_DAY} videos.`;
  return times.some((t) => now - t < GAP_HOURS * HOUR) ? `the last video is less than ${GAP_HOURS} hours old.` : '';
}
/** The titles and texts for a finished video. */
export function texts(info) {
  const g = games[info.game], hook = g.end.includes('{score}') ? `Can you beat ${info.score.toLocaleString('en')}?` : info.hook;
  return { title: `${hook} ${g.emoji} ${info.title}`, youtube: `${info.hook}${/[.!?…]$/.test(info.hook) ? '' : '.'} ${g.about}\n\nPlay ${info.title} free, no download and no sign-up:\n${info.link}\n\n#Shorts #${info.tag} #browsergames`, facebook: `${hook} ${g.emoji} ${g.about}\n\nPlay free, no download: ${info.link}\n\n${g.ask} Tell us below 👇`, comment: `Play ${info.title} free here: ${info.link}` };
}

/** Puts one video on the Facebook Page and adds the link as a comment. Looks before it tries again, so nothing is posted twice. */
async function toFacebook(url, game, text) {
  const start = Date.now() - 60e3, find = async (tries) => { for (let i = 0; i < tries; i++) { const p = (await facebook.posts()).find((x) => x.game === game && x.at >= start); if (p) return p; await wait(15); } };
  let post;
  for (let i = 0; i < 2 && !post; i++) {
    let error = ''; try { await facebook.video(url, text.title, text.facebook); } catch (e) { error = e.message; }
    post = await find(12); if (!post && !error) throw new Error('Facebook accepted the video but it has not appeared on the Page yet. Check the Page.');
    if (!post && i) throw new Error(error);
  }
  say(`Facebook: ${post.link}`);
  try { await facebook.comment(post.id, text.comment); } catch (e) { fail(`the Facebook comment was not added: ${e.message}`); }
}

async function main() {
  const missing = ['BUFFER_API_KEY', 'COMPOSIO_API_KEY'].filter((k) => !process.env[k]);
  if (missing.length && !dry) { fail(`add these repository secrets first: ${missing.join(', ')}`); return done(); }
  let tube = [], page = [], noYoutube = '', pageOk = !missing.length;
  if (missing.length) say('Test without keys: earlier posts are not read.');
  else {
    const login = ['YOUTUBE_CLIENT_ID', 'YOUTUBE_CLIENT_SECRET', 'YOUTUBE_REFRESH_TOKEN'].filter((k) => !process.env[k]);
    if (login.length) noYoutube = `these repository secrets have not been added yet: ${login.join(', ')}.`;
    else try { tube = (await youtube.posts()).map((p) => ({ ...p, game: gameOf(p.text) })); } catch (e) { noYoutube = 'its earlier videos could not be read.'; fail(`YouTube: ${e.message}`); }
    facebook.gameOf = gameOf; try { page = await facebook.posts(); } catch (e) { pageOk = false; fail(`Facebook could not be read, so only YouTube is used this time: ${e.message}`); }
    say(`Earlier game videos: ${tube.filter((p) => p.game).length} on YouTube, ${page.filter((p) => p.game).length} on Facebook.`);
  }
  const holdYoutube = noYoutube || hold(tube, Date.now()), holdPage = pageOk || missing.length ? hold(page, Date.now()) : 'it could not be read.';
  if (holdYoutube) say(`YouTube gets nothing now: ${holdYoutube}`); if (holdPage) say(`Facebook gets nothing now: ${holdPage}`);

  const made = {}; // each video is made once, even when both platforms get it
  const video = async (posts) => { // if one game's video fails its checks, try the next game
    for (const { game, round } of choose(posts).slice(0, 3)) {
      const name = `${game}-${round}`, file = `${out}/${name}/info.json`;
      if (!(name in made)) {
        const r = spawnSync(process.execPath, ['--no-warnings', `${here}/make.mjs`, game, `${round}`, out], { stdio: 'inherit', timeout: 15 * 60e3 });
        made[name] = r.status === 0 && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null; if (!made[name]) fail(`the ${game} video (round ${round}) did not pass its checks, so it was not used`);
      }
      const info = made[name]; if (!info) continue;
      const live = await fetch(info.link); if (!live.ok) throw new Error(`${info.link} answered ${live.status}, so nothing was posted`);
      say(`Video: ${info.title}, round ${info.round}, ${info.seconds} seconds, score ${info.score}`); return info;
    }
    throw new Error('no usable video was made, so nothing was posted');
  };
  const stored = async (info) => (info.asset ||= await buffer.upload(info.video));

  if (!holdYoutube || dry) try {
    const info = await video(tube), text = texts(info);
    if (dry) say(`YouTube title: ${text.title}\nYouTube text:\n${text.youtube}`);
    else say(`YouTube: ${await youtube.short(info.video, text.title, text.youtube)}`);
  } catch (e) { fail(`YouTube: ${e.message}`); }
  if (!holdPage || dry) try {
    const info = await video(page), text = texts(info);
    if (dry) say(`Facebook text:\n${text.facebook}`); else await toFacebook((await stored(info)).source, info.game, text);
  } catch (e) { fail(`Facebook: ${e.message}`); }
  if (dry) say('Test run: nothing was posted.');
  done();
}
if (process.argv[1] === import.meta.filename) main().catch((e) => { fail(e.message); done(); });
