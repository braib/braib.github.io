// Small robots and props for the lab floor. Metres, +x forward, +y up, like the rest of src/robot.
import * as THREE from 'three';
import { HALF, M, Part } from '../robot/kit';

export function createBots(kit) {
  const { box, cyl, lathe, tube } = kit;
  const std = (color, roughness = 0.55, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
  const mats = {
    black: std(0x24262b, 0.5), deck: std(0x33363d, 0.45), tyre: std(0x17181a, 0.95), metal: std(0xb9bdc2, 0.32, 1), pale: std(0xe9e9e6, 0.5), board: std(0x1d5c46, 0.6), hub: std(0x4c3fd6, 0.35, 0.3), red: std(0xd4281e, 0.42), glow: std(0x9fe8ff, 0.2, 0, { emissive: 0x3fb6e0, emissiveIntensity: 1.2 }),
    card: std(0xc89158, 0.9), tape: std(0xe5c795, 0.6), ball: std(0x1c4fd0, 0.22), feather: std(0xf6f4ee, 0.95), comb: std(0xd3202a, 0.6), beak: std(0xeba21c, 0.5), wood: std(0xd9c3a1, 0.75), paint: std(0x2f6fdb, 0.6),
    b0: std(0xf2b01e, 0.6), b1: std(0xf4f4f0, 0.6), b2: std(0x3c9d55, 0.6),
  };
  const make = (f) => { const p = new Part('x'), g = new THREE.Group(); f(p, g); g.add(p.build(mats)); g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };
  const wheel = (p, x, z, r, w, hub) => { p.add('tyre', cyl(r, w, 26), M(x, r, z, HALF, 0, 0)); p.add(hub, cyl(r * 0.62, w + 0.006, 20), M(x, r, z, HALF, 0, 0)); };
  const lidar = (p, x, y) => { p.add('black', cyl(0.033, 0.02, 26), M(x, y, 0)); p.add('black', cyl(0.027, 0.022, 26), M(x, y + 0.021, 0)); p.add('glow', cyl(0.0275, 0.004, 26), M(x, y + 0.02, 0)); };
  const posts = (p, xs, zs, y0, y1) => xs.forEach((x) => zs.forEach((z) => p.add('metal', cyl(0.0035, y1 - y0, 8), M(x, (y0 + y1) / 2, z))));

  /** Three decks, two wheels and a lidar on top. */
  const burger = (colour) => make((p) => {
    mats[`c${colour}`] = mats[`c${colour}`] || std(colour, 0.45);
    [0.036, 0.082, 0.128].forEach((y) => p.add('deck', box(0.14, 0.007, 0.13, 0.02), M(0, y, 0)));
    posts(p, [-0.055, 0.055], [-0.05, 0.05], 0.036, 0.165);
    p.add(`c${colour}`, box(0.14, 0.009, 0.13, 0.02), M(0, 0.167, 0));
    p.add('black', box(0.1, 0.03, 0.05, 0.004), M(0, 0.055, 0)); p.add('board', box(0.09, 0.01, 0.08, 0.002), M(0, 0.095, 0)); p.add('metal', box(0.03, 0.012, 0.03, 0.002), M(0.02, 0.104, 0.01));
    for (const s of [-1, 1]) wheel(p, 0.02, s * 0.078, 0.034, 0.02, 'metal');
    lidar(p, 0, 0.181);
  });
  const waffle = (colour) => {
    let grip; const g = make((p, root) => {
      mats.cw = mats.cw || std(colour, 0.45);
      [0.04, 0.09].forEach((y) => p.add('deck', box(0.26, 0.008, 0.24, 0.02), M(-0.03, y, 0)));
      posts(p, [-0.13, 0.08], [-0.1, 0.1], 0.04, 0.13); p.add('cw', box(0.26, 0.01, 0.24, 0.02), M(-0.03, 0.132, 0));
      p.add('black', box(0.14, 0.034, 0.08, 0.005), M(-0.04, 0.062, 0)); p.add('board', box(0.1, 0.012, 0.09, 0.002), M(-0.05, 0.102, 0));
      for (const s of [-1, 1]) { wheel(p, 0.05, s * 0.138, 0.036, 0.022, 'metal'); wheel(p, -0.11, s * 0.138, 0.036, 0.022, 'metal'); }
      lidar(p, -0.1, 0.147); p.add('black', box(0.02, 0.026, 0.05, 0.004), M(0.1, 0.112, 0)); p.add('glow', cyl(0.006, 0.006, 12), M(0.112, 0.112, 0, 0, 0, HALF));
      // four-joint arm
      const a = new THREE.Group(), q = new Part('x'); a.position.set(0.03, 0.137, 0); root.add(a); grip = a;
      q.add('black', cyl(0.026, 0.035, 20), M(0, 0.018, 0)); q.add('black', box(0.03, 0.11, 0.03, 0.006), M(0.012, 0.085, 0, 0, 0, -0.22)); q.add('red', cyl(0.016, 0.04, 16), M(0.026, 0.14, 0, HALF, 0, 0));
      q.add('black', box(0.12, 0.028, 0.028, 0.006), M(0.084, 0.117, 0, 0, 0, -0.36)); q.add('red', cyl(0.015, 0.038, 16), M(0.14, 0.094, 0, HALF, 0, 0));
      for (const s of [-1, 1]) q.add('metal', box(0.07, 0.012, 0.01, 0.003), M(0.19, 0.082, s * 0.055)); q.add('black', box(0.03, 0.026, 0.13, 0.004), M(0.155, 0.084, 0));
      a.add(q.build(mats));
    });
    g.userData.arm = grip; return g;
  };
  /** The farm robot as built: a black box, big tyres, violet hubs, camera at the front, sprayer on top. */
  const patrol = () => make((p) => {
    p.add('black', box(0.34, 0.15, 0.2, 0.008), M(0, 0.17, 0)); p.add('deck', box(0.38, 0.008, 0.215, 0.004), M(-0.005, 0.249, 0)); p.add('metal', box(0.345, 0.035, 0.205, 0.004), M(0, 0.09, 0));
    for (const x of [-0.125, 0.125]) for (const s of [-1, 1]) {
      p.add('tyre', lathe([[0.03, -0.028], [0.058, -0.028], [0.066, -0.018], [0.066, 0.018], [0.058, 0.028], [0.03, 0.028]], 26), M(x, 0.066, s * 0.145, HALF, 0, 0));
      for (let i = 0; i < 14; i += 1) { const a = (i / 14) * Math.PI * 2; p.add('tyre', box(0.012, 0.01, 0.05, 0.002), M(x + Math.cos(a) * 0.066, 0.066 + Math.sin(a) * 0.066, s * 0.145, 0, 0, a + HALF)); }
      p.add('hub', cyl(0.036, 0.05, 18), M(x, 0.066, s * 0.145, HALF, 0, 0)); p.add('metal', cyl(0.009, 0.06, 10), M(x, 0.066, s * 0.145, HALF, 0, 0));
    }
    p.add('pale', box(0.1, 0.002, 0.07, 0.001), M(-0.06, 0.254, 0.03)); p.add('black', box(0.03, 0.06, 0.03, 0.004), M(0.165, 0.28, 0)); p.add('black', cyl(0.024, 0.05, 18), M(0.19, 0.315, 0, 0, 0, HALF)); p.add('glow', cyl(0.014, 0.003, 16), M(0.216, 0.315, 0, 0, 0, HALF));
    p.add('paint', cyl(0.02, 0.07, 16), M(0.09, 0.288, -0.05)); p.add('metal', tube([[0.09, 0.32, -0.05], [0.13, 0.34, -0.05], [0.18, 0.27, -0.05]], 0.004), M());
  });
  /** The same farm robot in pieces, so that wheels turn and it can be taken apart. Every piece keeps its place in `at`. */
  const patrolKit = () => {
    const g = new THREE.Group(), parts = {}, put = (id, at, f) => { const m = make(f); m.position.set(...at); m.at = m.position.clone(); parts[id] = m; g.add(m); };
    put('tray', [0, 0.09, 0], (p) => { p.add('metal', box(0.345, 0.035, 0.205, 0.004), M()); });
    put('board', [0, 0.125, 0], (p) => { p.add('board', box(0.12, 0.012, 0.08, 0.003), M(0.03, 0, 0)); p.add('metal', box(0.026, 0.012, 0.03, 0.002), M(0.06, 0.012, 0.012)); p.add('metal', box(0.02, 0.014, 0.02, 0.002), M(0, 0.012, -0.02)); p.add('red', box(0.05, 0.026, 0.05, 0.003), M(-0.09, 0.008, 0.03)); p.add('red', box(0.05, 0.026, 0.05, 0.003), M(-0.09, 0.008, -0.04)); });
    put('shell', [0, 0.17, 0], (p) => { p.add('black', box(0.34, 0.15, 0.2, 0.008), M()); });
    put('lid', [0, 0.249, 0], (p) => { p.add('deck', box(0.38, 0.008, 0.215, 0.004), M(-0.005, 0, 0)); p.add('pale', box(0.1, 0.002, 0.07, 0.001), M(-0.06, 0.005, 0.03)); });
    put('cam', [0.165, 0.28, 0], (p) => { p.add('black', box(0.03, 0.06, 0.03, 0.004), M()); p.add('black', cyl(0.024, 0.05, 18), M(0.025, 0.035, 0, 0, 0, HALF)); p.add('glow', cyl(0.014, 0.003, 16), M(0.051, 0.035, 0, 0, 0, HALF)); });
    put('spray', [0.09, 0.288, -0.05], (p) => { p.add('paint', cyl(0.02, 0.07, 16), M()); p.add('metal', tube([[0, 0.032, 0], [0.04, 0.052, 0], [0.09, -0.018, 0]], 0.004), M()); });
    [[0.125, 1], [-0.125, 1], [0.125, -1], [-0.125, -1]].forEach(([x, s], i) => {
      put(`motor${i}`, [x, 0.066, s * 0.085], (p) => { p.add('metal', cyl(0.017, 0.06, 16), M(0, 0, 0, HALF, 0, 0)); });
      put(`wheel${i}`, [x, 0.066, s * 0.145], (p) => { p.add('tyre', lathe([[0.03, -0.028], [0.058, -0.028], [0.066, -0.018], [0.066, 0.018], [0.058, 0.028], [0.03, 0.028]], 26), M(0, 0, 0, HALF, 0, 0)); for (let k = 0; k < 14; k += 1) { const a = (k / 14) * Math.PI * 2; p.add('tyre', box(0.012, 0.01, 0.05, 0.002), M(Math.cos(a) * 0.066, Math.sin(a) * 0.066, 0, 0, 0, a + HALF)); } p.add('hub', cyl(0.036, 0.05, 6), M(0, 0, 0, HALF, 0, 0)); p.add('metal', cyl(0.009, 0.06, 10), M(0, 0, 0, HALF, 0, 0)); });
    });
    g.userData = { parts, roll(l, r) { [r, r, l, l].forEach((v, i) => { parts[`wheel${i}`].rotation.z -= v; }); } }; return g;
  };
  const hen = () => {
    const g = new THREE.Group(), body = make((p) => {
      const s = new THREE.SphereGeometry(1, 20, 14);
      p.add('feather', s, M(0, 0.105, 0, 0, 0, 0.12, 0.092, 0.066, 0.064)); p.add('feather', s, M(0.058, 0.142, 0, 0, 0, 0.9, 0.05, 0.035, 0.036)); p.add('feather', s, M(0.088, 0.187, 0, 0, 0, 0, 0.029, 0.029, 0.026));
      p.add('feather', new THREE.ConeGeometry(0.042, 0.1, 12), M(-0.092, 0.142, 0, 0, 0, 0.75, 1, 1, 0.6)); for (const k of [-1, 1]) p.add('feather', s, M(-0.012, 0.112, k * 0.055, 0, 0, 0.2, 0.062, 0.038, 0.018));
      for (let i = 0; i < 3; i += 1) p.add('comb', s, M(0.076 + i * 0.013, 0.219 - Math.abs(i - 1) * 0.005, 0, 0, 0, 0, 0.009, 0.013, 0.005)); p.add('comb', s, M(0.112, 0.168, 0, 0, 0, 0, 0.007, 0.013, 0.006));
      p.add('beak', new THREE.ConeGeometry(0.009, 0.026, 8), M(0.125, 0.185, 0, 0, 0, -HALF)); for (const k of [-1, 1]) { p.add('black', s, M(0.105, 0.194, k * 0.021, 0, 0, 0, 0.004, 0.004, 0.003)); p.add('beak', cyl(0.004, 0.06, 6), M(0, 0.03, k * 0.024)); p.add('beak', box(0.034, 0.004, 0.022, 0.001), M(0.008, 0.003, k * 0.024)); }
    });
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 10), mats.paint); dot.position.set(-0.015, 0.15, 0); dot.scale.set(1.2, 0.8, 1.1); dot.visible = false; g.add(body, dot); g.userData = { body, dot }; return g;
  };
  /** One arm in the style of the SO-101: red printed links with black servos. Returns joints to pose. */
  const arm = (l) => {
    const g = new THREE.Group(), yaw = new THREE.Group(), up = new THREE.Group(), low = new THREE.Group(), hand = new THREE.Group();
    g.add(make((p) => { p.add('red', box(0.17, 0.03, 0.17, 0.008), M(0, 0.015, 0)); p.add('black', cyl(0.055, 0.05, 24), M(0, 0.055, 0)); }), yaw); yaw.position.y = 0.09; yaw.add(up); up.add(low); low.position.x = l; low.add(hand); hand.position.x = l;
    yaw.add(make((p) => { p.add('red', box(0.066, 0.05, 0.062, 0.008), M(0, 0, 0)); }));
    const link = (r) => make((p) => { for (const s of [-1, 1]) p.add('red', box(l - 0.02, r, 0.02, 0.006), M(l / 2, 0, s * 0.034)); p.add('black', box(0.09, 0.05, 0.05, 0.006), M(l * 0.76, 0, 0)); p.add('black', cyl(r * 0.62, 0.1, 20), M(0, 0, 0, HALF, 0, 0)); p.add('metal', cyl(r * 0.26, 0.106, 12), M(0, 0, 0, HALF, 0, 0)); });
    up.add(link(0.078)); low.add(link(0.064));
    hand.add(make((p) => { p.add('black', cyl(0.022, 0.06, 18), M(0, 0, 0, HALF, 0, 0)); p.add('red', box(0.05, 0.045, 0.05, 0.006), M(0, -0.035, 0)); for (const s of [-1, 1]) p.add('red', box(0.014, 0.09, 0.03, 0.004), M(s * 0.03, -0.095, 0, 0, 0, s * 0.12)); }));
    g.userData = { yaw, up, low, hand }; return g;
  };
  const crate = () => make((p) => { p.add('card', box(0.38, 0.3, 0.38, 0.004), M(0, 0.15, 0)); p.add('tape', box(0.075, 0.302, 0.383, 0.002), M(0, 0.15, 0)); p.add('black', box(0.1, 0.05, 0.002, 0.0005), M(-0.12, 0.08, 0.191)); });
  const block = (s, i) => make((p) => p.add(`b${i}`, box(s, s * 0.62, s, 0.012), M(0, s * 0.31, 0)));
  const ball = () => make((p) => p.add('ball', new THREE.SphereGeometry(0.105, 36, 24), M()));
  const bench = () => make((p) => { p.add('wood', box(1.6, 0.05, 1.36, 0.012), M(0, 0.075, 0)); p.add('metal', box(1.54, 0.05, 1.3, 0.004), M(0, 0.025, 0)); });
  /** Low pen: earth, posts and two rails, open towards the visitor. */
  const pen = () => make((p) => {
    const R = 1.06, n = 15; for (let i = 0; i < n; i += 1) { const a = Math.PI * (0.97 + (i / (n - 1)) * 1.06); p.add('wood', box(0.035, 0.2, 0.035, 0.005), M(Math.cos(a) * R, 0.1, Math.sin(a) * R * 0.86, 0, -a, 0)); }
    for (const y of [0.09, 0.165]) p.add('wood', tube(Array.from({ length: 24 }, (_, i) => { const a = Math.PI * (0.97 + (i / 23) * 1.06); return [Math.cos(a) * R, y, Math.sin(a) * R * 0.86]; }), 0.011, 60), M());
  });
  return { mats, burger, waffle, patrol, patrolKit, hen, arm, crate, block, ball, bench, pen, dispose: () => Object.values(mats).forEach((m) => m.dispose()) };
}
