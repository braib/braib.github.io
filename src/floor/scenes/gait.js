// Walking for the hexapod. Leg sizes, hip positions, phases and duty factors are the ones in the robot's own controllers.
const COXA = 0.0435, FEMUR = 0.08, TIBIA = 0.1271, BEND = 0.282, HIP_Z = -0.0115, FOOT = 0.01, REACH = 0.15, STAND = 0.075, Q = Math.PI / 4;
export const HIPS = { lf: [0.084, 0.062, Q], lm: [0.001, 0.08, 2 * Q], lr: [-0.0825, 0.063, 3 * Q], rf: [0.084, -0.062, -Q], rm: [0.001, -0.08, -2 * Q], rr: [-0.0825, -0.063, -3 * Q] };
export const LEGS = [['lf', 'Left front'], ['lm', 'Left middle'], ['lr', 'Left rear'], ['rf', 'Right front'], ['rm', 'Right middle'], ['rr', 'Right rear']];
const six = (rm, rf, lf, lm, lr, rr) => ({ rm, rf, lf, lm, lr, rr }), four = (rf, lf, lr, rr) => ({ rf, lf, lr, rr });
/** A leg is on the ground while (clock + phase) % 1 < duty. */
export const GAITS = {
  tripod: { name: 'Tripod', legs: 6, duty: 0.5, phi: six(0, 0.5, 0, 0.5, 0, 0.5), text: 'Three feet push while three swing. The fastest one.' },
  ripple: { name: 'Ripple', legs: 6, duty: 2 / 3, phi: six(1 / 3, 2 / 3, 2 / 3, 1 / 3, 0, 0), text: 'Four feet stay down and two swing.' },
  wave: { name: 'Wave', legs: 6, duty: 5 / 6, phi: six(5 / 6, 4 / 6, 3 / 6, 2 / 6, 1 / 6, 0), text: 'Only one foot leaves the ground at a time. The slowest and steadiest.' },
  crawl: { name: 'Crawl', legs: 4, duty: 0.75, phi: four(0, 0.25, 0.5, 0.75), text: 'Three feet stay down while one swings.' },
  diagonal: { name: 'Diagonal pair', legs: 4, duty: 0.5, phi: four(0, 0.5, 0, 0.5), text: 'Opposite corners swing together, like a trot.' },
};
/** The hexaclimb version of ripple: the two swinging feet are never on the same side. */
export const CLIMB = { ...GAITS.ripple, phi: { lf: 0, lm: 1 / 3, lr: 2 / 3, rf: 2 / 3, rm: 1 / 3, rr: 0 } };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mod = (v) => ((v % 1) + 1) % 1;

/** Foot position in the frame of its hip to joint angles. */
export function ik(x, y, z) {
  const reach = Math.hypot(x, y) - COXA, d = clamp(Math.hypot(reach, z), Math.abs(FEMUR - TIBIA) + 1e-4, FEMUR + TIBIA - 1e-4);
  const inner = Math.acos(clamp((FEMUR ** 2 + d ** 2 - TIBIA ** 2) / (2 * FEMUR * d), -1, 1)), knee = Math.acos(clamp((FEMUR ** 2 + TIBIA ** 2 - d ** 2) / (2 * FEMUR * TIBIA), -1, 1));
  return [Math.atan2(y, x), Math.atan2(z, reach) + inner, Math.PI - knee - BEND];
}
export class Walker {
  constructor() { this.x = 0; this.y = 0; this.yaw = 0; this.h = 0.034; this.reach = 0.115; this.clock = 0; this.period = 1; this.v = [0, 0, 0]; this.sway = [0, 0]; this.gait = GAITS.tripod; this.next = null; this.onStep = null; this.legs = LEGS.map(([id]) => ({ id, foot: [0, 0, 0], down: true, s0: 0, lift: null, used: true })); this.reset(0, 0, 0); }
  rest(id, x = this.x, y = this.y, yaw = this.yaw) { const [hx, hy, a] = HIPS[id], bx = hx + this.reach * Math.cos(a), by = hy + this.reach * Math.sin(a), c = Math.cos(yaw), s = Math.sin(yaw); return [x + c * bx - s * by, y + s * bx + c * by]; }
  reset(x, y, yaw) { Object.assign(this, { x, y, yaw, v: [0, 0, 0] }); this.legs.forEach((l) => { const [a, b] = this.rest(l.id); l.foot = [a, b, 0]; l.down = true; }); }
  get top() { return 0.06 / (this.gait.duty * this.period); }
  get down() { return this.legs.filter((l) => l.used && l.down).length; }
  /** Wanted speed in the surface frame (m/s, rad/s). Feet on the ground never slide. */
  update(dt, vx, vy, wz) {
    const g = this.gait, k = 1 - Math.exp(-dt * 6), n = Math.hypot(vx, vy), lim = n > this.top ? this.top / n : 1;
    [vx * lim, vy * lim, clamp(wz, -this.top / 0.23, this.top / 0.23)].forEach((t, i) => { this.v[i] += (t - this.v[i]) * k; });
    const [ux, uy, w] = this.v, still = Math.hypot(ux, uy) < 0.004 && Math.abs(w) < 0.02;
    this.h += (STAND - this.h) * (1 - Math.exp(-dt * 2.4)); this.reach += (REACH - this.reach) * (1 - Math.exp(-dt * 2.4));
    const home = this.legs.every((l) => { if (!l.used) return true; const [a, b] = this.rest(l.id); return Math.hypot(a - l.foot[0], b - l.foot[1]) < 0.006; });
    this.idle = still && home && !this.next;
    if (!this.idle) {
      const c = this.clock + dt / this.period; this.clock = mod(c);
      if (c >= 1 && this.next) { this.gait = this.next; this.next = null; }
      if (!still) { this.x += ux * dt; this.y += uy * dt; this.yaw += w * dt; }
    }
    this.legs.forEach((l) => {
      l.used = g.phi[l.id] !== undefined; if (!l.used) { l.down = false; return; }
      const p = mod(this.clock + g.phi[l.id]), swing = p >= g.duty && !this.idle;
      if (swing) {
        const s = (p - g.duty) / (1 - g.duty); if (l.down || !l.lift) { l.lift = [...l.foot]; l.s0 = Math.min(s, 0.9); l.down = false; }
        const q = clamp((s - l.s0) / (1 - l.s0), 0, 1), e = q * q * (3 - 2 * q), ahead = (1 - s) * (1 - g.duty) * this.period + (g.duty * this.period) / 2;
        const [tx, ty] = still ? this.rest(l.id) : this.rest(l.id, this.x + ux * ahead, this.y + uy * ahead, this.yaw + w * ahead);
        l.foot = [l.lift[0] + (tx - l.lift[0]) * e, l.lift[1] + (ty - l.lift[1]) * e, l.lift[2] * (1 - e) + 0.03 * Math.sin(Math.PI * q)];
      } else { if (!l.down) { l.down = true; l.lift = null; if (this.onStep) this.onStep(l); } l.foot[2] = Math.max(0, l.foot[2] - dt * 0.4); }
    });
    const on = this.legs.filter((l) => l.used && l.down), m = on.length ? on.reduce((a, l) => [a[0] + l.foot[0] / on.length, a[1] + l.foot[1] / on.length], [0, 0]) : [this.x, this.y], pull = g.legs === 4 && !this.idle ? 0.3 : 0.08;
    this.sway[0] += (clamp((m[0] - this.x) * pull, -0.02, 0.02) - this.sway[0]) * k; this.sway[1] += (clamp((m[1] - this.y) * pull, -0.02, 0.02) - this.sway[1]) * k;
  }
  /** Joint angles for the model, from the feet and the body. */
  angles() {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), bx = this.x + this.sway[0], by = this.y + this.sway[1];
    return this.legs.map((l) => { const dx = l.foot[0] - bx, dy = l.foot[1] - by; return this.leg(l.id, c * dx + s * dy, -s * dx + c * dy, l.foot[2] + FOOT - this.h); });
  }
  leg(id, x, y, z) { const [hx, hy, a] = HIPS[id], dx = x - hx, dy = y - hy, c = Math.cos(a), s = Math.sin(a), [q0, q1, q2] = ik(c * dx + s * dy, -s * dx + c * dy, z - HIP_Z), side = id[0] === 'l' ? -1 : 1; return [q0, side * q1, side * q2]; }
}
