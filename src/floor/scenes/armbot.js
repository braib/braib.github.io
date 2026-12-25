// A three-joint arm: choose a point and the joints follow, or turn the joints and see where the hand goes.
import { clamp, createWorld, THREE } from './world';
import { solid } from './props';
import { createKit } from '../../robot/kit';
import { createBots } from '../bots';

const K = 640, L = 0.34, BASE = 0.19, GRIP = 0.13, COL = [['Yellow', '#f2b01e'], ['Green', '#3c9d55'], ['Blue', '#1f77d0']], HOME = [0.36, 0.3, 0.1];
/** Hand position (metres, y up, from the shoulder) to joint angles, and back. */
export const inverse = ([x, y, z]) => { const d = Math.hypot(x, z), D = clamp(Math.hypot(d, y), 0.12, 2 * L * 0.995), a = Math.atan2(y, d), c = Math.acos(D / (2 * L)); return [Math.atan2(-z, x), a + c, -2 * c]; };
export const forward = ([b, u, e]) => { const d = L * Math.cos(u) + L * Math.cos(u + e); return [d * Math.cos(b), L * Math.sin(u) + L * Math.sin(u + e), -d * Math.sin(b)]; };
export async function createArmbot(canvas, { lite, still, emit }) {
  const w = createWorld(canvas, { lite, still, K }), kit = createKit({ lite: true }), B = createBots(kit), g = w.put(new THREE.Group()), arm = B.arm(L), J = arm.userData, v = new THREE.Vector3(); g.scale.setScalar(K); g.add(arm);
  const size = 0.085, blocks = COL.map(([, c]) => { const m = solid(new THREE.BoxGeometry(size, size, size), c); g.add(m); return m; }), goals = COL.map(([, c]) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.068, 0.082, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c })); g.add(m); return m; }), reach = new THREE.Mesh(new THREE.RingGeometry(0.655, 0.662, 90, 1, -1.75, 3.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#8d9097' })); reach.position.y = 0.002; g.add(reach); goals.forEach((m) => { m.position.y = 0.003; });
  const START = [[0.3, -0.36], [0.47, -0.2], [0.24, -0.5]], GOAL = [[0.5, 0.2], [0.36, 0.38], [0.18, 0.52]], s = { q: inverse(HOME), p: [...HOME], jobs: [], held: -1, mode: 'hand', want: null, told: '', sort: false };
  function reset() { blocks.forEach((b, i) => { b.position.set(START[i][0], size / 2, START[i][1]); b.rotation.y = 0; }); goals.forEach((m, i) => { m.position.x = GOAL[i][0]; m.position.z = GOAL[i][1]; }); s.held = -1; }
  const top = (x, z, up = 0) => [x, size / 2 + GRIP - BASE + up, z], hand = (p) => s.jobs.push({ p }), act = (f) => s.jobs.push({ f, t: 0.22 });
  const take = (i) => { const b = blocks[i].position; hand(top(b.x, b.z, 0.2)); hand(top(b.x, b.z)); act(() => { s.held = i; emit({ held: i }); }); hand(top(b.x, b.z, 0.24)); }, put = (x, z) => { hand(top(x, z, 0.24)); hand(top(x, z)); act(() => { s.held = -1; emit({ held: -1 }); }); hand(top(x, z, 0.2)); };
  w.onLayout = ({ wide, W, H }) => { Object.assign(w.aim, { pitch: wide ? 0.72 : 0.86, y: 60, tall: wide ? Math.max(860, (1350 * H) / W) : (780 * H) / W }); w.snap(); const p = w.pick(wide ? 0.34 : 0.22, wide ? 0.53 : 0.54); g.position.set(p.x, 0, p.z); };
  const near = (a, b, far) => { const d = Math.hypot(...b.map((n, i) => n - a[i])); if (d <= far || still) return [...b]; return a.map((n, i) => n + ((b[i] - n) * far) / d); };
  w.onUpdate = (dt) => {
    let moved = true; if (s.mode === 'joints' && s.want) { s.q = s.q.map((q, i) => q + (s.want[i] - q) * (still ? 1 : 1 - Math.exp(-dt * 8))); s.p = forward(s.q); if (Math.max(...s.q.map((q, i) => Math.abs(q - s.want[i]))) < 1e-3) moved = false; }
    else { const j = s.jobs[0]; if (!j) { moved = false; if (s.sort) { s.sort = false; emit({ sorting: false, sorted: true }); } } else if (j.p) { s.p = near(s.p, j.p, dt * 0.62); if (Math.hypot(...j.p.map((n, i) => n - s.p[i])) < 1e-4) s.jobs.shift(); } else { j.t -= dt; if (j.t <= 0 || still) { j.f(); s.jobs.shift(); } } s.q = inverse(s.p); }
    [J.yaw.rotation.y, J.up.rotation.z, J.low.rotation.z] = s.q; J.hand.rotation.z = -(s.q[1] + s.q[2]); if (s.held >= 0) { const f = forward(s.q); blocks[s.held].position.set(f[0], Math.max(size / 2, f[1] + BASE - GRIP), f[2]); blocks[s.held].rotation.y = s.q[0]; }
    const key = s.q.map((q) => q.toFixed(3)).join(); if (key !== s.told && api.chart) { s.told = key; const f = forward(s.q); api.chart(s.q, [f[0], f[2] * -1, f[1] + BASE - GRIP]); } return moved ? undefined : false;
  };
  const ok = (x, z) => { const d = Math.hypot(x, z); return d > 0.2 && d < 0.63 && x > 0.02; }, spot = (x, z) => blocks.some((b, i) => i !== s.held && Math.hypot(b.position.x - x, b.position.z - z) < size * 1.3);
  const api = {
    world: w, state: s, chart: null, load: w.title('3-DOF arm'), start() { if (!still) api.sort(); },
    sort() { s.mode = 'hand'; s.jobs = []; reset(); s.p = forward(s.q); s.sort = true; [0, 1, 2].forEach((i) => { take(i); put(...GOAL[i]); }); hand(HOME); emit({ sorting: true, sorted: false, held: -1, mode: 'hand' }); },
    joints(q) { while (forward(q)[1] + BASE - GRIP < 0.01 && q[2] < 0) q[2] += 0.01; /* never through the floor */ s.jobs = []; s.sort = false; s.mode = 'joints'; s.want = q; emit({ mode: 'joints', sorting: false }); },
    pointer(type, u, q) {
      if (type !== 'down') return false; const p = w.pick(u, q); if (!p) return false; const x = (p.x - g.position.x) / K, z = (p.z - g.position.z) / K; if (Math.hypot(x, z) > 0.8 || x < -0.2) return false;
      if (s.sort || s.jobs.length) { s.sort = false; s.jobs = []; emit({ sorting: false }); } s.p = forward(s.q); s.mode = 'hand'; emit({ mode: 'hand' });
      let i = -1, best = 46; blocks.forEach((b, n) => { if (n === s.held) return; const [a, c] = w.toScreen(b.getWorldPosition(v)), d = Math.hypot(a - u * w.size.W, c - q * w.size.H); if (d < best) { best = d; i = n; } });
      if (i >= 0 && s.held < 0) { take(i); emit({ far: false }); return true; } if (!ok(x, z) || (s.held >= 0 && spot(x, z))) { emit({ far: true }); return true; } emit({ far: false }); if (s.held >= 0) put(x, z); else hand(top(x, z, 0.06)); return true;
    },
    dispose() { B.dispose(); kit.mats.textures.forEach((t) => t.dispose()); w.dispose(); },
  };
  reset(); w.layout(); w.snap(); w.start(); return api;
}
