// The way from school to the lab, painted on the floor. A TurtleBot drives it while the page scrolls.
import { pause } from '../queue';
import { clamp, createWorld, THREE, Trail } from './world';
import { PATHS } from '../paths';
import { createKit } from '../../robot/kit';
import { createBots } from '../bots';

const GAP = 900, HALF = Math.PI / 2;
export async function createRoad(canvas, { still }, years) {
  const w = createWorld(canvas, { lite: true, still, K: 330 }); await pause();
  const B = createBots(createKit({ lite: true })), N = years.length, std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
  const mesh = (geo, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(geo, typeof m === 'string' ? std(m) : m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; return q; };
  const signs = await Promise.all(years.map((y) => w.text(y, '#0b0c0f'))); signs.forEach((m) => { m.rotation.x = -HALF; w.put(m); });
  const stops = years.map(() => w.put(new THREE.Group())), add = (i, o, k, x, z, r = 0) => { o.scale.setScalar(k); o.position.set(x, 0, z); o.rotation.y = r; stops[i].add(o); return o; }, moves = [];
  const armTo = (J, L, x, y, z) => { const d = Math.hypot(x, z), D = Math.min(Math.hypot(d, y), L * 1.98), a = Math.atan2(y, d), c = Math.acos(D / (2 * L)); J.yaw.rotation.y = Math.atan2(-z, x); J.up.rotation.z = a + c; J.low.rotation.z = -2 * c; J.hand.rotation.z = c - a; };
  await pause(); // 2019, a village school: books and a hen
  const books = add(0, new THREE.Group(), 1, 0, 0); [['#1f77d0', 0.1], ['#f0851f', -0.12], ['#2c9c4b', 0.05], ['#f4f4f0', 0.2]].forEach(([c, r], i) => { const b = mesh(new THREE.BoxGeometry(150 - i * 10, 24, 108 - i * 6), c, 0, 12 + i * 24, 0); b.rotation.y = r; books.add(b); }); const hen = add(0, B.hen(), 480, 150, 60, 2.6); moves.push((t) => { hen.userData.body.rotation.z = -Math.max(0, Math.sin(t * 2.4)) * 0.42; });
  await pause(); // 2021, engineering: the 3-DOF arm
  const arm = add(1, B.arm(0.34), 400, 0, 0); moves.push((t) => armTo(arm.userData, 0.34, 0.3 + 0.16 * Math.cos(t), 0.2 + 0.12 * Math.sin(2 * t), 0.18 * Math.sin(t)));
  await pause(); // 2023, the robot dog leg
  const rig = add(2, new THREE.Group(), 1, 0, 0), hip = new THREE.Group(), knee = new THREE.Group(); rig.add(mesh(new THREE.BoxGeometry(190, 16, 130), '#2b2e35', 0, 8, 0), mesh(new THREE.BoxGeometry(24, 280, 24), '#8b8f96', -70, 148, -30), mesh(new THREE.BoxGeometry(130, 24, 24), '#8b8f96', -14, 280, -30)); hip.position.set(36, 268, 6); hip.add(mesh(new THREE.CylinderGeometry(26, 26, 44, 28).rotateX(HALF), '#16171a'), mesh(new THREE.BoxGeometry(26, 118, 18), '#f1f0ea', 0, -60, 0), knee); knee.position.y = -118; knee.add(mesh(new THREE.CylinderGeometry(18, 18, 36, 24).rotateX(HALF), '#16171a'), mesh(new THREE.BoxGeometry(18, 112, 14), '#f0851f', 0, -56, 0), mesh(new THREE.SphereGeometry(15, 18, 12), '#16171a', 0, -114, 0)); rig.add(hip);
  moves.push((t) => { hip.rotation.z = 0.5 + 0.32 * Math.sin(t * 2.4); knee.rotation.z = -1.0 - 0.34 * Math.sin(t * 2.4 + 1.3); });
  await pause(); // 2024, aerothon and the farm robot
  const drone = add(3, new THREE.Group(), 1, 0, 0), rotors = []; drone.add(mesh(new THREE.SphereGeometry(44, 24, 14), '#f0851f')); drone.children[0].scale.y = 0.5; [1, 3, 5, 7].forEach((q) => { const a = (q * Math.PI) / 4, x = Math.cos(a) * 104, z = Math.sin(a) * 104, b = mesh(new THREE.BoxGeometry(104, 9, 13), '#2b2e35', x / 2, 0, z / 2); b.rotation.y = -a; const r = mesh(new THREE.BoxGeometry(112, 3, 11), q % 4 === 1 ? '#d93a34' : '#1f77d0', x, 18, z); rotors.push(r); drone.add(b, mesh(new THREE.CylinderGeometry(12, 12, 24, 16), '#16171a', x, 4, z), r); });
  const farm = add(3, B.patrol(), 400, -20, 250, 0.4), sick = add(3, B.hen(), 480, 190, 250, 2.8); sick.userData.dot.visible = true; moves.push((t) => { drone.position.y = 190 + 14 * Math.sin(t * 1.4); drone.rotation.set(0.07 * Math.sin(t), t * 0.2, 0.07 * Math.cos(t * 1.2)); rotors.forEach((r, i) => { r.rotation.y = t * 26 * (i % 2 ? 1 : -1); }); farm.position.x = -20 + 26 * Math.sin(t * 0.8); });
  await pause(); // 2025, the lab: arms that build and a small team
  const two = [-1, 1].map((q) => add(4, B.arm(0.3), 380, q * 105, 0)), blocks = [60, 46, 32].map((s, i) => { const m = add(4, B.block(s / 330, i), 330, 0, 60); m.position.y = [0, 38, 66][i]; return m; }); const crew = [PATHS.burger2, PATHS.burger3, PATHS.waffle].map((c) => add(4, B.burger(c), 460, 0, 0)); moves.push((t) => { two.forEach((m, i) => armTo(m.userData, 0.3, (i ? -1 : 1) * (0.2 + 0.07 * Math.sin(t * 1.3 + i * 2)), 0.26 + 0.1 * Math.sin(t * 1.1 + i), 0.16)); blocks[2].position.y = 66 + 40 * Math.max(0, Math.sin(t * 1.1)); crew.forEach((g, i) => { const a = -t * 0.45 + i * 2.09; g.position.set(150 * Math.cos(a), 0, 290 + 80 * Math.sin(a)); g.rotation.y = Math.atan2(80 * Math.cos(a), 150 * Math.sin(a)); }); });
  await pause(); // now: the goal
  const ring = mesh(new THREE.RingGeometry(120, 136, 64).rotateX(-HALF), std(PATHS.go2)); ring.castShadow = false; ring.position.y = 0.5; w.put(ring);

  const line = new Trail(w.scene, PATHS.burger, 9, 1800, 4), ahead = new Trail(w.scene, '#8d9097', 4, 900, 3), bot = w.put(B.burger(PATHS.burger)); bot.scale.setScalar(520);
  let off = 0, amp = 0, want = 0, p = 0, t = 0, yaw = -HALF, pts = 0; const X = (s) => off + amp * Math.sin(s * 2.1 + 0.6), Z = (s) => s * GAP;
  w.onLayout = ({ wide, W, H }) => {
    w.aim.tall = wide ? 960 : (640 * H) / W; w.aim.pitch = wide ? 0.86 : 0.95; off = wide ? 150 : -20; amp = wide ? 120 : 80; w.snap();
    signs.forEach((m, i) => { const h = wide ? 300 : 200; m.scale.set(h, h * 1.4, 1); m.position.set(wide ? 400 : 110, 0.4, Z(i) - (wide ? 360 : 390)); }); stops.forEach((g, i) => { g.position.set(wide ? 520 : 200, 0, Z(i) - 20); g.scale.setScalar(wide ? 1 : 0.72); });
    line.clear(); ahead.clear(); const end = N - 1; pts = 1700; for (let i = 0; i <= pts; i += 1) { const s = -0.8 + ((end + 0.8) * i) / pts; line.add(X(s), Z(s)); } for (let i = 0; i < 890; i += 1) { const s = -0.8 + ((end + 0.8) * i) / 890; if (i % 8 < 4) ahead.add(X(s) + 24, Z(s)); } ring.position.x = X(end); ring.position.z = Z(end);
  };
  w.onUpdate = (dt) => {
    const old = p; p += (want - p) * (still ? 1 : 1 - Math.exp(-dt * 5)); t += dt; const v = p - old, x = X(p), z = Z(p), h = 0.01, f = Math.atan2(-(Z(p + h) - Z(p)), X(p + h) - X(p)), to = Math.abs(v) > 0.0004 ? f + (v < 0 ? Math.PI : 0) : yaw;
    yaw += Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw)) * Math.min(1, dt * 7); bot.position.set(x, 0, z); bot.rotation.y = yaw; line.m.count = clamp(Math.round(((p + 0.8) / (N - 0.2)) * pts), 0, pts); w.aim.z = z + (w.size.wide ? 40 : 150); w.eye.z = w.aim.z; w.follow(0, z);
    stops.forEach((g, i) => { g.visible = Math.abs(i - p) < 1.6; if (g.visible && moves[i]) moves[i](still ? 1 : t); });
  };
  const api = { world: w, progress(v) { want = v; if (still) p = v; }, dispose() { B.dispose(); w.dispose(); } }; w.layout(); w.snap(); w.start(); return api;
}
