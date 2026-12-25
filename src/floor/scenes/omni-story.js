// How three omni wheels move a robot. The arrows and numbers come from the controller's own equation.
import { clamp, createWorld, ease, loadRobot, THREE } from './world';
import { pins } from './pins';
import { ROBOTS, WHEEL_COLORS } from './omni-robots';
import { wheels } from './omni';

const K = 1500, D = Math.PI / 180, HALF = Math.PI / 2, fmt = (n) => (Math.abs(n) < 0.05 ? 0 : n).toFixed(1).replace('-', '−');
export async function createOmniStory(canvas, { lite, still, layer }) {
  const w = createWorld(canvas, { lite, still, K }), pin = pins(w, layer), v = new THREE.Vector3(), models = await Promise.all([loadRobot('kaya', { '0.46,0.73,0,1': '#79b51c' }), loadRobot('lekiwi', { '1,0.1,0.1,1': '#d8372f', '0.1,0.4,1,1': '#2272cf' })]);
  const flatArrow = (color, r = 7) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })), p = new THREE.BufferAttribute(new Float32Array(27), 3); m.geometry.setAttribute('position', p); m.frustumCulled = false; m.renderOrder = 6; w.put(m);
    /** From (x, z), in direction a of the robot frame, L long. */
    return { m, set(x, z, a, L, y = 1.5) { m.visible = Math.abs(L) > 3; const ux = Math.cos(a), uz = -Math.sin(a), h = Math.min(r * 4.2, Math.abs(L)) * Math.sign(L), e = L - h, q = (i, d, o) => p.setXYZ(i, x + ux * d - uz * o, y, z + uz * d + ux * o); q(0, 0, r); q(1, 0, -r); q(2, e, -r); q(3, 0, r); q(4, e, -r); q(5, e, r); q(6, e, r * 2.6); q(7, e, -r * 2.6); q(8, L, 0); p.needsUpdate = true; } }; };
  const bots = Object.values(ROBOTS).map((r, n) => {
    const g = w.put(new THREE.Group()), z = new THREE.Group(), model = models[n], spin = r.joints.map((j) => model.joints[j].g), own = new Set(), glass = new Map(); z.rotation.x = -HALF; z.scale.setScalar(K); z.add(model.root); g.add(z); spin.forEach((s) => s.traverse((o) => own.add(o)));
    const skin = [], tyres = []; model.root.traverse((o) => { if (!o.isMesh) return; if (own.has(o)) { tyres.push(o); return; } if (!glass.has(o.material)) { const m = o.material.clone(); m.transparent = true; m.opacity = 0.2; glass.set(o.material, m); } skin.push([o, o.material, glass.get(o.material)]); });
    const balls = r.alpha.map((a) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r.radius, 40, 28), new THREE.MeshStandardMaterial({ color: '#f29a2e', roughness: 0.45, transparent: true, opacity: 0.88 })), b = new THREE.Mesh(new THREE.TorusGeometry(r.radius * 1.005, 0.0016, 8, 60), new THREE.MeshBasicMaterial({ color: '#15171c' })); m.add(b); b.rotation.y = HALF; m.castShadow = true; m.position.set(Math.cos(a * D) * r.base * K, r.radius * K, -Math.sin(a * D) * r.base * K); m.scale.setScalar(K); m.rotation.y = a * D; m.visible = false; g.add(m); return m; });
    return { r, g, model, skin, tyres, balls, roll: [0, 0, 0], x: 0, z: 0, off: n ? 1 : 0, see(on) { if (this.on === on) return; this.on = on; skin.forEach(([o, a, b]) => { o.material = on ? b : a; o.castShadow = !on; }); }, ball(on) { balls.forEach((b) => { b.visible = on; }); tyres.forEach((o) => { o.visible = !on; }); } };
  });
  const push = flatArrow('#15171c', 9), drive = WHEEL_COLORS.map((c) => flatArrow(c)), slide = flatArrow('#6c7079'), tags = WHEEL_COLORS.map((c) => pin(c, '')), free = pin('#6c7079', ''), file = pin('#15171c', 'controller.yaml');
  let at = 0, t = 0; const cam = (n) => { const { wide, W, H } = w.size, k = wide ? Math.max(1, 1.5 / (W / H)) : 0.62 / (W / H), side = wide ? 1 : 0, low = wide ? 0 : 1; return [{ pitch: 0.6, x: (0.055 - 0.05 * side) * K, y: 0.02 * K - 0.05 * low * K, z: 0.085 * K, tall: 0.36 * K * k }, { pitch: 1.15, x: -0.13 * K * side, y: 0, z: 0.11 * K * low, tall: 0.66 * K * k }, { pitch: 0.98, x: -0.13 * K * side, y: 0, z: 0.11 * K * low, tall: 0.68 * K * k }, { pitch: 0.62, x: -0.12 * K * side, y: 0, z: 0.12 * K * low, tall: 0.52 * K * k }][n]; };
  const go = (n) => { if (n === at) return; at = n; t = 0; Object.assign(w.aim, cam(n)); };
  w.onLayout = () => { Object.assign(w.aim, cam(at)); w.snap(); };
  w.onUpdate = (dt) => {
    t += dt; const T = still ? 1 : t; let vel = [0, 0], pos = [0, 0], which = 0, mode = 0; // velocity in the robot frame, m/s
    if (at === 0) { mode = Math.floor(T / 4) % 2; const s = Math.sin((T % 4) * HALF), a = (mode ? ROBOTS.kaya.alpha[1] : ROBOTS.kaya.theta[1]) * D, q = (0.055 / HALF) * (1 - Math.cos((T % 4) * HALF)); vel = [0.055 * s * Math.cos(a), 0.055 * s * Math.sin(a)]; pos = [q * Math.cos(a), q * Math.sin(a)]; }
    else if (at === 3) { const s = Math.sin(T * 1.2); vel = [0, 0.1 * s]; pos = [0, (-0.1 / 1.2) * Math.cos(T * 1.2)]; } else { const a = T * 1.3 + 0.5; vel = [0.12 * Math.cos(a), 0.12 * Math.sin(a)]; pos = [(0.12 / 1.3) * Math.sin(a), (-0.12 / 1.3) * Math.cos(a)]; }
    if (at === 2) which = Math.floor(T / 5) % 2;
    bots.forEach((b, n) => {
      const mine = n === which; b.off += clamp((mine ? 0 : n ? 1 : -1) - b.off, -dt * 1.3, dt * 1.3); if (still) b.off = mine ? 0 : 1; b.g.visible = Math.abs(b.off) < 0.99; b.see(at === 0 || at === 3); b.ball(at === 3);
      const soft = still ? 1 : Math.min(1, t * 1.5) ** 2; b.x += (pos[0] - b.x) * soft; b.z += (-pos[1] - b.z) * soft; // the position belongs to the same speed the wheels show
      const slip = Math.sign(b.off) * ease(Math.abs(b.off)) * 0.95; b.g.position.set((b.x + slip) * K, 0, b.z * K); const s = wheels(b.r, vel[0], vel[1], 0); s.forEach((q, i) => { b.roll[i] += still ? 0 : q * dt; b.model.joints[b.r.joints[i]].set(b.roll[i]); b.balls[i].rotation.set(b.roll[i], b.r.alpha[i] * D, 0, 'YXZ'); });
    });
    const b = bots[which], r = b.r, ready = Math.abs(b.off) < 0.04, s = wheels(r, vel[0], vel[1], 0), px = b.g.position.x, pz = b.g.position.z, spot = (i, d) => [px + Math.cos(r.alpha[i] * D) * (r.base + d) * K, pz - Math.sin(r.alpha[i] * D) * (r.base + d) * K];
    drive.forEach((a, i) => { const [x, z] = spot(i, at === 0 ? 0.055 : 0.05), on = ready && (at === 1 || at === 2 || (at === 0 && i === 1 && !mode) || at === 3); if (on) a.set(x, z, r.theta[i] * D, at === 0 ? s[i] * 85 : s[i] * 42); else a.m.visible = false; });
    if (at === 0 && mode) { const [x, z] = spot(1, 0.06), a = ROBOTS.kaya.alpha[1] * D, l = Math.sin((T % 4) * HALF) * 105; slide.set(x, z, a, l); } else slide.m.visible = false;
    const mid = at === 1 || at === 2; if (mid && ready) push.set(px, pz, Math.atan2(vel[1], vel[0]), 0.17 * K, 0.2 * K); else push.m.visible = false; push.m.material.depthTest = false;
    tags.forEach((g, i) => { const [x, z] = spot(i, mid ? 0.115 : 0.09), [sx, sy] = w.toScreen(v.set(x, 0, z)); if (at === 0) g.set('The motor drives it this way', `${fmt(s[1])} rad/s`); else if (at === 3) g.set('Grips along the arrow', 'and slides the other way'); else if (at === 2) g.set(`${r.alpha[i]}°`, ''); else g.set(`${fmt(s[i])} rad/s`, ''); g.at(at === 0 ? i === 1 && !mode : at === 3 ? i === 1 : ready, sx, sy + (at === 0 || at === 3 ? 26 : 0)); });
    { const [x, z] = spot(1, 0.09), [sx, sy] = w.toScreen(v.set(x, 0, z)); free.set('The rollers let it slide this way', `motor: ${fmt(s[1])} rad/s`); free.at(at === 0 && mode === 1, sx, sy + 26); }
    { const { W, H, wide } = w.size; file.set(`${r.name}: controller.yaml`, `wheel_radius: ${r.radius.toFixed(4)}\nwheel_base_radius: ${r.base.toFixed(4)}\ntheta_B: [${r.theta.join(', ')}]\nalpha: [${r.alpha.join(', ')}]`); file.at(at === 2, wide ? W * 0.86 : W * 0.5, wide ? H * 0.2 : H * 0.67); }
  };
  const api = { world: w, progress(p) { go(Math.round(p)); }, dispose() { layer.replaceChildren(); bots.forEach((b) => b.skin.forEach(([, , g]) => g.dispose())); w.dispose(); } }; w.layout(); w.snap(); w.start(); return api;
}
