// A small scripted player for Shadow Shift. Each room has one full solution, written as steps:
// ['go', x, jumpAt...] walk until the active character's middle reaches x, jumping when it passes each jumpAt
// 'cast' | 'swap' | 'recall', ['wait', seconds], ['until', world => condition]
const off = (k) => (w) => { const l = w.lamps[0], [on, warn, dark] = l.blink, p = l.clock % (on + warn + dark); return p > .05 && p < dark - k; };
const far = (i, dir) => (w) => { const l = w.lamps[i]; const v = l.x - (l.was ?? l.x); l.was = l.x; return v * dir > 0 && (l.x - (i ? 14.6 : 9.4)) * dir > 0; };
export const SOLUTIONS = [
  [['go', 8.5], 'cast', ['go', 14.2, 9.8], ['go', 13.6], ['go', 16.1, 13.9], ['go', 14.4], ['wait', .3], ['go', 17.4], 'cast', ['go', 21.5]],
  [['go', 5], 'cast', ['go', 1.6, 4.5], ['wait', .2], 'recall', ['go', 8], 'cast', ['go', 15, 8.8], 'swap', 'recall', ['go', 17], 'cast', ['go', 19.6], 'swap', ['go', 22.4]],
  [['go', 9], 'cast', ['go', 14.4], ['go', 11.6, 14.4], ['wait', .1], 'recall', 'cast', ['go', 15.5, 13.5], ['go', 18.4], 'cast', ['go', 21.4]],
  [['go', 6.8], 'cast', ['go', 1.6], ['go', 7], ['wait', .3], ['go', 17], ['go', 22.4], ['go', 17], ['wait', 1.2], ['go', 12.2], ['go', 15.6, 12.4], ['go', 11.4, 15.4], ['go', 12.3], 'recall', ['go', 12.5]],
  [['go', 4.6, 2.4], ['go', 6.6, 4.6], ['go', 9.4, 7.4], ['go', 11.66], ['wait', .4], ['go', 16.4, 11.5], ['go', 9, 14.8], ['go', 6.8], ['go', 3], ['go', 21.5]],
  ['cast', ['go', 1.5], 'cast', ['go', 11.7], ['go', 13.2, 11.6], ['wait', .2], ['go', 15.6, 13.3], ['go', 21.5, 15.9]],
  [['go', 3], 'cast', ['go', 1.5], 'cast', ['go', 4.6], ['until', (w) => w.level.mirrored ? w.lamps[0].x < 8.5 : w.lamps[0].x > 15.5], ['go', 22.4, 9.8, 13.2]],
  ['cast', ['go', 1.5], 'recall', ['until', far(0, 1)], ['go', 6.4], 'cast', ['go', 10.4, 7], 'swap', 'recall', ['until', far(0, 1)], ['go', 7.4, 9.5], ['go', 3.5, 6.7], ['go', 5.6], ['go', 3.5], ['until', far(0, 1)], ['go', 11.5], ['until', far(1, -1)], ['go', 20.5], 'cast', ['go', 22.4], 'recall', ['until', far(1, -1)], ['go', 17.6], 'cast', ['go', 13.6, 17], 'swap', 'recall', ['until', far(1, -1)], ['go', 16.6, 14.5], ['go', 20.5, 17.3], ['go', 16], 'cast', ['go', 13.7, 17], ['go', 11.4, 13.4], 'recall', ['go', 8], ['go', 12.5]],
  [['until', off(1.6)], 'cast', ['go', 7.6, 5.6], 'swap', 'recall', ['until', off(1.6)], 'cast', ['go', 2.4, 7.3], 'recall', ['go', 10], ['until', off(1.6)], 'cast', ['go', 13, 10.4], 'swap', 'recall', ['go', 14.6], ['until', off(1.6)], 'cast', ['go', 18.2, 15.4], 'swap', ['go', 21.5]],
  ['cast', ['go', 5.6], ['go', 3.6, 5.5], 'recall', ['go', 6.4, 5.2], ['go', 9.6, 7.6], ['go', 15.75], ['wait', .5], ['go', 8.4], ['go', 7.2, 8.4], 'cast', ['go', 12.5], 'recall', ['go', 9.5, 7.6], ['go', 18.5], ['go', 22.5]],
  [['go', 5.6], ['wait', .3], ['go', 10.9, 6.9], ['go', 13.5], 'cast', ['go', 16.6], ['wait', .5], 'recall', 'cast', ['go', 16.5], 'swap', ['go', 22.4]],
  ['cast', ['go', 4.6], ['go', 3.5, 4.5], ['go', 1.6], ['wait', .4], 'recall', ['go', 5.4], ['until', off(2.6)], ['go', 4.6], ['go', 3.5, 4.5], ['go', 7.2, 3.6], 'cast', ['go', 2.7, 7.1], 'recall', ['go', 4.5], ['go', 5.4], ['until', off(1.8)], ['go', 11.5], ['until', off(2.2)], ['go', 18.5], ['until', off(2.4)], ['go', 19.4], ['go', 20.5, 19.5], ['go', 16.8, 20.4], 'cast', ['go', 21.3, 16.9], 'recall', ['go', 19.5], ['go', 18.6], ['until', off(2)], 'cast', ['go', 19.4], ['go', 20.5, 19.5], ['go', 22.4], ['wait', .4], 'recall', ['go', 15], 'cast', ['go', 11.4, 14.7], 'recall', ['go', 12.5]],
];
export function bot(world, steps, dt, limit = 25) {
  let i = 0, t = 0, used = 0, hold = 0; const tap = {};
  return () => { // returns the input for the next step
    const inp = { left: false, right: false, jump: hold > 0 }; const d = typeof dt === 'function' ? dt() : dt; hold -= d; t += d;
    const a = world.control === 'shade' && world.shade ? world.shade : world.body, x = a.x + a.w / 2, s = steps[i], next = () => { i++; t = 0; used = 0; };
    if (!s) return { ...inp, idle: true };
    if (t > limit) return { ...inp, stuck: `step ${i} ${JSON.stringify(s)} at x ${x.toFixed(2)} y ${(a.y + a.h).toFixed(2)} (${a.who})` };
    if (typeof s === 'string') { if (t < .1) return inp; inp[`${s}Press`] = true; next(); return inp; }
    if (s[0] === 'wait') { if (t >= s[1]) next(); return inp; }
    if (s[0] === 'until') { if (s[1](world)) next(); return inp; }
    const to = world.level.mirrored ? 24 - s[1] : s[1], dir = tap.i === i ? tap.dir : (tap.i = i, tap.dir = Math.sign(to - x) || 1);
    if ((to - x) * dir <= 0.06) { next(); return inp; }
    inp[dir > 0 ? 'right' : 'left'] = true;
    let j = s[2 + used]; if (j != null) { if (world.level.mirrored) j = 24 - j; if ((x - j) * dir >= 0 && a.ground) { inp.jumpPress = inp.jump = true; hold = .5; used++; } }
    return inp;
  };
}
