// The door unit: a distance sensor sees somebody come, the camera takes a picture, and the phone gets a message.
import { clamp, createWorld, ease, THREE } from './world';
import { solid } from './props';
import { PATHS } from '../paths';
import { createKit } from '../../robot/kit';
import { createBots } from '../bots';

const K = 300, STOP = 0.85, FAR = 3.3;
function person(shirt, trousers, hair, cap) {
  const g = new THREE.Group(), legs = [-1, 1].map((s) => { const l = new THREE.Group(); l.position.set(0, 0.78, s * 0.09); l.add(solid(new THREE.CapsuleGeometry(0.07, 0.58, 6, 14), trousers, 0, -0.36, 0), solid(new THREE.BoxGeometry(0.22, 0.07, 0.1), '#24262b', 0.04, -0.745, 0)); g.add(l); return l; }), arms = [-1, 1].map((s) => { const a = new THREE.Group(); a.position.set(0, 1.3, s * 0.24); a.add(solid(new THREE.CapsuleGeometry(0.05, 0.44, 6, 12), shirt, 0, -0.24, 0), solid(new THREE.SphereGeometry(0.055, 16, 12), '#c98d62', 0, -0.52, 0)); g.add(a); return a; });
  const body = solid(new THREE.CapsuleGeometry(0.19, 0.36, 8, 20), shirt, 0, 1.08, 0), head = new THREE.Group(); body.scale.z = 1.05; body.scale.x = 0.8; g.add(body, head); head.position.y = 1.6; head.add(solid(new THREE.SphereGeometry(0.145, 28, 20), '#c98d62'), solid(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 12), '#c98d62', 0, -0.16, 0)); const h = solid(new THREE.SphereGeometry(0.155, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), hair, -0.02, 0.015, 0); h.rotation.z = 0.25; head.add(h);
  [-1, 1].forEach((s) => head.add(solid(new THREE.SphereGeometry(0.017, 12, 8), '#15171c', 0.136, 0.0, s * 0.052))); if (cap) { head.add(solid(new THREE.CylinderGeometry(0.1, 0.13, 0.02, 24), hair, 0.13, 0.055, 0)); [-1, 1].forEach((s) => head.add(solid(new THREE.BoxGeometry(0.02, 0.05, 0.085), '#15171c', 0.143, 0, s * 0.052))); } else { const m = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.006, 8, 20, Math.PI), new THREE.MeshBasicMaterial({ color: '#7a2f22' })); m.rotation.set(0, Math.PI / 2, Math.PI, 'YXZ'); m.position.set(0.133, -0.045, 0); head.add(m); }
  g.userData = { head: 1.6, step(a) { legs.forEach((l, i) => { l.rotation.z = Math.sin(a + i * Math.PI) * 0.5; }); arms.forEach((l, i) => { l.rotation.z = -Math.sin(a + i * Math.PI) * 0.42; }); } }; return g;
}
export const GUESTS = { friend: ['Known face', 'A friend'], stranger: ['Unknown face', 'A stranger'], robot: ['No face found', 'A robot'] };
export async function createDoor(canvas, { lite, still, emit }) {
  const w = createWorld(canvas, { lite, still, K }), kit = createKit({ lite: true }), B = createBots(kit), yard = w.put(new THREE.Group()), v = new THREE.Vector3(); yard.scale.setScalar(K);
  yard.add(solid(new THREE.BoxGeometry(0.16, 2.25, 2.5), '#f3efe4', -0.08, 1.125, -0.12), solid(new THREE.BoxGeometry(0.05, 1.95, 0.86), '#8a4b2a', 0.015, 0.975, 0.22), solid(new THREE.SphereGeometry(0.035, 16, 12), '#d8b25a', 0.06, 0.95, 0.52), solid(new THREE.BoxGeometry(0.62, 0.06, 1.1), '#b9bbbf', 0.31, 0.03, 0.22), solid(new THREE.BoxGeometry(0.7, 0.06, 2.6), '#d5302a', 0.05, 2.27, -0.12)); const path = w.flat(new THREE.PlaneGeometry(3.4 * K, 0.95 * K), '#cfc8b8', 0.12);
  const unit = new THREE.Group(); unit.position.set(0.02, 1.38, -0.42); unit.add(solid(new THREE.BoxGeometry(0.07, 0.3, 0.2), '#1d5c46', 0.03, 0, 0), solid(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 20).rotateZ(Math.PI / 2), '#15171c', 0.08, 0.08, 0)); [-1, 1].forEach((s) => unit.add(solid(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 20).rotateZ(Math.PI / 2), '#c9ccd0', 0.08, -0.07, s * 0.045))); const led = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 8), new THREE.MeshBasicMaterial({ color: '#e6262e' })); led.position.set(0.075, 0.125, 0.07); unit.add(led); yard.add(unit);
  const people = { friend: person(PATHS.burger, '#2f4a6d', '#2a1c14'), stranger: person('#4b4f58', '#24262b', '#15171c', true), robot: B.waffle(PATHS.waffle) }; people.robot.scale.setScalar(1.7); Object.values(people).forEach((p) => { p.visible = false; yard.add(p); });
  const waves = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 8, 40), new THREE.MeshBasicMaterial({ color: '#1f77d0', transparent: true, opacity: 0.8 })); m.rotation.y = Math.PI / 2; m.visible = false; yard.add(m); return m; }), flash = new THREE.PointLight('#ffffff', 0, 1400, 0.4); flash.position.set(0.3, 1.5, -0.3); yard.add(flash);
  const lens = new THREE.PerspectiveCamera(58, 1.6, 6, 4000), s = { who: null, d: FAR, mode: 'wait', t: 0, step: 0, shot: false, seen: '', next: 1.2, turn: 0, auto: !still };
  w.onLayout = ({ wide, W, H }) => { Object.assign(w.aim, { pitch: wide ? 0.32 : 0.4, y: 250, tall: wide ? Math.max(960, (1640 * H) / W) : (1080 * H) / W }); w.snap(); const p = w.pick(wide ? 0.38 : 0.17, 0.84); yard.position.set(p.x, 0, p.z); path.position.set(p.x + 1.95 * K, 0.12, p.z + 0.22 * K); };
  function photo(p, who) {
    const g = api.screen; if (!g) return; waves.forEach((m) => { m.visible = false; }); yard.updateMatrixWorld(true); unit.getWorldPosition(lens.position); lens.position.x += 0.14 * K; const face = who === 'robot' ? 0.55 : 1.45; lens.lookAt(p.getWorldPosition(v).x, face * K, yard.position.z + 0.2 * K); lens.updateMatrixWorld(); w.peek(lens, g); const W = g.canvas.width, H = g.canvas.height, col = who === 'friend' ? '#1f7336' : who === 'stranger' ? '#c42f29' : '#50545d'; g.font = '700 25px Atkinson, sans-serif'; g.textBaseline = 'top'; g.lineWidth = 5; g.strokeStyle = g.fillStyle = col; let x = 12, y = 12;
    if (who !== 'robot') { p.localToWorld(v.set(0.05, 1.6, 0)).project(lens); const cx = ((v.x + 1) / 2) * W, cy = ((1 - v.y) / 2) * H, r = H * 0.23; g.strokeRect(cx - r, cy - r, 2 * r, 2 * r); x = cx - r - 2; y = Math.max(0, cy - r - 34); } const t = GUESTS[who][0], tw = g.measureText(t).width + 18; g.fillRect(x, y, tw, 34); g.fillStyle = '#fff'; g.fillText(t, x + 9, y + 5);
  }
  function visit(who) { Object.values(people).forEach((p) => { p.visible = false; }); Object.assign(s, { who, mode: 'come', d: FAR, t: 0, shot: false }); people[who].visible = true; emit({ who }); }
  w.onUpdate = (dt) => {
    s.t += dt; const p = people[s.who]; led.visible = still || s.t % 1.2 < 0.7; flash.intensity *= Math.exp(-dt * 9);
    if (!p) { s.next -= dt; if (s.auto && s.next < 0) { visit(['friend', 'stranger', 'robot'][s.turn % 3]); s.turn += 1; } } else {
      const walk = s.who === 'robot' ? 0.8 : 0.95; if (s.mode === 'come') { s.d = still ? STOP : Math.max(STOP, s.d - walk * dt * clamp((s.d - STOP) * 4 + 0.15, 0, 1)); s.step += dt * 7.5; if (s.d <= STOP + 0.004) { s.mode = 'ring'; s.t = 0; } }
      else if (s.mode === 'ring') { s.step = 0; if (!s.shot && s.t > 0.5) { s.shot = true; flash.intensity = 5; photo(p, s.who); emit({ shot: true, note: { who: s.who, cm: Math.round(s.d * 100) } }); } if (s.t > 3.4 && !still) s.mode = 'go'; }
      else { s.d += walk * dt; s.step += dt * 7.5; if (s.d > FAR + 0.4) { p.visible = false; s.who = null; s.next = 1.6; emit({ who: null }); } }
      if (s.who) { p.position.set(s.d + 0.1, 0, 0.22); p.rotation.y = s.mode === 'go' ? 0 : Math.PI; if (p.userData.step) p.userData.step(s.step); }
    }
    const on = s.who && s.d < 2.4 && s.mode !== 'go'; waves.forEach((m, i) => { const u = still ? 0.3 + i * 0.25 : (s.t * 0.9 + i / 3) % 1; m.visible = Boolean(on); m.position.set(0.12 + (s.d - 0.15) * u, 1.3 - 0.12 * u, -0.42 + 0.5 * u); m.scale.setScalar(0.05 + 0.2 * ease(u)); m.material.opacity = 0.85 * (1 - u * 0.7); });
    const text = s.who ? `${Math.round(s.d * 100)} cm` : 'nobody there'; if (text !== s.seen && api.far) { s.seen = text; api.far(text); }
  };
  const api = { world: w, state: s, screen: null, far: null, visit(who) { s.auto = false; visit(who); }, pointer: () => false, dispose() { B.dispose(); kit.mats.textures.forEach((t) => t.dispose()); w.dispose(); } };
  w.layout(); w.snap(); w.start(); return api;
}
