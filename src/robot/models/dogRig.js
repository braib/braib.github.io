// Whole-body motion for the quadruped: analytic IK, trot scheduler, poses, and a push-recovery
// controller. No clips: every joint angle is solved from foot positions, so planted feet stay put.
import * as THREE from 'three';
import { Damp, clamp, lerp } from '../kit';

const smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const G = 9.81;

/** Kinematic constants, shared by the model and the solver. */
export const DIM = {
  hipX: 0.2, hipZ: 0.058, abd: 0.098, thigh: 0.215, shank: 0.215, foot: 0.021,
  stand: 0.315, lie: 0.121,
  limits: { abd: [-0.8, 0.8], hip: [-1.75, 1.1], knee: [0.55, 2.68] },
};
export const LEGS = [
  { id: 'FL', sx: 1, sz: -1 }, { id: 'FR', sx: 1, sz: 1 }, { id: 'RL', sx: -1, sz: -1 }, { id: 'RR', sx: -1, sz: 1 },
];

/** Leg IK in the body frame. p = foot centre. Returns joint angles inside the joint limits. */
export function legIK(sx, sz, px, py, pz, out) {
  const x = px - sx * DIM.hipX, y = py, z = pz - sz * DIM.hipZ;
  const L0 = DIM.abd, L1 = DIM.thigh, L2 = DIM.shank, lim = DIM.limits;
  const r2 = y * y + z * z;
  const down = Math.sqrt(Math.max(r2 - L0 * L0, 1e-6));
  let abd = wrap(Math.atan2(z, y) - Math.atan2(sz * L0, -down));
  abd = clamp(abd, lim.abd[0], lim.abd[1]);
  const dMax = Math.sqrt(L1 * L1 + L2 * L2 + 2 * L1 * L2 * Math.cos(lim.knee[0]));
  const dMin = Math.sqrt(L1 * L1 + L2 * L2 + 2 * L1 * L2 * Math.cos(lim.knee[1]));
  const D0 = Math.hypot(x, down);
  const D = clamp(D0, dMin, dMax);
  const knee = Math.acos(clamp((D * D - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1));
  const alpha = Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1));
  out.abd = abd;
  out.hip = clamp(Math.atan2(x, down) - alpha, lim.hip[0], lim.hip[1]);
  out.knee = knee;
  out.over = D0 - D;
  return out;
}

export const POSES = {
  //        height  pitch  roll  rear-foot x  spread   head tilt/pan
  stand: { h: DIM.stand, pitch: 0, roll: 0, rx: 0, spread: 0, tilt: 0, pan: 0 },
  lie: { fold: true, h: DIM.lie, pitch: 0, roll: 0, rx: 0, spread: 0.012, tilt: 0, pan: 0 },
  sit: { h: 0.225, pitch: 0.4, roll: 0, rx: 0.075, spread: 0.008, tilt: -0.06, pan: 0 },
  tall: { h: 0.345, pitch: 0.05, roll: 0, rx: 0, spread: 0, tilt: 0.08, pan: 0 },
  bow: { h: 0.262, pitch: -0.24, roll: 0, rx: -0.01, spread: 0.01, tilt: 0.3, pan: 0 },
  sniff: { h: 0.272, pitch: -0.2, roll: 0, rx: 0, spread: 0.01, tilt: -0.4, pan: 0.12 },
  curious: { h: 0.315, pitch: 0.03, roll: 0.09, rx: 0, spread: 0.004, tilt: 0.05, pan: 0.2 },
  low: { h: 0.24, pitch: 0, roll: 0, rx: 0, spread: 0.02, tilt: 0.05, pan: 0 },
};

export class Rig {
  constructor(model, ground = () => 0) {
    this.m = model;
    this.ground = ground;
    this.p = new THREE.Vector2(0, 0); // base x,z
    this.v = new THREE.Vector2(0, 0);
    this.yaw = 0;
    this.w = 0;
    this.goal = { x: 0, z: 0, yaw: 0 };
    this.vmax = 1.35;
    this.phase = 0;
    this.stepping = false;
    this.gaitAmt = new Damp(0, 9);
    this.pose = POSES.stand;
    this.h = new Damp(DIM.stand, 9);
    this.pitch = new Damp(0, 9);
    this.roll = new Damp(0, 9);
    this.lean = [new Damp(0, 3.2), new Damp(0, 3.2)];
    this.kick = [new Damp(0, 11), new Damp(0, 11), new Damp(0, 11)]; // pitch, roll, height
    this.head = { pan: new Damp(0, 9), tilt: new Damp(0, 9) };
    this.lens = new Damp(1, 10);
    this.look = null; // {pan, tilt} from the cursor
    this.explode = new Damp(0, 14);
    this.idleT = 0;
    this.time = 0;
    this.joint = LEGS.map(() => ({ abd: 0, hip: 0, knee: 0 })); // additive offsets for the self-check
    this.push = null;
    this.state = 'idle';
    this.feet = LEGS.map((l) => ({ ...l, pos: new THREE.Vector3(), from: new THREE.Vector3(), to: new THREE.Vector3(), swing: -1, contact: true, q: { abd: 0, hip: 0, knee: 0 } }));
    this._m = new THREE.Matrix4();
    this._v = new THREE.Vector3();
    this._w = new THREE.Vector3();
    this._e = new THREE.Euler(0, 0, 0, 'YZX');
    this.snapFeet();
  }

  /** Where foot i belongs for a given base pose. */
  nominal(f, bx, bz, yaw, out) {
    const P = this.pose;
    const lx = f.sx * DIM.hipX + (f.sx < 0 ? P.rx : 0) - 0.006;
    const lz = f.sz * (DIM.hipZ + DIM.abd + P.spread);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    out.set(bx + lx * c + lz * s, 0, bz - lx * s + lz * c);
    this.settleOn(out);
    return out;
  }

  /** Put a foot on the ground, keeping the pad away from block edges. */
  settleOn(v) {
    if (this.ground.snap) this.ground.snap(v);
    v.y = this.ground(v.x, v.z) + DIM.foot;
  }

  snapFeet() {
    this.stepping = false;
    this.phase = 0;
    for (const f of this.feet) {
      this.nominal(f, this.p.x, this.p.y, this.yaw, f.pos);
      f.swing = -1;
      f.contact = true;
    }
  }

  /** Jump to a place without walking (used off-screen, and for static poses). */
  teleport(x, z, yaw) {
    this.p.set(x, z);
    this.v.set(0, 0);
    this.yaw = yaw;
    this.w = 0;
    Object.assign(this.goal, { x, z, yaw });
    this.push = null;
    this.snapFeet();
  }

  settle() {
    // finish all springs instantly: used for static poses
    const P = this.pose;
    this.snapFeet();
    this.updateTerrain();
    this.h.set(P.h + this.gy);
    this.pitch.set(P.pitch + this.gp);
    this.roll.set(P.roll + this.gr);
    this.lean.forEach((l) => l.set(0));
    this.kick.forEach((l) => l.set(0));
    this.head.pan.set(this.head.pan.t);
    this.head.tilt.set(this.head.tilt.t);
    this.explode.set(this.explode.t);
    this.gaitAmt.set(0);
    this.apply();
  }

  /** Average ground height, pitch and roll under the feet. */
  updateTerrain() {
    let f = 0, r = 0, L = 0, R = 0;
    for (const k of this.feet) {
      const y = (k.swing >= 0 ? k.to.y : k.pos.y) - DIM.foot;
      if (k.sx > 0) f += y / 2; else r += y / 2;
      if (k.sz < 0) L += y / 2; else R += y / 2;
    }
    this.gy = (f + r) / 2;
    this.gp = Math.atan2(f - r, 2 * DIM.hipX) * 0.85;
    this.gr = Math.atan2(R - L, 2 * (DIM.hipZ + DIM.abd)) * 0.5;
  }

  /** A light tap: the body gives and settles. Direction in world x,z. */
  nudge(dx, dz) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    const f = dx * c - dz * s, l = dx * s + dz * c;
    this.kick[0].v += -f * 1.6;
    this.kick[1].v += -l * 1.6;
    this.kick[2].v -= 0.22;
  }

  /** Playable push: velocity change in m/s, applied at the body. */
  shove(vx, vz) {
    if (this.push && this.push.mode === 'down') return;
    if (!this.push) this.push = { home: { x: this.p.x, z: this.p.y, yaw: this.yaw }, steps: 0, mode: 'recover', t: 0, calm: 0 };
    const P = this.push;
    this.v.x += vx;
    this.v.y += vz;
    P.mode = 'recover';
    P.calm = 0;
    P.steps = 0;
    P.t = 0;
    P.dv = this.v.length();
    this.nudge(vx * 0.8, vz * 0.8);
  }

  update(dt) {
    dt = Math.min(dt, 0.04);
    this.time += dt;
    const n = Math.max(1, Math.ceil(dt / 0.0125));
    for (let i = 0; i < n; i++) this.tick(dt / n);
    this.apply();
  }

  tick(dt) {
    const g = this.goal;
    const P = this.pose;
    const lying = !!P.fold;
    // ---------------- base command ----------------
    if (this.push && this.push.mode !== 'home') this.tickPush(dt);
    else {
      if (this.push) {
        Object.assign(g, this.push.home);
        if (Math.hypot(g.x - this.p.x, g.z - this.p.y) < 0.02) this.push = null;
      }
      const dx = g.x - this.p.x, dz = g.z - this.p.y, d = Math.hypot(dx, dz);
      const vmax = this.push ? 0.45 : this.vmax;
      // braking-curve speed limit: arrives without overshoot
      let sp = d < 0.004 ? 0 : Math.min(vmax, Math.sqrt(2 * 2.2 * d) * 0.8, d * 6);
      if (lying) sp = 0;
      const k = d > 1e-5 ? sp / d : 0;
      const ax = dx * k - this.v.x, az = dz * k - this.v.y, a = Math.hypot(ax, az), lim = 5 * dt;
      const s = a > lim ? lim / a : 1;
      this.v.x += ax * s;
      this.v.y += az * s;
    }
    let dyaw = wrap(g.yaw - this.yaw);
    if (lying || (this.push && this.push.mode !== 'home')) dyaw = 0;
    const wt = clamp(dyaw * 4.5, -2.1, 2.1);
    this.w += clamp(wt - this.w, -14 * dt, 14 * dt);
    this.p.x += this.v.x * dt;
    this.p.y += this.v.y * dt;
    this.yaw += this.w * dt;

    this.tickGait(dt, lying);

    // ---------------- body pose ----------------
    this.updateTerrain();
    const moving = this.stepping ? 1 : 0;
    this.gaitAmt.t = moving;
    const ga = this.gaitAmt.step(dt);
    const down = this.push && this.push.mode === 'down';
    this.h.t = (down ? DIM.lie : P.h - ga * 0.012) + this.gy;
    this.pitch.t = (down ? 0 : P.pitch) + this.gp;
    this.roll.t = (down ? 0 : P.roll) + this.gr;
    this.h.step(dt, down ? 13 : lying ? 7 : this.riseW || 9);
    this.pitch.step(dt);
    this.roll.step(dt);
    this.kick.forEach((k) => k.step(dt));

    // idle: unhurried weight shifts between legs
    this.idleT -= dt;
    if (this.idleT < 0) {
      this.idleT = 3.2 + Math.random() * 3.6;
      const still = moving || lying || this.quiet;
      this.lean[0].t = still ? 0 : (Math.random() - 0.5) * 0.024;
      this.lean[1].t = still ? 0 : (Math.random() < 0.5 ? -1 : 1) * (0.006 + Math.random() * 0.011);
    }
    if (moving) this.lean.forEach((l) => (l.t = 0));
    this.lean.forEach((l) => l.step(dt));

    const lk = this.look;
    this.head.pan.t = clamp((lk ? lk.pan : 0) + P.pan, -1.05, 1.05);
    this.head.tilt.t = clamp((lk ? lk.tilt : 0) + P.tilt - (this.pitch.x - this.gp) * 0.75, -0.6, 0.6);
    if (this.headOverride) {
      this.head.pan.t = this.headOverride.pan;
      this.head.tilt.t = this.headOverride.tilt;
    }
    this.head.pan.step(dt);
    this.head.tilt.step(dt);
    this.lens.step(dt);
    this.explode.step(dt);
    this.state = this.push ? (down ? 'down' : this.push.mode === 'home' ? 'walking' : 'recovering')
      : this.stepping ? 'walking' : lying ? 'resting' : P === POSES.sit ? 'sitting' : 'idle';
  }

  tickGait(dt, lying) {
    const sp = this.v.length();
    const recover = this.push && this.push.mode === 'recover';
    const T = recover ? 0.34 : lerp(0.5, 0.32, clamp((sp + Math.abs(this.w) * 0.16) / 1.3, 0, 1));
    const swingF = 0.44; // share of the cycle in the air; both pairs overlap on the ground
    const tSw = T * swingF, tSt = T - tSw;
    let need = !lying && (sp > 0.035 || Math.abs(this.w) > 0.06);
    if (!need && !lying && !(this.push && this.push.mode === 'down')) {
      for (const f of this.feet) {
        this.nominal(f, this.p.x, this.p.y, this.yaw, this._v);
        if (Math.hypot(this._v.x - f.pos.x, this._v.z - f.pos.z) > 0.02) need = true;
      }
    }
    if (this.push && this.push.mode === 'down') need = false;
    if (this.paw) need = false;
    if (!this.stepping) {
      if (!need) return;
      this.stepping = true;
      this.lastPair = 1 - (this.lastPair || 0);
      this.phase = this.lastPair ? 0.5 : 0; // alternate which diagonal leads
      this.started = false;
    }
    const prev = this.phase;
    this.phase += dt / T;
    const crossed = Math.floor(this.phase * 2) !== Math.floor(prev * 2) || !this.started;
    this.started = true;
    if (crossed && !need && this.feet.every((f) => f.swing < 0)) {
      this.stepping = false;
      return;
    }
    this.phase %= 1;
    for (const f of this.feet) {
      const off = f.sx * f.sz > 0 ? 0 : 0.5; // diagonal pairs
      const ph = (this.phase + off) % 1;
      if (ph < swingF) {
        if (f.swing < 0) {
          f.from.copy(f.pos);
          f.contact = false;
          if (this.push) this.push.steps += 0.5;
        }
        const u = (f.swing = ph / swingF);
        if (u < 0.75 || !f.aimed) {
          // aim for where the hip will be in the middle of the next stance
          const tr = (1 - u) * tSw + tSt * 0.5;
          let vx = this.v.x, vz = this.v.y, k = 1;
          if (recover) k = 1.28; // step past the body to brake it (capture point)
          this.nominal(f, this.p.x + vx * tr * k, this.p.y + vz * tr * k, this.yaw + this.w * tr, f.to);
          f.aimed = true;
        }
        const e = smooth(clamp((u - 0.06) / 0.88, 0, 1));
        const rise = Math.max(0, f.to.y - f.from.y), top = Math.max(f.from.y, f.to.y);
        const clear = 0.034 + Math.min(sp, 1.3) * 0.022 + rise * 0.3 + (this.rough || 0);
        f.pos.x = lerp(f.from.x, f.to.x, e);
        f.pos.z = lerp(f.from.z, f.to.z, e);
        const arc = Math.sin(Math.PI * Math.pow(u, 0.85));
        const baseY = lerp(f.from.y, f.to.y, smooth(clamp(u * 1.25, 0, 1)));
        f.pos.y = Math.max(baseY + clear * arc, lerp(f.from.y, top, clamp(u * 4, 0, 1)) * (u < 0.8 ? 1 : 0));
      } else if (f.swing >= 0) {
        f.pos.copy(f.to);
        f.swing = -1;
        f.aimed = false;
        f.contact = true;
        if (this.onStep) this.onStep(f);
      }
    }
  }

  /** Linear inverted pendulum about the feet that are on the ground. */
  tickPush(dt) {
    const P = this.push;
    P.t += dt;
    if (P.mode === 'recover') {
      let cx = 0, cz = 0, n = 0;
      for (const f of this.feet) if (f.contact) { cx += f.pos.x; cz += f.pos.z; n++; }
      if (n) { cx /= n; cz /= n; }
      const w2 = G / 0.3;
      const w = Math.sqrt(w2);
      // capture point: where the body would come to rest. Ankle-free robot: the pressure centre can
      // only move a little inside the support, the rest must come from stepping.
      const ex = this.p.x + this.v.x / w - cx, ez = this.p.y + this.v.y / w - cz;
      const reach = n === 4 ? 0.13 : 0.05;
      const e = Math.hypot(ex, ez), c = e > 1e-6 ? Math.min(e * 1.9, reach) / e : 0;
      this.v.x += (w2 * (this.p.x - cx - ex * c) - this.v.x * 3.2) * dt;
      this.v.y += (w2 * (this.p.y - cz - ez * c) - this.v.y * 3.2) * dt;
      // it goes down if a foot would have to land beyond the reach of the leg
      const gone = this.v.length() > 1.72 || this.maxOver > 0.003;
      if (gone && P.t > 0.02) {
        P.mode = 'down';
        P.t = 0;
        for (const f of this.feet) { f.swing = -1; f.contact = true; f.aimed = false; }
        this.stepping = false;
        if (this.onPush) this.onPush('down', P);
      } else if (this.v.length() < 0.05 && !this.stepping) {
        P.calm += dt;
        if (P.calm > 0.35) {
          P.mode = 'home';
          if (this.onPush) this.onPush('recovered', P);
        }
      } else P.calm = 0;
    } else {
      // down: slide to a stop on the skids, wait, stand up again
      const k = Math.exp(-9 * dt);
      const mx = this.v.x * dt, mz = this.v.y * dt;
      // legs fold in under the body while it slides
      const a = 1 - Math.exp(-16 * dt);
      for (const f of this.feet) {
        f.pos.x += mx;
        f.pos.z += mz;
        this.nominal(f, this.p.x, this.p.y, this.yaw, this._v);
        f.pos.lerp(this._v, a);
      }
      this.v.multiplyScalar(k);
      if (P.t > 1.25) {
        P.mode = 'home';
        this.v.set(0, 0);
      }
    }
  }

  /** Solve and write the transforms. */
  apply() {
    const m = this.m;
    const ga = this.gaitAmt.x;
    const s1 = Math.sin(this.phase * Math.PI * 2), s2 = Math.cos(this.phase * Math.PI * 4);
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    const lx = this.lean[0].x, lz = this.lean[1].x + s1 * 0.006 * ga;
    const root = m.root;
    root.position.set(this.p.x + lx * c + lz * s, this.h.x + this.kick[2].x + s2 * 0.0045 * ga, this.p.y - lx * s + lz * c);
    const accel = -this.v.length() * 0.012 * ga;
    this._e.set(this.roll.x + this.kick[1].x + s1 * 0.018 * ga - lz * 0.8, this.yaw + s1 * 0.016 * ga, this.pitch.x + this.kick[0].x + accel + s2 * 0.006 * ga);
    root.quaternion.setFromEuler(this._e);
    root.updateMatrix();
    this._m.copy(root.matrix).invert();
    this.maxOver = 0;
    this.feet.forEach((f, i) => {
      this._v.copy(f.pos).applyMatrix4(this._m);
      if (this.paw && i === 1) this._v.lerp(this._w.set(DIM.hipX + 0.17, 0.02 + this.paw.s * 0.028, DIM.hipZ + DIM.abd + 0.012 + this.paw.s * 0.05), this.paw.k);
      const q = legIK(f.sx, f.sz, this._v.x, this._v.y, this._v.z, f.q);
      this.maxOver = Math.max(this.maxOver, Math.abs(q.over));
      const j = this.joint[i], L = m.legs[i];
      const e = this.explode.x;
      // exploded view: ease the legs toward a neutral hanging pose so the parts read clearly
      L.abd.rotation.x = q.abd * (1 - e) + j.abd;
      L.thigh.rotation.z = lerp(q.hip, -0.62, e) + j.hip;
      m.setKnee(L, lerp(q.knee, 1.24, e) + j.knee);
    });
    m.pan.rotation.y = -this.head.pan.x;
    m.tilt.rotation.z = this.head.tilt.x;
    const o = this.lens.x;
    m.pupil.scale.set(1, 0.32 + 0.68 * o, 0.32 + 0.68 * o);
  }

  contacts() {
    return this.feet.map((f) => f.contact);
  }
}
