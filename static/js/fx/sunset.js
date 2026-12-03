/* Nexivo FX: day-to-night sky tied to scroll progress (homepage).
   The sky is three stacked gradients (day, dusk, night) cross-faded by scroll, a sun that
   sinks behind a horizon with its reflection on dark water, a warm horizon glow at dusk and a
   star field that fades in at night. Tones are kept dark and desaturated so the site's white
   type stays readable at every point. Everything except the stars is plain CSS driven by a few
   custom properties, so scrolling costs almost nothing. */
NX.define('sunset', function (NX) {
  'use strict';
  var d = document, de = d.documentElement;
  var sky = d.createElement('div');
  sky.className = 'nx-sky';
  sky.setAttribute('aria-hidden', 'true');
  sky.innerHTML =
    '<div class="nx-sky-l nx-sky-day"></div>' +
    '<div class="nx-sky-l nx-sky-dusk"></div>' +
    '<div class="nx-sky-l nx-sky-night"></div>' +
    '<canvas class="nx-stars"></canvas>' +
    '<div class="nx-horizon-glow"></div>' +
    '<div class="nx-sun-clip"><div class="nx-sun"></div></div>' +
    '<div class="nx-sea"><div class="nx-sun-path"></div></div>';
  var bg = d.querySelector('.bg-scene');
  if (bg && bg.parentNode) bg.parentNode.insertBefore(sky, bg.nextSibling); else d.body.prepend(sky);
  de.classList.add('nx-has-sky');

  var stars = sky.querySelector('.nx-stars'), sctx = stars.getContext('2d');
  var list = [], SW = 0, SH = 0;
  function sizeStars() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    SW = innerWidth; SH = Math.round(innerHeight * 0.74);
    stars.width = SW * dpr; stars.height = SH * dpr; stars.style.height = SH + 'px';
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var count = Math.round(SW * SH / (NX.low ? 9000 : 5200));
    list = [];
    for (var i = 0; i < count; i++) {
      var y = Math.pow(Math.random(), 1.6) * SH; // denser near the zenith
      list.push({ x: Math.random() * SW, y: y, r: Math.random() < 0.08 ? 1.3 + Math.random() * 0.6 : 0.4 + Math.random() * 0.7,
        p: Math.random() * 6.28, s: 0.6 + Math.random() * 1.8, a: 0.35 + Math.random() * 0.65 });
    }
  }
  var starAlpha = 0, twinkleT = 0;
  function drawStars(dt) {
    sctx.clearRect(0, 0, SW, SH);
    if (starAlpha <= 0.01) return;
    twinkleT += (dt || 16) * 0.001;
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      var tw = NX.reduce ? 1 : 0.65 + 0.35 * Math.sin(s.p + twinkleT * s.s);
      var horizonFade = 1 - NX.smooth(SH * 0.7, SH, s.y);
      sctx.globalAlpha = s.a * tw * starAlpha * horizonFade;
      sctx.fillStyle = '#fff';
      sctx.beginPath(); sctx.arc(s.x, s.y, s.r, 0, 6.2832); sctx.fill();
    }
    sctx.globalAlpha = 1;
  }
  function twinkle(dt) {
    if (starAlpha <= 0.01 || NX.reduce) { twinkling = false; return false; }
    drawStars(dt);
  }
  var twinkling = false;

  var target = 0, cur = -1;
  function progress() {
    var max = d.documentElement.scrollHeight - innerHeight;
    return max > 0 ? NX.clamp(scrollY / max, 0, 1) : 0;
  }
  function render() {
    var p = cur;
    var day = 1 - NX.smooth(0.18, 0.5, p);
    var dusk = NX.smooth(0.15, 0.42, p) * (1 - NX.smooth(0.6, 0.86, p));
    var night = NX.smooth(0.58, 0.86, p);
    // the sun arcs from upper right down to the horizon (62 %) and sets just after
    var sunP = NX.smooth(0, 0.66, p);
    var sunX = NX.lerp(76, 58, sunP), sunY = NX.lerp(14, 79, Math.pow(sunP, 1.15));
    var warm = NX.smooth(0.2, 0.55, p);
    var s = sky.style;
    s.setProperty('--day', day.toFixed(3));
    s.setProperty('--dusk', dusk.toFixed(3));
    s.setProperty('--night', night.toFixed(3));
    s.setProperty('--sun-x', sunX.toFixed(2) + 'vw');
    s.setProperty('--sun-y', sunY.toFixed(2) + 'vh');
    s.setProperty('--warm', warm.toFixed(3));
    s.setProperty('--sun-o', (1 - NX.smooth(0.62, 0.74, p)).toFixed(3));
    s.setProperty('--glow', (dusk * 1).toFixed(3));
    // the horizon appears once the visitor starts scrolling, so it never cuts through the silk hero
    s.setProperty('--sea', NX.smooth(0.03, 0.16, p).toFixed(3));
    var sa = NX.smooth(0.55, 0.85, p);
    if (Math.abs(sa - starAlpha) > 0.005) { starAlpha = sa; if (NX.reduce || !twinkling) drawStars(); }
    if (starAlpha > 0.01 && !NX.reduce && !twinkling) { twinkling = true; NX.add(twinkle); }
  }
  function step() {
    var diff = target - cur;
    cur += NX.reduce ? diff : diff * 0.12;
    render();
    return Math.abs(target - cur) > 0.0005;
  }
  function onScroll() { target = progress(); NX.add(step); }
  window.addEventListener('scroll', onScroll, { passive: true });
  var rt = 0;
  function onResize() { clearTimeout(rt); rt = setTimeout(function () { sizeStars(); drawStars(); onScroll(); }, 150); }
  window.addEventListener('resize', onResize);
  sizeStars(); target = cur = progress(); render(); drawStars();

  return {
    destroy: function () {
      window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onResize);
      NX.remove(step); NX.remove(twinkle); sky.remove(); de.classList.remove('nx-has-sky');
    }
  };
});
