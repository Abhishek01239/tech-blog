// Checks the rules that stop repeated posts, with pretend services instead of real ones.
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
Object.assign(process.env, { BUFFER_API_KEY: 'test', COMPOSIO_API_KEY: 'ck_test', UPLOADPOST_API_KEY: 'up_test', UPLOADPOST_PROFILE: 'nexivo', BUFFER_ORGANIZATION: 'org', BUFFER_CHANNEL: 'chan', FACEBOOK_PAGE: '1' });
const { choose, hold, texts, together } = await import('./publish.mjs'), { buffer, facebook, uploadPost } = await import('./services.mjs'), { readFileSync } = await import('node:fs');
const { queue, games } = JSON.parse(readFileSync(new URL('./games.json', import.meta.url), 'utf8')), H = 3600e3, now = Date.parse('2027-01-05T12:52:00Z'), at = (h, game = 'hoop-shot') => ({ game, at: now - h * H });

assert.deepEqual(choose([])[0], { game: queue[0], round: 1 }); assert.deepEqual(choose([at(9, queue[0])])[0], { game: queue[1], round: 1 }); assert.deepEqual(choose(queue.map((g) => at(50, g)))[0], { game: queue[0], round: 2 });
const page = [at(30, 'neon-racer'), at(20, 'hoop-shot')], youtube = page.slice(0, 1); assert.equal(choose(youtube)[0].game, 'hoop-shot', 'a video YouTube missed comes back'); assert.notEqual(choose(page)[0].game, 'hoop-shot', 'and Facebook does not get it twice');
assert.equal(hold([], now), ''); assert.equal(hold([at(6)], now), ''); assert.match(hold([at(1)], now), /less than 3/); assert.match(hold([at(6), at(9)], now), /already has 2/); assert.equal(hold([at(24), at(30)], now), ''); assert.equal(hold([{ at: now }], now), '', 'other posts do not count');
assert.match(hold([at(23)], now, 72), /less than 72/, 'one YouTube video in three days'); assert.equal(hold([at(73)], now, 72), '');
assert.equal(together([at(50), at(90, 'neon-racer')], [at(49)]).length, 2, 'a video both services know counts once'); assert.equal(together([at(300)], [at(1)]).length, 2, 'a second round counts');
for (const g of queue) {
  assert.equal(games[g].lines.length, 4, g); for (const l of games[g].lines) { assert.equal(l.length, 3); const t = texts({ game: g, title: 'Shadow Name Here', score: 123456, hook: l[0], link: `https://www.nexivo.org.in/games/${g}/`, tag: games[g].category }); assert.ok(t.title.length <= 100, t.title); assert.match(t.youtube, /^[^\n]*?[.!?…] /, 'the first sentence ends'); assert.ok(!/[<>]/.test(t.title + t.youtube)); assert.ok(t.facebook.includes(`/games/${g}/`) && t.youtube.includes(`/games/${g}/`)); }
}

// The services, against pretend answers
const real = globalThis.fetch, sent = [], uploads = [];
const answer = (body, status = 200, headers = {}) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers });
globalThis.fetch = async (url, o = {}) => {
  sent.push({ url: `${url}`, headers: o.headers, body: o.body });
  if (`${url}`.startsWith('https://uploads.buffer.com')) return answer({ id: 'a1', status: 'ready', source: 'https://files/a1' }, 201);
  if (`${url}`.startsWith('https://api.upload-post.com')) {
    if (`${url}`.endsWith('/me')) return answer({ api_usage: { remaining: 3 } }); if (`${url}`.includes('history?platform')) return answer({ history: [{ external_id: 'hoop-shot-1', upload_timestamp: '2027-01-05T06:00:00.5' }], in_progress: [{ external_id: 'neon-snake-1' }] });
    if (`${url}`.endsWith('/upload')) { uploads.push(o.body); if (o.body.get('title') === 'lost') throw new Error('connection lost'); return o.body.get('title') === 'bad' ? answer({ success: false, message: 'Monthly limit' }, 429) : answer({ success: true }); }
    return answer(uploads.at(-1).get('title') === 'fails' ? { status: 'completed', results: [{ platform: 'youtube', success: false, error: 'Channel gone' }] } : { status: 'completed', results: [{ platform: 'youtube', success: true, post_url: 'https://youtu.be/x' }] });
  }
  const b = JSON.parse(o.body);
  if (`${url}` === 'https://api.buffer.com') {
    const second = b.variables.after; return answer({ data: { posts: { pageInfo: { endCursor: 'c', hasNextPage: !second }, edges: [{ node: { id: second ? 'p2' : 'p1', text: '/games/hoop-shot/', createdAt: new Date().toISOString(), assets: [{ source: 's' }] } }] } } });
  }
  if (b.method === 'initialize') return answer({ jsonrpc: '2.0', id: b.id, result: {} }, 200, { 'mcp-session-id': 's1' }); if (!b.id) return answer('', 202);
  const t = b.params.arguments.tools[0], ok = t.tool_slug !== 'FACEBOOK_CREATE_COMMENT', text = JSON.stringify({ data: { results: [{ response: ok ? { successful: true, data: { data: [{ id: '1_2', created_time: '2027-01-05T06:00:00+0000', message: 'x /games/neon-snake/', permalink_url: 'l' }] } } : { successful: false, error: 'No permission' } }] } });
  return answer(`event: message\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: b.id, result: { content: [{ type: 'text', text }] } })}\n\n`);
};
const gameOf = (t) => t.match(/games\/([a-z-]+)/)?.[1], file = path.join(mkdtempSync(path.join(tmpdir(), 'promo-')), 'v.mp4'); writeFileSync(file, 'video');
assert.equal((await buffer.posts()).length, 2, 'reads every page'); assert.equal((await buffer.upload(file)).source, 'https://files/a1');
const short = (title) => uploadPost.short(file, title, 'x', 'hoop-shot-1', 0); assert.equal(await short('T'), 'https://youtu.be/x'); assert.equal(uploads[0].get('user'), 'nexivo'); assert.equal(uploads[0].get('platform[]'), 'youtube');
await assert.rejects(short('bad'), /429: Monthly limit/); await assert.rejects(short('fails'), /Channel gone/); const before = uploads.length; assert.equal(await short('lost'), 'https://youtu.be/x'); assert.equal(uploads.length, before + 1, 'a lost answer never sends the video twice');
const known = await uploadPost.posts(); assert.deepEqual(known.map((p) => p.name), ['hoop-shot-1', 'neon-snake-1']); assert.equal(known[0].at, Date.parse('2027-01-05T06:00:00.5Z')); assert.equal(await uploadPost.left(), 3);
facebook.gameOf = gameOf; assert.equal((await facebook.posts())[0].game, 'neon-snake'); assert.equal(sent.at(-1).headers['Mcp-Session-Id'], 's1'); await assert.rejects(facebook.comment('1_2', 'hi'), /No permission/);
assert.ok(!sent.some((s) => s.url.includes('test') || `${s.body}`.includes('ck_test') || s.url.includes('up_test')), 'keys stay in headers');
globalThis.fetch = real; console.log('publish rules: all passed');
