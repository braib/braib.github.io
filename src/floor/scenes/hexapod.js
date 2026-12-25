import { clamp, createWorld, ease, loadRobot, THREE, turn } from './world';
import { PATHS } from '../paths';
import { CLIMB, GAITS, LEGS, Walker } from './gait';

export const LEG_COLORS = Object.fromEntries(LEGS.map(([id], i) => [id, [PATHS.go2, PATHS.burger, PATHS.burger2, PATHS.waffle, PATHS.patrol, PATHS.burger3][i]]));
const K = 640, PW = 1.42, PH = 0.88, HALF = Math.PI / 2, UP = new THREE.Vector3(0, 1, 0);
const PAINT = { '1,0,0,1': '#d7372f', '0,0.8,0,1': '#33a350', '0,0.2,1,1': '#2272cf', '0,0.9,0.9,0.6': '#5cc4d4', '0,0,0,1': '#16171a', '0.15,0.15,0.15,1': '#2b2d31', '1,1,1,1': '#f1f0ea' };
const TILT = { floor: 0, wall: HALF, ceiling: Math.PI };

export async function createHexapod(canvas, { lite, still, emit }) {
  const w = createWorld(canvas, { lite, still, K }), bot = await loadRobot('hexapod', PAINT), walk = new Walker();
  // the test panel that becomes a wall and a ceiling; its own frame has the surface at y = 0
  const panel = w.put(new THREE.Group()), slab = new THREE.Mesh(new THREE.BoxGeometry(PW * K, 16, PH * K), new THREE.MeshStandardMaterial({ color: '#f4f4f1', roughness: 0.5 })); slab.position.y = -8; slab.castShadow = slab.receiveShadow = true; panel.add(slab);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(PW * K + 14, 12, PH * K + 14), new THREE.MeshStandardMaterial({ color: '#2a2d33', roughness: 0.6 })); rim.position.y = -11; rim.castShadow = true; panel.add(rim);
  const prints = Object.fromEntries(LEGS.map(([id]) => [id, w.trail(LEG_COLORS[id], 5.5, 160, 3, panel)])), target = new THREE.Mesh(new THREE.RingGeometry(17, 22, 40).rotateX(-HALF), new THREE.MeshBasicMaterial({ color: '#15171c', transparent: true, opacity: 0.75, depthWrite: false })); target.position.y = 0.8; target.visible = false; panel.add(target);
  const cups = Object.fromEntries(LEGS.map(([id]) => { const m = new THREE.Mesh(new THREE.TorusGeometry(15, 2.6, 8, 32).rotateX(-HALF), new THREE.MeshBasicMaterial({ color: LEG_COLORS[id] })); m.visible = false; panel.add(m); return [id, m]; }));
  const holder = w.put(new THREE.Group()); holder.matrixAutoUpdate = false; holder.add(bot.root); bot.root.position.z = -0.1; // the model starts at base_footprint, 0.1 m below the body
  const s = { surface: 'floor', angle: 0, from: 0, k: 1, goal: null, keys: [0, 0, 0], auto: 0, wish: 'tripod', suction: true, fall: null, back: null, legs: LEGS.map(() => 1), sent: '' };
  const S = new THREE.Matrix4(), R = new THREE.Matrix4(), T = new THREE.Matrix4(), SC = new THREE.Matrix4().makeScale(K, K, K), Z = new THREE.Matrix4().makeRotationX(-HALF), P = new THREE.Vector3(), O = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);
  walk.onStep = (l) => prints[l.id].add(l.foot[0] * K, -l.foot[1] * K);

  function pivot() { // the panel turns about its far edge, then rises for the ceiling
    const a = s.angle, wide = w.size.wide, cx = wide ? 0.05 * K : 0, cz = wide ? 0.21 * K : 0.16 * K, half = (PH * K) / 2;
    const up = a <= HALF ? Math.sin(a) * half + 17 * Math.cos(a) + 24 * Math.sin(a) : 24 + half + (0.2 * K) * ease((a - HALF) / HALF);
    panel.position.set(cx, up, cz - (a <= HALF ? Math.sin(a) * 0.3 * K : 0.3 * K * (1 - ease((a - HALF) / HALF) * 0.7))); panel.rotation.x = Math.min(a, Math.PI * 0.965); panel.updateMatrixWorld(true);
  }
  function camera() {
    const f = s.surface, wide = w.size.wide, tall = wide ? 930 : Math.max(900, 1010 / Math.max(0.4, w.size.W / w.size.H));
    w.home = { pitch: 0.95, x: 0, y: 0, z: 0, tall };
    Object.assign(w.aim, f === 'floor' ? w.home : f === 'wall' ? { pitch: 0.36, x: 0, y: 0.42 * K, z: 0, tall: tall * 1.02 } : { pitch: 0.07, x: 0, y: 0.37 * K, z: 0, tall: tall * 0.94 });
  }
  const gait = () => (s.surface !== 'floor' ? CLIMB : GAITS[s.wish]);
  const setGait = () => { const g = gait(); if (g === walk.gait) walk.next = null; else walk.next = g; };
  const free = () => (s.fall ? 'fall' : s.back ? 'back' : null);
  function standing(out) { // the robot on the panel
    T.makeTranslation((walk.x + walk.sway[0]) * K, walk.h * K, -(walk.y + walk.sway[1]) * K); R.makeRotationY(walk.yaw);
    return out.copy(panel.matrixWorld).multiply(T).multiply(R);
  }
  function legs(dt) {
    const pose = s.fall ? LEGS.map(([id], i) => { const wag = s.fall.landed ? Math.sin(s.fall.t * 9 + i * 1.7) * 0.02 : 0, h = [walk.rest(id, 0, 0, 0)]; return walk.leg(id, h[0][0] * 0.86, h[0][1] * 0.86, -0.02 + wag); }) : walk.angles();
    LEGS.forEach(([id], i) => {
      const q = pose[i], on = !(s.surface === 'floor' && GAITS[s.wish].legs === 4 && id[1] === 'm'); s.legs[i] = clamp(s.legs[i] + (on ? dt : -dt) * 3, 0, 1);
      ['coxa', 'femur', 'tibia'].forEach((n, k) => { const j = bot.joints[`${id}_${n}_joint`], e = j.q === undefined || w.still ? q[k] : j.q + turn(q[k] - j.q) * Math.min(1, dt * 26); j.q = e; j.set(e); });
      const g = bot.joints[`${id}_coxa_joint`].at; g.visible = s.legs[i] > 0.01; bot.joints[`${id}_coxa_joint`].g.scale.setScalar(Math.max(0.01, ease(s.legs[i])));
    });
  }
  function drop() { standing(S); S.decompose(P, O, ONE); s.fall = { p: P.clone(), q: O.clone(), v: new THREE.Vector3(0, 0, s.surface === 'wall' ? 130 : 0), t: 0, landed: false, spin: s.surface === 'wall' ? 2.4 : 0.5 }; s.goal = null; target.visible = false; emit({ note: 'fell' }); }
  function falling(dt) {
    const f = s.fall; f.t += dt; const base = 0.05 * K;
    if (!f.landed || f.p.y > base + 0.5 || Math.abs(f.v.y) > 20) {
      f.v.y -= 9.81 * K * 0.55 * dt; f.p.addScaledVector(f.v, dt); if (!f.landed) f.q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), f.spin * dt));
      if (f.p.y < base) { f.p.y = base; f.v.y *= -0.24; f.v.z *= 0.3; if (!f.landed) { f.landed = true; f.t = 0; } if (Math.abs(f.v.y) < 60) f.v.y = 0; }
    }
    if (f.landed) { // settle flat, on its feet or on its back
      const n = UP.clone().applyQuaternion(f.q), want = new THREE.Vector3(0, n.y >= 0 ? 1 : -1, 0), fix = new THREE.Quaternion().setFromUnitVectors(n, want); f.q.premultiply(new THREE.Quaternion().slerp(fix, Math.min(1, dt * 9)));
      if (f.t > 2.2) recover();
    }
  }
  function recover() { if (!s.fall) return; const f = s.fall; s.fall = null; s.back = { p: f.p, q: f.q, k: 0 }; s.surface = 'floor'; s.from = s.angle; s.k = 0; s.suction = true; walk.reset(0, 0, 0); setGait(); camera(); emit({ surface: 'floor', suction: true, note: 'back' }); }

  function steer(dt) {
    if (s.fall || s.back || s.k < 1) return [0, 0, 0];
    const [kx, ky, kw] = s.keys; if (kx || ky || kw) { s.auto = -1; s.goal = null; target.visible = false; return edge(kx * walk.top, ky * walk.top, kw); }
    if (s.auto >= 0 && !w.still) { // walks a loop until somebody takes over
      s.auto += dt * (walk.top / 0.12); const a = s.auto * 0.42, tx = 0.4 * Math.sin(a), ty = 0.17 * Math.sin(2 * a), dx = tx - walk.x, dy = ty - walk.y, d = Math.hypot(dx, dy), way = Math.atan2(0.34 * Math.cos(2 * a), 0.4 * Math.cos(a));
      if (d > 0.09) s.auto -= dt * (walk.top / 0.12); return [dx * 2.4, dy * 2.4, clamp(turn(way - walk.yaw) * 1.1, -0.6, 0.6)];
    }
    if (!s.goal) return [0, 0, 0];
    const dx = s.goal[0] - walk.x, dy = s.goal[1] - walk.y, d = Math.hypot(dx, dy); if (d < 0.012) { s.goal = null; target.visible = false; emit({ note: 'there' }); return [0, 0, 0]; }
    return [(dx / d) * Math.min(walk.top, d * 2.5), (dy / d) * Math.min(walk.top, d * 2.5), d > 0.1 ? clamp(turn(Math.atan2(dy, dx) - walk.yaw) * 1.1, -0.6, 0.6) : 0];
  }
  const X = PW / 2 - 0.27, V = PH / 2 - 0.25, edge = (x, y, r) => [(walk.x > X && x > 0) || (walk.x < -X && x < 0) ? 0 : x, (walk.y > V && y > 0) || (walk.y < -V && y < 0) ? 0 : y, r];

  w.onLayout = () => { camera(); w.snap(); pivot(); };
  w.onUpdate = (dt) => {
    if (s.k < 1) { s.k = w.still ? 1 : Math.min(1, s.k + dt / 1.7); s.angle = s.from + (TILT[s.surface] - s.from) * ease(s.k); pivot(); if (s.k === 1) emit({ moving: false }); }
    const [x, y, r] = steer(dt); if (!s.fall) walk.update(dt, x, y, r); else falling(dt);
    if (s.fall) S.compose(s.fall.p, s.fall.q, ONE.set(1, 1, 1));
    else { standing(S); if (s.back) { const b = s.back; b.k = w.still ? 1 : Math.min(1, b.k + dt / 1.5); S.decompose(P, O, ONE); const e = ease(b.k); P.lerpVectors(b.p, P, e); P.y += Math.sin(Math.PI * e) * 0.25 * K; S.compose(P, new THREE.Quaternion().slerpQuaternions(b.q, O, e), ONE.set(1, 1, 1)); if (b.k === 1) s.back = null; } }
    holder.matrix.copy(S).multiply(SC).multiply(Z); holder.matrixWorldNeedsUpdate = true; legs(dt);
    const climbing = s.surface !== 'floor' && !s.fall; walk.legs.forEach((l) => { const c = cups[l.id]; c.visible = climbing && s.suction && l.used && l.down; c.position.set(l.foot[0] * K, 2, -l.foot[1] * K); });
    const down = s.fall ? '------' : walk.legs.map((l) => (l.used ? (l.down ? '1' : '0') : 'x')).join(''); api.chart?.(walk, down, s.fall);
    if (walk.gait.name !== s.sent) { s.sent = walk.gait.name; emit({ shown: Object.keys(GAITS).find((k) => GAITS[k].name === walk.gait.name) }); }
  };
  const surfacePoint = (u, v) => { const n = UP.clone().applyQuaternion(panel.quaternion), pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, panel.position), p = w.pick(u, v, pl); if (!p) return null; panel.worldToLocal(p); return [p.x / K, -p.z / K]; };
  const api = {
    world: w, walk, state: s, chart: null, load: w.title('Hexapod'),
    pointer(type, u, v) { if (type === 'up' || (type === 'move' && !s.drag)) { s.drag = false; return false; } if (free() || s.k < 1) return false; const p = surfacePoint(u, v); if (!p || Math.abs(p[0]) > PW / 2 || Math.abs(p[1]) > PH / 2) return false; s.drag = true; s.auto = -1; s.goal = [clamp(p[0], -X, X), clamp(p[1], -V, V)]; target.visible = true; target.position.set(s.goal[0] * K, 0.8, -s.goal[1] * K); if (type === 'down') emit({ note: 'go' }); return true; },
    keys(x, y, r) { s.keys = [x, y, r]; if (x || y || r) emit({ note: 'go' }); },
    gait(g) { if (s.surface !== 'floor') return; s.wish = g; setGait(); if (s.auto < 0 && !s.goal && !w.still) { s.auto = 0; } },
    surface(f) { if (s.fall || s.back || f === s.surface) return; s.surface = f; s.from = s.angle; s.k = 0; s.goal = null; target.visible = false; s.auto = s.auto < 0 ? 0 : s.auto; if (f !== 'floor') s.wish = 'ripple'; setGait(); camera(); emit({ surface: f, moving: true, note: f }); },
    suction(on) { s.suction = on; emit({ suction: on }); if (!on && s.surface !== 'floor' && !s.fall) drop(); },
    dispose() { w.dispose(); },
  };
  w.layout(); w.snap(); w.start(); return api;
}
