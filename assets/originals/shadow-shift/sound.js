// Every sound is made here with the Web Audio API: a music box, wood, breath and ink.
import { sound } from '../core.js';
function tone(f, d, { type = 'sine', vol = .1, to, at = 0, attack = .005 } = {}) {
  const a = sound.ctx; if (!a) return; const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g).connect(sound.out); o.start(t); o.stop(t + d + .02);
}
let hiss;
function breath(d, from, to, vol = .08, at = 0) {
  const a = sound.ctx; if (!a) return; if (!hiss) { hiss = a.createBuffer(1, a.sampleRate, a.sampleRate); const b = hiss.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1; }
  const t = a.currentTime + at, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = hiss; s.loop = true;
  f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(f).connect(g).connect(sound.out); s.start(t); s.stop(t + d);
}
const pluck = (f, at = 0, vol = .07) => { tone(f, .9, { type: 'triangle', vol, at }); tone(f * 3.01, .25, { vol: vol * .3, at }); };
const FX = {
  jump: () => tone(210, .13, { type: 'triangle', to: 330, vol: .07 }), shadeJump: () => breath(.22, 500, 1400, .07),
  land: () => tone(120, .08, { to: 70, vol: .12 }), shadeLand: () => breath(.1, 500, 250, .04), thud: () => { tone(85, .2, { to: 45, vol: .25 }); breath(.1, 300, 120, .1); },
  cast: () => { breath(.4, 1800, 300, .12); tone(520, .4, { to: 130, vol: .07 }); }, switch: () => tone(330, .08, { type: 'triangle', vol: .05 }), recall: () => breath(.3, 300, 1500, .07),
  swap: () => { tone(180, .3, { type: 'triangle', to: 720, vol: .09 }); tone(720, .3, { type: 'triangle', to: 180, vol: .07 }); breath(.3, 400, 2600, .08); }, noSwap: () => tone(140, .16, { type: 'square', vol: .03 }),
  burn: () => { breath(.55, 3200, 700, .14); tone(300, .4, { to: 90, vol: .05 }); }, hurt: () => { tone(240, .5, { type: 'sawtooth', to: 60, vol: .08 }); breath(.4, 900, 200, .1); },
  plate: () => { tone(160, .06, { type: 'square', vol: .04 }); pluck(392, .04, .04); }, plateUp: () => tone(130, .06, { type: 'square', vol: .03 }), door: () => { breath(.35, 220, 420, .14); tone(98, .3, { vol: .1 }); }, doorShut: () => { tone(80, .2, { vol: .16 }); },
  lampOn: () => { tone(900, .05, { type: 'square', vol: .02 }); breath(.25, 700, 1500, .05); }, lampOff: () => tone(500, .06, { type: 'square', to: 200, vol: .025 }), blaze: () => { breath(.7, 300, 2400, .16); tone(110, .7, { type: 'sawtooth', to: 165, vol: .05 }); },
  huntShade: () => { tone(466, .3, { type: 'triangle', vol: .05 }); tone(440, .3, { type: 'triangle', vol: .05 }); }, huntBody: () => tone(220, .25, { type: 'triangle', vol: .04 }),
  glyph: () => [659, 784, 988, 1319].forEach((f, i) => pluck(f, i * .07)), seal: () => { [220, 277, 330].forEach((f, i) => pluck(f, i * .05, .09)); tone(60, .5, { vol: .25, to: 40 }); }, bossDown: () => { [330, 277, 220, 165, 110].forEach((f, i) => tone(f, .5, { type: 'sawtooth', vol: .05, at: i * .13, to: f * .7 })); breath(1.4, 2600, 150, .2); },
  win: () => [392, 494, 587, 784, 988].forEach((f, i) => pluck(f, i * .09, .08)), lose: () => [330, 311, 262, 196].forEach((f, i) => pluck(f, i * .22, .08)), ui: () => tone(480, .05, { type: 'triangle', vol: .04 }),
};
export const play = (type) => { if (!sound.muted && sound.ctx) FX[type]?.(); };
/* A slow music box that wanders through one minor scale; darker in boss rooms. */
const SCALE = [220, 261.6, 293.7, 329.6, 392, 440, 523.3, 587.3]; let next = 0, note = 3, beat = 0;
export function music(dt, mood) {
  if (!sound.ctx || sound.muted || !mood) return; next -= dt; if (next > 0) return;
  const boss = mood === 'boss'; next = boss ? .34 : .62; beat++;
  if (boss) { if (beat % 4 === 0) tone(55, .5, { vol: .13, to: 50 }); if (beat % 4 === 2) tone(58.3, .3, { vol: .07 }); if (Math.random() < .3) pluck(SCALE[Math.random() * 4 | 0] / 2 * (Math.random() < .3 ? 1.06 : 1), 0, .03); return; }
  if (beat % 8 === 1) tone(beat % 16 === 1 ? 110 : 82.4, 4.6, { vol: .045, attack: 1.2 });
  if (Math.random() < .62) { note = Math.max(0, Math.min(7, note + [-2, -1, -1, 1, 1, 2, 3][Math.random() * 7 | 0])); pluck(SCALE[note], 0, .028); }
}
