// The robots come back and paint the email address.
import { pause } from '../queue';
import { clamp, createWorld, turn } from './world';
import { PATHS } from '../paths';
import { LETTERS } from '../stage';
import { createKit } from '../../robot/kit';
import { createBots } from '../bots';

const MORE = { b: [55, 'M8 0V100', 'M8 68C8 26 47 26 47 68S8 110 8 68'], r: [38, 'M8 38V100', 'M8 62C11 42 24 34 36 41'], '@': [100, 'M66 70C66 48 34 48 34 70S66 92 66 70', 'M66 50V76C66 94 91 90 91 64C91 16 9 16 9 68S50 122 80 108'], g: [55, 'M46 68C46 26 8 26 8 68S46 110 46 68', 'M46 38V108C46 136 14 134 9 119'], m: [84, 'M8 38V100', 'M8 62C10 30 41 30 41 60V100', 'M41 62C43 30 75 30 75 60V100'], l: [16, 'M8 0V100'], '.': [16, 'M8 98V100'], c: [48, 'M42 50C34 28 8 34 8 68S34 108 42 86'], o: [56, 'M28 37C-1 37 -1 101 28 101S57 37 28 37'] };
export async function createLetter(canvas, { still }, text) {
  const w = createWorld(canvas, { lite: true, still, K: 330 }); await pause();
  const B = createBots(createKit({ lite: true })), G = { ...LETTERS, ...MORE }, ink = w.trail('#1a63b8', 1, 9000, 3);
  const crew = ['burger', 'burger2', 'burger3', 'waffle'].map((id) => { const g = w.put(id === 'waffle' ? B.waffle(PATHS.waffle) : B.burger(PATHS[id])); return { g, x: 0, z: 0, a: 0, todo: [], i: 0, down: false, rest: [0, 0] }; }); let size = 8, begun = false;
  const dot = (x, z) => { const s = size; ink.mx.makeScale(s, 1, s).setPosition(x, 0.4, z); ink.m.setMatrixAt(ink.i, ink.mx); ink.i += 1; ink.m.count = ink.i; ink.m.instanceMatrix.needsUpdate = true; };
  w.onLayout = ({ wide, W, H }) => {
    Object.assign(w.aim, { pitch: 0.95, tall: wide ? 900 * Math.min(1, H / (W * 0.625)) : (700 * H) / W }); w.snap(); ink.clear(); begun = false;
    const lines = wide ? [text] : text.split(/(?=@)/), units = Math.max(...lines.map((l) => [...l].reduce((n, c) => n + G[c][0] + 13, 0))), a = w.pick(0.05, wide ? 0.42 : 0.4), b = w.pick(0.95, wide ? 0.42 : 0.4), k = (b.x - a.x) / units, path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); size = k * 8.2;
    crew.forEach((c, i) => { c.todo = []; c.i = 0; c.down = false; const p = w.pick((wide ? 0.62 : 0.3) + i * (wide ? 0.09 : 0.19), 0.86); c.rest = [p.x, p.z]; [c.x, c.z] = c.rest; c.a = Math.PI / 2; c.g.scale.setScalar(wide ? 420 : 380); }); let n = 0;
    lines.forEach((l, row) => { let x = a.x; [...l].forEach((c) => { G[c].slice(1).forEach((d) => { path.setAttribute('d', d); const len = path.getTotalLength(), m = Math.max(1, Math.round((len * k) / 3)); crew[n % crew.length].todo.push(Array.from({ length: m + 1 }, (_, i) => { const q = path.getPointAtLength((i / m) * len); return [x + q.x * k, a.z + (q.y + row * 165) * k * 1.12]; })); }); n += 1; x += (G[c][0] + 13) * k; }); });
    if (still) crew.forEach((c) => { c.todo.forEach((s) => s.forEach((p) => dot(...p))); c.todo = []; });
  };
  const step = (c, to, far) => { const dx = to[0] - c.x, dz = to[1] - c.z, d = Math.hypot(dx, dz); if (d > 0.5) c.want = Math.atan2(-dz, dx); if (d <= far) { [c.x, c.z] = to; return far - d; } c.x += (dx / d) * far; c.z += (dz / d) * far; return -1; };
  w.onUpdate = (dt) => {
    if (!begun) { const r = canvas.getBoundingClientRect(); begun = r.top < window.innerHeight * 0.62; }
    crew.forEach((c) => {
      let left = begun ? dt * (c.down ? 400 : 760) : 0;
      while (left > 0) { const s = c.todo[0], to = s ? s[c.i] : c.rest; left = step(c, to, left); if (left < 0) break; if (!s) break; dot(...to); c.down = true; c.i += 1; if (c.i >= s.length) { c.todo.shift(); c.i = 0; c.down = false; break; } }
      if (!c.todo.length && Math.hypot(c.x - c.rest[0], c.z - c.rest[1]) < 1) c.want = -Math.PI / 2; if (c.want !== undefined) c.a += clamp(turn(c.want - c.a), -9 * dt, 9 * dt); c.g.position.set(c.x, 0, c.z); c.g.rotation.y = c.a;
    });
    return !begun || crew.some((c) => c.todo.length || Math.hypot(c.x - c.rest[0], c.z - c.rest[1]) > 1 || Math.abs(turn(c.want - c.a)) > 0.01);
  };
  const api = { world: w, dispose() { B.dispose(); w.dispose(); } }; w.layout(); w.snap(); w.start(); return api;
}
