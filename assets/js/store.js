// Recent games and favourites, kept only in this browser.
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: nothing is remembered */ } };
const PLAYS = 'nexivo:plays', FAVS = 'nexivo:favs';
const plays = () => { const p = read(PLAYS, {}); return p && typeof p === 'object' && !Array.isArray(p) ? Object.fromEntries(Object.entries(p).filter(([, v]) => v?.n > 0 && v.t > 0)) : {}; };
const favs = () => { const f = read(FAVS, []); return Array.isArray(f) ? f : []; };
export const slugOf = (url) => url.split('/').filter(Boolean).pop();
export const store = {
  plays, favs,
  played(slug) { const p = plays(); p[slug] = { n: (p[slug]?.n || 0) + 1, t: Date.now() }; write(PLAYS, p); },
  last() { const p = plays(); return Object.keys(p).sort((a, b) => p[b].t - p[a].t)[0]; },
  toggleFav(slug) { const f = favs(); write(FAVS, f.includes(slug) ? f.filter((s) => s !== slug) : [...f, slug]); },
  forget() { try { localStorage.removeItem(PLAYS); localStorage.removeItem(FAVS); } catch { /* nothing stored */ } },
};
