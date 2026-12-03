/* Nexivo FX core: one place that decides which interactive effects run, loads them lazily,
   and gives them a shared animation loop, pointer state and visitor preferences.

   Effects register themselves with NX.define(name, init). init(NX) may return {destroy()}.
   Pages opt in with data attributes (data-fx-silk, data-fx-type, data-fx-trail, ...);
   global effects (glass nav, ripple, flashlight button, settings panel) are started here. */
(function () {
  'use strict';
  var w = window, d = document, de = d.documentElement;
  if (w.NX) return;

  var VERSION = '1';
  var mq = function (q) { return !!(w.matchMedia && w.matchMedia(q).matches); };
  var nav = navigator;
  var reduce = mq('(prefers-reduced-motion: reduce)');
  var coarse = mq('(pointer: coarse)') && !mq('(pointer: fine)');
  var mem = nav.deviceMemory || 8, cores = nav.hardwareConcurrency || 8;
  var saveData = !!(nav.connection && nav.connection.saveData);
  var low = saveData || mem <= 2 || cores <= 2 || (coarse && mem <= 3);
  var ua = nav.userAgent || '';
  var chromium = !!w.chrome || /Chrome\/|Edg\//.test(ua);
  var safari = /Safari\//.test(ua) && !/Chrome\/|Chromium\/|Edg\//.test(ua);
  var gl = (function () {
    try { var c = d.createElement('canvas'); return !!(c.getContext('webgl') || c.getContext('experimental-webgl')); }
    catch (e) { return false; }
  })();

  /* ---------- preferences (localStorage) ---------- */
  var KEY = 'nx-fx';
  var defaults = { motion: !reduce, transitions: true, ripple: true, liquid: true, trail: true, sky: true, silk: true, type: true, book: true };
  var prefs = {};
  try { prefs = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { prefs = {}; }
  Object.keys(defaults).forEach(function (k) { if (typeof prefs[k] !== 'boolean') prefs[k] = defaults[k]; });
  function savePrefs() { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) {} }

  /* ---------- tiny event bus ---------- */
  var handlers = {};
  function on(evt, fn) { (handlers[evt] = handlers[evt] || []).push(fn); }
  function emit(evt, data) { (handlers[evt] || []).slice().forEach(function (fn) { try { fn(data); } catch (e) { console.error(e); } }); }

  /* ---------- shared pointer ---------- */
  var pointer = { x: innerWidth / 2, y: innerHeight / 2, vx: 0, vy: 0, down: false, active: false, type: 'mouse', t: 0 };
  function onPointer(e) {
    var now = performance.now(), dt = Math.max(8, now - (pointer.t || now - 16));
    pointer.vx = (e.clientX - pointer.x) / dt * 16;
    pointer.vy = (e.clientY - pointer.y) / dt * 16;
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.t = now;
    pointer.active = true; pointer.type = e.pointerType || 'mouse';
    emit('pointer', pointer);
  }
  addEventListener('pointermove', onPointer, { passive: true });
  addEventListener('pointerdown', function (e) { pointer.down = true; onPointer(e); emit('pointerdown', pointer); }, { passive: true });
  addEventListener('pointerup', function () { pointer.down = false; emit('pointerup', pointer); }, { passive: true });
  addEventListener('pointercancel', function () { pointer.down = false; }, { passive: true });
  d.addEventListener('pointerleave', function () { pointer.active = false; }, { passive: true });

  /* ---------- shared rAF loop: runs only while something is subscribed ---------- */
  var tasks = [], raf = 0, last = 0;
  function loop(t) {
    raf = 0;
    if (d.hidden) return;
    var dt = Math.min(48, t - (last || t - 16)); last = t;
    for (var i = tasks.length - 1; i >= 0; i--) {
      var task = tasks[i];
      var keep;
      try { keep = task(dt, t); } catch (e) { console.error(e); keep = false; }
      if (keep === false) tasks.splice(tasks.indexOf(task), 1);
    }
    if (tasks.length) raf = requestAnimationFrame(loop);
  }
  function kick() { if (!raf && tasks.length && !d.hidden) { last = 0; raf = requestAnimationFrame(loop); } }
  /* add(fn): fn(dt,t) is called every frame; return false from fn to unsubscribe. */
  function add(fn) { if (tasks.indexOf(fn) < 0) tasks.push(fn); kick(); return fn; }
  function remove(fn) { var i = tasks.indexOf(fn); if (i >= 0) tasks.splice(i, 1); }
  d.addEventListener('visibilitychange', function () { if (!d.hidden) kick(); });

  /* ---------- module registry + lazy loader ---------- */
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
      if (instances[name] !== 'pending') return;
      try { instances[name] = defs[name](NX) || { destroy: function () {} }; }
      catch (e) { console.error('[fx] ' + name, e); instances[name] = null; }
    });
  }
  function stop(name) {
    var inst = instances[name];
    instances[name] = null;
    if (inst && inst !== 'pending' && inst.destroy) { try { inst.destroy(); } catch (e) { console.error(e); } }
  }

  /* ---------- helpers shared by modules ---------- */
  function onIdle(fn, timeout) {
    if (w.requestIdleCallback) requestIdleCallback(fn, { timeout: timeout || 1500 }); else setTimeout(fn, 200);
  }
  /* visible(el, cb): cb(true|false) as the element enters / leaves the viewport */
  function visible(el, cb, margin) {
    if (!('IntersectionObserver' in w)) { cb(true); return { disconnect: function () {} }; }
    var io = new IntersectionObserver(function (en) { en.forEach(function (e) { cb(e.isIntersecting); }); }, { rootMargin: margin || '0px' });
    io.observe(el); return io;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

  var NX = w.NX = {
    version: VERSION, reduce: reduce, coarse: coarse, low: low, gl: gl, chromium: chromium, safari: safari,
    prefs: prefs, pointer: pointer, on: on, emit: emit, add: add, remove: remove,
    define: define, load: load, start: start, stop: stop, instances: instances,
    onIdle: onIdle, visible: visible, clamp: clamp, lerp: lerp, smooth: smooth,
    set: function (k, v) { prefs[k] = v; savePrefs(); emit('prefs', { key: k, value: v }); apply(); }
  };

  /* ---------- which effects belong on this page ---------- */
  function wants(name) {
    var m = prefs.motion;
    switch (name) {
      case 'glassnav': return !!d.querySelector('.site-header');
      case 'silk': return m && prefs.silk && gl && !!d.querySelector('[data-fx-silk]');
      case 'type': return m && prefs.type && !!d.querySelector('[data-fx-type]');
      case 'trail': return m && prefs.trail && !!d.querySelector('[data-fx-trail]');
      case 'sunset': return prefs.sky && !!d.querySelector('[data-fx-sky]');
      case 'liquid': return m && prefs.liquid && !!d.querySelector('[data-fx-liquid]');
      case 'book': return m && prefs.book && !!d.querySelector('[data-fx-book]');
      case 'ripple': return m && prefs.ripple && gl && !low;
      default: return false;
    }
  }
  var ORDER = ['glassnav', 'sunset', 'silk', 'type', 'book', 'liquid', 'trail', 'ripple'];
  function apply() {
    de.classList.toggle('nx-calm', !prefs.motion);
    ORDER.forEach(function (n) {
      if (wants(n)) start(n); else if (instances[n]) stop(n);
    });
  }

  /* ---------- nav buttons: flashlight + effects panel ---------- */
  function wireButtons() {
    d.querySelectorAll('[data-fx-flashlight]').forEach(function (b) {
      b.addEventListener('click', function () { load('flashlight', function () { start('flashlight'); emit('flashlight:toggle'); }); });
    });
    try { if (sessionStorage.getItem('nx-flashlight') === '1') load('flashlight', function () { start('flashlight'); emit('flashlight:toggle', true); }); } catch (e) {}
    d.querySelectorAll('[data-fx-panel]').forEach(function (b) {
      b.addEventListener('click', function () { load('panel', function () { start('panel'); emit('panel:toggle', b); }); });
    });
  }

  de.classList.add('nx-fx');
  if (low) de.classList.add('nx-low');
  if (coarse) de.classList.add('nx-touch');
  if (chromium && !safari) de.classList.add('nx-chromium');

  function boot() {
    wireButtons();
    // Effects that shape the first screen start now; the background ripple waits for idle time.
    ORDER.forEach(function (n) { if (n !== 'ripple' && wants(n)) start(n); });
    de.classList.toggle('nx-calm', !prefs.motion);
    onIdle(function () { if (wants('ripple')) start('ripple'); }, 2000);
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot); else boot();
})();
