// Shared plumbing for Nexivo Originals: page messages, saves, sound switch, main loop.
// It draws nothing. Every Original brings its own look, menus and rules.
const mem = {};
export const disk = {
  get(k) { try { return localStorage.getItem(k); } catch { return mem[k] ?? null; } },
  set(k, v) { mem[k] = String(v); try { localStorage.setItem(k, v); } catch { /* private mode: kept until the tab closes */ } },
};
/** A game's save file, merged over its defaults so older saves keep working. */
export function saveFile(slug, defaults) {
  const key = `nexivo:save:${slug}`; let data = structuredClone(defaults);
  try { const old = JSON.parse(disk.get(key)); if (old && typeof old === 'object') for (const k in defaults) if (typeof old[k] === typeof defaults[k] && old[k] !== null) data[k] = old[k]; } catch { /* unreadable save: start fresh */ }
  return { data, write() { disk.set(key, JSON.stringify(data)); }, reset() { data = Object.assign(data, structuredClone(defaults)); this.write(); } };
}
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const touch = () => matchMedia('(pointer: coarse)').matches;
export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (k.startsWith('aria') || k === 'role') n.setAttribute(k.replace(/^aria([A-Z])/, (m, c) => `aria-${c.toLowerCase()}`), v); else n[k] = v;
  n.append(...kids.filter((x) => x != null && x !== false)); return n;
}
export const sound = {
  ctx: null, out: null, muted: disk.get('nexivo:muted') === '1',
  wake() { try { if (!this.ctx) { this.ctx = new AudioContext(); this.out = this.ctx.createGain(); this.out.gain.value = this.muted ? 0 : 1; this.out.connect(this.ctx.destination); } if (this.ctx.state === 'suspended') this.ctx.resume(); } catch { this.ctx = null; } return this.ctx; },
  mute(on) { this.muted = on; disk.set('nexivo:muted', on ? '1' : '0'); if (this.out) this.out.gain.setTargetAtTime(on ? 0 : 1, this.ctx.currentTime, .03); },
};
/**
 * Connects a game to the page around it and runs the loop.
 * hooks: { update(dt), draw(dt), pause(), restart(), resize() }; update runs in fixed steps while state is 'playing'.
 */
export function run(slug, step, hooks) {
  const g = { slug, state: 'ready', score: 0, rate: 1, t: 0 };
  g.set = (s) => { if (g.state === s) return; g.state = s; if (parent !== window) parent.postMessage({ nexivo: s, slug }, location.origin); };
  let last = performance.now(), left = 0;
  const frame = (now) => {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (g.state === 'playing') { left += dt * g.rate; while (left >= step && g.state === 'playing') { left -= step; g.t += step; hooks.update(step); } } else left = 0;
    hooks.draw(dt); requestAnimationFrame(frame);
  };
  addEventListener('message', (e) => { if (e.source === parent && e.origin === location.origin && e.data?.nexivo === 'restart') hooks.restart(); });
  addEventListener('blur', () => hooks.pause()); document.addEventListener('visibilitychange', () => { if (document.hidden) hooks.pause(); });
  new ResizeObserver(() => hooks.resize()).observe(document.documentElement); hooks.resize();
  window.nexivoGame = g; requestAnimationFrame(frame);
  if (parent !== window) parent.postMessage({ nexivo: 'ready', slug }, location.origin);
  return g;
}
