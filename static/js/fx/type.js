/* Nexivo FX: cursor-following typography.
   Headlines marked data-fx-type are split into letters (inside an aria-hidden copy; the
   original text stays available to screen readers in a visually hidden span). Letters near the
   cursor are pulled toward it on damped springs, tilt slightly and lift, then settle back.
   Words never break apart, so wrapping and the original font styling are preserved.
   On touch screens a tap sends a bouncing wave through the letters instead. */
NX.define('type', function (NX) {
  'use strict';
  var d = document;
  var heads = [].slice.call(d.querySelectorAll('[data-fx-type]'));
  var items = [];

  function split(h) {
    var original = h.innerHTML;
    var label = h.textContent.replace(/\s+/g, ' ').trim();
    var vis = d.createElement('span'); vis.className = 'nx-type'; vis.setAttribute('aria-hidden', 'true');
    vis.innerHTML = original;
    var chars = [];
    (function walk(node) {
      [].slice.call(node.childNodes).forEach(function (ch) {
        if (ch.nodeType === 3) {
          var frag = d.createDocumentFragment();
          ch.nodeValue.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(d.createTextNode(' ')); return; }
            var word = d.createElement('span'); word.className = 'nx-w';
            Array.from(part).forEach(function (c) {
              var s = d.createElement('span'); s.className = 'nx-c'; s.textContent = c;
              word.appendChild(s); chars.push({ el: s, x: 0, y: 0, vx: 0, vy: 0, r: 0, vr: 0, sc: 1, vs: 0, cx: 0, cy: 0, kick: 0 });
            });
            frag.appendChild(word);
          });
          ch.parentNode.replaceChild(frag, ch);
        } else if (ch.nodeType === 1) walk(ch);
      });
    })(vis);
    var sr = d.createElement('span'); sr.className = 'nx-sr'; sr.textContent = label;
    h.innerHTML = ''; h.appendChild(sr); h.appendChild(vis);
    return { h: h, original: original, chars: chars, active: false, visible: false, rect: null };
  }

  function measure(it) {
    var hr = it.h.getBoundingClientRect();
    it.chars.forEach(function (c) {
      var r = c.el.getBoundingClientRect();
      // home position relative to the heading, ignoring our own transform
      c.cx = r.left + r.width / 2 - hr.left - c.x;
      c.cy = r.top + r.height / 2 - hr.top - c.y;
      c.size = r.height;
    });
  }

  heads.forEach(function (h) { items.push(split(h)); });
  function measureAll() { items.forEach(measure); }
  measureAll();
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(measureAll);

  var px = -1e4, py = -1e4;
  function step() {
    var moving = false;
    items.forEach(function (it) {
      if (!it.visible) return;
      var hr = it.h.getBoundingClientRect();
      var R = Math.max(110, Math.min(200, hr.height * 1.2));
      it.chars.forEach(function (c) {
        var gx = hr.left + c.cx, gy = hr.top + c.cy;
        var dx = px - gx, dy = py - gy, dist = Math.sqrt(dx * dx + dy * dy);
        var tx = 0, ty = 0, tr = 0, ts = 1;
        if (dist < R && !NX.coarse) {
          var f = 1 - dist / R; f = f * f;
          var pull = Math.min(1, (c.size || 40) / 60) * 0.32;
          tx = dx * f * pull; ty = dy * f * pull - f * 6;
          tr = (dx / R) * 12 * f; ts = 1 + f * 0.12;
        }
        // springs (stiffness, damping) chosen to overshoot slightly, like a magnet letting go
        c.vx = (c.vx + (tx - c.x) * 0.14) * 0.78; c.x += c.vx;
        c.vy = (c.vy + (ty - c.y) * 0.14) * 0.78 + c.kick; c.y += c.vy; c.kick = 0;
        c.vr = (c.vr + (tr - c.r) * 0.12) * 0.76; c.r += c.vr;
        c.vs = (c.vs + (ts - c.sc) * 0.14) * 0.74; c.sc += c.vs;
        var e = Math.abs(c.x) + Math.abs(c.y) + Math.abs(c.vx) + Math.abs(c.vy) + Math.abs(c.r) + Math.abs(c.sc - 1) * 20;
        if (e > 0.02) {
          moving = true;
          c.el.style.transform = 'translate3d(' + c.x.toFixed(2) + 'px,' + c.y.toFixed(2) + 'px,0) rotate(' + c.r.toFixed(2) + 'deg) scale(' + c.sc.toFixed(3) + ')';
          c.on = true;
        } else if (c.on) { c.el.style.transform = ''; c.on = false; }
      });
    });
    var near = items.some(function (it) { return it.visible && it.hover; });
    return moving || near;
  }

  function onMove(e) {
    px = e.clientX; py = e.clientY;
    var any = false;
    items.forEach(function (it) {
      if (!it.visible) { it.hover = false; return; }
      var r = it.h.getBoundingClientRect();
      it.hover = px > r.left - 200 && px < r.right + 200 && py > r.top - 200 && py < r.bottom + 200;
      any = any || it.hover;
    });
    if (any) NX.add(step);
  }
  // touch alternative: a tap ripples through the letters from the tap point
  function wave(it, x, y) {
    var hr = it.h.getBoundingClientRect();
    it.chars.forEach(function (c) {
      var dist = Math.hypot(hr.left + c.cx - x, hr.top + c.cy - y);
      setTimeout(function () { c.kick = -Math.max(2, 9 - dist / 40); NX.add(step); }, dist * 1.4);
    });
  }
  function onTap(e) {
    var it = items.filter(function (i) { return i.h.contains(e.target); })[0];
    if (it) wave(it, e.clientX, e.clientY);
  }

  var ios = items.map(function (it) {
    return NX.visible(it.h, function (v) {
      it.visible = v;
      if (v && NX.coarse && !it.waved) { it.waved = true; var r = it.h.getBoundingClientRect(); setTimeout(function () { wave(it, r.left, r.top + r.height / 2); }, 250); }
    });
  });
  window.addEventListener('pointermove', onMove, { passive: true });
  if (NX.coarse) d.addEventListener('pointerdown', onTap, { passive: true });
  var rt = 0;
  function onResize() { clearTimeout(rt); rt = setTimeout(measureAll, 150); }
  window.addEventListener('resize', onResize);

  return {
    destroy: function () {
      NX.remove(step); ios.forEach(function (io) { io.disconnect(); });
      window.removeEventListener('pointermove', onMove); window.removeEventListener('resize', onResize);
      d.removeEventListener('pointerdown', onTap);
      items.forEach(function (it) { it.h.innerHTML = it.original; });
    }
  };
});
