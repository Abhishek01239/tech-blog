// Game page player: nothing from the game is downloaded until Play is pressed.
import { store } from './store.js';

const wrap = document.querySelector('[data-player]');
const q = (s) => wrap.querySelector(s);
const poster = q('.poster'), loading = q('.loading'), failed = q('.failed'), stage = q('.player'), restart = q('[data-restart]'), full = q('[data-full]');
let counted = false; // one visit to a game counts as one play
const own = wrap.dataset.kind === 'original';
let frame, timer;

function start() {
  clearTimeout(timer); frame?.remove();
  // On phones the game takes over the space of the bottom navigation.
  if (!document.body.classList.contains('playing')) { document.body.classList.add('playing'); if (innerWidth <= 940 && !isFull()) wrap.scrollIntoView({ block: 'start', behavior: 'instant' }); }
  poster.hidden = true; failed.hidden = true; loading.hidden = false;
  frame = document.createElement('iframe');
  frame.title = `${wrap.dataset.title} game`;
  frame.allow = 'autoplay; fullscreen; gamepad';
  if (!own) { // third-party code cannot navigate this page away
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-pointer-lock allow-forms');
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.addEventListener('load', ready);
  }
  frame.src = wrap.dataset.src;
  stage.append(frame);
  timer = setTimeout(fail, own ? 15000 : 30000);
}
function ready() { if (!counted) { counted = true; store.played(wrap.dataset.slug); } clearTimeout(timer); loading.hidden = true; if (restart) restart.disabled = false; frame.focus({ preventScroll: true }); frame.contentWindow?.focus(); }
function fail() { frame?.remove(); frame = null; loading.hidden = true; failed.hidden = false; if (restart) restart.disabled = true; }

addEventListener('message', (e) => { // original games say "ready" once they are drawn
  if (own && frame && e.source === frame.contentWindow && e.origin === location.origin && e.data?.nexivo === 'ready') ready();
});
q('[data-start]').addEventListener('click', start);
q('[data-retry]').addEventListener('click', start);
restart?.addEventListener('click', () => {
  if (!frame) return;
  if (own) { frame.contentWindow.postMessage({ nexivo: 'restart' }, location.origin); frame.contentWindow.focus(); } else start();
});

/* Fullscreen, with a fixed-position fallback for iPhones, which cannot put page elements in fullscreen */
const isFull = () => document.fullscreenElement === wrap || wrap.classList.contains('is-full');
const label = () => { full.querySelector('span').textContent = isFull() ? 'Exit fullscreen' : 'Fullscreen'; };
function pseudo(on) { wrap.classList.toggle('is-full', on); document.body.classList.toggle('lock', on); label(); }
full.addEventListener('click', async () => {
  if (document.fullscreenElement) await document.exitFullscreen();
  else if (wrap.classList.contains('is-full')) pseudo(false);
  else { try { if (!wrap.requestFullscreen) throw new Error("unsupported"); await wrap.requestFullscreen(); } catch { pseudo(true); } }
  if (frame) frame.contentWindow?.focus();
});
document.addEventListener('fullscreenchange', label);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && wrap.classList.contains('is-full')) pseudo(false); });

// Play buttons elsewhere on the site link to #play: start straight away.
const auto = () => { if (location.hash === '#play') { wrap.scrollIntoView({ block: 'start', behavior: 'instant' }); if (!frame) start(); } };
addEventListener('hashchange', auto); auto();
