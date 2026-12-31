// The two services promo videos are posted through. Keys come from the environment and are never printed.
import { readFileSync } from 'node:fs';
import path from 'node:path';
const { BUFFER_API_KEY, COMPOSIO_API_KEY, YOUTUBE_LOGIN, BUFFER_ORGANIZATION, YOUTUBE_CHANNEL, FACEBOOK_PAGE } = process.env;
const wait = (s) => new Promise((ok) => setTimeout(ok, s * 1000));
const call = async (name, url, options) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(180e3), ...options }), body = await r.text(); let json; try { json = JSON.parse(body); } catch { /* not JSON */ }
  if (!r.ok) throw new Error(`${name} answered ${r.status}: ${String(json?.error?.message || json?.error || json?.message || json?.errors?.[0]?.message || 'no details').slice(0, 200)}${r.status === 401 || r.status === 403 ? '. Check the key and its permissions' : ''}`);
  return { r, body, json };
};

// ---- Buffer (only stores the file, so that Facebook can fetch it) ----
export const buffer = {
  /** Stores the file at Buffer. The link in `source` is public, so Facebook can fetch the same file. */
  async upload(file) {
    const bytes = readFileSync(file), b64 = (s) => Buffer.from(s).toString('base64');
    const { json } = await call('Buffer upload', 'https://uploads.buffer.com/uploads', { method: 'POST', headers: { Authorization: `Bearer ${BUFFER_API_KEY}`, 'Tus-Resumable': '1.0.0', 'Content-Type': 'application/offset+octet-stream', 'Upload-Length': `${bytes.length}`, 'Upload-Metadata': `filename ${b64(path.basename(file))},organizationId ${b64(BUFFER_ORGANIZATION)}` }, body: bytes });
    if (json?.status !== 'ready' || !json.source) throw new Error('Buffer did not store the video'); return json;
  },
};

// ---- YouTube, with the owner's own Google login ----
let pass;
const tube = async (url, options = {}) => {
  if (!pass) {
    let login; try { login = JSON.parse(YOUTUBE_LOGIN); } catch { throw new Error('the YOUTUBE_LOGIN secret is not readable. Paste the whole line again'); }
    const { client_id, client_secret, refresh_token } = login;
    pass = (await call('Google login', 'https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ client_id, client_secret, refresh_token, grant_type: 'refresh_token' }) })).json.access_token;
  }
  return call('YouTube', url.startsWith('https:') ? url : `https://www.googleapis.com/youtube/v3/${url}`, { ...options, headers: { ...options.headers, Authorization: `Bearer ${pass}` } });
};
export const youtube = {
  /** Every video on the channel. Stops if the login belongs to another channel. */
  async posts() {
    const mine = (await tube('channels?part=contentDetails&mine=true')).json.items?.[0]; if (mine?.id !== YOUTUBE_CHANNEL) throw new Error('the login belongs to another channel, so nothing is posted there');
    const all = []; let token = '';
    do {
      const { json } = await tube(`playlistItems?part=snippet&maxResults=50&playlistId=${mine.contentDetails.relatedPlaylists.uploads}${token && `&pageToken=${token}`}`);
      all.push(...json.items.map(({ snippet: v }) => ({ id: v.resourceId.videoId, text: v.description, at: Date.parse(v.publishedAt) }))); token = json.nextPageToken || '';
    } while (token); return all;
  },
  /** Publishes a public Short and returns its link. After an unclear answer it looks for the video instead of sending it again. */
  async short(file, title, description, pause = 20) {
    const start = Date.now() - 60e3, bytes = readFileSync(file), link = (id) => `https://www.youtube.com/shorts/${id}`;
    const { r } = await tube('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'video/mp4', 'X-Upload-Content-Length': `${bytes.length}` }, body: JSON.stringify({ snippet: { title, description, categoryId: '20' }, status: { privacyStatus: 'public', selfDeclaredMadeForKids: false } }) });
    const place = r.headers.get('location'); if (!place) throw new Error('YouTube gave no place to upload to');
    try {
      const { json } = await tube(place, { method: 'PUT', headers: { 'Content-Type': 'video/mp4' }, body: bytes }); if (!json?.id) throw new Error('YouTube gave no video number');
      return json.status?.privacyStatus === 'public' ? link(json.id) : `${link(json.id)} (but it is ${json.status?.privacyStatus}, not public)`;
    } catch (e) {
      if (/answered 4\d\d/.test(e.message)) throw e;
      for (let i = 0; i < 6; i++) { await wait(pause); const p = (await this.posts()).find((x) => x.at >= start && x.text === description); if (p) return link(p.id); } throw e;
    }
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
