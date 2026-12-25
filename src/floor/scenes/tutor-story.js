// How the tutor works: it shows with its own set of parts, has a face, shares work between two arms, and learned to pick things up.
import { clamp, createWorld, ease, THREE } from './world';
import { createTutor, HEIGHT, TOP, TWIN } from './tutor';
import { pins } from './pins';
import { PATHS } from '../paths';
import { createKit } from '../../robot/kit';
import { createBots } from '../bots';

const K = 600, MOODS = [['calm', 'Ready'], ['listen', 'Listening'], ['think', 'Thinking'], ['talk', 'Speaking'], ['happy', 'Happy']];
export async function createTutorStory(canvas, { still, layer }) {
  const w = createWorld(canvas, { lite: true, still, K }), kit = createKit({ lite: true }), B = createBots(kit), tutor = createTutor(B), g = w.put(new THREE.Group()), pin = pins(w, layer), v = new THREE.Vector3(); g.add(tutor.g); g.scale.setScalar(K);
  // example movements: slightly different paths from the part to the box
  const A = [0.1, TOP + HEIGHT / 2, 0.42], Z = [-0.32, TOP + HEIGHT / 2 + 0.01, 0.46], path = (u, i) => { const n = (k) => Math.sin(i * 2.4 + k) * Math.sin(Math.PI * u); return [A[0] + (Z[0] - A[0]) * u + 0.05 * n(1), A[1] + (0.24 + 0.05 * Math.sin(i * 1.7)) * Math.sin(Math.PI * u), A[2] + (Z[2] - A[2]) * u + 0.06 * n(3)]; };
  const tries = Array.from({ length: 14 }, (_, i) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 15 }, (_q, k) => new THREE.Vector3(...path(k / 14, i + 1)))), 40, 0.0035, 6), new THREE.MeshBasicMaterial({ color: i % 2 ? PATHS.go2 : PATHS.burger, transparent: true, opacity: 0.6 })); g.add(m); return m; });
  const box = B.crate(); box.scale.setScalar(0.42); box.position.set(Z[0], TOP - 0.115, Z[2]); g.add(box);
  const yours = pin(PATHS.patrol, 'Student’s set'), mine = pin(PATHS.burger3, 'Robot’s set'), mood = pin('#15171c', ''), one = pin(PATHS.burger3, 'Arm 1'), two = pin(PATHS.go2, 'Arm 2'), demo = pin(PATHS.go2, 'Example movements'); let at = 0, t = 0;
  const cam = (n) => { const { wide, W, H } = w.size, k = wide ? Math.max(1, 1.45 / (W / H)) : 0.84 / (W / H), side = wide ? 1 : 0, low = wide ? 0 : 1; return [{ pitch: 0.62, x: -0.24 * side * K, y: 0.3 * K - 0.14 * low * K, z: 0, tall: 1.62 * K * k }, { pitch: 0.12, x: -0.14 * side * K, y: 0.58 * K - 0.14 * low * K, z: -0.5 * K, tall: (wide ? 0.75 : 0.6) * K * k }, { pitch: 0.5, x: -0.24 * side * K, y: 0.36 * K - 0.16 * low * K, z: 0, tall: 1.6 * K * k }, { pitch: 0.42, x: -0.36 * side * K, y: 0.34 * K - 0.16 * low * K, z: 0.1 * K, tall: 1.36 * K * k }][n]; };
  const go = (n) => { if (n === at) return; at = n; t = 0; Object.assign(w.aim, cam(n)); }; w.onLayout = () => { Object.assign(w.aim, cam(at)); w.snap(); };
  const pt = (x, y, z) => w.toScreen(v.set(x, y, z).multiplyScalar(K)), frames = (k, ts, ps) => { let i = 0; while (i < ts.length - 2 && k > ts[i + 1]) i += 1; const e = ease((k - ts[i]) / (ts[i + 1] - ts[i])); return ps[i].map((q, j) => q + (ps[i + 1][j] - q) * e); };
  w.onUpdate = (dt) => {
    t += dt; const T = still ? 2.2 : t, [b0, b1, b2, b3] = tutor.blocks, homes = tutor.hold; homes.forEach((h) => h.to.copy(h.home)); let look = 0; tries.forEach((m) => { m.visible = false; }); box.visible = at === 3; [yours, mine, mood, one, two, demo].forEach((q) => q.at(false));
    b0.position.set(0, TOP + HEIGHT / 2, 0.16); b1.position.set(0, TOP + HEIGHT * 1.5, 0.16); b2.position.set(0.42, TOP + HEIGHT / 2, 0.42); b3.position.set(-0.45, TOP + HEIGHT / 2, 0.42); [b0, b1, b2, b3].forEach((b) => { b.visible = at !== 3; }); tutor.twins.forEach((b, i) => { b.visible = at === 0; b.position.set(...tutor.home(i)); });
    if (at === 0) { // the robot joins two parts of its own set, then the student does the same with theirs
      const c = still ? 0.45 : (t / 10) % 1, h = tutor.home(2), base = tutor.home(1), on = [base[0], base[1] + HEIGHT * TWIN, base[2]], up = [h[0], 0.36, h[2]], high = [on[0], 0.38, on[2]], p = frames(c, [0, 0.08, 0.14, 0.24, 0.3, 0.8, 0.86, 0.92, 0.97, 1], [up, h, up, high, on, on, high, up, h, up]);
      homes[0].to.set(...p); homes[0].p.lerp(homes[0].to, still ? 1 : 0.4); if (c > 0.08 && c < 0.97) tutor.twins[2].position.set(...p);
      b0.position.z = b1.position.z = 0.36; const u = ease((c - 0.46) / 0.14) * (c < 0.9 ? 1 : 1 - ease((c - 0.9) / 0.1)), A2 = [0.42, TOP + HEIGHT / 2, 0.42], Z2 = [0, TOP + HEIGHT * 2.5, 0.36]; b2.position.set(...A2.map((q, i) => q + (Z2[i] - q) * u)); b2.position.y += 0.14 * Math.sin(Math.PI * u);
      tutor.mood(c > 0.62 && c < 0.9 ? 'happy' : c < 0.4 ? 'talk' : 'calm'); look = c < 0.4 ? 0 : 0.3 * u; mine.set('Robot’s set', c < 0.4 ? 'shows how two parts fit' : 'waits'); yours.set('Student’s set', c < 0.46 ? 'watches first' : c < 0.62 ? 'tries it' : 'it fits'); const wide2 = w.size.wide; mine.at(true, ...pt(wide2 ? 0.36 : 0.2, 0.34, -0.13)); yours.at(true, ...pt(wide2 ? 0.3 : 0.2, 0.02, 0.62));
    } else if (at === 1) { const [m, name] = MOODS[still ? 4 : Math.floor(T / 2) % MOODS.length]; tutor.mood(m); mood.set(name); mood.at(true, ...pt(0, 0.855, -0.5)); }
    else if (at === 2) { // one arm brings the part, the other takes it and holds it up
      const c = still ? 0.62 : (t / 9) % 1, P = [-0.45, TOP + HEIGHT / 2, 0.42], M2 = [0, 0.5, 0.1], S2 = [0.3, 0.42, 0.36], r0 = homes[0].home.toArray(), r1 = homes[1].home.toArray(), up = [P[0], 0.4, P[2]], a = frames(c, [0, 0.1, 0.18, 0.26, 0.4, 0.5, 0.62, 1], [r0, up, P, up, M2, M2, r0, r0]), b = frames(c, [0, 0.26, 0.4, 0.5, 0.64, 0.86, 1], [r1, r1, M2, M2, S2, S2, r1]);
      [a, b].forEach((q, i) => { homes[i].p.set(q[0] + (i ? 0.02 : -0.02), q[1], q[2]); homes[i].to.copy(homes[i].p); }); const own = c < 0.18 ? P : c < 0.46 ? a : c < 0.86 ? b : P; b3.position.set(...own); b3.visible = c < 0.9 || c > 0.97; tutor.mood('calm'); look = own[0] * 2; one.set('Arm 1', c < 0.5 ? 'bring the red part' : 'done'); two.set('Arm 2', c < 0.4 ? 'waits' : c < 0.86 ? 'show it to the student' : 'done'); const p1 = pt(-0.52, w.size.wide ? 0.72 : 1.02, -0.28); one.at(true, p1[0] - (w.size.wide ? 30 : 0), p1[1]); const p2 = pt(0.52, w.size.wide ? 0.72 : 1.02, -0.28); two.at(true, p2[0] + (w.size.wide ? 60 : 0), p2[1]);
    } else { // first the examples appear, then the arm does it alone
      const c = still ? 7 : t % 11, n = c < 4.2 ? Math.floor(c / 0.3) : 14; tries.forEach((m, i) => { m.visible = i < n; m.material.opacity = c < 4.8 ? 0.6 : 0.2; }); b3.visible = true; const u = c < 4.2 ? ((c / 0.6) % 1) : clamp((c - 5.6) / 2.6, 0, 1), near = c < 4.2 ? path(u, Math.floor(c / 0.6) + 1) : path(ease(u), 0), wait = c >= 4.2 && c < 5.6; const p = wait ? A : near; b3.position.set(...p); homes[0].to.set(p[0], p[1] + (c > 8.4 ? 0.2 : 0), p[2]); homes[0].p.lerp(homes[0].to, c > 8.4 ? 0.06 : 1); tutor.mood(c > 8.4 ? 'happy' : 'calm'); look = p[0] * 2; demo.set(c < 4.8 ? 'Example movements' : 'The model moves the arm', ''); demo.at(true, ...pt(-0.1, 0.03, 0.72));
    }
    tutor.update(dt, still, clamp(look, -1, 1));
  };
  const api = { world: w, progress(p) { go(Math.round(p)); }, dispose() { layer.replaceChildren(); B.dispose(); kit.mats.textures.forEach((q) => q.dispose()); w.dispose(); } }; w.layout(); w.snap(); w.start(); return api;
}
