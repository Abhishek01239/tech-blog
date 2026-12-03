/* Nexivo FX: flashlight mode.
   The page goes dark and a soft-edged beam follows the cursor (or finger), revealing the real
   page underneath; everything stays clickable because the darkness ignores pointer events.
   Keyboard focus moves the beam to the focused element. Exit with Esc, the floating
   "Lights on" button or the nav toggle. The choice lasts for the browsing session. */
NX.define('flashlight', function (NX) {
  'use strict';
  var d = document, de = d.documentElement;
  var on = false, layer = null, exitBtn = null, live = null;
  var x = innerWidth / 2, y = innerHeight * 0.4, tx = x, ty = y, r = 0, rT = 0, idleT = 0;
  var buttons = [].slice.call(d.querySelectorAll('[data-fx-flashlight]'));

  function build() {
    layer = d.createElement('div'); layer.className = 'nx-flash'; layer.setAttribute('aria-hidden', 'true');
    layer.innerHTML = '<div class="nx-flash-dark"></div><div class="nx-flash-glow"></div>';
    exitBtn = d.createElement('button');
    exitBtn.type = 'button'; exitBtn.className = 'nx-flash-exit';
    exitBtn.innerHTML = '<span aria-hidden="true">☀</span> Lights on <kbd>Esc</kbd>';
    exitBtn.addEventListener('click', function () { set(false); });
    live = d.createElement('div'); live.className = 'nx-sr'; live.setAttribute('aria-live', 'polite');
    d.body.appendChild(layer); d.body.appendChild(exitBtn); d.body.appendChild(live);
  }
  function radius() { return Math.max(120, Math.min(240, Math.min(innerWidth, innerHeight) * (NX.coarse ? 0.36 : 0.22))); }

  function step(dt) {
    var k = Math.min(dt, 32) / 16;
    // idle wander on touch screens so the beam feels alive between touches
    if (NX.coarse && performance.now() - idleT > 2500) {
      var t = performance.now() * 0.0004;
      tx = innerWidth * (0.5 + Math.sin(t * 1.3) * 0.25); ty = innerHeight * (0.45 + Math.sin(t * 0.9) * 0.2);
    }
    x += (tx - x) * 0.22 * k; y += (ty - y) * 0.22 * k; r += (rT - r) * 0.12 * k;
    layer.style.setProperty('--fx', x.toFixed(1) + 'px');
    layer.style.setProperty('--fy', y.toFixed(1) + 'px');
    layer.style.setProperty('--fr', r.toFixed(1) + 'px');
    if (!on && r < 2) { layer.classList.remove('on'); return false; }
    if (!NX.coarse && Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(rT - r) < 0.1) return false;
  }
  function move(e) { tx = e.clientX; ty = e.clientY; idleT = performance.now(); if (on) NX.add(step); }
  function key(e) { if (e.key === 'Escape' && on) { set(false); } }
  function focus(e) {
    if (!on || !e.target.getBoundingClientRect || e.target === exitBtn) return;
    var b = e.target.getBoundingClientRect();
    tx = b.left + b.width / 2; ty = b.top + b.height / 2; idleT = performance.now(); NX.add(step);
  }
  function onResize() { if (on) { rT = radius(); NX.add(step); } }

  function set(v) {
    if (v === on) return;
    on = v;
    if (!layer) build();
    try { sessionStorage.setItem('nx-flashlight', on ? '1' : '0'); } catch (e) {}
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    de.classList.toggle('nx-flash-on', on);
    if (on) {
      x = tx = NX.pointer.active ? NX.pointer.x : innerWidth / 2;
      y = ty = NX.pointer.active ? NX.pointer.y : innerHeight * 0.4;
      r = 0; rT = radius();
      layer.classList.add('on');
      if (!NX.reduce) { layer.classList.remove('flicker'); void layer.offsetWidth; layer.classList.add('flicker'); }
      live.textContent = 'Flashlight mode on. Press Escape to turn the lights back on.';
    } else {
      rT = Math.max(innerWidth, innerHeight) * 1.5; // the beam opens up to full light, then hides
      live.textContent = 'Lights on.';
      setTimeout(function () { if (!on) { layer.classList.remove('on'); NX.remove(step); r = 0; } }, 450);
    }
    NX.add(step);
  }

  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerdown', move, { passive: true });
  window.addEventListener('keydown', key);
  window.addEventListener('resize', onResize);
  d.addEventListener('focusin', focus);
  NX.on('flashlight:toggle', function (force) { set(typeof force === 'boolean' ? force : !on); });

  return {
    destroy: function () {
      set(false);
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerdown', move);
      window.removeEventListener('keydown', key); window.removeEventListener('resize', onResize); d.removeEventListener('focusin', focus);
      if (layer) { layer.remove(); exitBtn.remove(); live.remove(); }
    }
  };
});
