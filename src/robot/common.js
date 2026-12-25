// What every robot shares: the part registry, the inspection view, and the boot plumbing.
// Interface used by the engine: boot(t, dt), idle(), lookAt(point), pose(name), inspect(id), demo(name), update(dt).
import * as THREE from 'three';
import { Damp, clamp } from './kit';
import { Leds } from './powertrain';

export function createRegistry() {
  const systems = {};
  return {
    systems,
    reg(id, g, dir) {
      (systems[id] = systems[id] || []).push({ g, home: g.position.clone(), dir: new THREE.Vector3(...dir) });
      return g;
    },
  };
}

/** Charge gauge on the supply: bars light one after another once the contactor has closed. */
export function createGauge(parent, n, at) {
  const leds = new Leds();
  for (let i = 0; i < n; i++) { const [x, y, z, w, h, d = 0.0012] = at(i); leds.add(x, y, z, 'green', w, d, h); }
  leds.build(parent);
  leds.mesh.userData.system = 'battery';
  return { set(t) { for (let i = 0; i < n; i++) leds.set(i, clamp((t - 0.62 - i * 0.11) / 0.06, 0, 1)); } };
}

/** Status lamps on the joints: amber while the brake is off and the joint searches, green once it is locked. */
export class JointLamps {
  constructor(order) { this.order = order; this.sets = []; }
  add(parent, list) {
    const leds = new Leds();
    list.forEach((l) => leds.add(...l.slice(1, 4), 'green', l[4] || 0.004, l[5] || l[4] || 0.004, l[6] || l[4] || 0.004));
    leds.build(parent);
    leds.mesh.userData.system = 'actuators';
    this.sets.push({ leds, ids: list.map((l) => l[0]) });
  }
  /** phase(i) = 0 off, 0..1 homing, 1 locked */
  set(phase) {
    this.sets.forEach(({ leds, ids }) => ids.forEach((id, k) => { const p = phase(id); leds.set(k, p > 0 ? 1 : 0, p >= 1 ? 'green' : 'amber'); }));
  }
}

export const JOINTS_AT = 9, JOINTS_LEN = 1.35;
/** Homing progress of joint i of n at boot time t: 0 before its turn, 1 when locked. */
export const homing = (t, i, n) => clamp((t - JOINTS_AT - (i / n) * (JOINTS_LEN - 0.34)) / 0.34, 0, 1);

export class BaseRobot {
  constructor({ kit, root, systems, train, wires, gauge, lamps, joints }) {
    Object.assign(this, { kit, root, systems, train, wires, gauge, lamps, joints });
    this.explode = new Damp(0, 9);
    this.focus = null;
    this.reach = {};
    this.t = 99;
    this.look = null;
    this.sets = {};
    for (const id of Object.keys(systems)) this.reach[id] = new Damp(1, 9);
    // each system gets its own materials, so an inspected part can stand out from the rest
    root.traverse((o) => {
      if (!o.isMesh || !o.material.isMeshStandardMaterial) return;
      const id = o.userData.system || 'frame', key = o.material.uuid, set = (this.sets[id] = this.sets[id] || new Map());
      if (o.material.userData.u) { set.set(key, o.material); o.material.userData.base = o.material.color.clone(); return; }
      if (!set.has(key)) {
        const m = o.material.clone();
        m.userData.base = m.color.clone();
        set.set(key, m);
      }
      o.material = set.get(key);
    });
    this.dim = Object.fromEntries(Object.keys(this.sets).map((k) => [k, new Damp(0, 12)]));
    this.setElectric(99);
  }

  setElectric(t) {
    this.t = t;
    this.train.set(t, this.wires);
    if (this.gauge) this.gauge.set(t);
    if (this.lamps) this.lamps.set((i) => homing(t, i, this.joints.length));
  }

  /** id: one system pulled out and lit; 'all': every system apart; null: assembled. */
  inspect(id) {
    this.focus = id;
    this.explode.t = id === 'all' ? 1 : id ? 0.55 : 0;
    for (const [k, d] of Object.entries(this.reach)) d.t = !id || id === 'all' ? 1 : k === id ? 1.5 : id === 'covers' ? 0.2 : k === 'covers' ? 1.7 : 0.25;
    for (const [k, d] of Object.entries(this.dim)) d.t = id && id !== 'all' && k !== id ? 1 : 0;
  }
  /** Light one system without moving anything. */
  highlight(id) { for (const [k, d] of Object.entries(this.dim)) d.t = id && k !== id ? 0.85 : 0; }

  updateView(dt, instant) {
    const go = (d) => (instant ? (d.set(d.t), d.x) : d.step(dt));
    const e = go(this.explode);
    for (const [id, list] of Object.entries(this.systems)) {
      const r = go(this.reach[id]);
      for (const s of list) s.g.position.copy(s.home).addScaledVector(s.dir, e * r);
    }
    for (const [id, d] of Object.entries(this.dim)) {
      const v = go(d);
      if (Math.abs(v - (d.last ?? -1)) < 0.004) continue;
      d.last = v;
      this.sets[id].forEach((m) => { m.color.copy(m.userData.base).multiplyScalar(1 - 0.8 * v); m.envMapIntensity = 1 - 0.75 * v; });
    }
    return e;
  }

  /** World position of a system, for labels and for the camera. */
  where(id, out = new THREE.Vector3()) {
    const list = this.systems[id];
    if (!list) return null;
    const box = (this._b = this._b || new THREE.Box3()), g = list[list.length > 2 ? 1 : 0].g;
    box.setFromObject(g);
    return box.getCenter(out);
  }

  lookAt(p) { this.look = p; }

  disposeBase() {
    this.train.dispose();
    this.root.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach((m) => m.dispose()); } });
    this.kit.mats.textures.forEach((t) => t.dispose());
  }
}
