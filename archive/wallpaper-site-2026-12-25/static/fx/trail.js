/* Nexivo FX: cursor photo trail.
   Inside zones marked data-fx-trail, moving the cursor (or dragging a finger) lays down a
   trail of the site's own guide covers: each one pops in with a slight rotation, then drifts
   in the direction of travel, shrinks and fades. A fixed pool of <img> elements is recycled,
   images are preloaded only when the zone nears the viewport, and the layer never receives
   pointer events, so links, text selection and scrolling are unaffected. */
NX.define('trail', function (NX) {
  'use strict';
  var d = document;
  var zones = [].slice.call(d.querySelectorAll('[data-fx-trail]'));
  var offs = [];

  zones.forEach(function (zone) {
    var srcs = (zone.getAttribute('data-trail-images') || '').split('|').filter(Boolean);
    if (srcs.length < 2) return;
    var layer = d.createElement('div');
    layer.className = 'nx-trail'; layer.setAttribute('aria-hidden', 'true');
    zone.prepend(layer);
    zone.classList.add('nx-trail-zone');

    var POOL = NX.coarse ? 8 : 14, pool = [], next = 0, srcIdx = Math.floor(Math.random() * srcs.length);
    var loaded = false;
    function preload() {
      if (loaded) return; loaded = true;
      for (var i = 0; i < POOL; i++) {
        var img = new Image(); img.decoding = 'async'; img.alt = ''; img.draggable = false;
        img.className = 'nx-trail-img';
        layer.appendChild(img); pool.push({ el: img, anim: null });
      }
      srcs.forEach(function (s) { var im = new Image(); im.src = s; });
    }
    var io = NX.visible(zone, function (v) { if (v) preload(); }, '300px');

    var lx = null, ly = null, gap = NX.coarse ? 60 : 80;
    function spawn(x, y, dx, dy) {
      var p = pool[next]; next = (next + 1) % pool.length;
      if (p.anim) p.anim.cancel();
      p.el.src = srcs[srcIdx]; srcIdx = (srcIdx + 1) % srcs.length;
      var len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
      var rot = (Math.random() - 0.5) * 22, rot2 = rot + (Math.random() - 0.5) * 16;
      p.el.style.left = x + 'px'; p.el.style.top = y + 'px';
      p.el.style.zIndex = String(++z);
      p.anim = p.el.animate([
        { transform: 'translate(-50%,-50%) scale(.45) rotate(' + (rot - 8) + 'deg)', opacity: 0, filter: 'grayscale(1) brightness(1.6)' },
        { offset: 0.14, transform: 'translate(-50%,-50%) scale(1.04) rotate(' + rot + 'deg)', opacity: 1, filter: 'grayscale(1) brightness(1)' },
        { offset: 0.55, transform: 'translate(calc(-50% + ' + (ux * 26) + 'px),calc(-50% + ' + (uy * 26) + 'px)) scale(.96) rotate(' + rot + 'deg)', opacity: 0.95, filter: 'grayscale(1) brightness(.9)' },
        { transform: 'translate(calc(-50% + ' + (ux * 70) + 'px),calc(-50% + ' + (uy * 70 + 40) + 'px)) scale(.6) rotate(' + rot2 + 'deg)', opacity: 0, filter: 'grayscale(1) brightness(.6)' }
      ], { duration: 1300, easing: 'cubic-bezier(.22,.8,.3,1)', fill: 'both' });
    }
    var z = 1;
    function move(e) {
      if (!loaded) preload();
      var r = zone.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      if (lx === null) { lx = x; ly = y; return; }
      var dx = x - lx, dy = y - ly;
      if (Math.hypot(dx, dy) >= gap) { spawn(x, y, dx, dy); lx = x; ly = y; }
    }
    function leave() { lx = ly = null; }
    zone.addEventListener('pointermove', move, { passive: true });
    zone.addEventListener('pointerleave', leave, { passive: true });
    zone.addEventListener('pointercancel', leave, { passive: true });
    offs.push(function () {
      io.disconnect(); zone.removeEventListener('pointermove', move); zone.removeEventListener('pointerleave', leave);
      zone.removeEventListener('pointercancel', leave);
      layer.remove(); zone.classList.remove('nx-trail-zone');
    });
  });

  return { destroy: function () { offs.forEach(function (f) { f(); }); } };
});
