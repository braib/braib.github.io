// A big screen in the lab. Go2 walks along the row of films to the one that is chosen.
import { pause } from '../queue';
import { clamp, createWorld, THREE } from './world';
import { solid } from './props';
import Dog from '../../robot/models/dog';

const K = 300;
export async function createCinema(canvas, { still, box }) {
  const w = createWorld(canvas, { lite: true, still, K }); await pause();
  const dog = new Dog({ lite: true }), kennel = w.put(new THREE.Group()); kennel.add(dog.root); kennel.scale.setScalar(K); dog.settle('ready'); dog.rig.vmax = 1.7;
  const tv = w.put(new THREE.Group()), slab = solid(new THREE.BoxGeometry(1, 1, 26), '#15171c'), legs = [-1, 1].map(() => w.put(solid(new THREE.CylinderGeometry(9, 9, 1, 16), '#2b2e35'))), feet = [-1, 1].map(() => w.put(solid(new THREE.BoxGeometry(34, 12, 200), '#2b2e35'))); tv.add(slab);
  let at = 0, x = 0, z = 0, first = true, t = 0; const v = new THREE.Vector3();
  const rect = (el) => { const c = canvas.getBoundingClientRect(), r = el.getBoundingClientRect(); return { u: (r.left + r.width / 2 - c.left) / c.width, v: (r.top + r.height / 2 - c.top) / c.height, w: r.width / c.width, h: r.height / c.height }; };
  function aim() { const el = box.querySelectorAll('.reelrow button')[at], lane = box.querySelector('.lane'); if (!el || !lane) return; const p = w.pick(clamp(rect(el).u, w.size.W > 860 ? 0.1 : 0.24, w.size.W > 860 ? 0.9 : 0.76), rect(lane).v + 0.02); if (p) { x = p.x; z = p.z; } if (first) { dog.rig.teleport(x / K, z / K, 0); first = false; } }
  w.onLayout = () => {
    Object.assign(w.aim, { pitch: 0.24, y: 250, tall: 900 }); w.snap(); const s = rect(box.querySelector('.bigscreen')), per = 900 / w.size.H, W = s.w * w.size.W * per, H = s.h * w.size.H * per; // the slab stays parallel to the picture, so the page's own screen fits on it exactly
    const back = 260, k = 1 + back / (450 / Math.tan((13 * Math.PI) / 180)), up = new THREE.Vector3(0, Math.cos(0.24), -Math.sin(0.24)), into = new THREE.Vector3(0, -Math.sin(0.24), -Math.cos(0.24)); slab.scale.set((W + 34) * k, (H + 34) * k, 1); tv.rotation.x = -0.24;
    tv.position.set((s.u - 0.5) * w.size.W * per * k, 250, 0).addScaledVector(up, (0.5 - s.v) * 900 * k).addScaledVector(into, back + 14);
    const low = tv.position.y - ((H + 34) * k * 0.97) / 2; [...legs, ...feet].forEach((l) => { l.visible = w.size.W > 860; }); legs.forEach((l, i) => { const lx = tv.position.x + (i ? 1 : -1) * W * 0.36, h = Math.max(1, low + 30); l.scale.y = h; l.position.set(lx, h / 2, tv.position.z + ((H * k) / 2) * 0.24 - 20); feet[i].position.set(lx, 6, l.position.z); }); first = true; aim();
  };
  w.onUpdate = (dt) => {
    t += dt; aim(); const r = dog.rig, dx = x / K - r.p.x, dz = z / K - r.p.y, d = Math.hypot(dx, dz), go = d > 0.12;
    if (still) r.teleport(x / K, z / K, 0); else Object.assign(r.goal, { x: x / K, z: z / K, yaw: go && d > 0.3 ? Math.atan2(-dz, dx) : r.goal.yaw });
    const pose = !go && t > 1.5 ? 'rest' : 'ready'; if (dog.want !== pose) { dog.want = pose; dog.pose(pose); } if (go) t = Math.min(t, 1); dog.lookAt(go ? null : v.set(tv.position.x / K, 1.1, tv.position.z / K)); dog.update(Math.max(0.001, dt));
  };
  const api = { world: w, show(i) { at = i; t = 0; }, dispose() { dog.dispose(); w.dispose(); } }; w.layout(); w.snap(); w.start(); return api;
}
