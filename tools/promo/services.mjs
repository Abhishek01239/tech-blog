// The two services promo videos are posted through. Keys come from the environment and are never printed.
import { readFileSync } from 'node:fs';
import path from 'node:path';
const { BUFFER_API_KEY, COMPOSIO_API_KEY, BUFFER_ORGANIZATION, BUFFER_CHANNEL, FACEBOOK_PAGE } = process.env;
const wait = (s) => new Promise((ok) => setTimeout(ok, s * 1000));
const call = async (name, url, options) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(180e3), ...options }), body = await r.text(); let json; try { json = JSON.parse(body); } catch { /* not JSON */ }
  if (!r.ok) throw new Error(`${name} answered ${r.status}: ${String(json?.error?.message || json?.error || json?.message || json?.errors?.[0]?.message || 'no details').slice(0, 200)}${r.status === 401 || r.status === 403 ? '. Check the key and its permissions' : ''}`);
  return { r, body, json };
};

// ---- Buffer (YouTube) ----
const graph = async (query, variables) => {
  const { json } = await call('Buffer', 'https://api.buffer.com', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${BUFFER_API_KEY}` }, body: JSON.stringify({ query, variables }) });
  if (json?.errors?.length) throw new Error(`Buffer: ${json.errors[0].message}`); return json.data;
};
export const buffer = {
  /** Every post on the channel that is live or on its way. */
  async posts() {
    const all = []; let after = null;
    do {
      const { posts } = await graph(`query($after: String, $input: PostsInput!) { posts(first: 100, after: $after, input: $input) { pageInfo { endCursor hasNextPage } edges { node { id status text createdAt metadata { ... on YoutubePostMetadata { title } } assets { source } } } } }`, { after, input: { organizationId: BUFFER_ORGANIZATION, filter: { channelIds: [BUFFER_CHANNEL], status: ['sent', 'sending', 'scheduled'] }, sort: [{ field: 'createdAt', direction: 'desc' }] } });
      all.push(...posts.edges.map(({ node: n }) => ({ id: n.id, text: n.text, at: Date.parse(n.createdAt), title: n.metadata?.title, source: n.assets?.[0]?.source }))); after = posts.pageInfo.hasNextPage ? posts.pageInfo.endCursor : null;
    } while (after); return all;
  },
  /** Stores the file at Buffer. The link in `source` is public, so Facebook can fetch the same file. */
  async upload(file) {
    const bytes = readFileSync(file), b64 = (s) => Buffer.from(s).toString('base64');
    const { json } = await call('Buffer upload', 'https://uploads.buffer.com/uploads', { method: 'POST', headers: { Authorization: `Bearer ${BUFFER_API_KEY}`, 'Tus-Resumable': '1.0.0', 'Content-Type': 'application/offset+octet-stream', 'Upload-Length': `${bytes.length}`, 'Upload-Metadata': `filename ${b64(path.basename(file))},organizationId ${b64(BUFFER_ORGANIZATION)}` }, body: bytes });
    if (json?.status !== 'ready' || !json.source) throw new Error('Buffer did not store the video'); return json;
  },
  /** Publishes a public Short and returns its link. */
  async short(asset, title, text, game, gameOf) {
    const start = Date.now() - 60e3; let id;
    try {
      const { createPost: p } = await graph(`mutation($input: CreatePostInput!) { createPost(input: $input) { ... on PostActionSuccess { post { id } } ... on MutationError { message } } }`, { input: { channelId: BUFFER_CHANNEL, schedulingType: 'automatic', mode: 'shareNow', text, assets: [{ video: { id: asset } }], metadata: { youtube: { type: 'short', title, categoryId: '20', privacy: 'public', madeForKids: false } } } });
      if (!p.post) throw Object.assign(new Error(p.message), { refused: true }); id = p.post.id;
    } catch (e) { // after an unclear answer, look for the post instead of sending it again
      if (e.refused) throw e; await wait(15); id = (await this.posts()).find((p) => gameOf(p.text) === game && p.at >= start)?.id; if (!id) throw e;
    }
    for (let i = 0; i < 40; i++) {
      const { post } = await graph(`query($id: PostId!) { post(input: { id: $id }) { status externalLink error { message } } }`, { id });
      if (post.status === 'error') throw new Error(post.error?.message || 'the post failed'); if (post.status === 'sent' && post.externalLink) return post.externalLink; await wait(10);
    }
    throw new Error('the video was handed over but is not confirmed yet. Check the channel');
  },
};

// ---- Composio (Facebook) ----
// Works with both kinds of Composio key: the one for AI clients (used through MCP) and a developer project key.
let next = 1, session, developer;
const mcp = async (method, params, reply = true) => {
  const { r, body, json } = await call('Composio', 'https://connect.composio.dev/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'x-consumer-api-key': COMPOSIO_API_KEY, ...(session && { 'Mcp-Session-Id': session, 'MCP-Protocol-Version': '2025-06-18' }) }, body: JSON.stringify({ jsonrpc: '2.0', method, params, ...(reply && { id: next++ }) }) });
  session = r.headers.get('mcp-session-id') || session; if (!reply) return;
  const m = json || body.split('\n').filter((l) => l.startsWith('data:')).map((l) => { try { return JSON.parse(l.slice(5)); } catch { return {}; } }).find((x) => x.result || x.error);
  if (!m || m.error) throw new Error(`Composio: ${m?.error?.message || 'no answer'}`); return m.result;
};
let ready = false;
async function run(tool, args) {
  let out;
  if (/^ak_/.test(COMPOSIO_API_KEY)) {
    const head = { 'Content-Type': 'application/json', 'x-api-key': COMPOSIO_API_KEY }, api = 'https://backend.composio.dev/api/v3.1';
    developer ||= (await call('Composio', `${api}/connected_accounts?toolkit_slugs=facebook&statuses=ACTIVE&limit=10`, { headers: head })).json.items?.[0];
    if (!developer) throw new Error('this Composio project has no Facebook account connected');
    out = (await call('Composio', `${api}/tools/execute/${tool}`, { method: 'POST', headers: head, body: JSON.stringify({ connected_account_id: developer.id, ...(developer.user_id && { user_id: developer.user_id }), arguments: args }) })).json;
  } else {
    if (!ready) { await mcp('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'promo-videos', version: '1.0.0' } }); await mcp('notifications/initialized', {}, false); ready = true; }
    const r = await mcp('tools/call', { name: 'COMPOSIO_MULTI_EXECUTE_TOOL', arguments: { tools: [{ tool_slug: tool, arguments: args }], sync_response_to_workbench: false } }), text = r.content?.find((c) => c.type === 'text')?.text || ''; let d; try { d = JSON.parse(text); } catch { throw new Error(`Composio: ${text.slice(0, 200)}`); }
    const one = d.data?.results?.[0]; out = one?.response || { successful: false, error: one?.error || d.error };
  }
  if (!out?.successful) throw new Error(`Facebook, through Composio: ${String(out?.error?.message || out?.error || 'no details').slice(0, 300)}`); return out.data;
}
export const facebook = {
  gameOf: () => undefined,
  /** The latest 100 posts on the Page. */
  async posts() {
    const d = await run('FACEBOOK_GET_PAGE_POSTS', { page_id: FACEBOOK_PAGE, limit: 100, fields: 'id,message,created_time,permalink_url' }), list = Array.isArray(d.data) ? d.data : d.data?.data; if (!Array.isArray(list)) throw new Error('the list of posts was not readable');
    return list.map((p) => ({ id: p.id, at: Date.parse(p.created_time), link: p.permalink_url, game: this.gameOf(p.message) }));
  },
  video: (file_url, title, description) => run('FACEBOOK_CREATE_VIDEO_POST', { page_id: FACEBOOK_PAGE, file_url, title, description, published: true }),
  comment: (object_id, message) => run('FACEBOOK_CREATE_COMMENT', { page_id: FACEBOOK_PAGE, object_id, message }),
};
