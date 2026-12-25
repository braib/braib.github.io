// The projects as bays in the lab. The camera travels past them while the page scrolls.
import { pause } from '../queue';
import { clamp, createWorld, ease, loadRobot, THREE } from './world';
import { PATHS } from '../paths';
import { createKit } from '../../robot/kit';
import Dog from '../../robot/models/dog';
import { createBots } from '../bots';
import { ROBOTS } from './omni-robots';
import { wheels } from './omni';
import { Walker } from './gait';
import { hexapodBody } from './hexa-body';
import { doorCam, plant, reach, spring } from './props';

const S = 1560, WALL = 1420, TALL = 600, BACK = -330, HALF = Math.PI / 2;
export const BAYS = [['CoMuRoS', PATHS.go2, '#fff'], ['Hexapod', PATHS.burger, '#15171c'], ['Kaya + LeKiwi', PATHS.burger2, '#fff'], ['TutorBot', PATHS.burger3, '#fff'], ['Poultry Patrol', PATHS.patrol, '#fff'], ['First builds', '#f2c230', '#15171c']];

export async function createBays(canvas, { lite, still }) {
  const w = createWorld(canvas, { lite: true, still, K: 330 }); await pause();
  const kit = createKit({ lite: true }), B = createBots(kit), std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
  const mesh = (geo, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(geo, typeof m === 'string' ? std(m) : m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; return q; };
  const bays = BAYS.map(([, color], i) => { const g = w.put(new THREE.Group()); g.position.x = i * S; g.add(mesh(new THREE.BoxGeometry(WALL, TALL, 24), std(color, { roughness: 0.85 }), 0, TALL / 2, BACK - 12)); return g; });
  for (let i = 0; i <= BAYS.length; i += 1) w.put(mesh(new THREE.BoxGeometry(22, TALL, 640), '#f3f3ef', (i - 0.5) * S, TALL / 2, BACK + 300));
  const signs = await Promise.all(BAYS.map(([name, , ink]) => w.text(name, ink, false))); signs.forEach((m, i) => { bays[i].add(m); });
  const at = (i, o, k, x = 0, y = 0, z = 0) => { o.scale.setScalar(k); o.position.set(x, y, z); bays[i].add(o); return o; }, live = BAYS.map(() => () => {});

  await pause(); // CoMuRoS: the team on parade, Go2 carries the object
  const dog = new Dog({ lite }), kennel = new THREE.Group(); kennel.add(dog.root); at(0, kennel, 330, 190, 0, 60); dog.settle('ready'); dog.rig.vmax = 1.1;
  const cube = mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), '#f2c230'); kennel.add(cube); const team = [B.waffle(PATHS.waffle), B.burger(PATHS.burger), B.burger(PATHS.burger2), B.burger(PATHS.burger3)].map((g, i) => at(0, g, i ? 460 : 390));
  live[0] = (t, dt) => {
    const ring = (a) => [1.05 * Math.cos(a), 0.5 * Math.sin(a), Math.atan2(-0.5 * Math.cos(a), -1.05 * Math.sin(a))], a = t * 0.34, [x, z, y] = ring(a);
    if (still) dog.rig.teleport(x, z, y); else Object.assign(dog.rig.goal, { x, z, yaw: y }); dog.update(Math.max(0.001, dt)); cube.position.set(dog.root.position.x, dog.root.position.y + 0.18, dog.root.position.z); cube.rotation.y = dog.root.rotation.y;
    team.forEach((g, i) => { const [p, q, r] = ring(a - 1.35 - i * 1.02); g.position.set(190 + p * 330, 0, 60 + q * 330); g.rotation.y = r; });
  };
  await pause(); // Poultry Patrol
  const pen = at(4, B.pen(), 400, 190, 0, 60), earth = mesh(new THREE.CircleGeometry(1.06, 56).rotateX(-HALF), '#c9b08a', 0, 0.004, 0); earth.scale.z = 0.86; earth.castShadow = false; pen.add(earth);
  const hens = [[-170, -40], [60, -120], [250, -10], [120, 170]].map(([x, z], i) => { const h = at(4, B.hen(), 470, 190 + x, 0, 60 + z); h.rotation.y = i * 1.7; return h; }), farm = at(4, B.patrol(), 400); hens[2].userData.dot.visible = true; hens[2].userData.body.rotation.z = -0.22;
  live[4] = (t) => { const a = -t * 0.42; farm.position.set(190 + 310 * Math.cos(a), 0, 75 + 210 * Math.sin(a)); farm.rotation.y = Math.atan2(210 * Math.cos(a), 310 * Math.sin(a)); hens.forEach((h, i) => { if (i !== 2) h.userData.body.rotation.z = -Math.max(0, Math.sin(t * 2.6 + i * 1.9)) * 0.42; }); };
  await pause(); // TutorBot: two arms hand a block over, a face watches
  const bench = at(3, B.bench(), 470, 190, 0, 60), arms = [-0.52, 0.52].map((x) => { const m = B.arm(0.34); m.position.set(x, 0.1, -0.24); bench.add(m); return m; }), block = mesh(new THREE.BoxGeometry(0.1, 0.07, 0.1), '#f2b01e'); bench.add(block);
  const face = new THREE.Group(); face.add(mesh(new THREE.BoxGeometry(0.44, 0.27, 0.03), '#1b1d22')); face.position.set(0, 0.52, -0.42); bench.add(face, mesh(new THREE.BoxGeometry(0.03, 0.4, 0.03), '#1b1d22', 0, 0.26, -0.44));
  const eyes = [-0.09, 0.09].map((x) => { const e = new THREE.Mesh(new THREE.CircleGeometry(0.045, 24), new THREE.MeshBasicMaterial({ color: '#8fe3ff' })); e.position.set(x, 0.01, 0.017); face.add(e); return e; });
  const rest = [0.12, 0.3, 0.2], meet = 0.0, frames = (k, ts, ps) => { let i = 0; while (i < ts.length - 2 && k > ts[i + 1]) i += 1; const e = ease((k - ts[i]) / (ts[i + 1] - ts[i])); return ps[i].map((v, j) => v + (ps[i + 1][j] - v) * e); };
  live[3] = (t) => {
    const T = 9, n = Math.floor(t / T), k = (t % T) / T, flip = n % 2 ? -1 : 1, pick = [-0.56, 0.17, 0.3], mid = [meet, 0.42, 0.22], put = [0.56, 0.17, 0.3], up = ([x, y, z]) => [x, y + 0.2, z];
    const r0 = [-0.52 + rest[0], 0.1 + rest[1], -0.24 + rest[2]], r1 = [0.52 - rest[0], 0.1 + rest[1], -0.24 + rest[2]], a = frames(k, [0, 0.12, 0.2, 0.3, 0.42, 0.5, 0.62, 1], [r0, up(pick), pick, up(pick), mid, mid, r0, r0]), b = frames(k, [0, 0.28, 0.42, 0.5, 0.66, 0.74, 0.84, 1], [r1, r1, mid, mid, up(put), put, up(put), r1]);
    const own = k < 0.2 ? pick : k < 0.46 ? a : k < 0.74 ? b : put; block.position.set(own[0] * flip, own[1] - 0.035, own[2]); [a, b].forEach((h, i) => { const s = (i ? 1 : -1) * flip, m = arms[s < 0 ? 0 : 1], off = i ? 0.012 : -0.012; reach(m, 0.34, (h[0] + off) * flip - m.position.x, h[1] + 0.12 - 0.19, h[2] + 0.24); });
    const look = clamp(own[0] * flip, -0.5, 0.5) * 0.09, wink = Math.sin(t * 1.3) > 0.985 ? 0.1 : 1; eyes.forEach((e, i) => { e.position.x = (i ? 0.09 : -0.09) + look; e.scale.y = wink; });
  };
  await pause(); // First builds: spring, 3-DOF arm, pump and plant, door camera
  const shelf = at(5, new THREE.Group(), 1, 150, 0, 40); shelf.add(mesh(new THREE.BoxGeometry(1120, 26, 330), '#d9c3a1', 0, 150, 0)); [[-520, 130], [520, 130], [-520, -130], [520, -130]].forEach(([x, z]) => shelf.add(mesh(new THREE.BoxGeometry(24, 140, 24), '#8b8f96', x, 70, z)));
  const small = B.arm(0.3); small.scale.setScalar(300); small.position.set(-120, 163, -20); shelf.add(small); const [coil, pot, cam] = [[spring(), -400], [plant(), 190], [doorCam(), 450]].map(([q, x]) => { q.g.position.set(x, 163, 0); shelf.add(q.g); return q; });
  live[5] = (t) => { [coil, pot, cam].forEach((q) => q.move(t)); reach(small, 0.3, 0.3 + 0.13 * Math.cos(t), 0.2 + 0.12 * Math.sin(2 * t), 0.12 + 0.12 * Math.sin(t)); };

  let p = 0, want = 0, t = 0, over = 120; const extra = [];
  w.onLayout = ({ wide, W: pw, H }) => {
    over = wide ? 0 : 190; shelf.scale.setScalar(wide ? 1 : 0.64); w.aim.tall = wide ? 860 : (760 * H) / pw; w.aim.pitch = wide ? 0.27 : 0.32; w.aim.y = wide ? 235 : 60; w.aim.z = 0; w.snap();
    signs.forEach((m) => { const h = Math.min(wide ? 330 : 250, (wide ? 1240 : 660) / m.ratio); m.scale.set(h, h, 1); m.position.set(wide ? -WALL / 2 + 70 + (h * m.ratio) / 2 : over, wide ? TALL - 26 - h / 2 : TALL - 60 - h / 2, BACK + 1); });
  };
  w.onUpdate = (dt) => {
    p += (want - p) * (still ? 1 : 1 - Math.exp(-dt * 7)); t += dt; const i = Math.floor(p), x = (i + ease((p - i - 0.2) / 0.6)) * S; w.aim.x = x + over; w.eye.x = w.aim.x; w.follow(x, 0);
    bays.forEach((g, n) => { g.visible = Math.abs(x - n * S) < S * 1.12; if (g.visible) live[n](still ? 2.2 : t, dt); });
  };
  // the robots with large models arrive when they are ready
  const later = async () => {
    const [hex, kaya, lekiwi] = await Promise.all([hexapodBody(), loadRobot('kaya', { '0.46,0.73,0,1': '#eef0ea' }), loadRobot('lekiwi', { '1,0.1,0.1,1': '#d8372f', '0.1,0.4,1,1': '#2272cf' })]); if (w.gone) return;
    const walk = new Walker(), KH = 760; hex.g.scale.setScalar(KH); bays[1].add(hex.g); let a = 0;
    live[1] = (time, dt) => { a += dt * 0.42; const x = 0.42 * Math.sin(a), y = 0.13 * Math.sin(2 * a), dx = x - walk.x, dy = y - walk.y, d = Math.hypot(dx, dy); if (d > 0.09) a -= dt * 0.42; walk.update(dt, dx * 2.4, dy * 2.4, Math.sin(a * 0.5) * 0.3); hex.set(walk.angles()); hex.g.position.set(90 + (walk.x + walk.sway[0]) * KH, 280 + (walk.y + walk.sway[1]) * KH, BACK + walk.h * KH); hex.g.rotation.z = walk.yaw; };
    const duo = [[kaya, ROBOTS.kaya, -40], [lekiwi, ROBOTS.lekiwi, 420]].map(([m, r, x]) => { const g = new THREE.Group(), z = new THREE.Group(); z.rotation.x = -HALF; z.add(m.root); z.scale.setScalar(700); g.add(z); bays[2].add(g); return { m, r, g, x, roll: [0, 0, 0], trail: w.trail('#15171c', 5, 520, 3 + extra.push(g), bays[2]) }; });
    live[2] = (time, dt) => { const R = 0.17, o = 0.7, q = time * o, yaw = time * 0.8, vx = -R * o * Math.sin(q), vy = R * o * Math.cos(q), c = Math.cos(yaw), s = Math.sin(yaw); duo.forEach((b) => { b.g.position.set(b.x + R * Math.cos(q) * 700, 0, 90 - R * Math.sin(q) * 700); b.g.rotation.y = yaw; wheels(b.r, c * vx + s * vy, -s * vx + c * vy, 0.8).forEach((v, i) => { b.roll[i] += v * dt; b.m.joints[b.r.joints[i]].set(b.roll[i]); }); b.trail.step(b.g.position.x, b.g.position.z, 3); }); };
  };
  later().catch((e) => console.warn(e)); // eslint-disable-line no-console
  const api = { world: w, progress(v) { want = v; if (still) p = v; }, dispose() { w.gone = true; dog.dispose(); B.dispose(); kit.mats.textures.forEach((q) => q.dispose()); w.dispose(); } };
  w.layout(); w.snap(); w.start(); return api;
}
