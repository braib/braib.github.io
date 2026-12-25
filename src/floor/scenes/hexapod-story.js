// How the hexapod works, in five looks at the same robot.
import { createWorld, ease, THREE } from './world';
import { PATHS } from '../paths';
import { CLIMB, GAITS, LEGS, Walker } from './gait';
import { hexapodBody } from './hexa-body';

const K = 640, HALF = Math.PI / 2, COL = [PATHS.go2, PATHS.burger, PATHS.burger2, PATHS.waffle, PATHS.patrol, PATHS.burger3];
const PARTS = [['coxa', '#d7372f', 'Hip', 'swings the leg, 44 mm'], ['femur', '#2c9c4b', 'Thigh', 'lifts it, 80 mm'], ['tibia', '#1f77d0', 'Shin', 'reaches out, 127 mm']];
export async function createHexapodStory(canvas, { lite, still, layer }) {
  const w = createWorld(canvas, { lite, still, K }), hex = await hexapodBody(), walk = new Walker(), rig = w.put(new THREE.Group()), body = new THREE.Group(); rig.add(body); body.rotation.x = -HALF; body.add(hex.g); body.scale.setScalar(K);
  const tags = PARTS.map(([, c, name, text]) => { const e = document.createElement('p'); e.className = 'pin'; e.style.setProperty('--c', c); e.innerHTML = `<b>${name}</b>${text}`; layer.appendChild(e); return e; });
  const rings = PARTS.map(([n, c]) => { const j = hex.bot.joints[`rm_${n}_joint`].g, m = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.0028, 10, 40), new THREE.MeshBasicMaterial({ color: c })); if (n !== 'coxa') m.rotation.x = HALF; j.add(m); return m; });
  // the area the feet on the ground hold up
  const base = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#1f77d0', transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide })); base.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6 * 3), 3)); base.geometry.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]); base.frustumCulled = false; w.put(base);
  const dots = COL.map((c) => { const m = w.flat(new THREE.CircleGeometry(15, 32), c, 0.9); m.visible = false; return m; }), prints = COL.map((c, i) => w.trail(c, 5, 60, 2 + i)); walk.onStep = (l) => { if (at < 1 || at > 3) return; const i = walk.legs.indexOf(l); prints[i].add(l.foot[0] * K, -l.foot[1] * K); };
  const roof = w.put(new THREE.Mesh(new THREE.BoxGeometry(1100, 18, 620), new THREE.MeshStandardMaterial({ color: '#c9ccd0', roughness: 0.6 }))); roof.castShadow = true;
  const arrow = (color, len, r) => { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color }), s = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 14), m), h = new THREE.Mesh(new THREE.ConeGeometry(r * 2.8, r * 6, 20), m); s.position.y = len / 2; h.position.y = len + r * 3; g.add(s, h); g.visible = false; w.put(g); return g; }, pulls = COL.map(() => arrow('#1f77d0', 100, 6)), load = arrow('#c42f29', 88, 9); load.rotation.z = Math.PI;
  const forces = [['25 N per cup', '#1f77d0'], ['22 N, the whole robot', '#c42f29']].map(([t, c]) => { const e = document.createElement('p'); e.className = 'pin'; e.style.setProperty('--c', c); e.innerHTML = `<b>${t}</b>`; layer.appendChild(e); return e; });
  let at = 0, at0 = 0, way = 1, want = 0, p = 0, t = 0, lift = 0, up = 0; const v = new THREE.Vector3(), Y = 330;
  const pin = (e, on, x, y) => { e.style.opacity = on ? 1 : 0; if (on) { const m = e.offsetWidth; e.style.transform = `translate(${Math.min(w.size.W - m - 10, Math.max(10, x)).toFixed(1)}px, ${y.toFixed(1)}px)`; } };
  function view() {
    const { wide, W, H } = w.size, k = wide ? 1 : Math.max(1, 0.72 / (W / H)), side = wide ? 1 : 0, low = wide ? 0 : 1; // the text covers the left on a desk and the bottom on a phone
    const v5 = [{ pitch: 0.62, x: (0.2 - 0.1 * side) * K, y: (0.055 - 0.09 * low) * K, z: 0, tall: (wide ? 0.44 : 0.52) * K * k }, { pitch: 1.12, x: -0.17 * K * side, y: 0, z: 0.14 * K * low, tall: 0.92 * K * k }, { pitch: 1.12, x: -0.17 * K * side, y: 0, z: 0.14 * K * low, tall: 0.92 * K * k }, { pitch: 1.12, x: -0.17 * K * side, y: 0, z: 0.14 * K * low, tall: 0.92 * K * k }, { pitch: 0.04, x: -0.17 * K * side, y: Y - 60 - 80 * low, z: 0, tall: 0.92 * K * k }];
    Object.assign(w.aim, v5[at]); w.aim.x += at0;
  }
  w.onLayout = () => { view(); w.snap(); };
  function step(n) { if (n === at) return; at = n; prints.forEach((q) => q.clear()); const g = [GAITS.tripod, GAITS.tripod, GAITS.ripple, GAITS.wave, CLIMB][n]; if (walk.gait !== g) walk.next = g; else walk.next = null; view(); }
  w.onUpdate = (dt) => {
    t += dt; p = want; step(Math.round(p)); const roofed = at === 4; up += ((roofed ? 1 : 0) - up) * (still ? 1 : 1 - Math.exp(-dt * 3.2)); lift += ((at === 0 ? 1 : 0) - lift) * Math.min(1, dt * 4);
    const go = at === 0 ? 0 : 0.055; if (!walk.set) { walk.reset(0, 0, HALF); walk.set = true; walk.h = 0.075; walk.reach = 0.15; walk.reset(0, 0, HALF); }
    walk.update(dt, still ? 0 : go * way * (at === 4 ? 0.7 : 1), 0, still ? 0 : (HALF - walk.yaw) * 1.5); if (walk.x > 0.55) way = -1; else if (walk.x < -0.55) way = 1;
    const q = walk.angles(), a = t * 1.5; if (lift > 0.01) { const m = q[4], c = [0.32 * Math.sin(a), 0.75 + 0.3 * Math.sin(a * 1.4), 1.3 + 0.35 * Math.sin(a * 0.9 + 1)]; m.forEach((o, i) => { m[i] = o + (c[i] - o) * ease(lift); }); } hex.set(q);
    // on the floor, or turned over under the ceiling
    const flip = ease(up) * Math.PI; rig.rotation.x = flip; rig.position.set((walk.x + walk.sway[0]) * K, walk.h * K * Math.cos(flip) + ease(up) * Y, 0); hex.g.rotation.z = walk.yaw; const cx = rig.position.x; w.eye.x += cx - at0; w.aim.x += cx - at0; at0 = cx; // the camera walks along
    roof.position.set(cx, Y + 9 + (1 - ease(up)) * 700, 0); roof.visible = up > 0.02; const flat = up < 0.02, on = walk.legs.map((l) => l.used && l.down);
    dots.forEach((m, i) => { m.visible = flat && at > 0 && on[i]; m.position.x = walk.legs[i].foot[0] * K; m.position.z = -walk.legs[i].foot[1] * K; }); prints.forEach((n) => { n.m.visible = flat; });
    const hull = [3, 0, 1, 2, 5, 4].filter((i) => on[i]).map((i) => walk.legs[i].foot).sort((m, n) => Math.atan2(m[1] - walk.y, m[0] - walk.x) - Math.atan2(n[1] - walk.y, n[0] - walk.x)), pos = base.geometry.attributes.position; base.visible = flat && at > 0 && hull.length > 2; for (let i = 0; i < 6 && hull.length; i += 1) { const f = hull[Math.min(i, hull.length - 1)]; pos.setXYZ(i, f[0] * K, 0.7, -f[1] * K); } pos.needsUpdate = true;
    const show = up > 0.9; pulls.forEach((g, i) => { g.visible = show && on[i]; const l = walk.legs[i]; g.position.set(l.foot[0] * K, Y - 118, l.foot[1] * K); }); load.visible = show; load.position.set(cx, Y - walk.h * K - 34, 40);
    rings.forEach((m) => { m.visible = at === 0; }); PARTS.forEach(([n], i) => { hex.bot.joints[`rm_${n}_joint`].g.getWorldPosition(v); const [x, y] = w.toScreen(v); pin(tags[i], at === 0 && Math.abs(want) < 0.45, x + (w.size.wide ? [-70, -50, 50][i] : [-70, -60, 10][i]), y + [70, -130, -90][i]); });
    const f = pulls.find((g) => g.visible); if (f) { const [x, y] = w.toScreen(v.set(cx + 150, Y - 40, 0)); pin(forces[0], show, x + 70, y); } else pin(forces[0], false); const [lx, ly] = w.toScreen(v.set(cx + 20, Y - walk.h * K - 150, 40)); pin(forces[1], show, lx + 24, ly - 30);
  };
  const api = { world: w, progress(n) { want = n; }, dispose() { layer.replaceChildren(); w.dispose(); } }; w.layout(); w.snap(); w.start(); return api;
}
