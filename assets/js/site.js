// Search, menus, favourites, recent games, random picks and the All Games filters.

import { store, slugOf } from './store.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

let index;
const load = () => (index ||= fetch('/search-index.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch((e) => { index = null; throw e; }));
const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Ranks by where each word matches: title start, title, category, keyword, then summary. */
function search(games, query) {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return games;
  return games.map((g) => {
    const t = plain(g.t), n = plain(g.n.join(' ')), k = plain(g.k.join(' ')), s = plain(g.s);
    let score = 0;
    for (const w of words) {
      const p = t.startsWith(w) ? 9 : t.includes(w) ? 7 : n.includes(w) ? 4 : k.includes(w) ? 3 : s.includes(w) ? 1 : 0;
      if (!p) return null;
      score += p;
    }
    return { g, score };
  }).filter(Boolean).sort((a, b) => b.score - a.score).map((x) => x.g);
}

/* Cards built in the browser */
const type = (g) => g.n[0].replace(/ Games$/, '');
function card(g) {
  const n = $('#card-tpl').content.firstElementChild.cloneNode(true), slug = slugOf(g.u);
  n.dataset.slug = slug; $('.card-link', n).href = g.u; $('img', n).src = g.i;
  $('small', n).textContent = type(g); $('strong', n).textContent = g.t; $('.card-desc', n).textContent = g.s;
  const fav = $('.fav', n); fav.dataset.fav = slug; fav.setAttribute('aria-label', `Save ${g.t} to favourites`); paintFav(fav);
  return n;
}
const empty = (title, text) => el('div', { className: 'none' }, el('strong', { textContent: title }), el('p', { textContent: text }));

/* Favourites */
function paintFav(b) { const on = store.favs().includes(b.dataset.fav); b.hidden = false; b.setAttribute('aria-pressed', on); const s = $('span', b); if (s) s.textContent = on ? 'Saved' : 'Favourite'; }
$$('[data-fav]').forEach(paintFav);
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-fav]'); if (!b) return;
  store.toggleFav(b.dataset.fav); $$(`[data-fav="${b.dataset.fav}"]`).forEach(paintFav);
  if ($('[data-list=fav]')) lists('fav');
});

/* Personal lists: Continue playing, favourites and most played */
async function lists(only) {
  const boxes = $$(only ? `[data-list=${only}]` : '[data-list]'); if (!boxes.length) return;
  const plays = store.plays(), any = Object.keys(plays).length || store.favs().length;
  let by = {};
  if (any) try { by = Object.fromEntries((await load()).map((g) => [slugOf(g.u), g])); } catch { /* offline: show the empty state */ }
  const order = (f) => Object.keys(plays).filter((s) => by[s]).sort((a, b) => f(plays[b]) - f(plays[a]));
  for (const box of boxes) {
    if (box.dataset.list === 'most') {
      const top = order((p) => p.n).slice(0, 5); if (!top.length) { box.closest('.only-played').remove(); continue; }
      box.replaceChildren(...top.map((s) => {
        const g = by[s], n = plays[s].n, art = el('span', { className: 'art' }, el('img', { src: g.i, alt: '', width: 640, height: 400, loading: 'lazy' }));
        return el('li', {}, el('a', { href: g.u }, art, el('strong', { textContent: g.t }), el('small', { textContent: `Played ${n} ${n === 1 ? 'time' : 'times'}` })));
      }));
      continue;
    }
    const slugs = (box.dataset.list === 'fav' ? [...store.favs()].reverse().filter((s) => by[s]) : order((p) => p.t)).slice(0, 12);
    box.replaceChildren(...slugs.map((s) => card(by[s])));
    if (!slugs.length) { if (box.dataset.empty) box.append(empty(box.dataset.list === 'fav' ? 'No favourites yet' : 'Nothing played yet', box.dataset.empty)); else box.closest('.only-played')?.remove(); }
  }
}
lists();
$('[data-forget]')?.addEventListener('click', () => { if (confirm('Clear your recent games, favourites and most played list on this device? Best scores are kept.')) { store.forget(); location.reload(); } });

/* Random game, avoiding what was played last */
document.addEventListener('click', async (e) => {
  const a = e.target.closest('[data-random]'); if (!a || e.ctrlKey || e.metaKey) return;
  e.preventDefault();
  try { const last = store.last(), pool = (await load()).filter((g) => g.u !== location.pathname && slugOf(g.u) !== last); location.href = pool[Math.floor(Math.random() * pool.length)].u; } catch { location.href = a.href; }
});

/* Dialogs and the categories dropdown */
const finder = $('#search'), form = $('form', finder), input = $('input', form), box = $('#suggest'), clear = $('[data-clear]'), status = $('.search-status'), none = $('.search-none');
const openSearch = () => { if (finder.open) return; $('#menu').close(); finder.showModal(); input.select(); suggest(); };
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-search]') && !e.ctrlKey && !e.metaKey) { e.preventDefault(); openSearch(); }
  if (e.target.closest('[data-menu]')) $('#menu').showModal();
  if (e.target.closest('[data-close]') || e.target === finder) e.target.closest('dialog').close();
  const d = $('[data-drop][open]'); if (d && !d.contains(e.target)) d.open = false;
});
document.addEventListener('keydown', (e) => {
  if (e.key === '/' && !e.target.closest('input,select,textarea') && !e.ctrlKey && !e.metaKey) { e.preventDefault(); openSearch(); }
  const d = $('[data-drop][open]'); if (e.key === 'Escape' && d) { d.open = false; $('summary', d).focus(); }
});

/* Instant search */
let active = -1, seq = 0;
async function suggest() {
  const q = input.value.trim(), mine = ++seq; clear.hidden = !q; none.hidden = true; active = -1; input.removeAttribute('aria-activedescendant');
  const wait = setTimeout(() => { if (mine === seq) box.replaceChildren(...[1, 2, 3].map(() => el('span', { className: 'skel' }))); }, 120);
  let games;
  try { games = await load(); } catch { clearTimeout(wait); if (mine === seq) { box.replaceChildren(); status.textContent = 'Suggestions are unavailable right now. Press Enter to open all games.'; } return; }
  clearTimeout(wait); if (mine !== seq) return;
  const plays = store.plays(), recent = games.filter((g) => plays[slugOf(g.u)]).sort((a, b) => plays[slugOf(b.u)].t - plays[slugOf(a.u)].t);
  const found = q ? search(games, q).slice(0, 6) : (recent.length ? recent : games.filter((g) => g.p)).slice(0, 3);
  status.textContent = q ? (found.length ? `${found.length} ${found.length === 1 ? 'game' : 'games'} found` : `No games match "${q}"`) : recent.length ? 'Played recently' : 'Popular games';
  box.replaceChildren(...found.map((g, i) => {
    const a = el('a', { href: g.u, id: `s${i}` }); a.setAttribute('role', 'option'); a.setAttribute('aria-selected', 'false');
    a.append(el('img', { src: g.i, alt: '', width: 96, height: 60 }), el('span', {}, el('strong', { textContent: g.t }), el('small', { textContent: g.n.map((n) => n.replace(/ Games$/, '')).join(', ') }))); return a;
  }));
  none.hidden = found.length > 0; input.setAttribute('aria-expanded', found.length > 0);
}
input.addEventListener('input', suggest);
clear.addEventListener('click', () => { input.value = ''; suggest(); input.focus(); });
input.addEventListener('keydown', (e) => {
  const items = $$('a', box);
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && items.length) {
    e.preventDefault(); active = (active + (e.key === 'ArrowDown' ? 1 : items.length + (active < 0 ? 0 : -1))) % items.length;
    items.forEach((a, i) => a.setAttribute('aria-selected', i === active)); input.setAttribute('aria-activedescendant', items[active].id); items[active].scrollIntoView({ block: 'nearest' });
  }
  if (e.key === 'Enter' && items[active]) { e.preventDefault(); location.href = items[active].href; }
});

/* The clicked card's picture grows into the game page */
document.addEventListener('click', (e) => { const art = e.target.closest('.card-link,.pick,a.art')?.querySelector('img'); if (art) { $$('[style*=view-transition-name]').forEach((x) => { x.style.viewTransitionName = ''; }); if (!$('.poster-bg')) art.style.viewTransitionName = 'game-art'; } });

/* Browse by type: the picture follows the category being pointed at */
const preview = $('[data-preview] img');
if (preview && matchMedia('(hover: hover) and (min-width: 941px)').matches) for (const a of $$('[data-img]')) for (const on of ['pointerenter', 'focus']) a.addEventListener(on, () => { preview.src = a.dataset.img; });

/* All Games: filters and load more */
const filters = $('#filters');
if (filters) {
  const list = $('#list'), more = $('#more'), count = $('#count'), size = Number(list.dataset.size) || 24;
  const f = filters.elements, first = { list: [...list.childNodes], more: [...more.childNodes], count: count.textContent };
  let shown = size;
  const url = new URLSearchParams(location.search);
  for (const n of ['q', 'category', 'show', 'sort']) if (url.has(n)) f[n].value = url.get(n);
  if (!$('input[name=category]:checked', filters)) f.category.value = '';
  filters.hidden = false; $('input[name=category]:checked', filters).parentNode.scrollIntoView({ block: 'nearest', inline: 'center' });

  async function apply(replace = true) {
    const v = Object.fromEntries(['q', 'category', 'show', 'sort'].map((n) => [n, f[n].value.trim()]));
    if (replace) { const p = new URLSearchParams(Object.entries(v).filter(([, x]) => x)); history.replaceState(null, '', p.size ? `?${p}` : location.pathname); }
    const paged = first.more.length > 0;
    if (!Object.values(v).some(Boolean) && !paged) { list.replaceChildren(...first.list); more.replaceChildren(); count.textContent = first.count; return; }
    let games;
    try { games = await load(); } catch { count.textContent = 'Search is unavailable right now. Check your connection and reload.'; return; }
    let out = games.filter((g) => (!v.category || g.c.includes(v.category)) && (!v.show || g[v.show[0]]));
    out = search(out, v.q); if (v.sort === 'az') out = [...out].sort((a, b) => a.t.localeCompare(b.t));
    count.textContent = `${out.length} ${out.length === 1 ? 'game' : 'games'}`;
    list.replaceChildren(...out.slice(0, shown).map(card)); more.replaceChildren();
    if (!out.length) list.append(empty('No games match those filters', 'Clear the name box or choose another category to see more games.'));
    if (out.length > shown) more.append(el('button', { type: 'button', className: 'btn', textContent: 'Load more games', onclick() { const at = shown; shown += size; apply(false).then(() => $('.card-link', list.children[at])?.focus()); } }));
  }
  filters.addEventListener('submit', (e) => e.preventDefault());
  filters.addEventListener('input', () => { shown = size; apply(); });
  if ([...url.keys()].length || (first.more.length && location.pathname === '/games/')) apply(false);
}

/* Reopens Google's consent message once ads and consent are configured */
$('[data-consent]')?.addEventListener('click', (e) => { if (window.googlefc?.showRevocationMessage) { e.preventDefault(); window.googlefc.showRevocationMessage(); } });
