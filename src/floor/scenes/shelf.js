// Every project on its own lift. Choosing a tool raises the ones that use it.
import { pause } from '../queue';
import { createWorld, loadRobot, THREE } from './world';
import { doorCam, plant, reach, solid, spring } from './props';
import { PATHS } from '../paths';
import { createKit } from '../../robot/kit';
import { createBots } from '../bots';
import { hexapodBody } from './hexa-body';
import { Walker } from './gait';

export async function createShelf(canvas, { still, box }, slugs) {
  const w = createWorld(canvas, { lite: true, still, K: 330 }); await pause();
  const B = createBots(createKit({ lite: true })), pale = new THREE.Color('#f4f4f0'), colors = [PATHS.go2, PATHS.burger, PATHS.burger2, PATHS.burger3, PATHS.patrol, PATHS.waffle, '#f2c230', '#2c9c4b', '#1f77d0'];
  const lifts = slugs.map((slug, i) => { const g = w.put(new THREE.Group()), m = solid(new THREE.CylinderGeometry(104, 104, 260, 48), new THREE.MeshStandardMaterial({ color: '#f4f4f0', roughness: 0.6 })), top = new THREE.Group(); m.position.y = -130; top.add(m); g.add(top); return { slug, g, top, m, color: new THREE.Color(colors[i]), h: 12, on: false, thing: new THREE.Group(), move: null }; }); lifts.forEach((l) => l.top.add(l.thing));
  const put = (slug, o, k, move, y = 0) => { const l = lifts.find((q) => q.slug === slug); if (!l) return; o.scale.multiplyScalar(k); o.position.y = y; l.thing.add(o); l.move = move; };
  await pause();
  const team = new THREE.Group(); [[-0.09, -0.07, PATHS.burger], [0.1, -0.06, PATHS.burger2], [0, 0.1, PATHS.burger3]].forEach(([x, z, c]) => { const b = B.burger(c); b.position.set(x, 0, z); b.scale.setScalar(0.9); team.add(b); }); put('comuros', team, 520, (t) => { team.rotation.y = t * 0.6; });
  const arm = B.arm(0.3); put('tutorbot', arm, 330, (t) => reach(arm, 0.3, 0.24 + 0.1 * Math.cos(t), 0.22 + 0.12 * Math.sin(t * 1.4), 0.16 * Math.sin(t)));
  const small = B.arm(0.24); put('3dof-robotic-arm', small, 380, (t) => reach(small, 0.24, 0.2 + 0.12 * Math.cos(t * 1.2), 0.2, 0.16 * Math.sin(t * 1.2)));
  await pause();
  const farm = B.patrol(); put('poultry-patrol-robot', farm, 430, (t) => { farm.rotation.y = -t * 0.5; });
  [['helical-spring', spring(), 0.92], ['farm-water-pump', plant(), 0.86], ['home-security-system', doorCam(), 1]].forEach(([slug, p, k]) => put(slug, p.g, k, p.move));
  let t = 0;
  w.onLayout = ({ wide, W, H }) => {
    Object.assign(w.aim, { pitch: 0.62, tall: wide ? 1010 : (820 * H) / W, y: 60, x: 0, z: 0 }); w.snap();
    const at = wide ? [[0.44, 0.35], [0.6, 0.35], [0.755, 0.35], [0.91, 0.35], [0.42, 0.61], [0.585, 0.61], [0.745, 0.61], [0.905, 0.61], [0.66, 0.87]] : [0.3, 0.57, 0.84].flatMap((v) => [0.18, 0.5, 0.82].map((u) => [u, v]));
    lifts.forEach((l, i) => { const p = w.pick(...at[i]); l.g.position.set(p.x, 0, p.z); l.g.scale.setScalar(wide ? 1 : 0.98); });
  };
  const v = new THREE.Vector3();
  w.onUpdate = (dt) => {
    t += dt; const k = still ? 1 : 1 - Math.exp(-dt * 5), names = box.querySelectorAll('.tags > *');
    lifts.forEach((l, i) => {
      l.h += ((l.on ? 118 : 12) - l.h) * k; l.top.position.y = l.h; l.m.material.color.lerp(l.on ? l.color : pale, k); const s = 0.8 + 0.2 * ((l.h - 12) / 106); l.thing.scale.setScalar(s); if (l.move && (l.on || !l.once) && !(still && l.once)) { l.move(still ? 1 : t, dt); l.once = true; }
      const e = names[i]; if (e) { const [x, y] = w.toScreen(v.set(l.g.position.x, l.h - 70, l.g.position.z + 104)), m = e.offsetWidth / 2 + 6; e.style.transform = `translate(${Math.min(w.size.W - m, Math.max(m, x)).toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, 0)`; }
    });
  };
  (async () => {
    const [hex, kiwi] = await Promise.all([hexapodBody(), loadRobot('lekiwi', { '1,0.1,0.1,1': '#d8372f', '0.1,0.4,1,1': '#2272cf' })]); if (w.gone) return; const walk = new Walker(), a = new THREE.Group(), b = new THREE.Group(); [a, b].forEach((g) => { g.rotation.x = -Math.PI / 2; }); a.add(hex.g); b.add(kiwi.root);
    for (let i = 0; i < 160; i += 1) walk.update(1 / 60, 0, 0, 0); hex.set(walk.angles()); hex.g.position.z = walk.h; put('hexapod', a, 420, (time, dt) => { walk.update(dt, 0, 0, 0.35); hex.set(walk.angles()); hex.g.position.set(walk.x, walk.y, walk.h); hex.g.rotation.z = walk.yaw; }); put('omni-wheel-controller', b, 520, (time) => { b.rotation.z = time * 0.5; }); lifts.forEach((l) => { l.once = false; });
  })().catch((e) => console.warn(e)); // eslint-disable-line no-console
  const api = { world: w, light(list) { lifts.forEach((l) => { l.on = list.includes(l.slug); }); }, dispose() { w.gone = true; B.dispose(); w.dispose(); } }; w.layout(); w.snap(); w.start(); return api;
}
