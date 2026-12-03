/* Nexivo FX: liquid-pour scroll (article pages).
   Reading progress pours a dark, glossy liquid into the viewport behind the article.
   - Scrolling down opens a stream from the top margin; its thickness follows scroll speed and
     each drop that lands sends a splash into the surface.
   - The surface is a 1D spring field (surface tension spreads energy to neighbours), and the
     whole body sloshes with scroll acceleration.
   - It sits behind the text (z-index 0, no pointer events) and is drawn at low resolution;
     the loop stops once the surface is calm. */
NX.define('liquid', function (NX) {
  'use strict';
  var d = document, de = d.documentElement;
  var article = d.querySelector('[data-fx-liquid]');
  if (!article) return;

  var cv = d.createElement('canvas');
  cv.className = 'nx-liquid'; cv.setAttribute('aria-hidden', 'true');
  var anchor = d.querySelector('.bg-scene');
  if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(cv, anchor.nextSibling); else d.body.prepend(cv);
  var ctx = cv.getContext('2d');

  var W = 0, H = 0, S = 1, COLS = 0, SP = 6;
  var h, v; // surface offsets and velocities per column
  var level = 0, levelT = 0;
  var stream = { on: false, w: 0, wT: 0, head: 0, tail: 0, x: 0 };
  var drops = [], bubbles = [];
  var slosh = 0, sloshV = 0, lastY = scrollY, scrollV = 0, lastT = performance.now();

  function size() {
    S = NX.low ? 0.5 : Math.min(1, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * S); cv.height = Math.round(H * S);
    ctx.setTransform(S, 0, 0, S, 0, 0);
    SP = W < 700 ? 5 : 7;
    COLS = Math.ceil(W / SP) + 1;
    h = new Float32Array(COLS); v = new Float32Array(COLS);
    // pour from the right-hand margin, clear of the reading column
    var col = d.querySelector('.article-body');
    var right = col ? col.getBoundingClientRect().right : W * 0.8;
    stream.x = W - right > 90 ? right + (W - right) * 0.55 : W - 16;
  }

  function readProgress() {
    var r = article.getBoundingClientRect();
    var total = r.height - H * 0.4;
    return NX.clamp((-r.top + H * 0.35) / Math.max(1, total), 0, 1);
  }
  function surfaceY(i) { return H - level * H * 0.94 + h[i] + slosh * ((i * SP) / W - 0.5) * 2; }

  function splash(x, power) {
    var i = Math.round(x / SP);
    for (var k = -3; k <= 3; k++) { var j = i + k; if (j > 0 && j < COLS) v[j] += power * (1 - Math.abs(k) / 4); }
    if (!NX.low) for (var n = 0; n < Math.min(6, power / 1.5); n++) {
      drops.push({ x: x, y: surfaceY(Math.max(0, Math.min(COLS - 1, i))), vx: (Math.random() - 0.5) * 3, vy: -2 - Math.random() * power * 0.35, r: 1 + Math.random() * 1.8, life: 1 });
    }
  }

  var idleFrames = 0;
  function frame(dt) {
    var k = Math.min(dt, 32) / 16;
    // level eases toward reading progress, so a big jump still pours rather than teleports
    levelT = readProgress();
    level += (levelT - level) * 0.035 * k;

    // stream follows scroll speed
    var speed = Math.max(0, scrollV);
    stream.wT = speed > 0.3 && levelT > level - 0.002 ? Math.min(14, 2 + speed * 0.6) : 0;
    stream.w += (stream.wT - stream.w) * 0.2 * k;
    if (stream.wT > 0) { stream.on = true; stream.tail = 0; }
    var sy = surfaceY(Math.round(stream.x / SP));
    if (stream.on) {
      stream.head = Math.min(sy, stream.head + 26 * k);
      if (stream.wT === 0) { stream.tail += 26 * k; if (stream.tail >= stream.head) { stream.on = false; stream.head = 0; stream.tail = 0; } }
      if (stream.head >= sy - 1 && stream.w > 0.6) {
        var i0 = Math.round(stream.x / SP);
        if (i0 >= 0 && i0 < COLS) v[i0] += stream.w * 0.18 * k;
        if (Math.random() < 0.18 * k) splash(stream.x + (Math.random() - 0.5) * 6, stream.w * 0.5);
      }
    }

    // slosh: the body tilts against scroll acceleration and rocks back
    sloshV += (-slosh * 0.02 - sloshV * 0.06) * k;
    slosh += sloshV * k;
    scrollV *= Math.pow(0.86, k);

    // surface tension: spring + neighbour spread (two passes)
    for (var i = 0; i < COLS; i++) { v[i] += (-h[i] * 0.012 - v[i] * 0.02) * k; h[i] += v[i] * k; }
    for (var pass = 0; pass < 2; pass++) for (i = 1; i < COLS - 1; i++) {
      var l = (h[i - 1] - h[i]) * 0.12, r = (h[i + 1] - h[i]) * 0.12;
      v[i - 1] -= l * 0.5; v[i + 1] -= r * 0.5; v[i] += (l + r) * 0.5;
    }
    // ambient swell so a still surface still looks liquid
    var t = performance.now() * 0.001;

    // drops & bubbles
    for (i = drops.length - 1; i >= 0; i--) {
      var dp = drops[i]; dp.vy += 0.25 * k; dp.x += dp.vx * k; dp.y += dp.vy * k;
      var ci = Math.max(0, Math.min(COLS - 1, Math.round(dp.x / SP)));
      if (dp.vy > 0 && dp.y > surfaceY(ci)) { v[ci] += dp.r * 0.4; drops.splice(i, 1); }
    }
    if (!NX.low && level > 0.05 && Math.random() < 0.05 * k && bubbles.length < 24) {
      bubbles.push({ x: Math.random() * W, y: H + 6, r: 0.8 + Math.random() * 2.2, s: 0.3 + Math.random() * 0.7, p: Math.random() * 6 });
    }
    for (i = bubbles.length - 1; i >= 0; i--) {
      var b = bubbles[i]; b.y -= b.s * k; b.x += Math.sin(b.p + b.y * 0.03) * 0.25;
      if (b.y < surfaceY(Math.max(0, Math.min(COLS - 1, Math.round(b.x / SP)))) + 4) bubbles.splice(i, 1);
    }

    draw(t);

    var energy = Math.abs(levelT - level) * 50 + Math.abs(slosh) + Math.abs(sloshV) + stream.w + drops.length;
    for (i = 0; i < COLS; i += 4) energy += Math.abs(v[i]);
    idleFrames = energy < 0.15 ? idleFrames + 1 : 0;
    if (idleFrames > 90 && !bubbles.length) { running = false; return false; }
  }

  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    if (level < 0.002 && !stream.on) return;
    var swell = function (i) { return Math.sin(i * 0.05 + t * 1.4) * 1.6 + Math.sin(i * 0.013 - t * 0.8) * 2.4; };
    var topY = H;
    ctx.beginPath(); ctx.moveTo(0, H);
    for (var i = 0; i < COLS; i++) { var y = surfaceY(i) + (level > 0.01 ? swell(i) : 0); if (y < topY) topY = y; ctx.lineTo(i * SP, y); }
    ctx.lineTo(W, H); ctx.closePath();
    // body: dark ink, slightly lighter at the surface where light enters
    var g = ctx.createLinearGradient(0, topY, 0, H);
    g.addColorStop(0, 'rgba(255,255,255,0.085)');
    g.addColorStop(0.12, 'rgba(255,255,255,0.045)');
    g.addColorStop(1, 'rgba(255,255,255,0.02)');
    ctx.fillStyle = g; ctx.fill();

    // meniscus highlight + a second, softer reflection line just below it
    ctx.beginPath();
    for (i = 0; i < COLS; i++) { var yy = surfaceY(i) + (level > 0.01 ? swell(i) : 0); if (i) ctx.lineTo(i * SP, yy); else ctx.moveTo(0, yy); }
    ctx.strokeStyle = 'rgba(255,255,255,0.32)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.save(); ctx.translate(0, 7); ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 5; ctx.stroke(); ctx.restore();

    // caustic streaks drifting in the body
    if (!NX.low && level > 0.04) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (var c = 0; c < 5; c++) {
        var cx = ((c * 0.23 + t * 0.012 * (c % 2 ? 1 : -1)) % 1 + 1) % 1 * W;
        var cg = ctx.createLinearGradient(cx - 60, 0, cx + 60, 0);
        cg.addColorStop(0, 'rgba(255,255,255,0)'); cg.addColorStop(0.5, 'rgba(255,255,255,0.018)'); cg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = cg; ctx.fillRect(cx - 60, topY + 10, 120, H - topY);
      }
      ctx.restore();
    }

    // pour stream: a tapered, slightly wavering ribbon
    if (stream.on && stream.w > 0.3) {
      var x0 = stream.x, top = stream.tail, bot = stream.head;
      ctx.beginPath();
      var segs = 18;
      for (var s = 0; s <= segs; s++) {
        var yy2 = top + (bot - top) * s / segs, wob = Math.sin(yy2 * 0.04 + t * 9) * 0.8;
        var ww = stream.w * (0.55 + 0.45 * (s / segs)) / 2;
        ctx.lineTo(x0 - ww + wob, yy2);
      }
      for (s = segs; s >= 0; s--) {
        var yy3 = top + (bot - top) * s / segs, wob2 = Math.sin(yy3 * 0.04 + t * 9) * 0.8;
        var ww2 = stream.w * (0.55 + 0.45 * (s / segs)) / 2;
        ctx.lineTo(x0 + ww2 + wob2, yy3);
      }
      ctx.closePath();
      var sg = ctx.createLinearGradient(x0 - stream.w, 0, x0 + stream.w, 0);
      sg.addColorStop(0, 'rgba(255,255,255,0.05)'); sg.addColorStop(0.45, 'rgba(255,255,255,0.28)'); sg.addColorStop(1, 'rgba(255,255,255,0.06)');
      ctx.fillStyle = sg; ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    drops.forEach(function (dp) { ctx.beginPath(); ctx.arc(dp.x, dp.y, dp.r, 0, 6.283); ctx.fill(); });
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 0.8;
    bubbles.forEach(function (b) { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.283); ctx.stroke(); });
  }

  var running = false;
  function wake() { if (!running) { running = true; idleFrames = 0; NX.add(frame); } }
  function onScroll() {
    var now = performance.now(), dy = scrollY - lastY, dt = Math.max(8, now - lastT);
    var vNew = dy / dt * 16;
    sloshV += NX.clamp((vNew - scrollV) * 0.06, -3, 3); // acceleration rocks the body
    scrollV = scrollV * 0.6 + vNew * 0.4;
    lastY = scrollY; lastT = now;
    wake();
  }
  var rt = 0;
  function onResize() { clearTimeout(rt); rt = setTimeout(function () { size(); wake(); }, 150); }
  size();
  level = readProgress(); // arriving mid-article (anchor or reload) starts at the right level
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize);
  de.classList.add('nx-has-liquid');
  wake();

  return {
    destroy: function () {
      NX.remove(frame); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onResize);
      cv.remove(); de.classList.remove('nx-has-liquid');
    }
  };
});
