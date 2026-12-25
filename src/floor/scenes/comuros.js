// The two hardware experiments from the CoMuRoS paper, played by robots on the lab floor. Positions are simplified.
import { clamp, createWorld, THREE, turn } from './world';
import { PATHS } from '../paths';
import { createKit } from '../../robot/kit';
import Dog from '../../robot/models/dog';
import { createBots } from '../bots';

const K = 236, LINK = 0.26, HALF = Math.PI / 2, W = 'IN PROGRESS', D = 'COMPLETED', I = 'INTERRUPTED';
export const GOALS = {
  carry: { label: 'Carry an object', command: 'Waffle, approach the bottle. Go2, carry the green object to (3, 0).', robots: ['go2', 'waffle', 'burger'] },
  ball: { label: 'Deliver a ball', command: 'Deliver the blue ball to (4, 0).', robots: ['form', 'xarm'] },
};
export const NAMES = { tm: 'Task Manager', you: 'You', go2: 'Go2', waffle: 'Waffle', burger: 'Burger', form: 'Formation', xarm: 'X-arm' };

export async function createComuros(canvas, { lite, still, emit }) {
  const w = createWorld(canvas, { lite, still, K }), kit = createKit({ lite: true }), B = createBots(kit), put = (g, k = 1) => { g.scale.setScalar(K * k); return w.put(g); };
  const dog = new Dog({ lite }), kennel = new THREE.Group(); kennel.add(dog.root); put(kennel); dog.settle('ready'); dog.rig.vmax = 1.1;
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...o }), mesh = (geo, m) => { const q = new THREE.Mesh(geo, m); q.castShadow = q.receiveShadow = true; return q; };
  const M = { waffle: put(B.waffle(PATHS.waffle), 1.15), burger: put(B.burger(PATHS.burger), 1.4), burger2: put(B.burger(PATHS.burger2), 1.4), burger3: put(B.burger(PATHS.burger3), 1.4) };
  const cube = put(mesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), std('#2f9e44'))), red = put(mesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), std('#d5302a'))), ball = put(mesh(new THREE.SphereGeometry(0.075, 32, 20), std('#1c4fd0', { roughness: 0.25 })));
  const bottle = put(new THREE.Group()); [[0.05, 0.05, 0.2, 0.1, '#1f77d0'], [0.018, 0.045, 0.05, 0.225, '#1f77d0'], [0.022, 0.022, 0.03, 0.262, '#f4f4f1']].forEach(([a, b, h, y, c]) => { const m = mesh(new THREE.CylinderGeometry(a, b, h, 28), std(c, { roughness: 0.3 })); m.position.y = y; bottle.add(m); });
  const box = put(new THREE.Group()); [[0.34, 0.012, 0.34, 0, 0.01, 0], [0.34, 0.15, 0.012, 0, 0.08, 0.17], [0.34, 0.15, 0.012, 0, 0.08, -0.17], [0.012, 0.15, 0.34, 0.17, 0.08, 0], [0.012, 0.15, 0.34, -0.17, 0.08, 0]].forEach(([a, b, c, x, y, z]) => { const m = mesh(new THREE.BoxGeometry(a, b, c), std('#c89158', { roughness: 0.9 })); m.position.set(x, y, z); box.add(m); });
  const TH = 0.34, table = put(new THREE.Group()); [[0.95, 0.04, 0.55, 0, TH - 0.02, 0, '#d9c3a1'], ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [0.04, TH - 0.04, 0.04, a * 0.43, (TH - 0.04) / 2, b * 0.23, '#8b8f96'])].forEach(([a, b, c, x, y, z, col]) => { const m = mesh(new THREE.BoxGeometry(a, b, c), std(col)); m.position.set(x, y, z); table.add(m); });
  B.mats.red.color.set('#eceeec'); const arm = put(B.arm(LINK)), J = arm.userData; // the X-arm is white
  const goal = w.flat(new THREE.RingGeometry(66, 76, 64), PATHS.go2, 0.3), trails = Object.fromEntries(Object.entries(PATHS).map(([id, c], i) => [id, w.trail(c, 4.6, 900, 3 + i)]));
  const O = { x: 0, z: 0 }, X = (m) => O.x + m * K, Z = (m) => O.z - m * K;
  const s = { goal: 'carry', token: 0, t: 0, waits: new Set(), bots: {}, on: 'dog', thing: null, hand: [0, 0.3, 0.3], gate: null, event: null, flash: null, red: null, talk: null };
  const bot = (id, x, y, a, v) => { s.bots[id] = { id, x, y, a, v, to: null }; };

  function reset(id) {
    s.token += 1; s.waits.clear(); Object.assign(s, { goal: id, gate: null, event: null, talk: null, red: null, sit: false, hand: [0, 0.3, 0.26] }); Object.values(trails).forEach((t) => t.clear());
    s.bots = {}; const c = id === 'carry'; bot('go2', 0, 0, 0, 0.62);
    if (c) { bot('waffle', 0.25, 1.02, 0, 0.5); bot('burger', 3.5, -1.0, HALF, 0.4); s.on = 'dog'; } else { bot('waffle', -0.3, -0.72, 0, 0.5); bot('burger2', 0.12, -0.99, 0, 0.5); bot('burger3', 0.12, -0.45, 0, 0.5); s.on = 'table'; s.box = [0.0, -0.72]; }
    s.thing = c ? null : { x: 1.55, y: 0.42, z: TH + 0.075, vx: 0, vy: 0, vz: 0 };
    kennel.visible = M.burger.visible = bottle.visible = cube.visible = c; M.burger2.visible = M.burger3.visible = ball.visible = box.visible = table.visible = arm.visible = !c; red.visible = false;
    dog.rig.teleport(X(0) / K, Z(0) / K, 0); if (dog.want !== 'ready') { dog.want = 'ready'; dog.pose('ready'); }
    const g = c ? [3, 0] : [4, 0]; goal.position.set(X(g[0]), 0.3, Z(g[1])); bottle.position.set(X(3.95), 0, Z(1.02)); table.position.set(X(1.55), 0, Z(0.62)); arm.position.set(X(1.55), TH * K, Z(0.78));
  }
  w.onLayout = ({ wide, W: pw, H }) => { w.aim.pitch = wide ? 0.82 : 0.9; w.aim.tall = wide ? Math.max(900, (1500 * H) / pw) : (1180 * H) / pw; w.snap(); const p = wide ? w.pick(0.085, 0.665) : w.pick(0.11, 0.62); O.x = p.x; O.z = p.z; reset(s.goal); };

  /* ---------- a small script runner: a new goal cancels the old one ---------- */
  const until = (tok, test) => new Promise((ok) => { s.waits.add({ tok, test, ok }); }), wait = (tok, sec) => { const e = s.t + sec; return until(tok, () => s.t >= e); };
  const tween = (tok, sec, f) => { const a = s.t; return until(tok, () => { const u = w.still ? 1 : clamp((s.t - a) / sec, 0, 1); f(u * u * (3 - 2 * u)); return u >= 1; }); };
  const go = (tok, id, x, y) => { const b = s.bots[id]; b.to = [x, y]; if (w.still) { Object.assign(b, { x, y, to: null }); return wait(tok, 0.4); } return until(tok, () => !b.to); };
  const say = (tok, who, text, tag) => { if (tok !== s.token) return; s.talk = who === 'tm' || who === 'you' ? null : who; emit({ log: { who, text, tag } }); };
  const read = (tok, text) => wait(tok, w.still ? 0.8 : 0.9 + Math.min(3.2, text.length * 0.022)), status = (o) => emit({ status: o });
  const tell = (tok, who, text, tag) => { say(tok, who, text, tag); return read(tok, text); };
  const gate = (list) => { s.gate = list; emit({ gate: list }); };

  async function carry(tok) {
    const b = s.bots; await tell(tok, 'you', GOALS.carry.command); await tell(tok, 'tm', 'Go2: carry the green object to (3, 0). Waffle: approach the bottle. Burger: no task.'); status({ go2: W, waffle: W });
    b.go2.to = [3, 0]; b.waffle.to = [3.6, 1.02]; let told = false; gate(['drop', 'red']);
    if (w.still) { b.go2.to = b.waffle.to = null; b.go2.x = 1.5; b.waffle.x = 1.4; await until(tok, () => s.event); }
    for (;;) {
      await until(tok, () => s.event || !b.go2.to || (!told && s.red && s.red.z < 0.1 && s.red.t > 0.9)); // eslint-disable-line no-loop-func
      if (s.red && !told && !s.event) { told = true; say(tok, 'burger', 'A red object is in front of me. It does not affect the task, so I do not report it.', 'Irrelevant event'); if (w.still) { await read(tok, 'x'.repeat(80)); b.go2.x = 3; b.waffle.x = 3.6; break; } continue; }
      if (s.event === 'red') { s.event = null; gate(['drop']); s.red = { x: 3.46, y: -1.9, z: 0.5, vy: 1.35, vz: 1.6, t: 0 }; if (w.still) Object.assign(s.red, { y: -0.62, z: 0.05, vy: 0, vz: 0, t: 1 }); continue; }
      break;
    }
    gate(null);
    if (s.event === 'drop') {
      s.event = null; const at = b.go2.x, side = at - 0.12; b.go2.to = null; s.on = 'floor'; s.thing = { x: at, y: 0, z: 0.45, vx: -0.15, vy: -1.05, vz: 0.9 }; if (w.still) Object.assign(s.thing, { x: side, y: -0.52, z: 0.055, vx: 0, vy: 0, vz: 0 });
      await wait(tok, 1); b.waffle.to = null; status({ go2: I }); await tell(tok, 'go2', 'The green object fell off my back.', 'Relevant event'); status({ waffle: I });
      await tell(tok, 'tm', 'New plan. 1: Go2 sits, because Waffle cannot reach a standing Go2. 2: Waffle picks up the object and places it on Go2. 3: Go2 continues to (3, 0). 4: Waffle returns to the bottle.');
      s.sit = true; status({ go2: W, waffle: W }); await tell(tok, 'go2', 'I am sitting.'); s.talk = null;
      const back = at - 0.78, t = s.thing; await go(tok, 'waffle', back, 0.55); await go(tok, 'waffle', back, -0.3); await go(tok, 'waffle', t.x - 0.36, t.y); b.waffle.face = 0; await wait(tok, 0.5);
      const f = { ...t }; await tween(tok, 0.7, (u) => Object.assign(t, { x: f.x + (b.waffle.x + 0.3 - f.x) * u, y: f.y + (b.waffle.y - f.y) * u, z: 0.055 + 0.3 * u })); s.on = 'grip'; await tell(tok, 'waffle', 'I have the green object.');
      b.waffle.face = undefined; await go(tok, 'waffle', at - 0.2, -0.56); b.waffle.face = HALF; await wait(tok, 0.9); const h = { ...s.thing }; s.on = 'move'; await tween(tok, 1, (u) => Object.assign(s.thing, { x: h.x + (at - h.x) * u, y: h.y * (1 - u), z: h.z + (0.36 - h.z) * u + 0.14 * Math.sin(Math.PI * u) })); s.on = 'dog';
      await tell(tok, 'waffle', 'It is on Go2.'); b.waffle.face = undefined; s.sit = false; await wait(tok, 1); b.go2.to = [3, 0]; if (w.still) Object.assign(b.go2, { x: 3, to: null }); await wait(tok, 1.6); s.talk = null;
      const ready = go(tok, 'waffle', at - 0.6, -0.5).then(() => go(tok, 'waffle', at - 0.6, 1.02)).then(() => go(tok, 'waffle', 3.6, 1.02)); await until(tok, () => !b.go2.to); status({ go2: D }); await tell(tok, 'go2', 'The green object is at (3, 0).'); await ready;
      status({ waffle: D }); await tell(tok, 'waffle', 'I am at the bottle.'); emit({ end: 'The team finished without a new command from the person.' }); return;
    }
    status({ go2: D }); await tell(tok, 'go2', 'The green object is at (3, 0).'); if (!w.still) await until(tok, () => !b.waffle.to); status({ waffle: D }); await tell(tok, 'waffle', 'I am at the bottle.'); emit({ end: told ? 'Burger saw the red object and nobody had to stop.' : 'Both tasks are complete. Give the goal again and cause an event.' });
  }
  const form = (tok, x, y, sec) => { const a = [...s.box], in3 = s.on === 'box'; return tween(tok, sec, (u) => { const q = [a[0] + (x - a[0]) * u, a[1] + (y - a[1]) * u], d = [q[0] - s.box[0], q[1] - s.box[1]]; s.box = q; ['waffle', 'burger2', 'burger3'].forEach((id) => { const b = s.bots[id]; b.x += d[0]; b.y += d[1]; if (Math.hypot(...d) > 1e-4) b.a += turn(Math.atan2(d[1], d[0]) - b.a) * 0.12; }); if (in3) { s.thing.x += d[0]; s.thing.y += d[1]; } }); };
  async function deliver(tok) {
    await tell(tok, 'you', GOALS.ball.command); await tell(tok, 'tm', 'Sequential and coordinated. Formation: carry the box to the catch point. X-arm: push the ball into the box. Formation: carry the box to (4, 0).'); status({ form: W, xarm: W });
    s.event = null; gate(['miss']); await form(tok, 1.55, 0.02, 4.6); await tell(tok, 'form', 'We are at the catch point.'); if (w.still) await wait(tok, 3);
    gate(null); const miss = s.event === 'miss', t = s.thing; s.talk = null; await tween(tok, 0.9, (u) => { s.hand = [0, 0.3 - 0.17 * u, 0.26 + 0.02 * u]; });
    if (w.still) Object.assign(t, miss ? { x: 2.35, y: -0.35, z: 0.075 } : { x: 1.55, y: 0.02, z: 0.09 }); else { await tween(tok, 0.45, (u) => { s.hand = [0.02 * u, 0.13, 0.28 + 0.13 * u]; t.y = 0.42 - 0.12 * u; }); Object.assign(t, miss ? { vx: 0.95, vy: -0.95, vz: 0.4 } : { vx: 0, vy: -0.92, vz: 0.35 }); s.on = 'fly'; }
    await wait(tok, 1.7); tween(tok, 1, (u) => { s.hand = [0, 0.13 + 0.17 * u, 0.41 - 0.15 * u]; });
    if (miss) {
      s.on = 'floor'; status({ xarm: I, form: I }); await tell(tok, 'xarm', 'The ball landed outside the box.', 'Relevant event'); await tell(tok, 'tm', 'No robot can put the ball back. Person: please place the ball in the box. Then the formation continues to (4, 0).');
      gate(['help']); await until(tok, () => s.event === 'help'); gate(null); s.on = 'move'; const f = { ...t }; await tween(tok, 1.1, (u) => Object.assign(t, { x: f.x + (1.55 - f.x) * u, y: f.y + (0.02 - f.y) * u, z: f.z + 0.02 * u + 0.45 * Math.sin(Math.PI * u) })); s.on = 'box'; await tell(tok, 'you', 'The ball is in the box.'); status({ xarm: D, form: W });
    } else { status({ xarm: D }); Object.assign(t, { x: 1.55, y: 0.02, z: 0.09 }); s.on = 'box'; await tell(tok, 'xarm', 'The ball is in the box.'); }
    s.talk = null; await form(tok, 4, 0, 5.4); status({ form: D }); await tell(tok, 'form', 'The ball is at (4, 0).'); emit({ end: miss ? 'You were part of the plan.' : 'Both steps are complete. Give the goal again and make the ball miss.' });
  }

  function drive(b, dt) {
    if (!b.to) { if (b.face !== undefined) b.a += clamp(turn(b.face - b.a), -2.6 * dt, 2.6 * dt); return; }
    const dx = b.to[0] - b.x, dy = b.to[1] - b.y, d = Math.hypot(dx, dy); if (d < 0.012) { b.to = null; return; }
    const e = turn(Math.atan2(dy, dx) - b.a); b.a += clamp(e, -2.8 * dt, 2.8 * dt); const v = b.v * clamp(d * 4, 0.12, 1) * (Math.abs(e) > 0.5 && b.id !== 'go2' ? 0 : 1); b.x += (dx / d) * Math.min(d, v * dt); b.y += (dy / d) * Math.min(d, v * dt);
  }
  const bounce = (t, r, dt, floor = 0) => { t.vz -= 9.81 * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.z += t.vz * dt; if (t.z < floor + r) { t.z = floor + r; t.vz = Math.abs(t.vz) > 0.5 ? -t.vz * 0.35 : 0; const k = Math.exp(-dt * 7); t.vx *= k; t.vy *= k; } };
  w.onUpdate = (dt) => {
    s.t += dt; [...s.waits].forEach((q) => { if (q.tok !== s.token) s.waits.delete(q); else if (q.test()) { s.waits.delete(q); q.ok(); } });
    Object.values(s.bots).forEach((b) => { drive(b, dt); const g = M[b.id]; if (g) { g.position.set(X(b.x), 0, Z(b.y)); g.rotation.y = b.a; } });
    const moving = (id) => { const b = s.bots[id]; if (!b) return; const d = Math.hypot(b.x - (b.px ?? b.x), b.y - (b.py ?? b.y)); if (d > 1e-5) trails[id].step(X(b.x), Z(b.y), 3.4); b.px = b.x; b.py = b.y; }; Object.keys(M).forEach(moving);
    if (s.goal === 'carry') {
      const g = s.bots.go2, r = dog.rig, pose = s.sit ? 'rest' : 'ready'; if (dog.want !== pose) { dog.want = pose; dog.pose(pose); } if (w.still) r.teleport(X(g.x) / K, Z(g.y) / K, g.a); else Object.assign(r.goal, { x: X(g.x) / K, z: Z(g.y) / K, yaw: g.a }); dog.update(Math.max(0.001, dt)); if (g.to) trails.go2.step(r.p.x * K, r.p.y * K, 3.4);
      const f = s.bots.waffle; if (s.on === 'dog') { cube.position.set(dog.root.position.x * K, dog.root.position.y * K + 0.17 * K, dog.root.position.z * K); cube.rotation.set(0, dog.root.rotation.y, 0); } else { const t = s.thing; if (s.on === 'floor' && !w.still) { bounce(t, 0.055, dt); if (t.vz) { cube.rotation.x += dt * 6; } else cube.rotation.x = Math.round(cube.rotation.x / HALF) * HALF; } if (s.on === 'grip') Object.assign(t, { x: f.x + 0.3 * Math.cos(f.a), y: f.y + 0.3 * Math.sin(f.a), z: 0.355 }); cube.position.set(X(t.x), t.z * K, Z(t.y)); }
      if (s.on === 'grip' || s.on === 'move') M.waffle.userData.arm.rotation.z += (0.5 - M.waffle.userData.arm.rotation.z) * Math.min(1, dt * 5); else M.waffle.userData.arm.rotation.z *= Math.exp(-dt * 4);
      if (s.red) { s.red.t += dt; const t = s.red; t.vx = 0; bounce(t, 0.055, dt); red.position.set(X(t.x), t.z * K, Z(t.y)); red.visible = true; if (t.vz) red.rotation.x += dt * 7; else red.rotation.x = 0; }
    } else {
      const t = s.thing; if ((s.on === 'fly' || s.on === 'floor') && !w.still) { bounce(t, 0.075, dt); ball.rotation.x += dt * 4; if (s.on === 'fly' && s.event !== 'miss') { t.x = clamp(t.x, 1.46, 1.64); if (t.z < 0.16) { t.y = clamp(t.y, -0.07, 0.11); } } } ball.position.set(X(t.x), t.z * K, Z(t.y)); box.position.set(X(s.box[0]), 0, Z(s.box[1]));
      const [hx, hy, hz] = s.hand, y = hy + 0.05, d = Math.hypot(hx, hz), L = Math.min(Math.hypot(d, y), LINK * 1.98), a = Math.atan2(y, d), c = Math.acos(L / (2 * LINK)); J.yaw.rotation.y = Math.atan2(-hz, hx); J.up.rotation.z = a + c; J.low.rotation.z = -2 * c; J.hand.rotation.z = c - a;
    }
    if (api.tip) { const id = s.talk; if (!id) api.tip(null); else { const b = id === 'form' ? { x: s.box[0], y: s.box[1] } : id === 'xarm' ? { x: 1.55, y: 0.8 } : s.bots[id]; api.tip(id, ...w.toScreen(new THREE.Vector3(X(b.x), (id === 'xarm' ? 0.95 : id === 'go2' ? 0.62 : 0.4) * K, Z(b.y)))); } }
  };
  const near = (o, p, d) => Math.hypot(o.position.x - p.x, o.position.z - p.z) < d;
  const api = {
    world: w, state: s, tip: null, load: w.title('CoMuRoS'),
    pointer(type, u, v) { if (type !== 'down' || !s.gate) return false; const p = w.pick(u, v); if (s.gate.includes('drop') && Math.hypot(kennel.position.x + dog.root.position.x * K - p.x, dog.root.position.z * K - p.z - 40) < 90) { api.event('drop'); return true; } if (s.gate.includes('help') && near(ball, p, 60)) { api.event('help'); return true; } return false; },
    event(id) { if (s.gate?.includes(id)) s.event = id; },
    pick(id) { reset(id); }, run() { reset(s.goal); const tok = s.token; (s.goal === 'carry' ? carry : deliver)(tok); },
    dispose() { s.token += 1; s.waits.clear(); dog.dispose(); B.dispose(); kit.mats.textures.forEach((t) => t.dispose()); w.dispose(); },
  };
  w.layout(); w.snap(); w.start(); return api;
}
