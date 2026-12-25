// The electrical chain inside every robot: switch, contactor, power board, robot PC, motor controllers, IMU,
// and the cables between them. All of it is a function of the boot clock, so any moment can be drawn directly.
import * as THREE from 'three';
import { HALF, M, Part, clamp, ramp } from './kit';

const OFF = { green: 0x0d1c12, amber: 0x23160a, orange: 0x26100a, white: 0x1b1d1e };
const ON = { green: 0x7dff9a, amber: 0xffb64a, orange: 0xff5a26, white: 0xf4f6ff };

/** Small indicator lamps of one module, drawn in one call. */
export class Leds {
  constructor() { this.list = []; }
  add(x, y, z, color = 'green', w = 0.0022, d = w, h = 0.0012) {
    this.list.push({ m: M(x, y, z, 0, 0, 0, w, h, d), color, v: -1 });
    return this.list.length - 1;
  }
  build(parent) {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), Math.max(1, this.list.length));
    this.mesh.count = this.list.length;
    this.c = new THREE.Color(); this.c2 = new THREE.Color();
    this.list.forEach((l, i) => { this.mesh.setMatrixAt(i, l.m); this.set(i, 0); });
    parent.add(this.mesh);
  }
  set(i, v, color) {
    const l = this.list[i];
    if (color && color !== l.color) { l.color = color; l.v = -1; }
    if (Math.abs(l.v - v) < 0.01) return;
    l.v = v;
    this.mesh.setColorAt(i, this.c.set(OFF[l.color]).lerp(this.c2.set(ON[l.color]), v));
    this.mesh.instanceColor.needsUpdate = true;
  }
}

/** Cable whose jacket shows what is travelling through it. uv.x runs along the cable, uv.y holds its delay. */
function flowMaterial(base, color) {
  const m = base.clone();
  m.userData.u = { uHead: { value: -1 }, uGain: { value: 0 }, uPulse: { value: 0 }, uColor: { value: new THREE.Color(color) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlow=uv;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFlow;uniform float uHead,uGain,uPulse;uniform vec3 uColor;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float h=uHead-vFlow.y, x=vFlow.x;
        float cur=step(x,h)*(.16+.84*pow(.5+.5*sin((x*5.-uHead*3.2)*6.283),6.))+exp(-pow((h-x)*16.,2.));
        float pul=exp(-pow((x-h)*9.,2.))+exp(-pow((x-2.3+h)*9.,2.));
        totalEmissiveRadiance+=uColor*uGain*mix(cur,pul,uPulse);`);
  };
  m.customProgramCacheKey = () => 'flow';
  return m;
}

export function createWires(kit, system, mat, color) {
  const p = new Part(system), M0 = new THREE.Matrix4();
  const material = flowMaterial(kit.mats[mat], color);
  return {
    u: material.userData.u,
    add(pts, r, delay = 0) {
      const g = kit.tube(pts, r, 40), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, delay);
      p.add('flow', g, M0);
    },
    build(parent) {
      const g = p.build({ flow: material });
      parent.add(g);
      return g;
    },
  };
}

/** Boot screen of the robot PC, drawn on a canvas and shown on its front panel. */
function createScreen() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  let last = '';
  const draw = (time, name) => {
    const bios = clamp(Math.floor((time - 2.75) / 0.28), 0, 4), load = clamp((time - 4) / 1.5, 0, 1);
    const k = time < 2.6 ? 'off' : time < 4 ? `b${bios}` : time < 5.6 ? `l${Math.round(load * 40)}` : 'on';
    if (k === last) return;
    last = k;
    g.fillStyle = k === 'off' ? '#050606' : '#0c0f11';
    g.fillRect(0, 0, 512, 256);
    if (k !== 'off') {
      g.textBaseline = 'middle';
      if (k[0] === 'b') {
        g.fillStyle = '#f0f0ec'; g.font = '600 30px Martian, monospace'; g.fillText('FIRMWARE', 28, 42);
        g.font = '500 26px Martian, monospace';
        ['CPU', 'MEMORY', 'STORAGE', 'BOOT DISK'].forEach((l, i) => {
          if (i >= bios) return;
          g.fillStyle = '#b4babc'; g.fillText(l, 28, 96 + i * 40);
          g.fillStyle = '#8fe0a4'; g.fillText(i === 3 ? 'FOUND' : 'OK', 360, 96 + i * 40);
        });
      } else {
        g.fillStyle = '#ff4a1c'; g.strokeStyle = '#ff4a1c'; g.lineWidth = 8;
        g.beginPath(); g.moveTo(92, 74); g.lineTo(44, 122); g.stroke();
        for (const [x, y] of [[44, 74], [92, 74], [44, 122], [92, 122]]) { g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); }
        g.fillStyle = '#f0f0ec'; g.font = '600 50px Martian, monospace'; g.fillText('BhaviOS', 132, 100);
        g.fillStyle = '#33393d'; g.fillRect(32, 184, 448, 12);
        g.fillStyle = k === 'on' ? '#8fe0a4' : '#f0f0ec'; g.fillRect(32, 184, 448 * (k === 'on' ? 1 : load), 12);
        g.fillStyle = '#b4babc'; g.font = '500 22px Martian, monospace'; g.fillText(k === 'on' ? name.toUpperCase() : 'STARTING', 32, 222);
      }
    }
    t.needsUpdate = true;
  };
  draw(0, '');
  return { t, draw };
}

/**
 * place: { switch, contactor, power, pc, ctrl, imu } as matrices in the parent frame, each lying flat with +y out.
 * joints: labels in the order the controllers answer. reg(id, group, dir): registers a part for inspection.
 */
export function createPowertrain(kit, parent, { place, joints, name, reg, supply = 'BATTERY', rows = 2, scale = 1 }) {
  const { box, cyl, lathe, screwHead, screws, label, lite, tube } = kit;
  const anchors = {}, groups = {};
  const mod = (id, system, dir, build) => {
    const g = new THREE.Group(), p = new Part(system), leds = new Leds();
    place[id].decompose(g.position, g.quaternion, g.scale);
    g.scale.multiplyScalar(scale);
    const extra = build(p, leds, g) || {};
    g.add(p.build(kit.mats));
    if (leds.list.length) leds.build(g);
    g.traverse((o) => { if (o.isMesh) { o.userData.system = system; } });
    parent.add(g);
    if (dir) reg(system, g, dir);
    anchors[id] = g;
    groups[id] = { g, leds, ...extra };
  };

  // ---------- main switch: guarded toggle lever on an engraved plate ----------
  mod('switch', 'powerboard', null, (p, leds, g) => {
    p.add('graph', box(0.034, 0.0035, 0.056, 0.0012), M(0, 0.0012, 0));
    p.add('shell', box(0.0305, 0.0012, 0.0525, 0.0005), M(0, 0.0033, 0));
    screws(p, [[-0.0125, 0.0036, -0.0235], [0.0125, 0.0036, -0.0235], [-0.0125, 0.0036, 0.0235], [0.0125, 0.0036, 0.0235]], [0, 0, 0], 0.8);
    p.add('steel', cyl(0.0082, 0.0028, 6), M(0, 0.005, 0.002));
    p.add('graph', lathe([[0.0066, 0.006], [0.0066, 0.0086], [0.005, 0.0098], [0.0036, 0.0098], [0.003, 0.008], [0, 0.008]], 32), M(0, 0, 0.002));
    for (const s of [-1, 1]) p.add('red', box(0.0032, 0.0115, 0.03, 0.0014), M(s * 0.0128, 0.0085, 0.002));
    label(p, 'ON', 0.0042, M(0, 0.0041, -0.0125, -HALF, 0, 0), { color: '#15181a' });
    label(p, 'OFF', 0.0042, M(0, 0.0041, 0.0165, -HALF, 0, 0), { color: '#15181a' });
    label(p, 'MAIN POWER', 0.0027, M(0, 0.0041, 0.0222, -HALF, 0, 0), { color: '#15181a' });
    p.add('graph', cyl(0.0034, 0.0016, 20), M(0, 0.0042, -0.0205));
    leds.add(0, 0.0052, -0.0205, 'orange', 0.0036, 0.0036);
    const lever = new THREE.Group(), lp = new Part('powerboard');
    lever.position.set(0, 0.0078, 0.002);
    lp.add('steel', lathe([[0, 0], [0.0021, 0], [0.0019, 0.006], [0.0024, 0.0145], [0.0036, 0.0185], [0.0034, 0.0205], [0.002, 0.0218], [0, 0.022]], 28));
    lp.add('steel', new THREE.SphereGeometry(0.0036, 20, 12));
    lever.add(lp.build(kit.mats));
    g.add(lever);
    return { lever };
  });

  // ---------- contactor: two studs and a bridge that closes ----------
  mod('contactor', 'battery', [0, 0.05, 0], (p, leds, g) => {
    p.add('poly', box(0.034, 0.016, 0.03, 0.002), M(0, 0.008, 0));
    p.add('graph', box(0.02, 0.003, 0.018, 0.001), M(0, 0.0165, 0));
    p.add('copper', cyl(0.0052, 0.009, 24), M(0, 0.021, 0));
    for (const s of [-1, 1]) {
      p.add('copper', box(0.013, 0.0022, 0.009, 0.0006), M(s * 0.018, 0.0172, 0));
      p.add('steel', cyl(0.0034, 0.0062, 6), M(s * 0.0205, 0.0205, 0));
      p.add('steel', cyl(0.0019, 0.0095, 12), M(s * 0.0205, 0.0215, 0));
      p.add('brass', cyl(0.0026, 0.0014, 16), M(s * 0.0128, 0.0189, 0));
      p.add('poly', box(0.0022, 0.012, 0.024, 0.0008), M(s * 0.0092, 0.0215, 0));
    }
    label(p, 'K1', 0.0046, M(0, 0.011, 0.0152), { color: '#e9e9e4' });
    label(p, `${supply} +`, 0.0022, M(0, 0.0055, 0.0152), { color: '#a9afb1' });
    leds.add(0.012, 0.0112, 0.0153, 'amber', 0.0018, 0.0008, 0.0018);
    const bridge = new THREE.Group(), bp = new Part('battery');
    bp.add('copper', box(0.031, 0.002, 0.0072, 0.0006), M(0, 0, 0));
    for (const s of [-1, 1]) bp.add('brass', cyl(0.0024, 0.0014, 16), M(s * 0.0128, -0.0014, 0));
    bp.add('poly', box(0.01, 0.0035, 0.0105, 0.0008), M(0, 0.0018, 0));
    bridge.add(bp.build(kit.mats));
    g.add(bridge);
    return { bridge };
  });

  // ---------- power board: input stage and three regulators ----------
  mod('power', 'powerboard', [0, 0.07, 0], (p, leds) => {
    const W = 0.062, D = 0.1;
    p.add('pcb', box(W, 0.0018, D, 0.0005), M());
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      p.add('brass', cyl(0.0026, 0.006, 6), M(x * (W / 2 - 0.004), -0.0036, z * (D / 2 - 0.004)));
      p.add('steel', screwHead, M(x * (W / 2 - 0.004), 0.0008, z * (D / 2 - 0.004), 0, 0, 0, 0.9, 0.9, 0.9));
    }
    // input: terminal block, fuse, bulk capacitors
    p.add('poly', box(0.022, 0.0105, 0.011, 0.001), M(-0.012, 0.006, -0.0405));
    for (const s of [-1, 1]) { p.add('brass', cyl(0.0024, 0.002, 14), M(-0.012 + s * 0.0052, 0.0112, -0.0405)); p.add('steel', box(0.0036, 0.0006, 0.0008, 0.0002), M(-0.012 + s * 0.0052, 0.0123, -0.0405)); }
    p.add('steel', cyl(0.0022, 0.0125, 14), M(0.0135, 0.0045, -0.0405, 0, 0, HALF));
    for (const s of [-1, 1]) p.add('brass', box(0.003, 0.0058, 0.0052, 0.0004), M(0.0135 + s * 0.0068, 0.0036, -0.0405));
    for (const [x, z] of [[-0.021, -0.024], [-0.0095, -0.024], [0.002, -0.024]]) {
      p.add('chip', lathe([[0, 0.0122], [0.0042, 0.0122], [0.0048, 0.0116], [0.0048, 0.0022], [0.0044, 0.0018], [0.0048, 0.0013], [0.0048, 0.0005]], 28), M(x, 0.0008, z));
      p.add('alu', cyl(0.0041, 0.0004, 28), M(x, 0.0131, z));
    }
    p.add('chip', box(0.0085, 0.0016, 0.0085, 0.0003), M(0.018, 0.0017, -0.024));
    // three regulators
    const vs = ['24V', '12V', '5V'];
    vs.forEach((v, i) => {
      const z = -0.005 + i * 0.0175;
      p.add('graph', box(0.0125, 0.0072, 0.0125, 0.0016), M(-0.0175, 0.0046, z));
      label(p, ['220', '100', '4R7'][i], 0.0032, M(-0.0175, 0.0083, z, -HALF, 0, 0), { color: '#b9bec0' });
      p.add('chip', box(0.0074, 0.0014, 0.0074, 0.0003), M(-0.0035, 0.0016, z));
      p.add('steel', box(0.0052, 0.0002, 0.0052, 0.0001), M(-0.0035, 0.0024, z));
      for (let k = 0; k < 4; k++) p.add(k % 2 ? 'brass' : 'steel', box(0.0021, 0.0013, 0.0013, 0.0002), M(0.0046 + (k % 2) * 0.0033, 0.0014, z - 0.0042 + k * 0.0026));
      p.add('chip', box(0.0044, 0.0018, 0.003, 0.0003), M(0.0125, 0.0017, z - 0.003));
      p.add('shell', box(0.0075, 0.0062, 0.0112, 0.0006), M(0.0245, 0.0038, z));
      for (let k = 0; k < 3; k++) p.add('brass', cyl(0.0007, 0.0034, 6), M(0.0245, 0.0076, z - 0.0032 + k * 0.0032));
      label(p, v, 0.0032, M(0.0135, 0.001, z + 0.0034, -HALF, 0, 0));
      leds.add(0.0135, 0.0016, z + 0.0068, 'green', 0.0024, 0.0014);
    });
    label(p, 'POWER BOARD', 0.0026, M(-0.0035, 0.001, 0.0445, -HALF, 0, 0));
  });

  // ---------- robot PC: sealed, fanless, finned ----------
  const screen = createScreen();
  mod('pc', 'computer', [0, 0.11, 0], (p, leds, g) => {
    const W = 0.104, D = 0.1;
    p.add('graph', box(W, 0.02, D, 0.0024), M(0, 0.01, 0));
    p.add('alu', box(W - 0.004, 0.003, D - 0.034, 0.0008), M(0, 0.0212, -0.0145));
    const n = lite ? 13 : 19;
    for (let i = 0; i < n; i++) p.add('alu', box(0.0019, 0.0145, D - 0.036, 0.0007), M(-W / 2 + 0.005 + (i * (W - 0.01)) / (n - 1), 0.029, -0.0145));
    for (const x of [-1, 1]) for (const z of [-0.0445, 0.0445]) p.add('steel', screwHead, M(x * (W / 2 - 0.0045), z < 0 ? 0.0226 : 0.0198, z, 0, 0, 0, 1.1, 1.1, 1.1));
    // front deck: screen, lamps
    p.add('poly', box(0.05, 0.0022, 0.0262, 0.0008), M(-0.0145, 0.0207, 0.0338));
    label(p, 'ROBOT PC', 0.0036, M(0.0312, 0.0202, 0.026, -HALF, 0, 0), { color: '#d7dadb' });
    ['PWR', 'DISK', 'BUS'].forEach((l, i) => {
      label(p, l, 0.0025, M(0.0345, 0.0202, 0.0322 + i * 0.0052, -HALF, 0, 0), { color: '#a9afb1' });
      leds.add(0.0262, 0.0204, 0.0322 + i * 0.0052, i ? 'amber' : 'green', 0.0028, 0.0018);
    });
    // connector edge
    const z = D / 2;
    for (const x of [-0.04, -0.0225]) {
      p.add('steel', box(0.0152, 0.0124, 0.006, 0.0008), M(x, 0.0098, z - 0.0022));
      p.add('chip', box(0.0112, 0.0084, 0.0008, 0.0004), M(x, 0.0096, z + 0.0009));
      for (let k = 0; k < 6; k++) p.add('brass', box(0.0007, 0.0022, 0.0004, 0.0001), M(x - 0.0036 + k * 0.00145, 0.0122, z + 0.0014));
      leds.add(x - 0.0062, 0.0152, z + 0.0011, 'green', 0.0016, 0.0005, 0.0014);
      leds.add(x + 0.0062, 0.0152, z + 0.0011, 'amber', 0.0016, 0.0005, 0.0014);
    }
    for (const y of [0.0065, 0.0135]) { p.add('steel', box(0.0128, 0.005, 0.006, 0.0006), M(-0.0045, y, z - 0.002)); p.add('chip', box(0.0106, 0.003, 0.0006, 0.0002), M(-0.0045, y, z + 0.0012)); }
    for (const x of [0.0125, 0.0265, 0.0405]) {
      p.add('steel', lathe([[0.0056, 0], [0.0056, 0.0042], [0.0044, 0.0046], [0.0042, 0.0014], [0, 0.0014]], 28), M(x, 0.01, z - 0.0008, HALF, 0, 0));
      for (let k = 0; k < 5; k++) p.add('brass', cyl(0.0005, 0.0024, 6), M(x + Math.cos(k * 1.2566) * 0.0024, 0.01 + Math.sin(k * 1.2566) * 0.0024, z + 0.0014, HALF, 0, 0));
    }
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.0455, 0.02275), new THREE.MeshBasicMaterial({ map: screen.t, toneMapped: false }));
    s.position.set(-0.0145, 0.0219, 0.0338);
    s.rotation.x = -HALF;
    g.add(s);
  });

  // ---------- motor controllers: one driver channel per joint ----------
  const n = joints.length, cols = Math.ceil(n / rows);
  mod('ctrl', 'controllers', [0, 0.075, 0], (p, leds) => {
    const W = 0.064, D = 0.112;
    p.add('pcb', box(W, 0.0018, D, 0.0005), M(0, 0, 0, 0, Math.PI, 0));
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      p.add('brass', cyl(0.0026, 0.006, 6), M(x * (W / 2 - 0.0035), -0.0036, z * (D / 2 - 0.0035)));
      p.add('steel', screwHead, M(x * (W / 2 - 0.0035), 0.0008, z * (D / 2 - 0.0035), 0, 0, 0, 0.85, 0.85, 0.85));
    }
    const pitch = (D - 0.012) / cols, k = Math.min(1, pitch / 0.0166);
    joints.forEach((_, i) => {
      const r = Math.floor(i / cols), c = i % cols, side = rows === 1 ? 1 : r ? 1 : -1;
      const x = side * 0.0145, z = -D / 2 + 0.006 + (c + 0.5) * pitch;
      p.add('chip', box(0.0098 * k, 0.0016, 0.0098 * k, 0.0003), M(x - side * 0.0035, 0.0017, z));
      p.add('steel', box(0.0062 * k, 0.0003, 0.0062 * k, 0.0001), M(x - side * 0.0035, 0.0026, z));
      for (let q = 0; q < 3; q++) p.add('chip', box(0.003, 0.0011, 0.0036 * k, 0.0002), M(x + side * 0.0044, 0.0014, z + (q - 1) * 0.0044 * k));
      p.add('shell', box(0.0058, 0.0056, 0.0102 * k, 0.0006), M(x + side * 0.0116, 0.0037, z));
      for (let q = 0; q < 3; q++) p.add('brass', box(0.003, 0.0012, 0.0012 * k, 0.0002), M(x + side * 0.0139, 0.0038, z + (q - 1) * 0.003 * k));
      label(p, `J${i + 1}`, 0.0028 * k, M(x - side * 0.0118, 0.001, z - 0.0026 * k, -HALF, 0, 0));
      leds.add(x - side * 0.0118, 0.0016, z + 0.0018 * k, 'green', 0.0026, 0.0018);
    });
  });

  // ---------- inertial unit ----------
  mod('imu', 'sensors', [0, 0.06, 0], (p, leds) => {
    p.add('alu', box(0.018, 0.0085, 0.018, 0.0012), M(0, 0.0042, 0));
    for (const [x, z] of [[-1, -1], [1, 1]]) p.add('steel', screwHead, M(x * 0.0065, 0.0082, z * 0.0065, 0, 0, 0, 0.75, 0.75, 0.75));
    label(p, 'IMU', 0.0034, M(-0.001, 0.0087, 0.0008, -HALF, 0, 0), { color: '#15181a' });
    p.add('poly', box(0.007, 0.0045, 0.004, 0.0006), M(0, 0.0038, -0.0102));
    leds.add(0.0062, 0.0087, -0.0058, 'green', 0.0018, 0.0018);
  });

  const G = groups;
  const chain = (g, i, t, at) => g.leds.set(i, ramp(t, at, at + 0.07));
  return {
    anchors, screen, tube,
    /** Draws the electrical state at boot time t. After READY call it with a large t. */
    set(t, wires) {
      G.switch.lever.rotation.x = 0.42 - 0.84 * ramp(t, -0.1, 0.05);
      chain(G.switch, 0, t, 0.05);
      G.contactor.bridge.position.y = 0.0213 + 0.0036 * (1 - ramp(t, 0.5, 0.56));
      chain(G.contactor, 0, t, 0.5);
      for (let i = 0; i < 3; i++) chain(G.power, i, t, 1.9 + i * 0.2);
      chain(G.pc, 0, t, 2.55);
      const disk = t > 2.9 && t < 5.6 ? 0.25 + 0.75 * (Math.sin(t * 41) * Math.sin(t * 23) > 0 ? 1 : 0) : t >= 5.6 ? 0.35 : 0;
      G.pc.leds.set(1, disk);
      chain(G.pc, 2, t, 6);
      for (let i = 3; i < 7; i++) G.pc.leds.set(i, t > 6 ? (Math.sin(t * (17 + i * 3)) > -0.2 ? 1 : 0.2) : 0);
      for (let i = 0; i < n; i++) chain(G.ctrl, i, t, 7 + (i / n) * 0.85);
      chain(G.imu, 0, t, 8.05);
      screen.draw(t, name);
      if (wires) {
        const { power, bus } = wires, live = t < 13;
        power.u.uHead.value = (t - 1.5) * 1.5;
        power.u.uGain.value = t < 1.5 ? 0 : live ? 1.5 * (1 - 0.75 * ramp(t, 5.5, 7)) : 0.16;
        bus.u.uPulse.value = 1;
        bus.u.uHead.value = t < 6 ? -1 : live ? (t - 6) * 2.2 : ((t - 6) * 0.8) % 5;
        bus.u.uGain.value = t < 6 ? 0 : live ? 1.8 : 0.7;
      }
    },
    dispose() { screen.t.dispose(); Object.values(G).forEach((m) => m.leds.mesh && m.leds.mesh.dispose()); },
  };
}
