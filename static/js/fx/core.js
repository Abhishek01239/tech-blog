/* Nexivo FX core: shared helpers, a single animation loop and lazy loading for the site's
   interactive effects (book-flip section, flashlight mode). The page-turn transition lives in
   pageturn.js and only reads NX.reduce from here. */
(function () {
  'use strict';
  var w = window, d = document, de = d.documentElement;
  if (w.NX) return;

  var VERSION = '2';
  var mq = function (q) { return !!(w.matchMedia && w.matchMedia(q).matches); };
  var reduce = mq('(prefers-reduced-motion: reduce)');
  var coarse = mq('(pointer: coarse)') && !mq('(pointer: fine)');

  /* pointer position, used to start the flashlight beam where the cursor is */
  var pointer = { x: innerWidth / 2, y: innerHeight / 2, active: false };
  addEventListener('pointermove', function (e) { pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true; }, { passive: true });

  /* tiny event bus */
  var handlers = {};
  function on(evt, fn) { (handlers[evt] = handlers[evt] || []).push(fn); }
  function emit(evt, data) { (handlers[evt] || []).slice().forEach(function (fn) { try { fn(data); } catch (e) { console.error(e); } }); }

  /* shared rAF loop: runs only while something is subscribed; return false to unsubscribe */
  var tasks = [], raf = 0, last = 0;
  function loop(t) {
    raf = 0;
    if (d.hidden) return;
    var dt = Math.min(48, t - (last || t - 16)); last = t;
    for (var i = tasks.length - 1; i >= 0; i--) {
      var task = tasks[i], keep;
      try { keep = task(dt, t); } catch (e) { console.error(e); keep = false; }
      if (keep === false) tasks.splice(tasks.indexOf(task), 1);
    }
    if (tasks.length) raf = requestAnimationFrame(loop);
  }
  function kick() { if (!raf && tasks.length && !d.hidden) { last = 0; raf = requestAnimationFrame(loop); } }
  function add(fn) { if (tasks.indexOf(fn) < 0) tasks.push(fn); kick(); return fn; }
  function remove(fn) { var i = tasks.indexOf(fn); if (i >= 0) tasks.splice(i, 1); }
  d.addEventListener('visibilitychange', function () { if (!d.hidden) kick(); });

  /* module registry + lazy loader */
  var defs = {}, instances = {}, loading = {};
  function define(name, init) {
    defs[name] = init;
    if (loading[name]) { var cbs = loading[name]; delete loading[name]; cbs.forEach(function (cb) { cb(); }); }
  }
  function load(name, cb) {
    if (defs[name]) { cb && cb(); return; }
    if (loading[name]) { cb && loading[name].push(cb); return; }
    loading[name] = cb ? [cb] : [];
    var s = d.createElement('script');
    s.src = '/js/fx/' + name + '.js?v=' + VERSION; s.async = true;
    s.onerror = function () { delete loading[name]; };
    d.head.appendChild(s);
  }
  function start(name) {
    if (instances[name]) return;
    instances[name] = 'pending';
    load(name, function () {
      try { instances[name] = defs[name](NX) || {}; }
      catch (e) { console.error('[fx] ' + name, e); instances[name] = null; }
    });
  }

  function visible(el, cb, margin) {
    if (!('IntersectionObserver' in w)) { cb(true); return { disconnect: function () {} }; }
    var io = new IntersectionObserver(function (en) { en.forEach(function (e) { cb(e.isIntersecting); }); }, { rootMargin: margin || '0px' });
    io.observe(el); return io;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  var NX = w.NX = {
    version: VERSION, reduce: reduce, coarse: coarse, pointer: pointer,
    on: on, emit: emit, add: add, remove: remove, define: define, load: load, start: start,
    instances: instances, visible: visible, clamp: clamp
  };

  function boot() {
    // book-flip section (homepage); with reduced motion it stays a normal card grid
    if (!reduce && d.querySelector('[data-fx-book]')) start('book');
    // flashlight: loaded on first use, or restored if it was on earlier in this session
    d.querySelectorAll('[data-fx-flashlight]').forEach(function (b) {
      b.addEventListener('click', function () { load('flashlight', function () { start('flashlight'); emit('flashlight:toggle'); }); });
    });
    try { if (sessionStorage.getItem('nx-flashlight') === '1') load('flashlight', function () { start('flashlight'); emit('flashlight:toggle', true); }); } catch (e) {}
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot); else boot();
})();
