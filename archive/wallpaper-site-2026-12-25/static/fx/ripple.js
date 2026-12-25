/* Nexivo FX: pond-ripple cursor.
   A water surface lies over the page background. The cursor trails small disturbances, a click
   or tap drops a stone, and the waves spread, reflect and interfere naturally (2D wave
   equation on a low-resolution grid, run on the CPU). A WebGL pass reads that height field,
   refracts a fine dot lattice through it and adds specular glints, so the background visibly
   bends under each ripple. The canvas sits behind the content and ignores pointer events.
   Card and hero images also ripple (an SVG displacement filter) when hovered or clicked.
   When the water is calm the loop stops completely. */
NX.define('ripple', function (NX) {
  'use strict';
  var d = document, de = d.documentElement;
  var cv = d.createElement('canvas');
  cv.className = 'nx-ripple'; cv.setAttribute('aria-hidden', 'true');
  var anchor = d.querySelector('.nx-liquid') || d.querySelector('.nx-sky') || d.querySelector('.bg-scene');
  if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(cv, anchor.nextSibling); else d.body.prepend(cv);
  var gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) { cv.remove(); return; }

  var CELL = 9, GW = 0, GH = 0, A, B, tex8, W = 0, H = 0, DPR = 1;
  var VS = 'attribute vec2 p; varying vec2 vUv; void main(){ vUv = p*0.5+0.5; vUv.y = 1.0-vUv.y; gl_Position = vec4(p,0.0,1.0); }';
  var FS = [
    'precision mediump float;',
    'varying vec2 vUv; uniform sampler2D uH; uniform vec2 uRes; uniform vec2 uTex; uniform float uGrid;',
    'float hgt(vec2 uv){ return texture2D(uH, uv).r*2.0-1.0; }',
    'void main(){',
    '  vec2 e = 1.0/uTex;',
    '  float hl = hgt(vUv-vec2(e.x,0.0)), hr = hgt(vUv+vec2(e.x,0.0));',
    '  float hu = hgt(vUv-vec2(0.0,e.y)), hd = hgt(vUv+vec2(0.0,e.y));',
    '  vec3 N = normalize(vec3((hl-hr)*3.2, (hu-hd)*3.2, 1.0));',
    '  vec2 px = vUv*uRes + N.xy*22.0;',            // refraction offset in CSS pixels
    '  vec2 cell = mod(px, uGrid) - uGrid*0.5;',
    '  float dotA = 1.0 - smoothstep(0.6, 1.5, length(cell));',
    '  float slope = clamp(length(N.xy)*3.0, 0.0, 1.0);',
    '  vec3 L = normalize(vec3(-0.45, -0.6, 0.66));',
    '  float spec = pow(max(dot(reflect(-L, N), vec3(0.0,0.0,1.0)), 0.0), 90.0);',
    '  float a = dotA*(0.07 + slope*0.22) + spec*0.55 + slope*0.035;',
    '  a = clamp(a, 0.0, 0.8);',
    '  gl_FragColor = vec4(vec3(a), a);',
    '}'].join('\n');
  function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
  var prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
  var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  var ap = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(ap); gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
  var uRes = gl.getUniformLocation(prog, 'uRes'), uTex = gl.getUniformLocation(prog, 'uTex'), uGrid = gl.getUniformLocation(prog, 'uGrid');
  var tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  function size() {
    W = innerWidth; H = innerHeight; DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    gl.viewport(0, 0, cv.width, cv.height);
    CELL = W < 700 ? 7 : 9;
    GW = Math.ceil(W / CELL) + 2; GH = Math.ceil(H / CELL) + 2;
    A = new Float32Array(GW * GH); B = new Float32Array(GW * GH); tex8 = new Uint8Array(GW * GH);
    gl.uniform2f(uRes, W, H); gl.uniform2f(uTex, GW, GH); gl.uniform1f(uGrid, W < 700 ? 22 : 28);
    upload(); draw();
  }
  function drop(x, y, radius, power) {
    var gx = x / CELL + 1, gy = y / CELL + 1, r = Math.max(1, radius / CELL), r2 = r * r;
    for (var j = Math.max(1, Math.floor(gy - r)); j <= Math.min(GH - 2, Math.ceil(gy + r)); j++)
      for (var i = Math.max(1, Math.floor(gx - r)); i <= Math.min(GW - 2, Math.ceil(gx + r)); i++) {
        var dd = (i - gx) * (i - gx) + (j - gy) * (j - gy);
        if (dd < r2) A[j * GW + i] += power * (Math.cos(Math.sqrt(dd / r2) * Math.PI) * 0.5 + 0.5);
      }
    wake();
  }
  function simulate() {
    var damp = 0.982, max = 0;
    for (var j = 1; j < GH - 1; j++) {
      var row = j * GW;
      for (var i = 1; i < GW - 1; i++) {
        var k = row + i;
        var v = (A[k - 1] + A[k + 1] + A[k - GW] + A[k + GW]) * 0.5 - B[k];
        v *= damp; B[k] = v;
        var av = v < 0 ? -v : v; if (av > max) max = av;
      }
    }
    var t = A; A = B; B = t;
    return max;
  }
  function upload() {
    for (var k = 0; k < tex8.length; k++) { var v = A[k] * 0.5 + 0.5; tex8[k] = v < 0 ? 0 : v > 1 ? 255 : v * 255; }
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, GW, GH, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, tex8);
  }
  function draw() { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }

  var running = false, calm = 0, acc = 0;
  function frame(dt) {
    // fixed 60 Hz steps keep wave speed the same on 120 Hz screens
    acc += dt; var max = 0, steps = 0;
    while (acc >= 16 && steps < 3) { max = Math.max(max, simulate()); acc -= 16; steps++; }
    if (!steps) return;
    upload(); draw();
    calm = max < 0.004 ? calm + 1 : 0;
    if (calm > 30) { A.fill(0); B.fill(0); upload(); draw(); running = false; return false; }
  }
  function wake() { if (!running) { running = true; calm = 0; acc = 16; NX.add(frame); } }

  // cursor trail: small drops along the path, stronger for faster strokes
  var lx = -1, ly = -1;
  function onMove(e) {
    if (e.pointerType === 'touch') return;
    var x = e.clientX, y = e.clientY;
    if (lx < 0) { lx = x; ly = y; return; }
    var dx = x - lx, dy = y - ly, dist = Math.hypot(dx, dy);
    if (dist < 6) return;
    var n = Math.min(6, Math.ceil(dist / 18)), p = Math.min(0.35, 0.08 + dist * 0.004);
    for (var s = 1; s <= n; s++) drop(lx + dx * s / n, ly + dy * s / n, 14, p / n * 2);
    lx = x; ly = y;
  }
  function onDown(e) { drop(e.clientX, e.clientY, e.pointerType === 'touch' ? 26 : 22, 1.6); }
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onDown, { passive: true });
  var rt = 0;
  function onResize() { clearTimeout(rt); rt = setTimeout(size, 150); }
  window.addEventListener('resize', onResize);
  size();
  de.classList.add('nx-has-ripple');

  /* ---------- image ripples (SVG displacement) ---------- */
  var imgOff = function () {};
  var filter = d.getElementById('nx-ripple-filter');
  if (filter && !NX.safari && !NX.low) imgOff = imageRipples(filter);

  function imageRipples(filter) {
    var fe = filter.querySelector('feImage'), disp = filter.querySelector('feDisplacementMap');
    // ring-shaped displacement map, generated once
    var S = 256, c = d.createElement('canvas'); c.width = c.height = S;
    var x2 = c.getContext('2d'), im = x2.createImageData(S, S), px = im.data;
    for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) {
      var nx = (x + 0.5) / S * 2 - 1, ny = (y + 0.5) / S * 2 - 1, r = Math.hypot(nx, ny), i = (y * S + x) * 4;
      var f = r < 1 ? Math.sin(r * Math.PI * 5) * Math.pow(1 - r, 0.8) * Math.min(1, r * 4) : 0;
      px[i] = 128 + (r ? nx / r : 0) * f * 127; px[i + 1] = 128 + (r ? ny / r : 0) * f * 127; px[i + 2] = 128; px[i + 3] = 255;
    }
    x2.putImageData(im, 0, 0);
    var url = c.toDataURL();
    fe.setAttribute('href', url); fe.setAttributeNS('http://www.w3.org/1999/xlink', 'href', url);

    var current = null, anim = null;
    function play(el, x, y, strength) {
      if (anim) anim.stop();
      if (current && current !== el) current.classList.remove('nx-rippling');
      current = el; el.classList.add('nx-rippling');
      var r = el.getBoundingClientRect(), lx = x - r.left, ly = y - r.top;
      var maxR = Math.hypot(Math.max(lx, r.width - lx), Math.max(ly, r.height - ly)) * 1.25;
      var t0 = performance.now(), dur = 1100, alive = true;
      anim = { stop: function () { alive = false; } };
      NX.add(function () {
        if (!alive) return false;
        var t = Math.min(1, (performance.now() - t0) / dur), e = 1 - Math.pow(1 - t, 3);
        var rad = 20 + e * maxR;
        fe.setAttribute('x', (lx - rad).toFixed(1)); fe.setAttribute('y', (ly - rad).toFixed(1));
        fe.setAttribute('width', (rad * 2).toFixed(1)); fe.setAttribute('height', (rad * 2).toFixed(1));
        disp.setAttribute('scale', (strength * (1 - t) * (1 - t)).toFixed(2));
        if (t >= 1) { el.classList.remove('nx-rippling'); if (current === el) current = null; return false; }
      });
    }
    var SEL = '.fc-img, .latest-thumb, .article-hero';
    function enter(e) {
      var el = e.target.closest && e.target.closest(SEL);
      if (!el || (e.relatedTarget && el.contains(e.relatedTarget))) return;
      play(el, e.clientX, e.clientY, 26);
    }
    function click(e) { var el = e.target.closest && e.target.closest(SEL); if (el) play(el, e.clientX, e.clientY, 40); }
    d.addEventListener('pointerover', enter, { passive: true });
    d.addEventListener('pointerdown', click, { passive: true });
    return function () { d.removeEventListener('pointerover', enter); d.removeEventListener('pointerdown', click); if (anim) anim.stop(); };
  }

  return {
    destroy: function () {
      NX.remove(frame); imgOff();
      window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerdown', onDown); window.removeEventListener('resize', onResize);
      var ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
      cv.remove(); de.classList.remove('nx-has-ripple');
    }
  };
});
