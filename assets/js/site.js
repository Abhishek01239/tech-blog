// Menu, instant search with suggestions, and filtering on the All Games page.
const $ = (s, r = document) => r.querySelector(s);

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

/* Header toggles */
for (const btn of document.querySelectorAll('[data-toggle]')) {
  btn.addEventListener('click', () => {
    const target = document.getElementById(btn.dataset.toggle), open = !target.classList.contains('open');
    for (const b of document.querySelectorAll('[data-toggle]')) { document.getElementById(b.dataset.toggle).classList.remove('open'); b.setAttribute('aria-expanded', 'false'); }
    target.classList.toggle('open', open); btn.setAttribute('aria-expanded', open);
    if (open && btn.dataset.toggle === 'search') $('input', target).focus();
  });
}
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  for (const b of document.querySelectorAll('[data-toggle][aria-expanded=true]')) { b.click(); b.focus(); }
});

/* Suggestions in the header search box */
const form = $('#search'), input = $('input', form), box = $('#suggest');
let active = -1, seq = 0;
const close = () => { box.hidden = true; active = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
async function suggest() {
  const q = input.value.trim(), mine = ++seq;
  if (!q) return close();
  let found;
  try { found = search(await load(), q).slice(0, 6); } catch { return close(); } // Enter still opens the results page
  if (mine !== seq) return;
  box.replaceChildren(); active = -1;
  found.forEach((g, i) => {
    const a = Object.assign(document.createElement('a'), { href: g.u, id: `s${i}` });
    a.setAttribute('role', 'option'); a.setAttribute('aria-selected', 'false');
    const img = Object.assign(document.createElement('img'), { src: g.i, alt: '', width: 72, height: 45 }), span = document.createElement('span');
    span.append(Object.assign(document.createElement('strong'), { textContent: g.t }), Object.assign(document.createElement('small'), { textContent: g.n[0] }));
    a.append(img, span); box.append(a);
  });
  if (!found.length) box.append(Object.assign(document.createElement('p'), { textContent: `No games match "${q}". Try a genre such as puzzle.` }));
  box.hidden = false; input.setAttribute('aria-expanded', 'true');
}
input.addEventListener('focus', () => { load().catch(() => {}); if (input.value.trim()) suggest(); });
input.addEventListener('input', suggest);
input.addEventListener('keydown', (e) => {
  const items = box.hidden ? [] : [...box.querySelectorAll('a')];
  if (e.key === 'Escape') return close();
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && items.length) {
    e.preventDefault(); active = (active + (e.key === 'ArrowDown' ? 1 : items.length + (active < 0 ? 0 : -1))) % items.length;
    items.forEach((a, i) => a.setAttribute('aria-selected', i === active)); input.setAttribute('aria-activedescendant', items[active].id); items[active].scrollIntoView({ block: 'nearest' });
  }
  if (e.key === 'Enter' && items[active]) { e.preventDefault(); location.href = items[active].href; }
});
document.addEventListener('click', (e) => { if (!form.contains(e.target)) close(); });

/* All Games: filters and load more */
const filters = $('#filters');
if (filters) {
  const list = $('#list'), more = $('#more'), count = $('#count'), tpl = $('#card-tpl').content, size = Number(list.dataset.size) || 24;
  const f = filters.elements, first = { list: [...list.childNodes], more: [...more.childNodes], count: count.textContent };
  let shown = size;
  const url = new URLSearchParams(location.search);
  for (const n of ['q', 'category', 'show', 'sort']) if (url.has(n)) f[n].value = url.get(n);
  if (f.category.value === '' && f.category.selectedIndex < 0) f.category.value = '';
  filters.hidden = false;

  const card = (g) => {
    const n = tpl.cloneNode(true), title = $('h3 a', n), cat = $('.card-cat', n), play = $('.btn-play', n);
    $('.card-art', n).href = title.href = g.u; $('img', n).src = g.i; title.textContent = g.t;
    cat.textContent = g.n[0]; cat.href = `/categories/${g.c[0]}/`; $('p', n).textContent = g.s; play.href = `${g.u}#play`; play.setAttribute('aria-label', `Play ${g.t}`);
    return n;
  };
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
    if (!out.length) { const d = Object.assign(document.createElement('div'), { className: 'none' }); d.append(Object.assign(document.createElement('strong'), { textContent: 'No games match those filters' }), Object.assign(document.createElement('p'), { textContent: 'Clear the name box or choose another category to see more games.' })); list.append(d); }
    if (out.length > shown) more.append(Object.assign(document.createElement('button'), { type: 'button', className: 'btn', textContent: 'Load more games', onclick() { const at = shown; shown += size; apply(false).then(() => $('h3 a', list.children[at])?.focus()); } }));
  }
  filters.addEventListener('submit', (e) => e.preventDefault());
  filters.addEventListener('input', () => { shown = size; apply(); });
  if ([...url.keys()].length || (first.more.length && location.pathname === '/games/')) apply(false);
}

/* Reopens Google's consent message once ads and consent are configured */
$('[data-consent]')?.addEventListener('click', (e) => { if (window.googlefc?.showRevocationMessage) { e.preventDefault(); window.googlefc.showRevocationMessage(); } });
