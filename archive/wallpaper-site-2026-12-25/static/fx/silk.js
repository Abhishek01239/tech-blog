/* Nexivo FX: silk hero.
   A sheet of black silk hangs behind the hero copy. It is a small Verlet cloth (pinned along the
   top, distance constraints between neighbours, a soft "memory" spring back to its draped
   pleats) shaded in WebGL with an anisotropic satin highlight, so folds catch long streaks of
   light the way real silk does. The cursor drags and presses the fabric; pressing and dragging
   pulls it harder. The sim pauses whenever the hero is off-screen or the tab is hidden. */
NX.define('silk', function (NX) {
  'use strict';
  var d = document, host = d.querySelector('[data-fx-silk]');
  if (!host) return;

  var canvas = d.createElement('canvas');
  canvas.className = 'nx-silk';
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);
  var gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true }) ||
           canvas.getContext('experimental-webgl');
  if (!gl) { canvas.remove(); return; }

  var COLS = NX.low || NX.coarse ? 38 : 58, ROWS = NX.low || NX.coarse ? 24 : 34;
  var N = COLS * ROWS;
  var pos = new Float32Array(N * 3), prev = new Float32Array(N * 3), rest = new Float32Array(N * 3);
  var nrm = new Float32Array(N * 3), uv = new Float32Array(N * 2);
  var cons = [], W = 0, H = 0, DPR = 1;

  /* ---------- GL setup ---------- */
  var VS = [
    'attribute vec3 aPos; attribute vec3 aNrm; attribute vec2 aUv;',
    'uniform vec2 uRes; varying vec3 vN; varying vec2 vUv; varying float vZ; varying vec2 vScr;',
    'void main(){',
    '  float f = 1600.0; vec2 c = uRes*0.5;',
    '  float s = f/(f - aPos.z);',
    '  vec2 p = c + (aPos.xy - c)*s;',
    '  gl_Position = vec4(p.x/uRes.x*2.0-1.0, 1.0-p.y/uRes.y*2.0, 0.0, 1.0);',
    '  vN = aNrm; vUv = aUv; vZ = aPos.z; vScr = p/uRes;',
    '}'].join('\n');
  var FS = [
    'precision mediump float;',
    'varying vec3 vN; varying vec2 vUv; varying float vZ; varying vec2 vScr; uniform float uTime; uniform vec2 uLight;',
    'void main(){',
    '  vec3 N = normalize(vN); if(!gl_FrontFacing) N = -N;',
    '  vec3 V = vec3(0.0,0.0,1.0);',
    '  vec3 L1 = normalize(vec3(uLight, 0.75));',
    '  vec3 L2 = normalize(vec3(0.7, 0.25, 0.6));',
    // silk threads run vertically: tangent follows the surface down the drape
    '  vec3 T = normalize(vec3(0.0,1.0,0.0) - N*N.y);',
    '  vec3 H1 = normalize(L1+V), H2 = normalize(L2+V);',
    '  float th1 = dot(T,H1), th2 = dot(T,H2);',
    '  float aniso1 = pow(sqrt(max(0.0,1.0-th1*th1)), 120.0);',
    '  float aniso2 = pow(sqrt(max(0.0,1.0-th2*th2)), 60.0);',
    '  float diff = max(dot(N,L1),0.0);',
    '  float rim = pow(1.0 - abs(N.z), 2.5);',
    '  vec3 base = vec3(0.018,0.018,0.021);',
    '  vec3 col = base + diff*0.035 + aniso1*vec3(0.55,0.56,0.6) + aniso2*vec3(0.12,0.12,0.14) + rim*0.05;',
    '  float fadeB = 1.0 - smoothstep(0.62, 0.985, vScr.y);',
    '  float fadeS = smoothstep(0.0, 0.05, vUv.x) * (1.0 - smoothstep(0.95, 1.0, vUv.x));',
    '  float a = mix(0.86, 0.98, abs(N.z)) * fadeB * fadeS;',
    '  gl_FragColor = vec4(col*a, a);',
    '}'].join('\n');
  function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
  var prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog); gl.useProgram(prog);
  var aPos = gl.getAttribLocation(prog, 'aPos'), aNrm = gl.getAttribLocation(prog, 'aNrm'), aUv = gl.getAttribLocation(prog, 'aUv');
  var uRes = gl.getUniformLocation(prog, 'uRes'), uTime = gl.getUniformLocation(prog, 'uTime'), uLight = gl.getUniformLocation(prog, 'uLight');
  var bPos = gl.createBuffer(), bNrm = gl.createBuffer(), bUv = gl.createBuffer(), bIdx = gl.createBuffer();

  var idx = new Uint16Array((COLS - 1) * (ROWS - 1) * 6), k = 0, i, j;
  for (j = 0; j < ROWS - 1; j++) for (i = 0; i < COLS - 1; i++) {
    var a = j * COLS + i, b = a + 1, c = a + COLS, e = c + 1;
    idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = e;
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bIdx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  for (j = 0; j < ROWS; j++) for (i = 0; i < COLS; i++) { uv[(j * COLS + i) * 2] = i / (COLS - 1); uv[(j * COLS + i) * 2 + 1] = j / (ROWS - 1); }
  gl.bindBuffer(gl.ARRAY_BUFFER, bUv); gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  /* ---------- cloth ---------- */
  function drape(x, y, h) {
    // hanging pleats: deeper toward the hem, plus a slow diagonal fold
    var v = y / h;
    return (Math.sin(x * 0.012 + 0.6) * 46 + Math.sin(x * 0.031 + 2.1) * 20 + Math.sin(x * 0.067 + 0.4) * 6) * (0.25 + v) +
           Math.sin((x * 0.6 + y) * 0.006) * 26 * v;
  }
  function build() {
    var r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    DPR = Math.min(window.devicePixelRatio || 1, NX.low ? 1 : 1.5);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    gl.viewport(0, 0, canvas.width, canvas.height);
    var x0 = -W * 0.06, w = W * 1.12, h = H * 1.04;
    for (j = 0; j < ROWS; j++) for (i = 0; i < COLS; i++) {
      var n = (j * COLS + i) * 3, x = x0 + i / (COLS - 1) * w, y = j / (ROWS - 1) * h;
      rest[n] = x; rest[n + 1] = y; rest[n + 2] = drape(x, y, h);
      pos[n] = prev[n] = x; pos[n + 1] = prev[n + 1] = y; pos[n + 2] = prev[n + 2] = rest[n + 2];
    }
    cons = [];
    for (j = 0; j < ROWS; j++) for (i = 0; i < COLS; i++) {
      var p = j * COLS + i;
      if (i < COLS - 1) cons.push(p, p + 1, dist(p, p + 1));
      if (j < ROWS - 1) cons.push(p, p + COLS, dist(p, p + COLS));
    }
    cons = new Float32Array(cons);
  }
  function dist(p, q) {
    var dx = rest[p * 3] - rest[q * 3], dy = rest[p * 3 + 1] - rest[q * 3 + 1], dz = rest[p * 3 + 2] - rest[q * 3 + 2];
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  /* pointer in canvas space */
  var mx = -1e4, my = -1e4, mvx = 0, mvy = 0, mdown = false, inside = false, lastMove = 0;
  function onMove(e) {
    var r = canvas.getBoundingClientRect();
    var nx = e.clientX - r.left, ny = e.clientY - r.top;
    if (mx > -1e3) { mvx = mvx * 0.5 + (nx - mx) * 0.5; mvy = mvy * 0.5 + (ny - my) * 0.5; }
    mx = nx; my = ny; inside = ny > 0 && ny < r.height; lastMove = performance.now();
    wake();
  }
  host.addEventListener('pointermove', onMove, { passive: true });
  host.addEventListener('pointerdown', function (e) { mdown = true; onMove(e); }, { passive: true });
  window.addEventListener('pointerup', up, { passive: true });
  host.addEventListener('pointerleave', function () { inside = false; mdown = false; }, { passive: true });
  function up() { mdown = false; }

  var time = 0;
  function simulate(dt) {
    time += dt;
    var t = time * 0.001, damp = 0.965, n, p;
    var R = mdown ? 220 : 170, R2 = R * R;
    var idle = performance.now() - lastMove > 120;
    if (idle) { mvx *= 0.85; mvy *= 0.85; }
    var speed = Math.min(60, Math.hypot(mvx, mvy));
    for (p = COLS; p < N; p++) { // row 0 is pinned
      n = p * 3;
      var x = pos[n], y = pos[n + 1], z = pos[n + 2];
      var vx = (x - prev[n]) * damp, vy = (y - prev[n + 1]) * damp, vz = (z - prev[n + 2]) * damp;
      prev[n] = x; prev[n + 1] = y; prev[n + 2] = z;
      var v = (p / COLS | 0) / (ROWS - 1);
      // memory spring toward the draped shape keeps the silk elegant and lets it settle back
      var ax = (rest[n] - x) * 0.012, ay = (rest[n + 1] - y) * 0.012, az = (rest[n + 2] - z) * 0.01;
      // breeze: travelling waves, stronger toward the hem
      az += (Math.sin(rest[n] * 0.008 + t * 1.3) + Math.sin(rest[n] * 0.019 - t * 0.9 + rest[n + 1] * 0.01) * 0.6) * 0.22 * v;
      ax += Math.sin(t * 0.7 + rest[n + 1] * 0.01) * 0.02 * v;
      if (inside) {
        var dx = x - mx, dy = y - my, dd = dx * dx + dy * dy;
        if (dd < R2) {
          var f = 1 - Math.sqrt(dd) / R; f = f * f * (3 - 2 * f);
          ax += mvx * f * 0.045; ay += mvy * f * 0.035;          // the fabric is dragged along
          az -= (6 + speed * 0.7) * f * 0.28;                    // and pressed away from the viewer
          if (mdown) { ax -= dx * f * 0.05; ay -= dy * f * 0.05; az += 2.4 * f; } // grab and pull
        }
      }
      pos[n] = x + vx + ax; pos[n + 1] = y + vy + ay; pos[n + 2] = z + vz + az;
    }
    // distance constraints make pulls travel through the cloth with some stretch
    for (var it = 0; it < 2; it++) {
      for (var c = 0; c < cons.length; c += 3) {
        var a = cons[c] * 3, b = cons[c + 1] * 3, L = cons[c + 2];
        var ex = pos[b] - pos[a], ey = pos[b + 1] - pos[a + 1], ez = pos[b + 2] - pos[a + 2];
        var dl = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1, diff = (dl - L) / dl * 0.5 * 0.9;
        var pa = a >= COLS * 3, pb = b >= COLS * 3;
        if (pa && pb) { pos[a] += ex * diff; pos[a + 1] += ey * diff; pos[a + 2] += ez * diff; pos[b] -= ex * diff; pos[b + 1] -= ey * diff; pos[b + 2] -= ez * diff; }
        else if (pb) { pos[b] -= ex * diff * 2; pos[b + 1] -= ey * diff * 2; pos[b + 2] -= ez * diff * 2; }
        else if (pa) { pos[a] += ex * diff * 2; pos[a + 1] += ey * diff * 2; pos[a + 2] += ez * diff * 2; }
      }
    }
  }
  function normals() {
    for (j = 0; j < ROWS; j++) for (i = 0; i < COLS; i++) {
      var l = (j * COLS + Math.max(0, i - 1)) * 3, r = (j * COLS + Math.min(COLS - 1, i + 1)) * 3;
      var u = (Math.max(0, j - 1) * COLS + i) * 3, dn = (Math.min(ROWS - 1, j + 1) * COLS + i) * 3;
      var ax = pos[r] - pos[l], ay = pos[r + 1] - pos[l + 1], az = pos[r + 2] - pos[l + 2];
      var bx = pos[dn] - pos[u], by = pos[dn + 1] - pos[u + 1], bz = pos[dn + 2] - pos[u + 2];
      // screen y points down, so a×b points toward the viewer
      var nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      var ln = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1, n = (j * COLS + i) * 3;
      nrm[n] = nx / ln; nrm[n + 1] = -ny / ln; nrm[n + 2] = nz / ln;
    }
  }
  function draw() {
    normals();
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uRes, W, H); gl.uniform1f(uTime, time * 0.001);
    // the key light drifts slightly toward the cursor, so highlights slide across the folds
    var lx = inside ? NX.clamp((mx / W - 0.5) * 0.8, -0.6, 0.6) - 0.35 : -0.35;
    var ly = inside ? NX.clamp((0.5 - my / H) * 0.6, -0.5, 0.5) + 0.55 : 0.55;
    gl.uniform2f(uLight, lx, ly);
    gl.bindBuffer(gl.ARRAY_BUFFER, bPos); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, bNrm); gl.bufferData(gl.ARRAY_BUFFER, nrm, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(aNrm); gl.vertexAttribPointer(aNrm, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, bUv);
    gl.enableVertexAttribArray(aUv); gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);
    gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
  }

  var onScreen = true, running = false;
  function frame(dt) {
    if (!onScreen) { running = false; return false; }
    simulate(Math.min(dt, 32)); draw();
  }
  function wake() { if (!running && onScreen && !NX.reduce) { running = true; NX.add(frame); } }

  build(); draw();
  canvas.classList.add('on');
  var io = NX.visible(host, function (v) { onScreen = v; if (v) wake(); });
  var rt = 0;
  function onResize() { clearTimeout(rt); rt = setTimeout(function () { build(); draw(); }, 120); }
  window.addEventListener('resize', onResize);
  wake();

  return {
    destroy: function () {
      onScreen = false; NX.remove(frame); io.disconnect();
      window.removeEventListener('resize', onResize); window.removeEventListener('pointerup', up);
      host.removeEventListener('pointermove', onMove);
      var ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
      canvas.remove();
    }
  };
});
