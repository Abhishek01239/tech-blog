/* Nexivo FX: book page-turn transition.

   Clicking an internal link turns the current page over like the page of a book, around its
   left edge, and the next page is revealed underneath it:
   1. The next page is prefetched on hover / touch, and on click it is rendered invisibly in a
      same-origin iframe placed behind the page.
   2. The current page (<body>) rotates away in 3D with a lift, a sheen across the turning page
      and a shadow it casts on the page below.
   3. The browser then navigates for real (history, back/forward and bfcache work as usual).
      The real page comes from cache and looks exactly like what was underneath.

   Skipped for modified clicks, new tabs, downloads, other origins, same-page anchors and when the
   visitor prefers reduced motion. */
(function () {
  'use strict';
  var w = window, d = document, de = d.documentElement;
  if (w.self !== w.top) return; // never run inside the preview iframe itself
  var reduce = w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches;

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

  var turning = false, under = null, shade = null, anims = [];

  function makeUnder(href) {
    var f = d.createElement('iframe');
    f.className = 'nx-under'; f.src = href; f.tabIndex = -1;
    f.setAttribute('aria-hidden', 'true'); f.setAttribute('title', '');
    de.appendChild(f); // sibling of <body>, so it stays put while the body turns
    return f;
  }

  function turn(href) {
    if (turning) return; turning = true;
    var y = scrollY, vh = innerHeight, mid = (y + vh / 2) + 'px';
    under = makeUnder(href);
    shade = d.createElement('div'); shade.className = 'nx-under-shade'; shade.setAttribute('aria-hidden', 'true');
    de.appendChild(shade);
    var sheen = d.createElement('div'); sheen.className = 'nx-turn-sheen'; sheen.setAttribute('aria-hidden', 'true');
    sheen.style.top = y + 'px'; sheen.style.height = vh + 'px';
    d.body.appendChild(sheen);

    d.body.style.transformOrigin = '0 ' + mid;
    de.classList.add('nx-turning');

    // perspective is part of the transform (not on <html>, which would re-anchor the fixed iframe);
    // translating by half the width first puts the vanishing point at the centre of the screen
    var cx = innerWidth / 2, P = 'translateX(' + cx + 'px) perspective(2200px) translateX(' + (-cx) + 'px) ';
    function R(deg, z) { return P + 'rotateY(' + deg + 'deg) translateZ(' + z + 'px)'; }

    // the page corner lifts at once, so the click feels answered while the next page renders
    var lift = d.body.animate([{ transform: R(0, 0) }, { transform: R(-6, 10) }],
      { duration: 260, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'forwards' });
    anims.push(lift);

    var started = false;
    function go() {
      if (started) return; started = true;
      var dur = innerWidth < 700 ? 620 : 760, ease = 'cubic-bezier(.55,.06,.32,1)';
      var a = d.body.animate([
        { transform: R(-6, 10) },
        { offset: 0.5, transform: R(-55, 60) },
        { transform: R(-102, 20) }
      ], { duration: dur, easing: ease, fill: 'forwards' });
      anims.push(a,
        sheen.animate([{ opacity: 0 }, { offset: 0.45, opacity: 1 }, { opacity: 0.9 }], { duration: dur, easing: ease, fill: 'forwards' }),
        shade.animate([{ opacity: 0.85 }, { offset: 0.35, opacity: 0.7 }, { opacity: 0 }], { duration: dur, easing: ease, fill: 'forwards' }));
      a.onfinish = function () { location.href = href; };
    }
    // turn once the page underneath has rendered (prefetched, so usually instant), never wait long
    under.addEventListener('load', function () { setTimeout(go, 30); });
    setTimeout(go, 1100);
    // if the navigation never happens (download, stalled request), put the page back
    setTimeout(function () { if (turning && !d.hidden) restore(); }, 8000);
  }

  function restore() {
    turning = false;
    anims.forEach(function (a) { try { a.cancel(); } catch (e) {} });
    anims = [];
    de.classList.remove('nx-turning');
    d.body.style.transformOrigin = '';
    d.querySelectorAll('.nx-under,.nx-under-shade,.nx-turn-sheen').forEach(function (n) { n.remove(); });
    under = shade = null;
  }
  // back button restores this page from bfcache mid-turn: flatten it again
  addEventListener('pageshow', function (e) { if (e.persisted) restore(); });

  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    var url = eligible(a, e);
    if (!url || reduce || turning) return;
    e.preventDefault();
    turn(url.href);
  });

  // prefetch on intent so the page underneath is ready by the time the click lands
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
})();
