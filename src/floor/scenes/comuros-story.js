// How CoMuRoS works, then every real trial as one small robot run. The lanes are a picture of the counts, not recorded paths.
import { clamp, createWorld, ease, THREE, turn } from './world';
import { solid } from './props';
import { pins } from './pins';
import { PATHS } from '../paths';
import { createKit } from '../../robot/kit';
import Dog from '../../robot/models/dog';
import { createBots } from '../bots';

const K = 300, HALF = Math.PI / 2, GAP = 1700;
const RUNS = [{ n: 10, ok: 9, drop: true, color: PATHS.go2, thing: '#2f9e44' }, { n: 8, ok: 8, drop: false, color: PATHS.burger2, thing: '#1c4fd0', round: true }, { n: 5, ok: 5, drop: true, color: PATHS.waffle, thing: '#1c4fd0', round: true }];
export async function createComurosStory(canvas, { lite, still, layer }) {
  const w = createWorld(canvas, { lite: true, still, K }), kit = createKit({ lite: true }), B = createBots(kit), pin = pins(w, layer), v = new THREE.Vector3();
  /* ---------- the manager and its three robots ---------- */
  const desk = w.put(new THREE.Group()); desk.add(solid(new THREE.BoxGeometry(150, 14, 90), '#2b2e35', 0, 7, 0), solid(new THREE.CylinderGeometry(9, 9, 90, 16), '#2b2e35', 0, 55, 0), solid(new THREE.BoxGeometry(210, 126, 14), '#15171c', 0, 160, 0));
  const lamps = [PATHS.go2, PATHS.waffle, PATHS.burger].map((c, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(130, 16, 2), new THREE.MeshBasicMaterial({ color: c })); m.position.set(0, 194 - i * 34, 8.5); desk.add(m); return m; });
  const dog = new Dog({ lite: true }), kennel = w.put(new THREE.Group()); kennel.add(dog.root); kennel.scale.setScalar(K); dog.settle('ready'); dog.rig.vmax = 0.8;
  const team = [{ name: 'Go2', c: PATHS.go2, up: 190 }, { name: 'Waffle', c: PATHS.waffle, g: w.put(B.waffle(PATHS.waffle)), up: 150 }, { name: 'Burger', c: PATHS.burger, g: w.put(B.burger(PATHS.burger)), up: 130 }]; team[1].g.scale.setScalar(K * 1.2); team[2].g.scale.setScalar(K * 1.5);
  team.forEach((r, i) => { Object.assign(r, { home: [0, 0], x: 0, z: 0, a: 0, line: w.trail(r.c, 4, 260, 2 + i), pin: pin(r.c, r.name), card: w.put(solid(new THREE.BoxGeometry(46, 10, 32), new THREE.MeshStandardMaterial({ color: r.c, roughness: 0.5 }))) }); }); const boss = pin('#15171c', 'Task Manager'), news = w.put(solid(new THREE.SphereGeometry(17, 24, 16), '#d5302a')), scan = w.flat(new THREE.RingGeometry(0.93, 1, 64), '#d5302a', 0.8, 0.8);
  /* ---------- the trials ---------- */
  const signs = await Promise.all(RUNS.map((r) => w.text(`${r.ok} of ${r.n}`, '#0b0c0f'))); if (w.gone) return null;
  const sets = RUNS.map((r, k) => { const sign = w.put(new THREE.Group()); signs[k].rotation.x = -HALF; sign.add(signs[k]); return { ...r, sign, lanes: Array.from({ length: r.n }, (_, i) => { const g = w.put(B.burger(r.color)), cube = w.put(solid(r.round ? new THREE.SphereGeometry(0.5, 24, 16) : new THREE.BoxGeometry(1, 1, 1), r.thing)); return { g, cube, i, good: i < r.ok, trail: w.trail(i < r.ok ? r.color : '#d5302a', 5, 420, 2 + (i % 3)), late: (i * 0.37) % 0.9, end: w.flat(new THREE.CircleGeometry(1, 32), i < r.ok ? r.color : '#b9bbbf', 0.2) }; }) }; });
  let at = 0, t = 0, center = [0, 0];
  const zOf = (n) => (n < 2 ? 0 : (n - 1) * GAP), view = (n) => { const { wide, W, H } = w.size; Object.assign(w.aim, { pitch: n < 2 ? 0.66 : 0.92, x: 0, y: 0, z: zOf(n), tall: wide ? Math.max(900, (1420 * H) / W) : ((n < 2 ? 900 : 760) * H) / W }); };
  w.onLayout = ({ wide }) => {
    const sm = wide ? 1 : 0.85; view(0); w.snap(); const p = w.pick(wide ? 0.66 : 0.5, wide ? 0.4 : 0.3); desk.position.copy(p); desk.scale.setScalar(sm); center = [p.x, p.z + 40];
    (wide ? [[0.5, 0.64], [0.71, 0.84], [0.89, 0.62]] : [[0.24, 0.52], [0.56, 0.6], [0.86, 0.48]]).forEach((q, i) => { const r = team[i], e = w.pick(...q); r.home = [e.x, e.z]; r.x = e.x; r.z = e.z; r.a = 0; r.line.clear(); const d = Math.hypot(e.x - center[0], e.z - center[1]); for (let s = 0; s < d; s += 4.5) if (s % 32 < 18) r.line.add(center[0] + ((e.x - center[0]) * s) / d, center[1] + ((e.z - center[1]) * s) / d); });
    dog.rig.teleport(team[0].x / K, team[0].z / K, 0);
    sets.forEach((s, k) => {
      view(k + 2); w.snap(); const a = w.pick(wide ? 0.42 : 0.1, wide ? 0.32 : 0.24), b = w.pick(wide ? 0.94 : 0.9, wide ? 0.92 : 0.62), z1 = w.pick(0.5, wide ? 0.92 : 0.62).z, row = (z1 - a.z) / (s.n - 1), size = Math.min(wide ? 430 : 300, row * 6), h = wide ? 190 : 120, top = w.pick(wide ? 0.42 : 0.1, wide ? 0.13 : 0.14);
      s.sign.scale.set(h, 1, h * 1.3); s.sign.position.set(a.x + (signs[k].ratio * h) / 2, 1, top.z);
      s.lanes.forEach((l) => { l.x0 = a.x; l.x1 = b.x; l.z = a.z + l.i * row; l.size = size; l.g.scale.setScalar(size); l.c = size * 0.1; l.cube.scale.setScalar(l.c); l.end.scale.setScalar(Math.min(size * 0.1, row * 0.4)); l.g.position.set(a.x, 0, l.z); l.cube.position.set(a.x, size * 0.2 + (size * 0.06), l.z); l.end.position.set(b.x, 0.2, l.z); l.trail.m.scale.set(1, 1, 1); l.trail.clear(); l.g.rotation.y = 0; });
    });
    view(at); w.snap(); t = still ? 60 : 0;
  };
  const show = (n) => { if (n === at) return; at = n; t = still ? 60 : 0; view(n); if (n > 1) sets[n - 2].lanes.forEach((l) => l.trail.clear()); };
  const hop = (o, a, b, u, y0, y1) => { o.position.set(a[0] + (b[0] - a[0]) * u, y0 + (y1 - y0) * u + 60 * Math.sin(Math.PI * u), a[1] + (b[1] - a[1]) * u); };
  function plan(dt) {
    const T = 9, c = still ? 3 : t % T, event = at === 1, start = event ? 3.4 : 0; // step two begins with the news that travels to the manager
    team.forEach((r, i) => {
      const u = clamp((c - start - 0.5 - i * 0.25) / 1.3, 0, 1); r.card.visible = u > 0 && u < 1; hop(r.card, center, [r.x, r.z], ease(u), 130, 90);
      const go = c > start + 2.2 + i * 0.25, sway = [90, 105, 80][i], lap = c - start - 2.2 - i * 0.25, want = go && !still ? r.home[0] + sway * Math.sin(lap * 1.15) : r.x, dx = want - r.x; r.x += clamp(dx, -170 * dt, 170 * dt); if (Math.abs(dx) > 0.4) r.a += clamp(turn((dx > 0 ? 0 : Math.PI) - r.a), -5 * dt, 5 * dt);
      if (r.g) { r.g.position.set(r.x, 0, r.z); r.g.rotation.y = r.a; } const [x, y] = w.toScreen(v.set(r.x, r.up, r.z)); r.pin.at(at < 2, x, y - 12); lamps[i].scale.x = u >= 1 || c < start ? 1 : 0.35;
    });
    Object.assign(dog.rig.goal, { x: team[0].x / K, z: team[0].z / K, yaw: 0 }); dog.update(Math.max(0.001, dt));
    const s = team[0], e = clamp((c - 0.3) / 1.1, 0, 1), n = clamp((c - 1.5) / 1.4, 0, 1); scan.visible = event && e > 0 && e < 1; scan.scale.setScalar(50 + 130 * e); scan.position.set(s.x, 0.8, s.z); news.visible = event && (still || (n > 0 && n < 1)); hop(news, [s.x, s.z], center, still ? 0.5 : ease(n), 90, 130);
    s.pin.set('Go2', event && c > 0.3 && c < 3.2 ? 'The object fell off!' : ''); boss.set('Task Manager', event && c > 2.8 && c < 5.4 ? 'New plan' : ''); const [x, y] = w.toScreen(v.set(desk.position.x, 262 * desk.scale.x, desk.position.z)); boss.at(at < 2, x, y - 6); return true;
  }
  function trials(s) {
    let busy = false; s.lanes.forEach((l) => {
      const run = 1.5, stop = s.drop ? 1.3 : 0, q = t - 0.7 - l.late, mid = 0.48, u = q < run ? mid * ease(q / run) : q < run + stop || (!l.good) ? mid : mid + (1 - mid) * ease((q - run - stop) / run), x = l.x0 + (l.x1 - l.x0) * u; if (q < run * 2 + stop + 0.4) busy = true;
      l.g.position.set(x, 0, l.z); if (still && !l.trail.i) for (let d = l.x0; d < x; d += 4) l.trail.add(d, l.z); if (q > 0 && !still) l.trail.step(x, l.z, 4); const top = l.size * 0.2 + l.c / 2, f = s.drop ? clamp((q - run * 0.95) / 0.35, 0, 1) : 0, b = s.drop && l.good ? clamp((q - run - 0.85) / 0.45, 0, 1) : 0, off = l.size * 0.17, down = f * (1 - b);
      l.cube.position.set(x + off * down, top + (l.c / 2 - top) * (down === 1 ? 1 : down * down) + (b > 0 && b < 1 ? l.size * 0.08 * Math.sin(Math.PI * b) : 0), l.z);
    }); return busy;
  }
  w.onUpdate = (dt) => {
    t += dt; w.follow(0, w.eye.z); const near = w.eye.z < GAP * 0.7; kennel.visible = desk.visible = near; team.forEach((r) => { if (r.g) r.g.visible = near; r.line.m.visible = near; });
    sets.forEach((s, k) => { const on = Math.abs(w.eye.z - zOf(k + 2)) < GAP * 0.72; if (s.on === on) return; s.on = on; s.sign.visible = on; s.lanes.forEach((l) => { [l.g, l.cube, l.end, l.trail.m].forEach((o) => { o.visible = on; }); }); });
    if (at < 2) return plan(still ? 0 : dt); team.forEach((r) => { r.pin.at(false); r.card.visible = false; }); boss.at(false); news.visible = scan.visible = false; return trials(sets[at - 2]);
  };
  const api = { world: w, progress(p) { show(Math.round(p)); }, dispose() { w.gone = true; layer.replaceChildren(); dog.dispose(); B.dispose(); kit.mats.textures.forEach((q) => q.dispose()); w.dispose(); } };
  w.layout(); w.snap(); w.start(); return api;
}
