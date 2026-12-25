/* Nexivo FX: book page-turn transition (the default page transition).

   Clicking an internal link turns the current page over like the page of a book, around its
   left edge, and the next page is revealed underneath it:
   1. The next page was prefetched on hover / touch (core.js); on click it is rendered invisibly
      in a same-origin iframe placed behind the page.
   2. The current page (<body>) rotates away in 3D with a lift, a sheen across the turning page
      and a shadow it casts on the page below.
   3. The browser then navigates for real (history, back/forward and bfcache work as usual).

   core.js intercepts the click and calls out(href); it skips modified clicks, new tabs,
   downloads, other origins, same-page anchors and reduced motion. */
NX.define('pageturn', function (NX) {
  'use strict';
  var w = window, d = document, de = d.documentElement;
  var turning = false, anims = [];

  function out(href) {
    if (turning) return; turning = true;
    var y = scrollY, vh = innerHeight, vw = innerWidth, small = vw < 700;
    // low-end devices skip the hidden preview page: it costs a second page render on a slow CPU
    var under = null;
    if (!NX.low) {
      under = d.createElement('iframe');
      under.className = 'nx-under'; under.src = href; under.tabIndex = -1;
      under.setAttribute('aria-hidden', 'true'); under.setAttribute('title', '');
      de.appendChild(under); // sibling of <body>, so it stays put while the body turns
    }
    var shade = d.createElement('div'); shade.className = 'nx-under-shade'; shade.setAttribute('aria-hidden', 'true');
    de.appendChild(shade);
    var sheen = d.createElement('div'); sheen.className = 'nx-turn-sheen'; sheen.setAttribute('aria-hidden', 'true');
    sheen.style.top = y + 'px'; sheen.style.height = vh + 'px';
    d.body.appendChild(sheen);

    // fixed background layers would jump to the top of the document inside the transformed body:
    // pin them where they are on screen so the sunset sky and liquid fill turn with the page
    d.querySelectorAll('.nx-sky,.nx-liquid').forEach(function (n) {
      n.style.position = 'absolute'; n.style.top = y + 'px'; n.style.bottom = 'auto'; n.style.height = vh + 'px'; n.setAttribute('data-nx-pinned', '');
    });
    d.body.style.transformOrigin = '0 ' + (y + vh / 2) + 'px';
    // only the visible screen of the page turns: clipping the rest keeps the 3D layer small
    var below = Math.max(0, d.body.scrollHeight - y - vh);
    d.body.style.clipPath = 'inset(' + Math.max(0, y - 40) + 'px 0 ' + Math.max(0, below - 40) + 'px 0)';
    de.classList.add('nx-turning');

    // perspective is part of the transform (not on <html>, which would re-anchor the fixed iframe);
    // translating by half the width first puts the vanishing point at the centre of the screen
    var cx = vw / 2, P = 'translateX(' + cx + 'px) perspective(' + (small ? 1400 : 2200) + 'px) translateX(' + (-cx) + 'px) ';
    function R(deg, z) { return P + 'rotateY(' + deg + 'deg) translateZ(' + z + 'px)'; }

    // the page corner lifts at once, so the click feels answered while the next page renders
    anims.push(d.body.animate([{ transform: R(0, 0) }, { transform: R(-6, 10) }],
      { duration: 200, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'forwards' }));

    var started = false;
    function go() {
      if (started) return; started = true;
      var dur = small ? 520 : 680, ease = 'cubic-bezier(.55,.06,.32,1)';
      var a = d.body.animate([
        { transform: R(-6, 10) },
        { offset: 0.5, transform: R(-55, 60) },
        { transform: R(-102, 20) }
      ], { duration: dur, easing: ease, fill: 'forwards' });
      anims.push(a,
        sheen.animate([{ opacity: 0 }, { offset: 0.45, opacity: 1 }, { opacity: 0.9 }], { duration: dur, easing: ease, fill: 'forwards' }),
        shade.animate([{ opacity: 0.85 }, { offset: 0.35, opacity: 0.7 }, { opacity: under ? 0 : 0.6 }], { duration: dur, easing: ease, fill: 'forwards' }));
      a.onfinish = function () { location.href = href; };
    }
    // turn once the page underneath has rendered (prefetched, so usually instant), never wait long
    if (under) { under.addEventListener('load', function () { setTimeout(go, 30); }); setTimeout(go, 900); }
    else setTimeout(go, 120);
    // if the navigation never happens (download, stalled request), put the page back
    setTimeout(function () { if (turning && !d.hidden) restore(); }, 8000);
  }

  function restore() {
    turning = false;
    anims.forEach(function (a) { try { a.cancel(); } catch (e) {} });
    anims = [];
    de.classList.remove('nx-turning');
    d.body.style.transformOrigin = ''; d.body.style.clipPath = '';
    d.querySelectorAll('[data-nx-pinned]').forEach(function (n) {
      n.style.position = n.style.top = n.style.bottom = n.style.height = ''; n.removeAttribute('data-nx-pinned');
    });
    d.querySelectorAll('.nx-under,.nx-under-shade,.nx-turn-sheen').forEach(function (n) { n.remove(); });
  }
  // back button restores this page from bfcache mid-turn: flatten it again
  w.addEventListener('pageshow', function (e) { if (e.persisted) restore(); });

  return { out: out };
});
