import { clamp, createWorld, loadRobot, THREE, turn } from './world';
import { ROBOTS, WHEEL_COLORS } from './omni-robots';

const K = 790, D = Math.PI / 180, HALF = Math.PI / 2;
/** Robot speed to wheel speeds, as in omni_wheel_controller. vx forward, vy left, w turning left. */
export const wheels = (r, vx, vy, w) => r.theta.map((t, i) => (vx * Math.cos(t * D) + vy * Math.sin(t * D) + r.base * w * Math.sin((t - r.alpha[i]) * D)) / r.radius);
const LIN = 1, ANG = 2, SMOOTH = 0.3, TIMEOUT = 0.5, TOP = 0.25, SPIN = 1.1, BOX = [0.2, 0.2];

export async function createOmni(canvas, { lite, still, emit }) {
  const w = createWorld(canvas, { lite, still, K }), models = await Promise.all([loadRobot('kaya', { '0.46,0.73,0,1': '#79b51c' }), loadRobot('lekiwi', { '1,0.1,0.1,1': '#d8372f', '0.1,0.4,1,1': '#2272cf' })]);
  const bots = Object.entries(ROBOTS).map(([id, r], n) => {
    const g = w.put(new THREE.Group()), z = new THREE.Group(); z.rotation.x = -HALF; z.scale.setScalar(K); z.add(models[n].root); g.add(z);
    const arrows = r.alpha.map((a, i) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: WHEEL_COLORS[i], depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(27), 3)); m.frustumCulled = false; m.renderOrder = 6; g.add(m); return m; });
    return { id, r, g, model: models[n], arrows, x: 0, y: 0, yaw: 0, home: [0, 0], w: [0, 0, 0], roll: [0, 0, 0], trail: w.trail(r.color, 6, 2600, 3 + n) };
  });
  const s = { cmd: [0, 0, 0], v: [0, 0, 0], ref: [0, 0, 0], keys: [0, 0, 0], drag: null, job: null, t: 0, age: 9, touched: false, wait: 1.2, home: false };
  const rod = w.flat(new THREE.PlaneGeometry(1, 1), '#15171c', 1.2, 0.85), tipm = w.flat(new THREE.CircleGeometry(20, 3), '#15171c', 1.2, 0.85), dot = w.flat(new THREE.CircleGeometry(11, 32), '#15171c', 1.2, 0.85); [rod, tipm, dot].forEach((m) => { m.visible = false; });
  const flower = (t) => { const T = 15, a = (t / T) * Math.PI, r = 0.2 * Math.sin(3 * a); return [r * Math.cos(a), r * Math.sin(a)]; };
  const clear = () => bots.forEach((b) => b.trail.clear());
  w.onLayout = ({ wide, W, H }) => {
    w.aim.tall = wide ? 900 : Math.max(900, (690 * H) / W); w.snap(); const at = wide ? [[0.37, 0.68], [0.59, 0.6]] : [[0.27, 0.72], [0.72, 0.5]];
    bots.forEach((b, i) => { const p = w.pick(...at[i]); b.home = [p.x, p.z]; }); clear();
  };
  function arrow(m, r, i, v) { // drawn on the floor beside the wheel, along the direction the wheel drives
    const a = r.alpha[i] * D, t = r.theta[i] * D, L = clamp(v / 7, -1, 1) * 170, cx = Math.cos(a) * (r.base + 0.075) * K, cy = Math.sin(a) * (r.base + 0.075) * K, ux = Math.cos(t), uy = Math.sin(t), nx = -uy, ny = ux, sg = Math.sign(L), h = Math.min(26, Math.abs(L)), tw = 7, hw = h * 0.62, p = m.geometry.attributes.position;
    const at = (n, d, o) => p.setXYZ(n, cx + ux * d + nx * o, 1.5, -(cy + uy * d + ny * o)), e = L - sg * h; m.visible = Math.abs(L) > 4;
    at(0, 0, tw); at(1, 0, -tw); at(2, e, -tw); at(3, 0, tw); at(4, e, -tw); at(5, e, tw); at(6, e, hw); at(7, e, -hw); at(8, L, 0); p.needsUpdate = true;
  }
  function command(dt) { // in the floor frame: x right, y away
    const o = [bots[0].x, bots[0].y];
    if (s.keys.some(Boolean)) { s.age = 0; return [s.keys[0] * TOP, s.keys[1] * TOP, s.keys[2] * SPIN]; }
    if (s.drag) { s.age = 0; return [...s.drag, 0]; }
    if (s.job) {
      const spin = s.job === 'spin' ? SPIN : 0;
      if (s.wait > 0) { s.wait -= dt; const far = Math.hypot(...o); if (far > 0.01) s.wait = Math.max(s.wait, 0.2); return [clamp(-o[0] * 3, -TOP, TOP), clamp(-o[1] * 3, -TOP, TOP), 0]; }
      if (!s.t) clear(); s.t += dt; s.age = 0; if (s.t >= 15) { s.job = null; s.t = 0; emit({ job: null, note: spin ? 'spun' : 'flower' }); return [0, 0, 0]; }
      const p = flower(s.t), q = flower(s.t + 0.01); return [(q[0] - p[0]) / 0.01 + (p[0] - o[0]) * 5, (q[1] - p[1]) / 0.01 + (p[1] - o[1]) * 5, spin];
    }
    s.age += dt; return s.age > TIMEOUT ? [0, 0, 0] : s.cmd; // the controller stops when commands stop coming
  }
  w.onUpdate = (dt) => {
    let [cx, cy, cw] = command(dt); const p = bots[0]; if (!s.job) { if ((p.x > (w.size.wide ? 0.08 : 0.12) && cx > 0) || (p.x < -BOX[0] && cx < 0)) cx = 0; if ((p.y > BOX[1] && cy > 0) || (p.y < -BOX[1] && cy < 0)) cy = 0; }
    s.cmd = [cx, cy, cw];
    // acceleration limits, then the low-pass filter, 100 times a second like the real controller
    const n = Math.max(1, Math.round(dt * 100)), h = dt / n, near = (from, to, by) => from + clamp(to - from, -by, by);
    for (let i = 0; i < n; i += 1) {
      const dx = cx - s.ref[0], dy = cy - s.ref[1], f = Math.min(1, (LIN * h) / (Math.hypot(dx, dy) || 1)); s.ref = [s.ref[0] + dx * f, s.ref[1] + dy * f, near(s.ref[2], cw, ANG * h)];
      s.v = s.v.map((v, j) => { const q = v + SMOOTH * (s.ref[j] - v); return Math.abs(q) < 1e-4 ? 0 : q; });
    }
    const [vx, vy, vw] = s.v;
    bots.forEach((b) => {
      const c = Math.cos(b.yaw), q = Math.sin(b.yaw); b.w = wheels(b.r, c * vx + q * vy, -q * vx + c * vy, vw);
      b.x += vx * dt; b.y += vy * dt; b.yaw = turn(b.yaw + vw * dt); b.g.position.set(b.home[0] + b.x * K, 0, b.home[1] - b.y * K); b.g.rotation.y = b.yaw;
      b.w.forEach((v, i) => { b.roll[i] += v * dt; b.model.joints[b.r.joints[i]].set(b.roll[i]); arrow(b.arrows[i], b.r, i, v); });
      if ((Math.hypot(vx, vy) > 0.004) && !(s.job && s.wait > 0)) b.trail.step(b.g.position.x, b.g.position.z, 3.2); else b.trail.lx = undefined;
    });
    api.chart?.(bots, s.v, dt);
  };
  function show(from, to) { const dx = to.x - from.x, dz = to.z - from.z, L = Math.hypot(dx, dz), a = Math.atan2(-dz, dx); [rod, tipm, dot].forEach((m) => { m.visible = L > 8; m.rotation.y = a; }); rod.scale.set(L, 1, 7); rod.position.set(from.x + dx / 2, 1.2, from.z + dz / 2); tipm.position.set(to.x, 1.2, to.z); dot.position.set(from.x, 1.2, from.z); }
  const stop = () => { s.job = null; s.t = 0; };
  const api = {
    world: w, bots, state: s, chart: null, load: w.title('One controller,\ntwo robots'),
    pointer(type, u, v) {
      if (type === 'up') { s.drag = null; s.from = null; [rod, tipm, dot].forEach((m) => { m.visible = false; }); return false; }
      const p = w.pick(u, v); if (!p) return false;
      if (type === 'down') { s.from = p; stop(); emit({ job: null, note: 'drag' }); return true; }
      if (!s.from) return false; const dx = p.x - s.from.x, dy = s.from.z - p.z, l = Math.hypot(dx, dy), f = l > 170 ? 170 / l : 1; s.drag = [(dx * f * TOP) / 170, (dy * f * TOP) / 170]; show(s.from, { x: s.from.x + dx * f, z: s.from.z - dy * f }); return true;
    },
    keys(x, y, r) { s.keys = [x, y, r]; if (x || y || r) { stop(); emit({ job: null, note: 'drag' }); } },
    job(id) { s.job = id; s.t = 0; s.wait = 0.5; if (w.still) { s.wait = 0; } emit({ job: id, note: id }); },
    dispose() { w.dispose(); },
  };
  w.layout(); w.snap(); w.start(); return api;
}
