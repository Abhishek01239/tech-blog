// Nexivo game kit: canvas sizing, loop, input, HUD, overlays, sound and best scores.
// Every original Nexivo game is one file that calls game({...}) from here.
export const C = { ink: '#1c1240', white: '#ffffff', dim: '#6b6386', pink: '#ff5fa2', coral: '#ff3b46', orange: '#ff8a1f', amber: '#ffc21f', green: '#23c552', cyan: '#19b8ff', violet: '#7a4bff' };
export const rnd = (a, b) => a + Math.random() * (b - a);
export const irnd = (a, b) => Math.floor(rnd(a, b + 1));
export const pick = (l) => l[Math.floor(Math.random() * l.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const shuffle = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = irnd(0, i); [l[i], l[j]] = [l[j], l[i]]; } return l; };

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode: scores just are not kept */ } },
};
const ICON = {
  pause: '<path d="M8 5v14M16 5v14"/>', play: '<path d="M7 5l12 7-12 7z"/>',
  on: '<path d="M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6"/>', off: '<path d="M4 9v6h4l5 4V5L8 9zM17 10l4 4m0-4l-4 4"/>',
};
const svg = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
const el = (tag, props = {}, parent) => { const e = Object.assign(document.createElement(tag), props); if (parent) parent.append(e); return e; };

export function rr(c, x, y, w, h, r, fill) { c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); } }
export function dot(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = fill; c.fill(); }
export function text(c, s, x, y, size, fill = C.white, edge) {
  c.font = `${size}px Lilita,Fredoka,system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  if (edge) { c.strokeStyle = edge; c.lineWidth = size * .24; c.lineJoin = 'round'; c.strokeText(s, x, y); }
  c.fillStyle = fill; c.fillText(s, x, y);
}
export function oval(c, x, y, a, b, fill) { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fillStyle = fill; c.fill(); }
/** The face every Nexivo character wears, about 2r wide. lx and ly (-1 to 1) are where it looks. */
export function face(c, x, y, r, { lx = 0, ly = 0, mood = 'smile', brow, gap = .36 } = {}) {
  c.save(); c.translate(x, y); c.scale(r, r); c.lineCap = 'round';
  for (const k of [-1, 1]) { const px = k * gap + lx * .11, py = ly * .13; oval(c, k * gap, 0, .31, .37, '#fff'); oval(c, px, py, .17, .2, C.ink); dot(c, px - .06, py - .08, .06, '#fff'); if (brow) { c.strokeStyle = C.ink; c.lineWidth = .1; c.beginPath(); c.moveTo(k * (gap - .26), -.32); c.lineTo(k * (gap + .26), -.52); c.stroke(); } }
  if (mood === 'smile') { c.strokeStyle = C.ink; c.lineWidth = .09; c.beginPath(); c.arc(0, .38, .24, .35, 2.79); c.stroke(); }
  if (mood === 'open') { c.fillStyle = '#5b1030'; c.beginPath(); c.arc(0, .44, .3, 0, 3.1416); c.closePath(); c.fill(); oval(c, 0, .63, .16, .08, '#ff6f8b'); }
  if (mood === 'grit') { rr(c, -.26, .45, .52, .2, .05, '#fff'); c.fillStyle = C.ink; for (const t of [-.13, 0, .13]) c.fillRect(t - .012, .45, .024, .2); }
  c.restore();
}

/** Small particle system shared by the arcade games. */
export function sparks() {
  let list = [];
  return {
    burst(x, y, color, n = 12, speed = 160) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), s = rnd(speed * .3, speed); list.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 1, color }); } },
    step(dt) { for (const p of list) { p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt * 1.9; } list = list.filter((p) => p.l > 0); },
    draw(c) { for (const p of list) { c.globalAlpha = p.l; dot(c, p.x, p.y, 2 + 3 * p.l, p.color); } c.globalAlpha = 1; },
  };
}

/**
 * def: { slug, title, bg (page colour), ray (sunburst colour, optional), w, h, help, options?, noScore?, start(g, option), step?(g, dt), draw(g, c),
 *        key?(g, key, down), down?/move?/up?(g, x, y), bar?(g, barElement) }
 */
export function game(def) {
  const body = document.body; body.style.setProperty('--game', def.bg); if (def.ray) body.style.setProperty('--ray', def.ray);
  const hud = el('div', { id: 'hud' }, body);
  const stage = el('div', { id: 'stage' }, body);
  const bar = el('div', { id: 'bar' }, body);
  const canvas = el('canvas', { tabIndex: -1 }, stage);
  canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', `${def.title} play area`);
  const c = canvas.getContext('2d');
  const over = el('div', { id: 'over' }, stage);
  const values = {};
  const bestKey = `nexivo:best:${def.slug}`;
  let scale = 1, option = def.options?.[0]?.id, last = 0, shownAt = 0, audio = null, muted = store.get('nexivo:muted') === '1', timers = [];

  const g = {
    state: 'ready', score: 0, rate: 1 /* tests change this to slow down or fast-forward */, best: Number(store.get(bestKey)) || 0, t: 0, keys: new Set(), w: def.w, h: def.h, canvas, bar,
    hud(label, value) {
      if (!values[label]) { const v = el('div', { className: 'v' }); v.append(el('small', { textContent: label }), el('span')); hud.insertBefore(v, spacer); values[label] = v.lastChild; }
      if (values[label].textContent !== String(value)) values[label].textContent = value;
    },
    add(n) { g.score = Math.max(0, g.score + n); g.hud('Score', g.score); },
    beep(f = 440, d = .08, type = 'square', vol = .04, to) {
      if (muted) return;
      try {
        audio ||= new AudioContext();
        if (audio.state === 'suspended') audio.resume();
        const o = audio.createOscillator(), a = audio.createGain(), n = audio.currentTime;
        o.type = type; o.frequency.setValueAtTime(f, n); if (to) o.frequency.exponentialRampToValueAtTime(to, n + d);
        a.gain.setValueAtTime(vol, n); a.gain.exponentialRampToValueAtTime(.0001, n + d);
        o.connect(a).connect(audio.destination); o.start(); o.stop(n + d);
      } catch { /* sound is optional */ }
    },
    over(title = 'Game over', note = '') {
      if (g.state !== 'playing') return;
      setState('over');
      const record = !def.noScore && g.score > g.best;
      if (record) { g.best = g.score; store.set(bestKey, g.best); g.hud('Best', g.best); }
      show(title, record ? `New best score! ${note}` : note, 'Play again', begin, !def.noScore);
    },
    /** Run fn after some seconds of play. Pauses with the game and is dropped on restart. */
    later(sec, fn) { timers.push({ at: g.t + sec, fn }); },
    pause() { if (g.state === 'playing') { setState('paused'); g.keys.clear(); show('Paused', 'Take your time. The game waits for you.', 'Resume', resume); } },
  };
  g.peek = def.peek; window.nexivoGame = g; // read by the automated players in tests/

  const tell = (type) => { if (parent !== window) parent.postMessage({ nexivo: type, slug: def.slug }, location.origin); };
  function setState(s) { g.state = s; pauseBtn.innerHTML = svg(s === 'playing' ? 'pause' : 'play'); tell(s); }
  function show(title, note, label, action, withScore) {
    shownAt = performance.now(); over.replaceChildren(); over.hidden = false;
    const box = el('div', { className: 'box' }, over);
    el('h1', { textContent: title }, box);
    if (withScore) el('div', { className: 'score', textContent: g.score }, box);
    if (note) el('p', { textContent: note }, box);
    const go = el('div', { className: 'go' }, box);
    const choices = action === begin && def.options ? def.options : [{ label }];
    for (const o of choices) el('button', { type: 'button', textContent: o.label, onclick() { if (o.id) option = o.id; action(); } }, go);
  }
  function begin() { over.hidden = true; g.score = 0; g.t = 0; timers = []; g.keys.clear(); if (!def.noScore) g.hud('Score', 0); setState('playing'); def.start(g, option); canvas.focus({ preventScroll: true }); }
  function resume() { over.hidden = true; setState('playing'); canvas.focus({ preventScroll: true }); }
  function primary() { if (performance.now() - shownAt < 350) return; if (g.state === 'paused') resume(); else if (g.state !== 'playing') begin(); }

  if (!def.noScore) { const mk = (l, v) => { const e = el('div', { className: 'v' }, hud); e.append(el('small', { textContent: l }), el('span', { textContent: v })); values[l] = e.lastChild; }; mk('Score', 0); mk('Best', g.best); }
  const spacer = el('div', { className: 'sp' }, hud);
  const pauseBtn = el('button', { type: 'button', innerHTML: svg('play'), onclick() { g.state === 'playing' ? g.pause() : primary(); } }, hud);
  pauseBtn.setAttribute('aria-label', 'Pause or resume');
  const muteBtn = el('button', { type: 'button', innerHTML: svg(muted ? 'off' : 'on'), onclick() { muted = !muted; store.set('nexivo:muted', muted ? '1' : '0'); muteBtn.innerHTML = svg(muted ? 'off' : 'on'); muteBtn.setAttribute('aria-pressed', muted); } }, hud);
  muteBtn.setAttribute('aria-label', 'Mute sound'); muteBtn.setAttribute('aria-pressed', muted);
  def.bar?.(g, bar);

  function fit() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    scale = Math.min(w / def.w, h / def.h);
    const d = Math.min(devicePixelRatio || 1, 2);
    canvas.style.width = `${def.w * scale}px`; canvas.style.height = `${def.h * scale}px`;
    canvas.width = Math.round(def.w * scale * d); canvas.height = Math.round(def.h * scale * d);
    paint();
  }
  function paint() { c.setTransform(canvas.width / def.w, 0, 0, canvas.height / def.h, 0, 0); c.clearRect(0, 0, def.w, def.h); c.save(); def.draw(g, c); c.restore(); }
  function tick(dt) {
    g.t += dt; def.step?.(g, dt);
    const due = timers.filter((x) => x.at <= g.t);
    if (due.length) { timers = timers.filter((x) => x.at > g.t); due.forEach((x) => x.fn()); }
  }
  function frame(now) {
    const dt = Math.min(.033, (now - last) / 1000 || 0); last = now;
    if (g.state === 'playing') { for (let i = 0; i < g.rate && g.state === 'playing'; i++) tick(dt * Math.min(1, g.rate)); paint(); }
    requestAnimationFrame(frame);
  }

  const at = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale]; };
  stage.addEventListener('pointerdown', (e) => { if (g.state !== 'playing' || e.target.closest('button')) return; e.preventDefault(); canvas.focus({ preventScroll: true }); try { stage.setPointerCapture(e.pointerId); } catch { /* synthetic event */ } def.down?.(g, ...at(e)); });
  stage.addEventListener('pointermove', (e) => { if (g.state === 'playing') def.move?.(g, ...at(e), e.buttons > 0); });
  for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, (e) => { if (g.state === 'playing') def.up?.(g, ...at(e), n === 'pointercancel'); });
  stage.addEventListener('contextmenu', (e) => e.preventDefault());

  const norm = (e) => ({ w: 'up', a: 'left', s: 'down', d: 'right', ArrowUp: 'up', ArrowLeft: 'left', ArrowDown: 'down', ArrowRight: 'right', ' ': 'space', Enter: 'enter' }[e.key.length === 1 ? e.key.toLowerCase() : e.key] || e.key.toLowerCase());
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = norm(e), onButton = document.activeElement?.tagName === 'BUTTON';
    if (onButton && (k === 'space' || k === 'enter')) return; // let the focused button handle it
    if (['up', 'down', 'left', 'right', 'space'].includes(k)) e.preventDefault();
    if (e.repeat && g.state !== 'playing') return;
    if (k === 'p' || k === 'escape') return g.state === 'playing' ? g.pause() : g.state === 'paused' ? resume() : undefined;
    if (k === 'm') return muteBtn.click();
    if (k === 'r' && g.state !== 'ready') return begin();
    if (g.state !== 'playing') { if (k === 'space' || k === 'enter') primary(); return; }
    g.keys.add(k); def.key?.(g, k, true, e.repeat);
  });
  addEventListener('keyup', (e) => { const k = norm(e); g.keys.delete(k); if (g.state === 'playing') def.key?.(g, k, false); });
  addEventListener('blur', () => g.keys.clear());
  document.addEventListener('visibilitychange', () => { if (document.hidden) g.pause(); });
  addEventListener('message', (e) => {
    if (e.source !== parent || e.origin !== location.origin) return;
    if (e.data?.nexivo === 'restart') begin();
    if (e.data?.nexivo === 'pause') g.pause();
  });

  new ResizeObserver(fit).observe(stage);
  def.start(g, option); // draw a real first frame behind the start screen
  g.score = 0; if (!def.noScore) g.hud('Score', 0);
  fit();
  show(def.title, def.help, 'Start', begin);
  requestAnimationFrame(frame); document.fonts?.load('20px Lilita').then(paint, () => {});
  tell('ready');
  return g;
}
