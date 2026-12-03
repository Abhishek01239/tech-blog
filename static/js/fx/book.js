/* Nexivo FX: 3D book-flip scroll.
   The section's guide cards become pages of an open book. While the book is pinned (CSS
   sticky, so the page never captures the wheel), scroll progress turns each page around the
   spine with perspective, a lift in the middle of the turn, a sheen on the turning page and a
   shadow cast on the page beneath. Scrolling simply continues past the last page.
   Every link stays in the DOM in reading order; keyboard focus scrolls to the right page. */
NX.define('book', function (NX) {
  'use strict';
  var d = document;
  var book = d.querySelector('[data-fx-book]');
  if (!book) return;
  var pages = [].slice.call(book.querySelectorAll('.nx-page'));
  var N = pages.length;
  if (N < 2) return;

  book.classList.add('is-book');
  book.style.setProperty('--turns', N - 1);
  pages.forEach(function (p) { p.querySelectorAll('.reveal').forEach(function (r) { r.classList.add('is-visible', 'revealed'); }); });

  var top = 0, len = 1, cur = -1, target = 0;
  function measure() {
    var r = book.getBoundingClientRect();
    top = r.top + scrollY; len = Math.max(1, book.offsetHeight - innerHeight);
  }
  function progress() { return NX.clamp((scrollY - top) / len, 0, 1) * (N - 1); }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  function render() {
    var p = cur;
    for (var k = 0; k < N; k++) {
      var page = pages[k], t = k < N - 1 ? NX.clamp(p - k, 0, 1) : 0, e = ease(t);
      var ang = -180 * e;
      var lift = Math.sin(e * Math.PI);
      var z = t <= 0 ? N - k : t >= 1 ? N + k : 3 * N;
      page.style.zIndex = z;
      page.style.transform = 'rotateY(' + ang.toFixed(2) + 'deg) translateZ(' + (lift * 40).toFixed(1) + 'px)';
      page.style.setProperty('--sheen', (lift * 0.55).toFixed(3));
      // the page about to be revealed sits in the shadow of the one turning over it
      var prevT = k > 0 ? NX.clamp(p - (k - 1), 0, 1) : 1;
      page.style.setProperty('--cast', (prevT < 1 && prevT > 0 ? (1 - ease(prevT)) * 0.75 : 0).toFixed(3));
      page.classList.toggle('turned', t >= 1);
      page.setAttribute('data-state', t >= 1 ? 'turned' : t > 0 ? 'turning' : 'flat');
    }
    var idx = Math.min(N - 1, Math.round(p));
    book.style.setProperty('--progress', (p / (N - 1)).toFixed(4));
    if (dots) dots.forEach(function (dot, i) { dot.classList.toggle('on', i === idx); });
  }
  function step() {
    var diff = target - cur;
    cur = Math.abs(diff) < 0.0008 ? target : cur + diff * 0.16;
    render();
    return cur !== target;
  }
  function onScroll() { target = progress(); NX.add(step); }

  // page indicator
  var dots = null, ind = book.querySelector('.nx-book-dots');
  if (ind) {
    ind.innerHTML = pages.map(function () { return '<i></i>'; }).join('');
    dots = [].slice.call(ind.children);
  }

  // keyboard users: bring the focused page into view
  function onFocus(e) {
    var k = pages.findIndex(function (p) { return p.contains(e.target); });
    if (k < 0) return;
    var y = top + (k / (N - 1)) * len;
    if (Math.abs(progress() - k) > 0.5) window.scrollTo({ top: y + (k === N - 1 ? 0 : 2), behavior: NX.reduce ? 'auto' : 'smooth' });
  }
  book.addEventListener('focusin', onFocus);

  measure(); target = cur = progress(); render();
  window.addEventListener('scroll', onScroll, { passive: true });
  var rt = 0;
  function onResize() { clearTimeout(rt); rt = setTimeout(function () { measure(); onScroll(); }, 120); }
  window.addEventListener('resize', onResize);
  window.addEventListener('load', onResize);

  return {
    destroy: function () {
      window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onResize);
      book.removeEventListener('focusin', onFocus); NX.remove(step);
      book.classList.remove('is-book');
      pages.forEach(function (p) { p.style.transform = ''; p.style.zIndex = ''; });
    }
  };
});
