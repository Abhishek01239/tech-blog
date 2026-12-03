/* Nexivo FX: glass-shatter page transition.

   The site is a set of real HTML pages, so this keeps real navigation (history, back/forward,
   bfcache, analytics all behave normally) and splits the effect across the two pages:

   1. Old page: on click, frosted glass spreads from the click point while cracks race outward
      (~300 ms), then the browser navigates. The next page was prefetched on hover.
   2. New page: an inline <head> script sees the hand-off in sessionStorage and covers the first
      paint with the same frosted glass; this file then breaks that glass into shards that fly
      toward the viewer, refracting the new page behind them as they go.

   Skipped for modified clicks, new tabs, downloads, other origins, same-page anchors, reduced
   motion and when the visitor turns transitions off. */
(function () {
  'use strict';
  var w = window, d = document, de = d.documentElement;
  var KEY = 'nx-shatter', SVGNS = 'http://www.w3.org/2000/svg';

  function prefsAllow() {
    var NX = w.NX;
    if (!NX) return false;
    return NX.prefs.transitions && NX.prefs.motion && !NX.reduce;
  }

  /* deterministic RNG so both pages draw the same crack pattern */
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* Radial fracture: jittered spokes from the impact point crossed by jittered rings.
     Returns polygons in viewport pixels plus the crack segments. */
  function fracture(cx, cy, W, H, seed, lite) {
    var r = rng(seed);
    var R = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) * 1.15;
    var n = lite ? 7 : 11;
    var rings = lite ? [0.12, 0.42, 1.05] : [0.07, 0.2, 0.42, 0.7, 1.08];
    var angles = [], a = r() * Math.PI * 2, step = Math.PI * 2 / n, i, j;
    for (i = 0; i < n; i++) { angles.push(a); a += step * (0.65 + r() * 0.7); }
    var span = a - angles[0];
    angles = angles.map(function (x) { return angles[0] + (x - angles[0]) * (Math.PI * 2 / span); });
    var P = rings.map(function (rf) {
      return angles.map(function (ang) {
        var aj = ang + (r() - 0.5) * step * 0.35, rr = R * rf * (0.82 + r() * 0.36);
        return [cx + Math.cos(aj) * rr, cy + Math.sin(aj) * rr];
      });
    });
    var c = [cx, cy], polys = [], cracks = [];
    for (i = 0; i < n; i++) {
      var i2 = (i + 1) % n;
      polys.push({ pts: [c, P[0][i], P[0][i2]], ring: 0 });
      cracks.push([c, P[0][i]]);
      for (j = 0; j < rings.length - 1; j++) {
        var q = [P[j][i], P[j][i2], P[j + 1][i2], P[j + 1][i]];
        cracks.push([P[j][i], P[j + 1][i]], [P[j][i], P[j][i2]]);
        if (!lite && r() < 0.45) {
          if (r() < 0.5) { polys.push({ pts: [q[0], q[1], q[2]], ring: j + 1 }, { pts: [q[0], q[2], q[3]], ring: j + 1 }); cracks.push([q[0], q[2]]); }
          else { polys.push({ pts: [q[0], q[1], q[3]], ring: j + 1 }, { pts: [q[1], q[2], q[3]], ring: j + 1 }); cracks.push([q[1], q[3]]); }
        } else polys.push({ pts: q, ring: j + 1 });
      }
    }
    return { polys: polys, cracks: cracks, R: R };
  }

  function lite() { return !!(w.NX && w.NX.low) || innerWidth < 700; }

  /* ---------- 1. outgoing: frost + cracks, then navigate ---------- */
  var leaving = false;
  function shatterOut(x, y, href) {
    if (leaving) return; leaving = true;
    var W = innerWidth, H = innerHeight, seed = (Math.random() * 1e9) | 0, isLite = lite();
    try { sessionStorage.setItem(KEY, JSON.stringify({ x: x / W, y: y / H, seed: seed, t: Date.now() })); } catch (e) {}

    var layer = d.createElement('div');
    layer.className = 'nx-shatter-out';
    layer.setAttribute('aria-hidden', 'true');
    layer.style.setProperty('--sx', x + 'px'); layer.style.setProperty('--sy', y + 'px');
    var frost = d.createElement('div'); frost.className = 'nx-frost'; layer.appendChild(frost);
    var flash = d.createElement('div'); flash.className = 'nx-impact'; layer.appendChild(flash);

    var f = fracture(x, y, W, H, seed, isLite);
    var svg = d.createElementNS(SVGNS, 'svg');
    svg.setAttribute('class', 'nx-cracks'); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    f.cracks.forEach(function (s) {
      var dist = Math.hypot(s[0][0] - x, s[0][1] - y);
      var line = d.createElementNS(SVGNS, 'line');
      line.setAttribute('x1', s[0][0]); line.setAttribute('y1', s[0][1]);
      line.setAttribute('x2', s[1][0]); line.setAttribute('y2', s[1][1]);
      var len = Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]);
      line.style.strokeDasharray = len; line.style.strokeDashoffset = len;
      line.style.animationDelay = Math.min(220, dist / f.R * 260) + 'ms';
      svg.appendChild(line);
    });
    layer.appendChild(svg);
    d.body.appendChild(layer);
    requestAnimationFrame(function () { layer.classList.add('go'); });

    // Navigate once the glass has cracked; the incoming page finishes the shatter.
    setTimeout(function () { location.href = href; }, isLite ? 230 : 320);
    // If navigation is cancelled (e.g. a download or a stalled request), restore the page.
    setTimeout(function () { if (layer.isConnected && !d.hidden) cleanupOut(); }, 6000);
  }
  function cleanupOut() {
    leaving = false;
    d.querySelectorAll('.nx-shatter-out').forEach(function (n) { n.remove(); });
  }
  // Coming back with the back button restores this page from bfcache: remove the frost.
  addEventListener('pageshow', function (e) { if (e.persisted) { cleanupOut(); try { sessionStorage.removeItem(KEY); } catch (er) {} } });

  /* ---------- 2. incoming: break the cover into flying shards ---------- */
  function shatterIn() {
    var rec = null;
    try { rec = JSON.parse(sessionStorage.getItem(KEY) || 'null'); sessionStorage.removeItem(KEY); } catch (e) {}
    if (!rec || !de.classList.contains('nx-shatter-in')) { de.classList.remove('nx-shatter-in'); return; }
    if (!prefsAllow()) { de.classList.remove('nx-shatter-in'); return; }

    var W = innerWidth, H = innerHeight, x = rec.x * W, y = rec.y * H, isLite = lite();
    var f = fracture(x, y, W, H, rec.seed, isLite);
    var layer = d.createElement('div');
    layer.className = 'nx-shatter-in-layer' + (isLite ? ' lite' : '');
    layer.setAttribute('aria-hidden', 'true');
    var frag = d.createDocumentFragment(), shards = [];

    f.polys.forEach(function (p) {
      var xs = p.pts.map(function (q) { return q[0]; }), ys = p.pts.map(function (q) { return q[1]; });
      var minX = Math.min.apply(0, xs), minY = Math.min.apply(0, ys), maxX = Math.max.apply(0, xs), maxY = Math.max.apply(0, ys);
      // only shards that touch the viewport matter
      var L = Math.max(minX, -40), T = Math.max(minY, -40), Rr = Math.min(maxX, W + 40), B = Math.min(maxY, H + 40);
      if (Rr <= L || B <= T) return;
      var bw = maxX - minX, bh = maxY - minY;
      var el = d.createElement('div');
      el.className = 'nx-shard';
      el.style.cssText = 'left:' + minX + 'px;top:' + minY + 'px;width:' + bw + 'px;height:' + bh + 'px;';
      var poly = p.pts.map(function (q) { return (q[0] - minX).toFixed(1) + 'px ' + (q[1] - minY).toFixed(1) + 'px'; }).join(',');
      el.style.clipPath = el.style.webkitClipPath = 'polygon(' + poly + ')';
      var svg = d.createElementNS(SVGNS, 'svg');
      svg.setAttribute('viewBox', '0 0 ' + bw + ' ' + bh); svg.setAttribute('preserveAspectRatio', 'none');
      var pg = d.createElementNS(SVGNS, 'polygon');
      pg.setAttribute('points', p.pts.map(function (q) { return (q[0] - minX) + ',' + (q[1] - minY); }).join(' '));
      svg.appendChild(pg); el.appendChild(svg);
      var gx = xs.reduce(function (a, b) { return a + b; }, 0) / xs.length, gy = ys.reduce(function (a, b) { return a + b; }, 0) / ys.length;
      el.style.transformOrigin = (gx - minX) + 'px ' + (gy - minY) + 'px';
      // light catches each pane at a slightly different angle
      el.style.setProperty('--sheen', (0.04 + Math.random() * 0.1).toFixed(3));
      el.style.setProperty('--ang', (Math.random() * 180 | 0) + 'deg');
      frag.appendChild(el);
      shards.push({ el: el, gx: gx, gy: gy, ring: p.ring });
    });
    layer.appendChild(frag);
    d.body.appendChild(layer);
    de.classList.remove('nx-shatter-in');

    var done = 0, total = shards.length, maxDur = 0;
    var R = f.R;
    shards.forEach(function (s, i) {
      var dx = s.gx - x, dy = s.gy - y, dist = Math.hypot(dx, dy) || 1;
      var ux = dx / dist, uy = dy / dist;
      var near = 1 - Math.min(1, dist / R);
      var fly = 140 + near * 380 + Math.random() * 160;
      var rz = (Math.random() - 0.5) * 70, rx = (Math.random() - 0.5) * 110, ry = (Math.random() - 0.5) * 110;
      var tz = 120 + near * 520 + Math.random() * 200;
      var delay = 40 + (dist / R) * 160 + Math.random() * 40;
      var dur = (isLite ? 520 : 760) + Math.random() * 180;
      maxDur = Math.max(maxDur, delay + dur);
      var anim = s.el.animate([
        { transform: 'translate3d(0,0,0) rotate3d(0,0,1,0deg)', opacity: 1 },
        { offset: 0.12, transform: 'translate3d(' + (ux * 6) + 'px,' + (uy * 6) + 'px,10px)', opacity: 1 },
        { offset: 0.6, transform: 'translate3d(' + (ux * fly * 0.62) + 'px,' + (uy * fly * 0.62 + 40) + 'px,' + (tz * 0.6) + 'px) rotateX(' + (rx * 0.6) + 'deg) rotateY(' + (ry * 0.6) + 'deg) rotateZ(' + (rz * 0.6) + 'deg)', opacity: 0.9 },
        { transform: 'translate3d(' + (ux * fly) + 'px,' + (uy * fly + 120) + 'px,' + tz + 'px) rotateX(' + rx + 'deg) rotateY(' + ry + 'deg) rotateZ(' + rz + 'deg)', opacity: 0 }
      ], { duration: dur, delay: delay, easing: 'cubic-bezier(.2,.7,.25,1)', fill: 'both' });
      anim.onfinish = function () { s.el.remove(); if (++done >= total) layer.remove(); };
    });
    if (!total) layer.remove();
    // failsafe: never leave glass over the page
    setTimeout(function () { if (layer.isConnected) layer.remove(); }, maxDur + 600);
  }

  /* ---------- link interception + prefetch ---------- */
  function eligible(a, e) {
    if (!a || !a.href) return null;
    if (e && (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) return null;
    if (a.target && a.target !== '_self') return null;
    if (a.hasAttribute('download') || a.hasAttribute('data-no-transition')) return null;
    var url;
    try { url = new URL(a.href, location.href); } catch (er) { return null; }
    if (url.origin !== location.origin || !/^https?:$/.test(url.protocol)) return null;
    if (url.pathname === location.pathname && url.search === location.search) return null;
    if (/\.(xml|txt|json|pdf|jpe?g|png|webp|gif|svg|zip|mp4)$/i.test(url.pathname)) return null;
    return url;
  }
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    var url = eligible(a, e);
    if (!url || !prefsAllow()) return;
    e.preventDefault();
    var x = e.clientX, y = e.clientY;
    if (!e.detail || (!x && !y)) { var r = a.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
    shatterOut(x, y, url.href);
  });

  var prefetched = {};
  function prefetch(e) {
    var a = e.target.closest && e.target.closest('a[href]');
    var url = eligible(a);
    if (!url || prefetched[url.href]) return;
    if (navigator.connection && navigator.connection.saveData) return;
    prefetched[url.href] = 1;
    var l = d.createElement('link'); l.rel = 'prefetch'; l.href = url.href; d.head.appendChild(l);
  }
  d.addEventListener('pointerover', prefetch, { passive: true });
  d.addEventListener('touchstart', prefetch, { passive: true });
  d.addEventListener('focusin', prefetch);

  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', shatterIn); else shatterIn();
})();
