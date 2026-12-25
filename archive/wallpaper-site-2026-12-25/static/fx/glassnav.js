/* Nexivo FX: liquid-glass navigation.
   - A displacement map shaped like the capsule's rim is generated to the nav's exact size, so
     content scrolling behind the bar bends at the edges like a thick glass lens
     (backdrop-filter: url(#nx-glass), Chromium only; other browsers keep the frosted blur).
   - A specular highlight and a faint tilt follow the cursor.
   - A glass "drop" glides between links on hover and rests under the active link. */
NX.define('glassnav', function (NX) {
  'use strict';
  var d = document, de = d.documentElement;
  var header = d.querySelector('.site-header'), nav = header && header.querySelector('.nav');
  if (!nav) return;
  var links = nav.querySelector('.nav-links');
  var cleanups = [];
  function listen(el, ev, fn, opt) { el.addEventListener(ev, fn, opt); cleanups.push(function () { el.removeEventListener(ev, fn, opt); }); }

  /* ---------- refraction map ---------- */
  var feImg = d.getElementById('nx-glass-map');
  var refract = feImg && de.classList.contains('nx-chromium') && !NX.low;
  function buildMap() {
    if (!refract) return;
    var r = nav.getBoundingClientRect(), W = Math.round(r.width), H = Math.round(r.height);
    if (!W || !H) return;
    var s = 0.5, cw = Math.max(2, Math.round(W * s)), ch = Math.max(2, Math.round(H * s));
    var c = d.createElement('canvas'); c.width = cw; c.height = ch;
    var ctx = c.getContext('2d'), img = ctx.createImageData(cw, ch), px = img.data;
    var rad = ch / 2, bevel = Math.min(rad, 22 * s);
    for (var y = 0; y < ch; y++) for (var x = 0; x < cw; x++) {
      // signed distance to the capsule edge
      var qx = Math.max(Math.abs(x + 0.5 - cw / 2) - (cw / 2 - rad), 0), qy = Math.abs(y + 0.5 - ch / 2);
      var dist = rad - Math.hypot(qx, qy); // distance inside from the rim
      var nx = 0, ny = 0;
      if (dist < bevel && dist > -1) {
        var l = Math.hypot(qx, qy) || 1;
        var gx = (x + 0.5 < cw / 2 ? -1 : 1) * qx / l, gy = (y + 0.5 < ch / 2 ? -1 : 1) * qy / l;
        var t = 1 - Math.max(0, dist) / bevel;           // 0 inside .. 1 at rim
        var k = t * t * (3 - 2 * t);                      // lens curvature
        nx = -gx * k; ny = -gy * k;                       // bend inward, like a convex rim
      }
      var i = (y * cw + x) * 4;
      px[i] = 128 + nx * 127; px[i + 1] = 128 + ny * 127; px[i + 2] = 128; px[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    feImg.setAttribute('href', c.toDataURL());
    feImg.setAttributeNS('http://www.w3.org/1999/xlink', 'href', c.toDataURL());
    feImg.setAttribute('width', W); feImg.setAttribute('height', H);
    de.classList.add('nx-refract');
  }

  /* ---------- glass drop that follows hover ---------- */
  var drop = null, dx = 0, dw = 0, vx = 0, vw = 0, tx = 0, tw = 0, op = 0, top_ = 0;
  if (links && getComputedStyle(links).display !== 'none') {
    drop = d.createElement('span'); drop.className = 'nx-drop'; drop.setAttribute('aria-hidden', 'true');
    links.prepend(drop); links.classList.add('nx-has-drop');
  }
  function target(a) {
    if (!a) { var act = links.querySelector('a.active'); if (act) return target(act); top_ = 0; return; }
    tx = a.offsetLeft; tw = a.offsetWidth; top_ = 1;
  }
  function stepDrop() {
    if (!drop) return false;
    // springs give the drop a liquid stretch as it travels
    vx = (vx + (tx - dx) * 0.16) * 0.72; vw = (vw + (tw - dw) * 0.16) * 0.72;
    dx += vx; dw += vw; op += ((top_ ? 1 : 0) - op) * 0.18;
    var stretch = 1 + Math.min(0.25, Math.abs(vx) / 60);
    drop.style.transform = 'translate3d(' + dx.toFixed(2) + 'px,-50%,0) scaleY(' + (1 / Math.sqrt(stretch)).toFixed(3) + ')';
    drop.style.width = Math.max(0, dw).toFixed(1) + 'px';
    drop.style.opacity = op.toFixed(3);
    return Math.abs(vx) + Math.abs(vw) + Math.abs(tx - dx) + Math.abs(tw - dw) > 0.05 || Math.abs((top_ ? 1 : 0) - op) > 0.01;
  }
  if (drop) {
    target(null); dx = tx; dw = tw; op = top_; stepDrop();
    listen(links, 'pointerover', function (e) { var a = e.target.closest('a'); if (a) { target(a); NX.add(stepDrop); } });
    listen(links, 'pointerleave', function () { target(null); NX.add(stepDrop); });
    listen(links, 'focusin', function (e) { var a = e.target.closest('a'); if (a) { target(a); NX.add(stepDrop); } });
    listen(links, 'focusout', function () { target(null); NX.add(stepDrop); });
  }

  /* ---------- cursor-reactive highlight + tilt ---------- */
  var hx = 50, hy = 0, ht = 50, hty = 0, tilt = 0, tiltT = 0, near = 0, nearT = 0;
  function stepLight() {
    hx += (ht - hx) * 0.14; hy += (hty - hy) * 0.14; tilt += (tiltT - tilt) * 0.1; near += (nearT - near) * 0.1;
    nav.style.setProperty('--mx', hx.toFixed(2) + '%');
    nav.style.setProperty('--my', hy.toFixed(2) + '%');
    nav.style.setProperty('--glow', near.toFixed(3));
    // (no tilt in the mobile layout: a transform would re-anchor the fixed dropdown menu)
    if (innerWidth <= 1180 || nav.classList.contains('open')) nav.style.transform = '';
    else if (!NX.reduce) nav.style.transform = 'perspective(900px) rotateX(' + (tilt * -1.4).toFixed(3) + 'deg) rotateY(' + ((hx - 50) / 50 * 0.8 * near).toFixed(3) + 'deg)';
    return Math.abs(ht - hx) + Math.abs(hty - hy) + Math.abs(tiltT - tilt) + Math.abs(nearT - near) > 0.02;
  }
  if (!NX.coarse) {
    listen(window, 'pointermove', function (e) {
      var r = nav.getBoundingClientRect();
      ht = NX.clamp((e.clientX - r.left) / r.width * 100, -10, 110);
      hty = NX.clamp((e.clientY - r.top) / r.height * 100, -60, 160);
      var dy = Math.max(0, e.clientY - r.bottom), dxn = Math.max(0, r.left - e.clientX, e.clientX - r.right);
      nearT = Math.max(0, 1 - Math.hypot(dxn, dy) / 160);
      tiltT = nearT * NX.clamp((e.clientY - (r.top + r.height / 2)) / r.height, -1, 1);
      NX.add(stepLight);
    }, { passive: true });
  }

  /* ---------- compact bar after scrolling ---------- */
  var compact = false;
  function onScroll() {
    var c = scrollY > 40;
    if (c !== compact) { compact = c; header.classList.toggle('nx-compact', c); setTimeout(buildMap, 320); }
  }
  listen(window, 'scroll', onScroll, { passive: true }); onScroll();

  var rt = 0;
  listen(window, 'resize', function () { clearTimeout(rt); rt = setTimeout(function () { buildMap(); if (drop) { target(null); NX.add(stepDrop); } }, 150); });
  buildMap();
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { buildMap(); if (drop) { target(null); dx = tx; dw = tw; stepDrop(); } });

  return {
    destroy: function () {
      cleanups.forEach(function (f) { f(); });
      NX.remove(stepDrop); NX.remove(stepLight);
      if (drop) { drop.remove(); links.classList.remove('nx-has-drop'); }
      nav.style.transform = '';
      de.classList.remove('nx-refract');
    }
  };
});
