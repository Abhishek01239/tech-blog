// Picks the next game, makes its video and posts it to YouTube (through Buffer) and Facebook (through Composio).
// node tools/promo/publish.mjs            posts for real; needs BUFFER_API_KEY and COMPOSIO_API_KEY
// node tools/promo/publish.mjs --dry-run  makes the video and shows the texts, but posts nothing
// There is no database: the posts already on the two platforms are the record of what has been done.
import { readFileSync, appendFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { buffer, facebook } from './services.mjs';
const here = import.meta.dirname, root = path.resolve(here, '../..'), out = path.join(root, 'promo-out'), dry = process.argv.includes('--dry-run');
const { queue, games } = JSON.parse(readFileSync(`${here}/games.json`, 'utf8'));
const PER_DAY = 2, GAP_HOURS = 3, HOUR = 3600e3, wait = (s) => new Promise((ok) => setTimeout(ok, s * 1000));
const notes = [], problems = [], say = (t) => { console.log(t); notes.push(t); }, fail = (t) => { console.log(`PROBLEM: ${t}`); problems.push(t); };
const done = () => { if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Promo video\n\n${[...notes, ...problems.map((p) => `**Problem:** ${p}`)].join('\n\n')}\n`); process.exit(problems.length ? 1 : 0); };
const day = (t) => new Date(t + 5.5 * HOUR).toISOString().slice(0, 10); // days are counted in India time
const gameOf = (text) => text?.match(/\/games\/([a-z0-9-]+)\//)?.[1], count = (list, g) => list.filter((p) => p.game === g).length;

/** The next games to try, fewest videos first, and the round for each. */
export function choose(youtube, page) {
  return queue.map((g, i) => ({ game: g, i, posted: Math.max(count(youtube, g), count(page, g)) })).sort((a, b) => a.posted - b.posted || a.i - b.i).map(({ game, posted }) => ({ game, round: posted + 1 }));
}
/** Why nothing should be posted now, or an empty string. */
export function hold(youtube, page, now) {
  const times = [youtube, page].map((l) => l.filter((p) => p.game).map((p) => p.at));
  if (times.some((l) => l.filter((t) => day(t) === day(now)).length >= PER_DAY)) return `Today already has ${PER_DAY} videos.`;
  return times.flat().some((t) => now - t < GAP_HOURS * HOUR) ? `The last video is less than ${GAP_HOURS} hours old.` : '';
}
/** The titles and texts for a finished video. */
export function texts(info) {
  const g = games[info.game], hook = g.end.includes('{score}') ? `Can you beat ${info.score.toLocaleString('en')}?` : info.hook;
  return { title: `${hook} ${g.emoji} ${info.title}`, youtube: `${info.hook} ${g.about}\n\nPlay ${info.title} free, no download and no sign-up:\n${info.link}\n\n#Shorts #${info.tag} #browsergames`, facebook: `${hook} ${g.emoji} ${g.about}\n\nPlay free, no download: ${info.link}\n\n${g.ask} Tell us below 👇`, comment: `Play ${info.title} free here: ${info.link}` };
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
  let youtube = [], page = [], pageOk = !missing.length;
  if (missing.length) say('Test without keys: earlier posts are not read.');
  else {
    youtube = (await buffer.posts()).map((p) => ({ ...p, game: gameOf(p.text) }));
    facebook.gameOf = gameOf; try { page = await facebook.posts(); } catch (e) { pageOk = false; fail(`Facebook could not be read, so only YouTube is used this time: ${e.message}`); }
    say(`Earlier game videos: ${youtube.filter((p) => p.game).length} on YouTube, ${page.filter((p) => p.game).length} on Facebook.`);
  }
  const why = hold(youtube, page, Date.now()); if (why) { say(`${why} Nothing to post now.`); if (!dry) return done(); }

  // If the last video reached YouTube but not Facebook, put it there first.
  const last = youtube.filter((p) => p.game).sort((a, b) => b.at - a.at)[0];
  if (pageOk && last?.source && Date.now() - last.at < 40 * HOUR && !page.some((p) => p.game === last.game && Math.abs(p.at - last.at) < 40 * HOUR)) {
    const g = games[last.game], title = last.title || last.game, link = `https://www.nexivo.org.in/games/${last.game}/`;
    if (dry) say(`Would first put the missed ${last.game} video on Facebook.`);
    else if (g) try { await toFacebook(last.source, last.game, { title, facebook: `${title}\n\n${g.about}\n\nPlay free, no download: ${link}\n\n${g.ask} Tell us below 👇`, comment: `Play free here: ${link}` }); } catch (e) { fail(`the missed Facebook video failed again: ${e.message}`); }
  }

  let info; // if one game's video fails its checks, try the next game
  for (const { game, round } of choose(youtube, page).slice(0, 3)) {
    const r = spawnSync(process.execPath, ['--no-warnings', `${here}/make.mjs`, game, `${round}`, out], { stdio: 'inherit', timeout: 15 * 60e3 }), file = `${out}/${game}-${round}/info.json`;
    if (r.status === 0 && existsSync(file)) { info = JSON.parse(readFileSync(file, 'utf8')); break; }
    fail(`the ${game} video (round ${round}) did not pass its checks, so it was not used`);
  }
  if (!info) { fail('no usable video was made, so nothing was posted'); return done(); }
  const live = await fetch(info.link); if (!live.ok) { fail(`${info.link} answered ${live.status}, so nothing was posted`); return done(); }
  const text = texts(info); say(`Video: ${info.title}, round ${info.round}, ${info.seconds} seconds, score ${info.score}`);
  if (dry) { say(`YouTube title: ${text.title}`); say(`YouTube text:\n${text.youtube}`); say(`Facebook text:\n${text.facebook}`); say('Test run: nothing was posted.'); return done(); }

  const asset = await buffer.upload(info.video);
  try { say(`YouTube: ${await buffer.short(asset.id, text.title, text.youtube, info.game, gameOf)}`); } catch (e) { fail(`YouTube: ${e.message}`); }
  if (pageOk) try { await toFacebook(asset.source, info.game, text); } catch (e) { fail(`Facebook: ${e.message}`); }
  done();
}
if (process.argv[1] === import.meta.filename) main().catch((e) => { fail(e.message); done(); });
