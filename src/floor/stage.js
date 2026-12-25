// Draws the lab floor in daylight. The simulation works in floor units; one metre is K units.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createKit, rng } from '../robot/kit';
import Dog from '../robot/models/dog';
import { createBots } from './bots';
import { PATHS } from './paths';

const K = 213, HALF = Math.PI / 2, LINK = 0.56;
export const LETTERS = {
  B: [66, 'M8 100V0H34A24 24 0 0 1 34 48H8', 'M34 48A26 26 0 0 1 34 100H8'], R: [64, 'M8 100V0H34A26 26 0 0 1 34 52H8', 'M34 52L58 100'], h: [54, 'M8 0V100', 'M8 64C10 28 46 26 46 64V100'],
  a: [55, 'M46 50C38 30 8 32 8 68S38 106 46 86', 'M46 36V100'], v: [52, 'M4 36L26 100L48 36'], i: [16, 'M8 38V100', 'M8 8V9'], s: [47, 'M41 48C35 31 8 32 8 50S42 67 42 84S10 106 5 88'], ' ': [30],
};

function tiles() {
  const c = document.createElement('canvas'), n = 1024, g = c.getContext('2d'), r = rng(11); c.width = c.height = n;
  for (let y = 0; y < 4; y += 1) for (let x = 0; x < 4; x += 1) { const v = 214 + r() * 22; g.fillStyle = `rgb(${v},${v},${v - 3})`; g.fillRect(x * 256, y * 256, 256, 256); }
  for (let i = 0; i < 5200; i += 1) { const v = r(); g.fillStyle = v > 0.5 ? 'rgba(255,255,255,.35)' : 'rgba(90,90,95,.13)'; const s = 1 + r() * 2.4; g.fillRect(r() * n, r() * n, s, s); }
  g.strokeStyle = 'rgba(92,95,102,.75)'; g.lineWidth = 2.4; for (let i = 0; i <= 4; i += 1) { g.beginPath(); g.moveTo(i * 256, 0); g.lineTo(i * 256, n); g.moveTo(0, i * 256); g.lineTo(n, i * 256); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** Paint on the floor: round stamps laid close together. */
export class Trail {
  constructor(scene, color, r, n, y) { this.m = new THREE.InstancedMesh(new THREE.CircleGeometry(r, 28).rotateX(-HALF), new THREE.MeshStandardMaterial({ color, roughness: 1, envMapIntensity: 0.25, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), n); Object.assign(this, { n, i: 0, y, mx: new THREE.Matrix4() }); this.m.count = 0; this.m.frustumCulled = false; this.m.receiveShadow = true; this.m.renderOrder = y; scene.add(this.m); }
  add(x, z) { this.m.setMatrixAt(this.i % this.n, this.mx.makeTranslation(x, this.y * 0.12, z)); this.i += 1; this.m.count = Math.min(this.i, this.n); this.m.instanceMatrix.needsUpdate = true; }
  step(x, z, gap) { if (this.lx === undefined || Math.hypot(x - this.lx, z - this.lz) > 90) { this.lx = x; this.lz = z; } const d = Math.hypot(x - this.lx, z - this.lz); if (d < gap) return; const n = Math.floor(d / gap); for (let k = 1; k <= n; k += 1) this.add(this.lx + ((x - this.lx) * k) / n, this.lz + ((z - this.lz) * k) / n); this.lx = x; this.lz = z; }
  clear() { this.i = 0; this.m.count = 0; this.lx = undefined; }
}

/** The lab in daylight: renderer, camera, tiled floor and the low sun through tall windows. */
export function createRoom(canvas, { lite }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const ratio = Math.min(window.devicePixelRatio || 1, lite ? 1.6 : 2);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 60, 9000); scene.background = new THREE.Color('#e4e4e0');
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(new RoomEnvironment(), 0.04, 0.1, 100, { size: 64 }); scene.environment = env.texture; scene.environmentIntensity = 0.4;

  const tex = tiles(), F = 9000; tex.repeat.set(F / 560, F / 560);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(F, F).rotateX(-HALF), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0 })); floor.receiveShadow = true; scene.add(floor);
  // low sun through tall windows on the left
  const sun = new THREE.DirectionalLight(0xffeed6, 2.7); sun.position.set(-1500, 1900, -900); sun.castShadow = true; sun.shadow.mapSize.setScalar(lite ? 2048 : 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 1.2; sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -1500, right: 1500, top: 1500, bottom: -1500, near: 200, far: 5200 }); scene.add(sun, new THREE.HemisphereLight(0xdfe9f7, 0xcfcac0, 0.5));
  const hidden = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), frame = new THREE.Group();
  const bar = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 10), hidden); m.position.set(x, y, 0); m.castShadow = true; frame.add(m); };
  for (let i = -3; i <= 3; i += 1) bar(54, 3000, i * 520, 0); bar(4200, 40, 0, 330); bar(4200, 40, 0, -420);
  frame.position.copy(sun.position).multiplyScalar(0.62); frame.lookAt(0, 0, 0); scene.add(frame);
  return { renderer, scene, cam, ratio, sun, frame, floor, dispose() { scene.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); env.dispose(); pm.dispose(); tex.dispose(); renderer.dispose(); } };
}

export function createStage(canvas, { lite, still }) {
  const room = createRoom(canvas, { lite }), { renderer, scene, cam } = room; let { ratio } = room;
  const kit = createKit({ lite: true }), B = createBots(kit), put = (g, s = K) => { g.scale.setScalar(s); scene.add(g); return g; };
  const dog = new Dog({ lite }), kennel = new THREE.Group(); kennel.add(dog.root); put(kennel); dog.settle('ready'); dog.rig.vmax = 1.1;
  const M = { waffle: put(B.waffle(PATHS.waffle), K * 1.12), burger: put(B.burger(PATHS.burger), K * 1.45), burger2: put(B.burger(PATHS.burger2), K * 1.45), burger3: put(B.burger(PATHS.burger3), K * 1.45), patrol: put(B.patrol(), K * 1.12) };
  const hens = [0, 1, 2, 3].map(() => put(B.hen(), K * 1.25)), arms = [0, 1].map(() => put(B.arm(LINK))), blocks = [60, 46, 32].map((s, i) => put(B.block(s / K, i))), ball = put(B.ball()), crate = put(B.crate()), bench = put(B.bench()), pen = put(B.pen());
  const flat = (geo, color, y, opacity = 1) => { const m = new THREE.Mesh(geo.rotateX(-HALF), new THREE.MeshStandardMaterial({ color, roughness: 0.85, transparent: opacity < 1, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.position.y = y; m.receiveShadow = true; scene.add(m); return m; };
  const earth = flat(new THREE.CircleGeometry(222, 60), '#c9b08a', 0.1), goal = flat(new THREE.RingGeometry(92, 104, 64), PATHS.go2, 0.1), scan = flat(new THREE.RingGeometry(46, 53, 48), '#15171c', 0.6); earth.scale.z = 0.86; scan.visible = false;
  const name = new Trail(scene, '#090a0c', 14, 8200, 2), trails = Object.fromEntries(Object.entries(PATHS).map(([id, c]) => [id, new Trail(scene, c, 5, 900, id.length % 2 ? 3 : 4)]));
  const plans = Object.fromEntries(Object.entries(PATHS).map(([id, c]) => [id, new Trail(scene, c, 3.2, 200, 3)]));

  let sim = null, L = null, raf = 0, last = 0, seen = true, look = null, alive = true, W = 1, H = 1, avg = 16, slow = 0;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), v = new THREE.Vector3(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const pick = (u, w) => { ray.setFromCamera(ndc.set(u * 2 - 1, 1 - w * 2), cam); const p = ray.ray.intersectPlane(plane, new THREE.Vector3()); return p ? { x: p.x, y: p.z } : { x: 0, y: 0 }; };

  /** Sizes the view, then places everything by where it should appear on the screen. */
  function layout() {
    W = canvas.clientWidth || 1; H = canvas.clientHeight || 1; renderer.setPixelRatio(ratio); renderer.setSize(W, H, false);
    const wide = W / H > 1.05, pitch = wide ? 0.98 : 1.08, tall = wide ? 900 : (800 * H) / W, d = tall / 2 / Math.tan((13 * Math.PI) / 180);
    cam.aspect = W / H; cam.position.set(0, Math.sin(pitch) * d, Math.cos(pitch) * d); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const p = pick;
    L = wide ? { wide, farm: p(0.865, 0.56), bench: p(0.665, 0.72), goal: p(0.13, 0.76), ball: p(0.6, 0.43), go2: p(0.47, 0.6), waffle: p(0.4, 0.5), burger: p(0.3, 0.83), burger2: p(0.36, 0.76), burger3: p(0.42, 0.83), crate: p(0.29, 0.62), box: [p(0.36, 0.42), p(0.52, 0.84)] }
      : { wide, farm: p(0.75, 0.585), bench: p(0.75, 0.86), goal: p(0.2, 0.89), ball: p(0.36, 0.5), go2: p(0.32, 0.65), waffle: p(0.12, 0.52), burger: p(0.08, 0.74), burger2: p(0.19, 0.77), burger3: p(0.4, 0.76), crate: p(0.11, 0.64), box: [p(0.12, 0.48), p(0.4, 0.86)] };
    // the name, as lines for the robots to follow
    const lines = wide ? ['Bhavish Rai B'] : ['Bhavish', 'Rai B'], units = Math.max(...lines.map((l) => [...l].reduce((a, c) => a + LETTERS[c][0] + 13, 0)));
    const a = p(0.045, wide ? 0.135 : 0.115), b = p(wide ? 0.86 : 0.93, wide ? 0.135 : 0.115), k = (b.x - a.x) / units, x0 = a.x * (wide ? 0.955 : 0.97), path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const strokes = []; let letter = 0;
    lines.forEach((l, row) => { let x = x0; [...l].forEach((c) => { LETTERS[c].slice(1).forEach((s) => { path.setAttribute('d', s); const len = path.getTotalLength(), n = Math.max(1, Math.round((len * k) / 2.5)), pts = Array.from({ length: n + 1 }, (_, i) => { const q = path.getPointAtLength((i / n) * len); return { x: x + q.x * k, y: a.y + (q.y + row * 142) * k }; }); pts.gap = 2.5; pts.letter = letter; strokes.push(pts); }); if (c !== ' ') letter += 1; x += (LETTERS[c][0] + 13) * k; }); });
    L.strokes = strokes; L.textAt = (0.5 - v.set(0, 0, a.y + (100 + (lines.length - 1) * 142) * k).project(cam).y / 2) * H;
    name.m.scale.set(1, 1, 1); name.r = k * 8.6 / 14; name.clear(); Object.values(trails).forEach((t) => t.clear());
    const at = (g, q) => g.position.set(q.x, g.position.y, q.y); at(bench, L.bench); at(earth, L.farm); at(pen, L.farm); at(goal, L.goal);
    dog.rig.teleport(L.go2.x / K, L.go2.y / K, 0.5);
    return L;
  }
  const ink = (x, y) => { const s = name.r; name.mx.makeScale(s, 1, s).setPosition(x, 0.24, y); name.m.setMatrixAt(name.i, name.mx); name.i += 1; name.m.count = name.i; name.m.instanceMatrix.needsUpdate = true; };

  function draw(dt) {
    for (const [id, g] of Object.entries(M)) { const b = sim.bots[id]; g.position.set(b.x, 0, b.y); g.rotation.y = -b.a; if (!sim.writing && b.to) trails[id].step(b.x, b.y, 3.5); else if (!b.to) trails[id].lx = undefined; }
    const g = sim.bots.go2, r = dog.rig;
    if (still) { r.teleport(g.x / K, g.y / K, -g.a); r.pose = r.pose || dog.pose('ready'); dog.update(0.016); } else {
      Object.assign(r.goal, { x: g.x / K, z: g.y / K, yaw: -g.a }); const pose = g.sitTo ? 'rest' : 'ready'; if (dog.want !== pose) { dog.want = pose; dog.pose(pose); }
      dog.lookAt(look && !g.to ? v.set(look.x / K, 0.25, look.y / K) : null); dog.update(Math.max(0.001, dt));
    }
    if (g.to) trails.go2.step(r.p.x * K, r.p.y * K, 3.5); else trails.go2.lx = undefined;
    // planned path: dashes, like the plots
    for (const [id, p] of Object.entries(plans)) { const b = sim.bots[id]; p.clear(); if (!b.to || sim.writing) continue; const pts = [b, b.via, b.to].filter(Boolean); let run = 0; for (let i = 0; i < pts.length - 1; i += 1) { const q = pts[i], w = pts[i + 1], d = Math.hypot(w.x - q.x, w.y - q.y); for (let s = 0; s < d && p.i < 199; s += 5) { run += 5; if (run % 40 < 20) p.add(q.x + ((w.x - q.x) * s) / d, q.y + ((w.y - q.y) * s) / d); } } }
    const o = sim.ball.on, back = dog.root.position.y * K + 40;
    if (o === 'go2') ball.position.set(dog.root.position.x * K, back, dog.root.position.z * K); else if (o === 'waffle') ball.position.set(sim.ball.x, 54, sim.ball.y); else { const y = ball.position.y; ball.vy = y > 22.5 ? (ball.vy || 0) - 900 * dt : 0; ball.position.set(sim.ball.x, Math.max(22.4, y + ball.vy * dt), sim.ball.y); if (still) ball.position.y = 22.4; }
    ball.rotation.z -= (sim.ball.on === 'floor' ? sim.ball.vx : 0) * dt * 0.045; ball.rotation.x += (sim.ball.on === 'floor' ? sim.ball.vy : 0) * dt * 0.045;
    crate.position.set(sim.crate.x, 0, sim.crate.y);
    sim.hens.forEach((h, i) => { const e = hens[i], { body, dot } = e.userData; e.position.set(h.x, 0, h.y); e.rotation.y = -h.a; const peck = sim.scanning && !h.sick ? Math.max(0, Math.sin(sim.t * 2.6 + i * 1.9)) : 0; body.rotation.z = h.sick ? -0.22 : -peck * 0.42; body.position.y = h.sick ? -0.03 : 0; dot.visible = !!h.mark; });
    scan.visible = !!sim.scan; if (sim.scan) { scan.position.set(sim.scan.x, 0.7, sim.scan.y); scan.material.color.set(sim.scan.sick ? PATHS.burger3 : PATHS.burger2); }
    const top = 0.1; const heights = [0, 60 * 0.62, 106 * 0.62];
    sim.blocks.forEach((b, i) => { blocks[i].position.set(L.bench.x + b.x, top * K + (b.stack ? heights[i] * Math.min(1, b.stack * 1.6) : 0) + b.up * 34, L.bench.y + b.y); });
    sim.arms.forEach((m, i) => {
      const e = arms[i], q = e.userData; e.position.set(L.bench.x + m.x, top * K, L.bench.y + m.y);
      const dx = (m.hx - m.x) / K, dz = (m.hy - m.y) / K, bl = m.on === undefined ? 0 : blocks[m.on].position.y / K - top + (blocks[m.on] && [60, 46, 32][m.on] * 0.62) / K, y = bl + 0.12 + m.lift * 0.16 - 0.09, d = Math.hypot(dx, dz), D = Math.min(Math.hypot(d, y), LINK * 1.98), s = Math.atan2(y, d), c = Math.acos(D / (2 * LINK));
      q.yaw.rotation.y = Math.atan2(-dz, dx); q.up.rotation.z = s + c; q.low.rotation.z = -2 * c; q.hand.rotation.z = c - s;
    });
  }
  function tick(n) {
    if (!alive) return; raf = requestAnimationFrame(tick); const dt = Math.min(0.05, (n - (last || n)) / 1000); last = n;
    if (!sim || !seen || document.hidden || !dt) return;
    sim.update(dt); draw(dt); renderer.render(scene, cam); if (api.onFrame) api.onFrame();
    avg += (dt * 1000 - avg) * 0.05; slow = avg > 24 ? slow + 1 : 0; if (slow > 60 && ratio > 0.8) { ratio *= 0.82; slow = 0; renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); }
  }
  const io = new IntersectionObserver((l) => { seen = l[l.length - 1].intersectionRatio >= 0.02; }, { threshold: [0, 0.02, 0.04] }); io.observe(canvas);
  const tall = { go2: 140, waffle: 95, burger: 80, patrol: 100, tutor: 240, crate: 70 };
  const api = {
    layout, ink, pick, get fps() { return 1000 / avg; },
    start(s) { sim = s; if (!raf) raf = requestAnimationFrame(tick); },
    fillName() { name.i = 0; L.strokes.forEach((s) => s.forEach((p) => ink(p.x, p.y))); },
    clearTrails() { Object.values(trails).forEach((t) => t.clear()); },
    lookAt(p) { look = p; },
    /** Screen position above a robot, for its label. */
    where(id) { const b = id === 'tutor' ? L.bench : id === 'crate' ? sim.crate : sim.bots[id]; v.set(b.x, tall[id] || 80, b.y).project(cam); return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H]; },
    onCrate(u, w) { const p = pick(u, w), c = sim.crate; return Math.hypot(p.x - c.x, p.y + 25 - c.y) < 75; },
    dispose() { alive = false; cancelAnimationFrame(raf); io.disconnect(); dog.dispose(); B.dispose(); kit.mats.textures.forEach((t) => t.dispose()); room.dispose(); },
  };
  return api;
}
