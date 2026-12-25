// Shadow Shift: menus, input and progress. Rules live in world.js, rooms in levels.js.
import { run, saveFile, sound, el, touch, disk } from '../core.js';
import { createWorld, mirror, STEP } from './world.js';
import { LEVELS, CHAPTERS } from './levels.js';
import { createView, FORMS } from './draw.js';
import { play, music } from './sound.js';

const save = saveFile('shadow-shift', { rooms: {}, form: 0, feats: {}, daily: {}, last: 0, seen: 0 }), S = save.data;
const N = LEVELS.length, DAILY_FROM = 4;
const FEATS = [
  ['peel', 'First Goodbye', 'Let your shade off the lead'], ['lidless', 'Lights Out', 'Close the eye of The Lidless'], ['twins', 'Seeing Double', 'Put out The Twins'], ['noon', 'Good Night', 'Bring down Noon'],
  ['calm', 'Steady Flame', 'Beat a boss without losing a flame'], ['quick', 'Quick on Paper', 'Finish a room in half its star time'], ['solo', 'Unscorched', 'Finish a Clockwork Noon room with no shade burned'], ['coins', 'Pocketful of Suns', 'Find all twelve sun coins'], ['daily', 'Three Evenings', 'Win three Daily Trials'], ['all', 'Curtain Call', 'Earn all 36 stars'],
];
const body = document.body, canvas = el('canvas', { tabIndex: -1, role: 'img', ariaLabel: 'Shadow Shift play area' });
const ui = el('div', { id: 'ui' }), hud = el('div', { id: 'hud', hidden: true }), say = el('div', { id: 'say', role: 'status' }), pads = el('div', { id: 'pads', hidden: true });
body.append(canvas, hud, say, pads, ui); body.classList.toggle('touch', touch());
const view = createView(canvas), form = () => FORMS[S.form] || FORMS[0];
let world = null, at = 0, daily = null, pointer = null, press = {}, over = 0, sayTimer = 0, retry = false;
const held = { left: new Set(), right: new Set(), jump: new Set() };
const stars = () => Object.values(S.rooms).reduce((n, r) => n + r.stars.filter(Boolean).length, 0), total = () => Object.values(S.rooms).reduce((n, r) => n + r.score, 0);
const cleared = (i) => !!S.rooms[i], open = (i) => i === 0 || cleared(i - 1), today = () => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; };
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/* Small pieces of interface */
const btn = (text, fn, cls = '') => el('button', { type: 'button', className: cls, onclick() { sound.wake(); play('ui'); fn(); } }, ...[text].flat());
const starRow = (list) => el('span', { className: 'stars', role: 'img', ariaLabel: `${list.filter(Boolean).length} of 3 stars` }, ...list.map((on) => el('i', { className: on ? 'on' : '' })));
let shownAt = 0;
function show(name, ...kids) { shownAt = performance.now(); ui.className = name; ui.hidden = false; const box = el('div', { className: 'sheet' }, ...kids); ui.replaceChildren(box); ui.scrollTop = 0; if (name !== 'title' || document.activeElement !== body) (box.querySelector('[data-first]') || box.querySelector('button'))?.focus({ preventScroll: true }); }
const first = (b) => { b.dataset.first = ''; return b; };
const caption = (text, sec = 4) => { say.textContent = text; say.classList.add('on'); sayTimer = sec; };
function feat(id) { if (S.feats[id]) return; S.feats[id] = 1; save.write(); const f = FEATS.find((x) => x[0] === id); const n = el('div', { className: 'feat', role: 'status' }, el('small', { textContent: 'Achievement' }), el('strong', { textContent: f[1] }), el('span', { textContent: f[2] })); body.append(n); setTimeout(() => n.remove(), 4200); play('glyph'); }

/* Screens */
const back = (to = title) => btn('Back', to, 'plain');
function title() {
  world = null; daily = null; hud.hidden = pads.hidden = true; say.classList.remove('on'); g.set('ready'); g.score = total();
  const next = Math.min(N - 1, [...LEVELS.keys()].find((i) => !cleared(i)) ?? 0), started = cleared(0);
  show('title', el('h1', { className: 'sr', textContent: 'Shadow Shift' }), el('p', { className: 'tag', textContent: 'You are the only thing between the light and your shadow.' }),
    el('div', { className: 'go' }, first(btn(!started ? 'Play' : cleared(N - 1) ? 'Play from the first room' : `Continue: ${LEVELS[next].name}`, () => begin(next), 'main')), btn('Rooms', rooms), btn('Daily Trial', trial), btn('How to play', () => help(title)), btn('Collection', collection)),
    started && el('p', { className: 'sum', textContent: `${stars()} of ${N * 3} stars · ${total().toLocaleString('en')} points` }));
}
function rooms() {
  show('rooms', el('h2', { textContent: 'Rooms' }), ...CHAPTERS.map((ch, c) => el('section', {}, el('h3', { textContent: ch.name }), el('p', { textContent: ch.note }), el('div', { className: 'grid' }, ...LEVELS.map((l, i) => l.ch !== c ? null : (() => {
    const r = S.rooms[i], b = btn([el('b', { textContent: i + 1 }), el('span', { textContent: open(i) ? l.name : 'Locked' }), r ? starRow(r.stars) : el('small', { textContent: open(i) ? (l.boss ? 'Boss' : 'New') : `Finish room ${i}` })], () => begin(i), `room${l.boss ? ' boss' : ''}`); b.disabled = !open(i); return b;
  })())))), back());
}
function help(to) {
  const row = (k, t) => el('li', {}, el('kbd', { textContent: k }), el('span', { textContent: t }));
  show('help', el('h2', { textContent: 'How to play' }), el('p', { textContent: 'Reach the lit stage door. Your shadow can step away from you as a shade: it slips through bars, jumps higher than you and holds down plates. Lamp light burns it away, but your body, crates and stone all cast darkness it can walk in.' }),
    el('ul', {}, ...(touch() ? [row('◀ ▶', 'Move'), row('Jump', 'Hold for a higher jump'), row('Shade', 'Send out your shade, then switch between the two of you'), row('Shift', 'Swap places with your shade'), row('Recall', 'Call your shade back')] : [row('← →', 'Move (or A and D)'), row('↑', 'Jump (or W, Space); hold for a higher jump'), row('E', 'Send out your shade, then switch between the two of you'), row('F', 'Shift: swap places with your shade'), row('Q', 'Call your shade back'), row('R', 'Restart the room'), row('P', 'Pause')])),
    el('p', { textContent: 'Three stars per room: one for finishing, one for the sun coin and one for beating the star time. Spikes, falls and a boss\'s stare each cost a flame. Lose all three and the room goes dark.' }), first(btn('Got it', to, 'main')));
}
function collection() {
  const n = stars();
  show('coll', el('h2', { textContent: 'Collection' }), el('h3', { textContent: 'Your shade' }), el('div', { className: 'forms' }, ...FORMS.map((f, i) => { const b = btn([swatch(f), el('span', { textContent: f.name }), el('small', { textContent: n < f.stars ? `${f.stars} stars` : S.form === i ? 'Chosen' : 'Choose' })], () => { S.form = i; save.write(); collection(); }, S.form === i ? 'on' : ''); b.disabled = n < f.stars; b.setAttribute('aria-pressed', S.form === i); return b; })),
    el('h3', { textContent: `Achievements: ${Object.keys(S.feats).length} of ${FEATS.length}` }), el('ul', { className: 'feats' }, ...FEATS.map(([id, t, d]) => el('li', { className: S.feats[id] ? 'on' : '' }, el('strong', { textContent: t }), el('span', { textContent: d })))),
    el('div', { className: 'go' }, back(), S.rooms[0] && btn('Erase progress', () => { if (confirm('Erase all Shadow Shift stars, scores and shades on this device?')) { save.reset(); title(); } }, 'plain')));
}
function swatch(f) { const i = el('i', { className: 'sw' }); i.style.cssText = `background:${f.body};box-shadow:0 0 0 2px ${f.glow},0 0 14px ${f.glow}`; i.style.setProperty('--eye', f.eye); return i; }
/** One room a day, the same for everyone: mirrored, one flame, against the clock. */
function pick() { const key = today(); let h = 2166136261; for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; const list = LEVELS.map((l, i) => i).filter((i) => i > 0 && !LEVELS[i].boss); return { key, i: list[h % list.length] }; }
function trial() {
  const p = pick(), best = S.daily[p.key], wins = Object.keys(S.daily).length, l = LEVELS[p.i];
  if (!cleared(DAILY_FROM - 1)) return show('trial', el('h2', { textContent: 'Daily Trial' }), el('p', { textContent: `Every day one room comes back mirrored, with a single flame and a time limit. Beat ${LEVELS[DAILY_FROM - 1].name} in room ${DAILY_FROM} to enter.` }), first(btn('Back', title, 'main')));
  show('trial', el('h2', { textContent: 'Daily Trial' }), el('p', { className: 'big', textContent: l.name }), el('p', { textContent: `Mirrored. One flame. ${clock(l.par * 2)} on the clock. A new room appears every day at midnight.` }), el('p', { className: 'sum', textContent: best ? `Today's best: ${best.toFixed(1)} s · ${wins} ${wins === 1 ? 'trial' : 'trials'} won` : `Not won yet today · ${wins} ${wins === 1 ? 'trial' : 'trials'} won` }),
    el('div', { className: 'go' }, first(btn('Start', () => begin(p.i, p), 'main')), back()));
}

/* Playing */
function begin(i, trialOf = null) {
  at = i; daily = trialOf; const l = LEVELS[i]; world = createWorld(daily ? { ...mirror(l), flames: 1 } : l); view.clear(); clearKeys(); over = 0; g.t = 0; g.score = 0; ui.hidden = true; ui.replaceChildren(); hud.hidden = false; pads.hidden = !body.classList.contains('touch');
  if (!daily) { S.last = i; save.write(); } canShift = l.swap !== false; shiftBtn.hidden = !canShift; roomName.textContent = daily ? `Daily: ${l.name}` : `${i + 1}. ${l.name}`; paintHud(true); layout(); canvas.focus({ preventScroll: true });
  g.set('playing'); caption(l.tip, 9);
  if (l.boss) { const s = el('div', { className: 'splash' }, el('small', { textContent: 'Boss' }), el('strong', { textContent: l.boss })); body.append(s); setTimeout(() => s.remove(), 2200); }
}
let canShift = true;
function pause() { if (g.state !== 'playing') return; g.set('paused'); clearKeys(); show('pause', el('h2', { textContent: 'Intermission' }), el('p', { textContent: LEVELS[at].tip }), el('div', { className: 'go' }, first(btn('Resume', resume, 'main')), btn('Restart room', () => begin(at, daily)), btn('How to play', () => help(pauseAgain)), btn('Rooms', () => { leave(); rooms(); }), btn('Main menu', title))); }
const pauseAgain = () => { g.state = 'playing'; pause(); };
const leave = () => { world = null; daily = null; hud.hidden = pads.hidden = true; say.classList.remove('on'); g.set('ready'); };
function resume() { ui.hidden = true; clearKeys(); g.set('playing'); canvas.focus({ preventScroll: true }); }
function lose(why) {
  g.set('over'); play('lose'); clearKeys();
  const text = { spikes: 'The spikes tore the paper.', fall: 'You slipped off the stage.', glare: 'The stare burned through. Keep stone between you and it.', time: 'Time ran out.' }[why];
  show('lose', el('h2', { textContent: 'The flame went out' }), el('p', { textContent: text }), el('div', { className: 'go' }, first(btn('Try again', () => begin(at, daily), 'main')), btn('Rooms', () => { leave(); rooms(); }), btn('Main menu', title)));
}
function win() {
  const l = LEVELS[at], w = world, t = w.t, score = 1000 + (w.glyph.got ? 500 : 0) + w.flames * 200 + Math.max(0, Math.round((l.par * 2 - t) * 20)); g.score = score; clearKeys();
  if (daily) {
    const old = S.daily[daily.key], best = !old || t < old; if (best) S.daily[daily.key] = Math.round(t * 100) / 100; save.write(); if (Object.keys(S.daily).length >= 3) feat('daily'); g.set('over');
    return show('win', el('h2', { textContent: 'Trial won' }), el('p', { className: 'big', textContent: `${t.toFixed(1)} s` }), el('p', { textContent: best && old ? `You beat your earlier ${old.toFixed(1)} s.` : 'Come back tomorrow for a different room.' }), el('div', { className: 'go' }, first(btn('Run it again', () => begin(at, daily), 'main')), btn('Main menu', title)));
  }
  const old = S.rooms[at], got = [true, w.glyph.got, t <= l.par], before = stars(), was = new Set(FORMS.filter((f) => before >= f.stars));
  S.rooms[at] = { stars: got.map((x, i) => x || !!old?.stars[i]), score: Math.max(score, old?.score || 0), time: Math.min(t, old?.time ?? 1e9) }; save.write(); g.set('over');
  if (l.boss) { feat(['lidless', 'twins', 'noon'][l.ch]); if (w.flames === 3) feat('calm'); } if (t <= l.par / 2) feat('quick'); if (l.ch === 2 && !w.burns) feat('solo');
  if (LEVELS.every((_, i) => S.rooms[i]?.stars[1])) feat('coins'); if (stars() === N * 3) feat('all');
  const fresh = FORMS.find((f) => stars() >= f.stars && !was.has(f)), last = at === N - 1;
  show('win', el('h2', { textContent: last ? 'The stage is dark. Bow.' : l.boss ? `${l.boss} is dark` : 'Room cleared' }), starRow(got),
    el('dl', {}, ...[['Time', `${t.toFixed(1)} s`, `star at ${l.par} s`], ['Sun coin', w.glyph.got ? 'Found' : 'Missed', ''], ['Flames', `${w.flames} of 3`, ''], ['Score', score.toLocaleString('en'), old && score > old.score ? 'new best' : '']].map(([a, b, n]) => el('div', {}, el('dt', { textContent: a }), el('dd', {}, b, n && el('small', { textContent: n }))))),
    fresh && el('p', { className: 'fresh' }, swatch(fresh), `New shade: ${fresh.name}. Choose it in Collection.`), last && el('p', { textContent: 'Wick hangs up the last lamp, and the shadow takes its hand. Thank you for playing.' }),
    el('div', { className: 'go' }, first(last ? btn('Main menu', title, 'main') : btn(`Next: ${LEVELS[at + 1].name}`, () => begin(at + 1), 'main')), btn('Play again', () => begin(at)), btn('Rooms', () => { leave(); rooms(); })));
}

/* Heads-up display */
const roomName = el('strong', {}), flames = el('span', { className: 'flames', role: 'img' }), coin = el('span', { className: 'coin' }), seals = el('span', { className: 'seals' }), time = el('span', { className: 'time' });
const icon = (d) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<path d="${d}"/>`; return s; };
const hudBtn = (d, label, fn) => el('button', { type: 'button', ariaLabel: label, title: label, onclick: fn }, icon(d));
const ON = 'M4 9v6h4l5 4V5L8 9zM16 8c2 2 2 6 0 8M18.500 5.500c3.500 3.500 3.500 9.500 0 13', OFF = 'M4 9v6h4l5 4V5L8 9zM16 9l5 6M21 9l-5 6';
const muteBtn = hudBtn(sound.muted ? OFF : ON, 'Sound', () => mute()); muteBtn.setAttribute('aria-pressed', !sound.muted);
function mute() { sound.wake(); sound.mute(!sound.muted); muteBtn.replaceChildren(icon(sound.muted ? OFF : ON)); muteBtn.setAttribute('aria-pressed', !sound.muted); }
hud.append(roomName, flames, coin, seals, el('span', { className: 'sp' }), time, hudBtn('M5 5v5h5M5.500 10a7.500 7.500 0 1 1-.5 5', 'Restart room', () => begin(at, daily)), muteBtn, hudBtn('M8 5v14M16 5v14', 'Pause', pause));
let shown = '';
function paintHud(force) {
  const w = world, l = LEVELS[at], left = daily ? Math.max(0, l.par * 2 - w.t) : w.t, key = [w.flames, w.glyph.got, w.seal, clock(left), !!w.shade, w.control].join(); if (key === shown && !force) return; shown = key;
  flames.replaceChildren(...Array.from({ length: daily ? 1 : 3 }, (_, i) => el('i', { className: i < w.flames ? 'on' : '' }))); flames.setAttribute('aria-label', `${w.flames} flames left`);
  coin.className = `coin${w.glyph.got ? ' on' : ''}`; seals.textContent = w.seals.length ? `Seals ${w.seal}/${w.seals.length}` : ''; time.textContent = clock(left); time.classList.toggle('late', daily ? left < 10 : left > l.par);
  shiftBtn.disabled = recallBtn.disabled = !w.shade; shadeBtn.textContent = !w.shade ? 'Shade' : w.control === 'body' ? 'Be shade' : 'Be Wick';
}

/* Touch buttons */
const padBtn = (text, cls, down, up) => { const b = el('button', { type: 'button', className: cls, textContent: text, tabIndex: -1 }); b.addEventListener('pointerdown', (e) => { e.preventDefault(); sound.wake(); b.classList.add('down'); try { b.setPointerCapture(e.pointerId); } catch { /* synthetic event */ } down(e.pointerId); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, (e) => { b.classList.remove('down'); up?.(e.pointerId); }); return b; };
const stick = el('div', { className: 'stick', role: 'group', ariaLabel: 'Move' }, el('i', { textContent: '◀' }), el('i', { textContent: '▶' }));
const steer = (e, on) => { const r = stick.getBoundingClientRect(), id = `p${e.pointerId}`, right = e.clientX > r.x + r.width / 2; held.left.delete(id); held.right.delete(id); if (on) held[right ? 'right' : 'left'].add(id); stick.children[0].className = held.left.size ? 'down' : ''; stick.children[1].className = held.right.size ? 'down' : ''; };
stick.addEventListener('pointerdown', (e) => { e.preventDefault(); sound.wake(); try { stick.setPointerCapture(e.pointerId); } catch { /* synthetic event */ } steer(e, true); }); stick.addEventListener('pointermove', (e) => { if (e.buttons) steer(e, true); }); for (const n of ['pointerup', 'pointercancel']) stick.addEventListener(n, (e) => steer(e, false));
const shadeBtn = padBtn('Shade', 'p-shade', () => { press.castPress = true; }), shiftBtn = padBtn('Shift', 'p-shift', () => { press.swapPress = true; }), recallBtn = padBtn('Recall', 'p-recall', () => { press.recallPress = true; });
pads.append(stick, el('div', { className: 'acts' }, recallBtn, shiftBtn, shadeBtn, padBtn('Jump', 'p-jump', (id) => { press.jumpPress = true; held.jump.add(`p${id}`); }, (id) => held.jump.delete(`p${id}`))));
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !body.classList.contains('touch')) { body.classList.add('touch'); if (world && g.state === 'playing') pads.hidden = false; layout(); } }, true);
addEventListener('pointermove', (e) => { pointer = [e.clientX, e.clientY]; });

/* Keys */
const MOVE = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'jump', w: 'jump', ' ': 'jump' }, ACT = { e: 'castPress', x: 'castPress', f: 'swapPress', c: 'swapPress', q: 'recallPress', z: 'recallPress' };
const clearKeys = () => { for (const k in held) held[k].clear(); press = {}; };
const norm = (e) => e.key.length === 1 ? e.key.toLowerCase() : e.key;
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const k = norm(e); sound.wake();
  if (g.state !== 'playing') {
    if (k === 'Escape' || k === 'p') { if (g.state === 'paused') { resume(); e.preventDefault(); } else if (g.state === 'ready' && ui.className !== 'title') { title(); e.preventDefault(); } return; }
    if (k === 'm') return mute(); if (k === 'r' && world) return begin(at, daily);
    const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[k]; if (dir) { e.preventDefault(); const list = [...ui.querySelectorAll('button:not(:disabled)')], i = list.indexOf(document.activeElement); list[(i + dir + list.length) % list.length]?.focus(); } else if ((k === ' ' || k === 'Enter') && (document.activeElement?.tagName !== 'BUTTON' || performance.now() - shownAt < 350)) { e.preventDefault(); if (performance.now() - shownAt > 350) ui.querySelector('[data-first]')?.click(); }
    return;
  }
  if (document.activeElement?.tagName === 'BUTTON' && (k === ' ' || k === 'Enter')) return;
  if (k in MOVE) { e.preventDefault(); if (!e.repeat && MOVE[k] === 'jump') press.jumpPress = true; held[MOVE[k]].add(k); } else if (e.repeat) return; else if (k in ACT) press[ACT[k]] = true; else if (k === 'p' || k === 'Escape') { e.preventDefault(); pause(); } else if (k === 'r') begin(at, daily); else if (k === 'm') mute();
  if (k === 'ArrowDown') e.preventDefault();
});
addEventListener('keyup', (e) => { const m = MOVE[norm(e)]; if (m) held[m].delete(norm(e)); });

function layout() {
  const w = innerWidth, h = innerHeight, touchy = body.classList.contains('touch'), tall = h > w * .9; body.classList.toggle('tall', tall);
  view.resize(w, h, world ? (h < 420 ? 34 : 44) : 0, world && touchy && tall ? Math.min(230, h * .3) : 0, world && touchy && !tall ? 142 : 0);
}
const g = run('shadow-shift', STEP, {
  resize: layout, pause, restart() { if (world) begin(at, daily); else begin(Math.min(N - 1, [...LEVELS.keys()].find((i) => !cleared(i)) ?? 0)); },
  update(dt) {
    const w = world; w.step(dt, g.auto ? g.auto() : { left: held.left.size > 0, right: held.right.size > 0, jump: held.jump.size > 0, ...press }); press = {};
    if (w.casts) feat('peel');
    if (daily && w.t > LEVELS[at].par * 2 && !w.won) { w.lost = true; w.why = 'time'; }
    for (const e of w.events) { play(e.type); view.event(e, form()); if (e.type === 'noSwap') caption('Something is in the way. You need open space to shift into.', 2.5); if (e.type === 'burn' && w.burns === 1) caption('Light burned your shade. Keep something between it and the lamp.', 4); if (e.type === 'huntShade' && w.seal === 1) caption('It has noticed your shade.', 3); if (e.type === 'bossDown') caption('The door is open.', 4); }
    w.events.length = 0;
    if (w.won || w.lost) { over += dt; if (over > .7) w.won ? win() : lose(w.why); }
  },
  draw(dt) {
    if (g.state === 'playing' && view.pace(dt)) layout();
    if (sayTimer > 0 && g.state === 'playing' && (sayTimer -= dt) <= 0) say.classList.remove('on');
    if (g.state === 'playing') { paintHud(); music(dt, LEVELS[at].boss && !world.sealed ? 'boss' : 'calm'); } else if (g.state === 'ready') music(dt, 'calm');
    if (world) view.draw(g.state === 'paused' ? 0 : dt, world, form()); else view.title(dt, pointer);
  },
});
g.peek = () => world && { t: world.t, at, body: world.body, shade: world.shade, control: world.control, flames: world.flames, coin: world.glyph.got, seal: world.seal, swaps: world.swaps, won: world.won, daily: !!daily };
g.test = { world: () => world, begin }; // used by tests/shadow-shift.mjs
title();
