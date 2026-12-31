// Checks the rules that stop repeated posts, with pretend services instead of real ones.
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
Object.assign(process.env, { BUFFER_API_KEY: 'test', COMPOSIO_API_KEY: 'ck_test', YOUTUBE_LOGIN: JSON.stringify({ client_id: 'c', client_secret: 'yt_secret', refresh_token: 'r' }), BUFFER_ORGANIZATION: 'org', YOUTUBE_CHANNEL: 'chan', FACEBOOK_PAGE: '1' });
const { choose, hold, texts } = await import('./publish.mjs'), { buffer, facebook, youtube: tube } = await import('./services.mjs'), { readFileSync } = await import('node:fs');
const { queue, games } = JSON.parse(readFileSync(new URL('./games.json', import.meta.url), 'utf8')), H = 3600e3, now = Date.parse('2027-01-05T12:52:00Z'), at = (h, game = 'hoop-shot') => ({ game, at: now - h * H });

assert.deepEqual(choose([])[0], { game: queue[0], round: 1 }); assert.deepEqual(choose([at(9, queue[0])])[0], { game: queue[1], round: 1 }); assert.deepEqual(choose(queue.map((g) => at(50, g)))[0], { game: queue[0], round: 2 });
const page = [at(30, 'neon-racer'), at(20, 'hoop-shot')], youtube = page.slice(0, 1); assert.equal(choose(youtube)[0].game, 'hoop-shot', 'a video YouTube missed comes back'); assert.notEqual(choose(page)[0].game, 'hoop-shot', 'and Facebook does not get it twice');
assert.equal(hold([], now), ''); assert.equal(hold([at(6)], now), ''); assert.match(hold([at(1)], now), /less than 3/); assert.match(hold([at(6), at(9)], now), /already has 2/); assert.equal(hold([at(24), at(30)], now), ''); assert.equal(hold([{ at: now }], now), '', 'other posts do not count');
for (const g of queue) {
  assert.equal(games[g].lines.length, 4, g); for (const l of games[g].lines) { assert.equal(l.length, 3); const t = texts({ game: g, title: 'Shadow Name Here', score: 123456, hook: l[0], link: `https://www.nexivo.org.in/games/${g}/`, tag: games[g].category }); assert.ok(t.title.length <= 100, t.title); assert.match(t.youtube, /^[^\n]*?[.!?…] /, 'the first sentence ends'); assert.ok(!/[<>]/.test(t.title + t.youtube)); assert.ok(t.facebook.includes(`/games/${g}/`) && t.youtube.includes(`/games/${g}/`)); }
}

// The services, against pretend answers
const real = globalThis.fetch, sent = [], uploads = []; let puts = 0, channel = 'chan';
const answer = (body, status = 200, headers = {}) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers });
globalThis.fetch = async (url, o = {}) => {
  sent.push({ url: `${url}`, headers: o.headers, body: o.body });
  if (`${url}`.startsWith('https://uploads.buffer.com')) return answer({ id: 'a1', status: 'ready', source: 'https://files/a1' }, 201);
  if (`${url}`.startsWith('https://oauth2')) return answer({ access_token: 'pass' });
  if (`${url}`.includes('/channels?')) return answer({ items: [{ id: channel, contentDetails: { relatedPlaylists: { uploads: 'UU' } } }] });
  if (`${url}`.includes('/playlistItems?')) { const more = !`${url}`.includes('pageToken'); return answer({ nextPageToken: more ? 'n' : undefined, items: [{ snippet: { resourceId: { videoId: more ? 'v1' : 'v2' }, description: more && uploads.at(-1)?.snippet.description || '/games/hoop-shot/', publishedAt: new Date().toISOString() } }] }); }
  if (`${url}`.includes('/upload/youtube/')) { const v = JSON.parse(o.body); if (v.snippet.title === 'bad') return answer({ error: { message: 'Quota' } }, 403); uploads.push(v); return answer('', 200, { location: 'https://put/here' }); }
  if (`${url}` === 'https://put/here') { puts++; if (uploads.at(-1).snippet.title === 'lost') throw new Error('connection lost'); return answer({ id: 'new', status: { privacyStatus: 'public' } }); }
  const b = JSON.parse(o.body);
  if (b.method === 'initialize') return answer({ jsonrpc: '2.0', id: b.id, result: {} }, 200, { 'mcp-session-id': 's1' }); if (!b.id) return answer('', 202);
  const t = b.params.arguments.tools[0], ok = t.tool_slug !== 'FACEBOOK_CREATE_COMMENT', text = JSON.stringify({ data: { results: [{ response: ok ? { successful: true, data: { data: [{ id: '1_2', created_time: '2027-01-05T06:00:00+0000', message: 'x /games/neon-snake/', permalink_url: 'l' }] } } : { successful: false, error: 'No permission' } }] } });
  return answer(`event: message\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: b.id, result: { content: [{ type: 'text', text }] } })}\n\n`);
};
const gameOf = (t) => t.match(/games\/([a-z-]+)/)?.[1], file = path.join(mkdtempSync(path.join(tmpdir(), 'promo-')), 'v.mp4'); writeFileSync(file, 'video');
assert.equal((await buffer.upload(file)).source, 'https://files/a1');
assert.equal((await tube.posts()).length, 2, 'reads every page'); const short = (title) => tube.short(file, title, 'x', 0); assert.equal(await short('T'), 'https://www.youtube.com/shorts/new'); assert.equal(uploads[0].status.privacyStatus, 'public'); await assert.rejects(short('bad'), /403: Quota/);
const before = puts; assert.equal(await short('lost'), 'https://www.youtube.com/shorts/v1'); assert.equal(puts, before + 1, 'a lost answer never sends the video twice'); channel = 'other'; await assert.rejects(tube.posts(), /another channel/);
facebook.gameOf = gameOf; assert.equal((await facebook.posts())[0].game, 'neon-snake'); assert.equal(sent.at(-1).headers['Mcp-Session-Id'], 's1'); await assert.rejects(facebook.comment('1_2', 'hi'), /No permission/);
assert.ok(!sent.some((s) => s.url.includes('test') || `${s.body}`.includes('ck_test') || s.url.includes('yt_secret')), 'keys stay in headers');
globalThis.fetch = real; console.log('publish rules: all passed');
