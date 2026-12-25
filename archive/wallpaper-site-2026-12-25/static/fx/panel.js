/* Nexivo FX: the "Effects" panel in the nav. Visitors can switch each effect on or off, or
   turn all motion off at once; choices are saved in localStorage and apply immediately. */
NX.define('panel', function (NX) {
  'use strict';
  var d = document;
  var OPTIONS = [
    ['motion', 'Motion effects', 'Master switch for everything below'],
    ['transitions', 'Page transitions', 'Animate the move to the next page'],
    ['ripple', 'Water ripples', 'Cursor ripples across the background'],
    ['silk', 'Silk hero', 'Fabric that follows the cursor (home)'],
    ['sky', 'Sunset sky', 'Day turns to night as you scroll (home)'],
    ['book', 'Book pages', 'Scroll turns pages (home)'],
    ['type', 'Magnetic headlines', 'Letters follow the cursor'],
    ['trail', 'Photo trails', 'Guide covers trail the cursor'],
    ['liquid', 'Liquid fill', 'Articles fill as you read']
  ];
  var panel = d.createElement('div');
  panel.className = 'nx-panel'; panel.id = 'nx-panel'; panel.hidden = true;
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Visual effects');
  panel.innerHTML = '<div class="nx-panel-head"><strong>Effects</strong><button type="button" class="nx-panel-close" aria-label="Close effects panel">×</button></div>' +
    OPTIONS.map(function (o) {
      return '<label class="nx-switch' + (o[0] === 'motion' ? ' master' : '') + '"><span><b>' + o[1] + '</b><small>' + o[2] + '</small></span>' +
        '<input type="checkbox" role="switch" data-k="' + o[0] + '"><i aria-hidden="true"></i></label>';
    }).join('').replace('</label>', '</label>' +
      '<div class="nx-seg" role="radiogroup" aria-label="Transition style">' +
      '<label><input type="radio" name="nx-tr" value="book"><span>Book page</span></label>' +
      '<label><input type="radio" name="nx-tr" value="glass"><span>Glass shatter</span></label></div>') +
    (NX.reduce ? '<p class="nx-panel-note">Your system asks for reduced motion, so motion effects start off.</p>' : '') +
    (!NX.gl ? '<p class="nx-panel-note">WebGL is unavailable, so silk and ripples are skipped.</p>' : '');
  d.body.appendChild(panel);
  var seg = panel.querySelector('.nx-seg');
  var trRow = panel.querySelector('[data-k="transitions"]').closest('label');
  trRow.parentNode.insertBefore(seg, trRow.nextSibling);
  var radios = [].slice.call(seg.querySelectorAll('input'));
  radios.forEach(function (r) { r.addEventListener('change', function () { if (r.checked) NX.set('transition', r.value); }); });
  var inputs = [].slice.call(panel.querySelectorAll('input[data-k]'));
  function sync() {
    inputs.forEach(function (i) {
      var k = i.getAttribute('data-k');
      i.checked = !!NX.prefs[k];
      i.disabled = k !== 'motion' && k !== 'sky' && !NX.prefs.motion;
      i.closest('label').classList.toggle('off', i.disabled);
    });
    var segOff = !NX.prefs.motion || !NX.prefs.transitions;
    radios.forEach(function (r) { r.checked = NX.prefs.transition === r.value; r.disabled = segOff; });
    seg.classList.toggle('off', segOff);
  }
  inputs.forEach(function (i) { i.addEventListener('change', function () { NX.set(i.getAttribute('data-k'), i.checked); sync(); }); });

  var opener = null;
  function open(btn) {
    opener = btn || opener; sync();
    panel.hidden = false;
    var r = opener ? opener.getBoundingClientRect() : { right: innerWidth - 16, bottom: 70 };
    panel.style.top = Math.round(r.bottom + 12) + 'px';
    panel.style.right = Math.max(12, Math.round(innerWidth - r.right - 8)) + 'px';
    if (opener) opener.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(function () { panel.classList.add('open'); inputs[0].focus(); });
  }
  function close(refocus) {
    if (panel.hidden) return;
    panel.classList.remove('open'); panel.hidden = true;
    if (opener) { opener.setAttribute('aria-expanded', 'false'); if (refocus) opener.focus(); }
  }
  NX.on('panel:toggle', function (btn) { if (panel.hidden) open(btn); else close(true); });
  panel.querySelector('.nx-panel-close').addEventListener('click', function () { close(true); });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(true); });
  d.addEventListener('pointerdown', function (e) { if (!panel.hidden && !panel.contains(e.target) && !(opener && opener.contains(e.target))) close(false); });
  return { destroy: function () { panel.remove(); } };
});
