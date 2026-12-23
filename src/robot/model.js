// Original quadruped, modelled in code. Units: metres. Axes: +x forward, +y up, +z right.
// Every part is merged per material and per moving link, so the whole robot is ~70 draw calls.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Kinematic constants. The IK, the gait and the on-page dimension labels all read these. */
export const DIM = {
  hipX: 0.2, // body centre to abduction axis, fore/aft
  hipZ: 0.058, // body centre to abduction axis, lateral
  abd: 0.098, // abduction axis to leg plane
  thigh: 0.215,
  shank: 0.215,
  foot: 0.021, // foot pad radius
  stand: 0.315, // body height when standing
  lie: 0.121, // body height when folded
  limits: { abd: [-0.8, 0.8], hip: [-1.75, 1.1], knee: [0.55, 2.68] },
};

export const LEGS = [
  { id: 'FL', sx: 1, sz: -1 },
  { id: 'FR', sx: 1, sz: 1 },
  { id: 'RL', sx: -1, sz: -1 },
  { id: 'RR', sx: -1, sz: 1 },
];

const HALF = Math.PI / 2;
const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz)
  );

// ---------- surface textures (tiny canvases, no downloads) ----------
function noiseTexture(size, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}
const speckle = (lo, hi) => (g, s) => {
  const im = g.createImageData(s, s);
  let seed = 7;
  for (let i = 0; i < im.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const v = lo + ((seed % 1000) / 1000) * (hi - lo);
    im.data[i] = im.data[i + 1] = im.data[i + 2] = v;
    im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
};

export function createMaterials(lite) {
  const grain = noiseTexture(128, speckle(150, 255), 9);
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const bump = lite ? {} : { bumpMap: grain, bumpScale: 0.12 };
  return {
    textures: [grain],
    shell: std({ color: 0xe9e8e2, roughness: 0.52, metalness: 0, ...bump }),
    alu: std({ color: 0xc4c8ca, roughness: 0.36, metalness: 1, roughnessMap: lite ? null : grain }),
    graph: std({ color: 0x5a6066, roughness: 0.42, metalness: 0.88 }),
    poly: std({ color: 0x25282b, roughness: 0.68, metalness: 0, ...bump }),
    rubber: std({ color: 0x191a1c, roughness: 0.94, metalness: 0 }),
    steel: std({ color: 0xa2a6a9, roughness: 0.22, metalness: 1 }),
    brass: std({ color: 0xb08d57, roughness: 0.35, metalness: 1 }),
    glass: lite
      ? std({ color: 0x07080a, roughness: 0.06, metalness: 0.3 })
      : new THREE.MeshPhysicalMaterial({ color: 0x07080a, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, reflectivity: 0.6, envMapIntensity: 0.4 }),
    lens: std({ color: 0x14202b, roughness: 0.04, metalness: 0.85 }),
    signal: std({ color: 0x20100a, roughness: 0.4, emissive: 0xff4a1c, emissiveIntensity: 0, toneMapped: false }),
  };
}

// ---------- part builder: collects geometry by material, then merges ----------
class Part {
  constructor(system) {
    this.system = system;
    this.b = {};
  }
  add(mat, geo, m) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (m) {
      g.applyMatrix4(m);
      if (m.determinant() < 0) {
        const p = g.attributes;
        for (const k of ['position', 'normal', 'uv']) {
          const a = p[k];
          const n = a.itemSize;
          for (let i = 0; i < a.count; i += 3)
            for (let j = 0; j < n; j++) {
              const x = a.array[(i + 1) * n + j];
              a.array[(i + 1) * n + j] = a.array[(i + 2) * n + j];
              a.array[(i + 2) * n + j] = x;
            }
        }
      }
    }
    (this.b[mat] = this.b[mat] || []).push(g);
    return this;
  }
  build(mats) {
    const grp = new THREE.Group();
    grp.userData.system = this.system;
    for (const [k, list] of Object.entries(this.b)) {
      const mesh = new THREE.Mesh(mergeGeometries(list, false), mats[k]);
      mesh.castShadow = k !== 'signal' && k !== 'lens';
      mesh.receiveShadow = true;
      mesh.userData.system = this.system;
      mesh.userData.mat = k;
      grp.add(mesh);
      list.forEach((g) => g.dispose());
    }
    return grp;
  }
}

export function buildRobot({ lite = false } = {}) {
  const mats = createMaterials(lite);
  const Q = lite ? 0.55 : 1;
  const seg = (n) => Math.max(8, Math.round(n * Q));

  // ---------- geometry vocabulary ----------
  const box = (w, h, d, r = 0.003) => new RoundedBoxGeometry(w, h, d, lite ? 1 : 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
  const cyl = (r, h, n = 32, r2 = r) => new THREE.CylinderGeometry(r2, r, h, seg(n), 1); // axis y
  const lathe = (pts, n = 48) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg(n)); // axis y
  const tube = (pts, r, n = 28) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg(n), r, lite ? 6 : 9);
  const plate = (shape, t, bevel = 0.0012, curve = 14) => {
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: t - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel,
      bevelSegments: lite ? 1 : 2, curveSegments: seg(curve),
    });
    g.translate(0, 0, -(t - bevel * 2) / 2);
    return g;
  };
  const poly = (pts) => {
    const s = new THREE.Shape();
    pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])));
    s.closePath();
    return s;
  };
  // polygon with filleted corners
  const fillet = (pts, r, C = THREE.Shape) => {
    const s = new C();
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n];
      const rr = b[2] ?? r;
      const d1 = Math.hypot(a[0] - b[0], a[1] - b[1]), d2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
      const k1 = Math.min(rr / d1, 0.49), k2 = Math.min(rr / d2, 0.49);
      const p1 = [b[0] + (a[0] - b[0]) * k1, b[1] + (a[1] - b[1]) * k1];
      const p2 = [b[0] + (c[0] - b[0]) * k2, b[1] + (c[1] - b[1]) * k2];
      if (i) s.lineTo(...p1);
      else s.moveTo(...p1);
      s.quadraticCurveTo(b[0], b[1], ...p2);
    }
    s.closePath();
    return s;
  };
  const circle = (x, y, r) => {
    const p = new THREE.Path();
    p.absarc(x, y, r, 0, Math.PI * 2, true);
    return p;
  };
  // outline of two circles joined by tangents: the basic form of a link
  const linkShape = (x0, y0, r0, x1, y1, r1) => {
    const d = Math.hypot(x1 - x0, y1 - y0);
    const base = Math.atan2(y1 - y0, x1 - x0);
    const t = Math.acos((r0 - r1) / d);
    const s = new THREE.Shape();
    s.absarc(x0, y0, r0, base + t, base - t + Math.PI * 2, false);
    s.absarc(x1, y1, r1, base - t, base + t, false);
    s.closePath();
    return s;
  };

  // socket-head cap screw, axis +y, head up
  const screwHead = lathe([[0, 0.0004], [0.0011, 0.0004], [0.0013, 0.0026], [0.0021, 0.0026], [0.0025, 0.0021], [0.0025, 0]], 12);
  const screws = (part, list, orient, s = 1) => list.forEach((p) => part.add('steel', screwHead, M(p[0], p[1], p[2], ...orient, s, s, s)));
  const ringPts = (n, r, off = 0) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2 + off) * r, Math.sin((i / n) * Math.PI * 2 + off) * r]);

  // Actuator: finned stator housing, stepped output flange, bolt circle, connector. Axis +y = output side.
  const actuator = (part, R, H, m, { cap = 'graph', body = 'alu', connector = true, fins = 5 } = {}) => {
    const add = (mat, g, mm = new THREE.Matrix4()) => part.add(mat, g, new THREE.Matrix4().multiplyMatrices(m, mm));
    const p = [[0, -H / 2], [R * 0.86, -H / 2], [R * 0.95, -H / 2 + 0.003]];
    const finZone = H * 0.5, y0 = -H / 2 + 0.006, step = finZone / fins;
    for (let i = 0; i < fins; i++) {
      const y = y0 + i * step;
      p.push([R, y], [R, y + step * 0.52], [R * 0.945, y + step * 0.56], [R * 0.945, y + step * 0.96]);
    }
    p.push([R, y0 + finZone], [R, H / 2 - 0.004], [R - 0.002, H / 2 - 0.0015], [R * 0.84, H / 2 - 0.0015], [R * 0.84, H / 2 - 0.004], [R * 0.78, H / 2 - 0.004]);
    add(body, lathe(p, 56));
    // output flange
    add(cap, lathe([[R * 0.79, H / 2 - 0.006], [R * 0.79, H / 2 + 0.001], [R * 0.74, H / 2 + 0.0025], [R * 0.36, H / 2 + 0.0025], [R * 0.33, H / 2], [R * 0.2, H / 2], [0, H / 2]], 48));
    add('steel', lathe([[R * 0.2, H / 2], [R * 0.2, H / 2 + 0.002], [R * 0.12, H / 2 + 0.003], [0, H / 2 + 0.003]], 24));
    ringPts(8, R * 0.6).forEach(([x, z]) => add('steel', screwHead, M(x, H / 2 + 0.0025, z)));
    ringPts(lite ? 6 : 12, R * 0.92, 0.13).forEach(([x, z]) => add('steel', screwHead, M(x, H / 2 - 0.0016, z, 0, 0, 0, 0.7, 0.7, 0.7)));
    // back cover
    add('poly', lathe([[0, -H / 2 - 0.004], [R * 0.6, -H / 2 - 0.004], [R * 0.72, -H / 2 - 0.0015], [R * 0.74, -H / 2 + 0.001]], 40));
    if (connector) {
      add('poly', box(0.016, 0.012, 0.012, 0.002), M(R + 0.004, -H * 0.18, 0));
      add('brass', cyl(0.0035, 0.004, 12), M(R + 0.0125, -H * 0.18, 0, 0, 0, HALF));
    }
  };

  const root = new THREE.Group(); // body frame
  const systems = {}; // id -> [groups]
  const reg = (id, g, dir) => {
    (systems[id] = systems[id] || []).push({ g, home: g.position.clone(), dir: new THREE.Vector3(...dir) });
    return g;
  };
  const mount = (part, dir, parent = root) => {
    const g = part.build(mats);
    parent.add(g);
    return reg(part.system, g, dir);
  };

  // =====================================================================
  // CHASSIS: two pocketed side rails, bulkheads, four abduction actuators
  // =====================================================================
  {
    const c = new Part('chassis');
    const rail = fillet([[-0.148, -0.04], [0.148, -0.04], [0.158, -0.02], [0.158, 0.024], [0.14, 0.038], [-0.14, 0.038], [-0.158, 0.024], [-0.158, -0.02]], 0.006);
    const tri = [[-0.13, -0.028, -0.082, -0.028, -0.13, 0.02], [-0.068, -0.028, -0.068, 0.026, -0.116, 0.026]];
    for (const k of [0, 1]) for (const [ax, ay, bx, by, cx, cy] of tri) {
      const f = k ? -1 : 1;
      const pts = [[ax * f, ay], [bx * f, by], [cx * f, cy]];
      rail.holes.push(fillet(pts, 0.005, THREE.Path));
    }
    rail.holes.push(fillet([[-0.052, -0.026], [0.052, -0.026], [0.052, 0.024], [-0.052, 0.024]], 0.007, THREE.Path));
    for (const s of [-1, 1]) {
      c.add('alu', plate(rail, 0.005), M(0, 0, s * 0.068));
      screws(c, [[-0.146, 0.028], [-0.146, -0.031], [0.146, 0.028], [0.146, -0.031], [-0.06, 0.032], [0.06, 0.032], [-0.06, -0.034], [0.06, -0.034]].map((p) => [p[0], p[1], s * 0.0705]), [s * HALF, 0, 0]);
    }
    for (const s of [-1, 1]) {
      // bulkhead
      const bh = fillet([[-0.062, -0.042], [0.062, -0.042], [0.066, 0], [0.062, 0.04], [-0.062, 0.04], [-0.066, 0]], 0.01);
      [-0.056, 0.056].forEach((z) => bh.holes.push(circle(z, 0, 0.018)));
      c.add('graph', plate(bh, 0.01), M(s * 0.128, 0, 0, 0, HALF, 0));
      for (const z of [-1, 1]) actuator(c, 0.0395, 0.048, M(s * 0.158, 0, z * DIM.hipZ, 0, 0, -s * HALF), { connector: false, fins: 4 });
      // tie plate under the hips and tow eye
      c.add('graph', box(0.05, 0.007, 0.082, 0.003), M(s * 0.158, -0.043, 0));
      c.add('steel', new THREE.TorusGeometry(0.008, 0.002, 8, seg(20)), M(s * 0.188, -0.043, 0, HALF, 0, 0));
    }
    mount(c, [0, 0, 0]);
  }

  // =====================================================================
  // SHELL: matte polymer top cover in three panels plus side covers
  // =====================================================================
  {
    const W = 0.15;
    const panel = (pts, w = W) => plate(fillet(pts, 0.012), w, 0.009, 10);
    const top = new Part('shell');
    // centre panel, front panel, rear panel: 3 mm gaps between them
    top.add('shell', panel([[-0.082, 0.042, 0.002], [0.082, 0.042, 0.002], [0.082, 0.083, 0.002], [0.02, 0.087, 0.05], [-0.082, 0.083, 0.002]]));
    top.add('shell', panel([[0.0855, 0.042, 0.002], [0.176, 0.042, 0.006], [0.19, 0.055], [0.15, 0.076, 0.04], [0.0855, 0.083, 0.002]]));
    top.add('shell', panel([[-0.0855, 0.042, 0.002], [-0.0855, 0.083, 0.002], [-0.15, 0.079, 0.03], [-0.192, 0.062, 0.02], [-0.186, 0.042, 0.006]]));
    // recessed spine with accessory rail
    top.add('poly', box(0.24, 0.006, 0.05, 0.0025), M(-0.012, 0.0855, 0));
    for (const s of [-1, 1]) {
      const r = poly([[-0.0045, 0], [0.0045, 0], [0.0028, 0.0035], [0.0055, 0.0062], [0.0055, 0.0085], [-0.0055, 0.0085], [-0.0055, 0.0062], [-0.0028, 0.0035]]);
      top.add('alu', plate(r, 0.2, 0.0004, 1), M(-0.012, 0.0878, s * 0.0155, 0, HALF, 0));
    }
    for (let i = 0; i < 6; i++) top.add('steel', screwHead, M(-0.102 + i * 0.036, 0.0884, 0, 0, 0, 0, 0.8, 0.8, 0.8));
    // charge port and service button on the spine tail
    top.add('graph', cyl(0.011, 0.004, 28), M(-0.146, 0.0815, 0, 0, 0, 0.1));
    top.add('poly', cyl(0.0075, 0.005, 24), M(-0.146, 0.0822, 0, 0, 0, 0.1));
    // panel screws
    for (const s of [-1, 1]) screws(top, [[0.07, 0.0838, s * 0.06], [-0.07, 0.0838, s * 0.06], [0.1, 0.082, s * 0.06], [-0.1, 0.0826, s * 0.06]], [0, 0, 0], 0.9);
    // status strips along the flanks of the front panel
    for (const s of [-1, 1]) top.add('signal', box(0.034, 0.0032, 0.002, 0.0009), M(0.128, 0.064, s * 0.0752));
    mount(top, [0, 0.17, 0]);

    for (const s of [-1, 1]) {
      const side = new Part('shell');
      const sh = fillet([[-0.1, -0.044], [0.1, -0.044], [0.108, -0.03], [0.108, 0.026], [0.096, 0.039], [-0.096, 0.039], [-0.108, 0.026], [-0.108, -0.03]], 0.01);
      for (let i = 0; i < 6; i++) {
        const x = 0.022 + i * 0.0125;
        sh.holes.push(fillet([[x, -0.026], [x + 0.0055, -0.026], [x + 0.0135, 0.016], [x + 0.008, 0.016]], 0.0024, THREE.Path));
      }
      side.add('shell', plate(sh, 0.007, 0.002), M(0, 0, 0));
      side.add('poly', box(0.105, 0.052, 0.002, 0.001), M(0.055, -0.004, -s * 0.004));
      // the four-contact mark, inlaid: one diagonal joined
      for (const [mx, my] of [[-0.079, 0.018], [-0.055, 0.018], [-0.079, -0.002], [-0.055, -0.002]]) side.add('poly', cyl(0.0052, 0.0016, 24), M(mx, my, s * 0.0034, HALF, 0, 0));
      side.add('poly', box(0.031, 0.0034, 0.0016, 0.0006), M(-0.067, 0.008, s * 0.0034, 0, 0, s * 0.695));
      screws(side, [[-0.098, 0.028], [-0.098, -0.033], [0.098, 0.028], [0.098, -0.033]].map((p) => [p[0], p[1], s * 0.0034]), [s * HALF, 0, 0], 1);
      side.add('graph', box(0.014, 0.006, 0.004, 0.0015), M(-0.03, -0.034, s * 0.0036));
      const g = side.build(mats);
      g.position.z = s * 0.0765;
      root.add(g);
      reg('shell', g, [0, 0.05, s * 0.17]);
    }
  }

  // =====================================================================
  // COMPUTE: finned heat sink over a carrier. BOARDS: stacked controller PCBs
  // =====================================================================
  {
    const p = new Part('compute');
    p.add('graph', box(0.098, 0.016, 0.092, 0.003), M(0.02, 0.004, 0));
    for (let i = 0; i < 13; i++) p.add('alu', box(0.092, 0.018, 0.0022, 0.0008), M(0.02, 0.02, -0.0405 + i * 0.00675));
    p.add('poly', cyl(0.019, 0.004, 32), M(0.02, 0.0305, 0));
    for (let i = 0; i < 7; i++) p.add('poly', box(0.016, 0.0012, 0.006, 0.0005), M(0.02 + Math.cos(i * 0.8976) * 0.0095, 0.0328, Math.sin(i * 0.8976) * 0.0095, 0.35, -i * 0.8976, 0));
    p.add('poly', box(0.012, 0.01, 0.034, 0.0015), M(0.073, 0.004, 0.02));
    p.add('steel', box(0.01, 0.007, 0.014, 0.001), M(0.073, 0.004, -0.024));
    screws(p, [[-0.024, 0.012, 0.041], [-0.024, 0.012, -0.041], [0.064, 0.012, 0.041], [0.064, 0.012, -0.041]], [0, 0, 0]);
    mount(p, [0, 0.085, 0]);

    const b = new Part('boards');
    for (const [y, w] of [[-0.02, 0.1], [-0.0335, 0.088]]) {
      b.add('poly', box(w, 0.0018, 0.084, 0.0006), M(0.02, y, 0));
      let sd = y < -0.03 ? 5 : 11;
      const rnd = () => ((sd = (sd * 16807) % 2147483647) % 1000) / 1000;
      for (let i = 0; i < (lite ? 8 : 22); i++) {
        const big = i < 3;
        b.add(big ? 'graph' : i % 4 ? 'poly' : 'steel', box(big ? 0.015 : 0.0035 + rnd() * 0.004, big ? 0.0026 : 0.002 + rnd() * 0.002, big ? 0.015 : 0.003 + rnd() * 0.003, 0.0005),
          M(0.02 + (rnd() - 0.5) * (w - 0.022), y + 0.002, (rnd() - 0.5) * 0.066));
      }
      for (const s of [-1, 1]) {
        b.add('shell', box(0.03, 0.0055, 0.006, 0.0008), M(0.006, y + 0.0036, s * 0.0375));
        for (const x of [0.024 - w / 2, 0.016 + w / 2]) {
          b.add('brass', cyl(0.0024, 0.0117, 6), M(x, y - 0.0062, s * 0.037));
          b.add('steel', screwHead, M(x, y + 0.001, s * 0.037, 0, 0, 0, 0.8, 0.8, 0.8));
        }
      }
    }
    mount(b, [0, -0.052, 0]);
  }

  // =====================================================================
  // BATTERY: ribbed slide-in pack with latch and rubber landing skids
  // =====================================================================
  {
    const p = new Part('battery');
    p.add('graph', box(0.196, 0.034, 0.104, 0.007), M(0, -0.066, 0));
    for (let i = 0; i < 9; i++) p.add('poly', box(0.005, 0.0375, 0.1065, 0.002), M(-0.072 + i * 0.018, -0.066, 0));
    p.add('poly', box(0.012, 0.022, 0.07, 0.004), M(-0.101, -0.064, 0));
    p.add('alu', box(0.006, 0.008, 0.044, 0.003), M(-0.1085, -0.06, 0));
    for (const s of [-1, 1]) {
      p.add('rubber', box(0.17, 0.011, 0.015, 0.005), M(0, -0.0855, s * 0.036));
      p.add('alu', box(0.15, 0.004, 0.006, 0.0015), M(0, -0.053, s * 0.0545));
    }
    mount(p, [0, -0.15, 0]);
  }

  // =====================================================================
  // HARNESS: compute to hips, compute to head
  // =====================================================================
  {
    const p = new Part('harness');
    for (const l of LEGS) {
      const { sx, sz } = l;
      p.add('poly', tube([[sx * 0.06, 0.036, sz * 0.03], [sx * 0.1, 0.044, sz * 0.045], [sx * 0.15, 0.0475, sz * 0.06], [sx * 0.182, 0.0465, sz * 0.082], [sx * 0.19, 0.03, sz * 0.1]], 0.0038));
      p.add('rubber', tube([[sx * 0.06, 0.036, sz * 0.022], [sx * 0.1, 0.046, sz * 0.036], [sx * 0.15, 0.05, sz * 0.051], [sx * 0.184, 0.049, sz * 0.074]], 0.0026));
      p.add('steel', box(0.007, 0.009, 0.013, 0.0015), M(sx * 0.15, 0.047, sz * 0.056));
      p.add('brass', cyl(0.0052, 0.012, 14), M(sx * 0.062, 0.036, sz * 0.03, 0, 0, HALF));
    }
    p.add('poly', tube([[0.07, 0.04, 0.012], [0.13, 0.046, 0.012], [0.185, 0.052, 0.01], [0.205, 0.06, 0.006]], 0.0034));
    p.add('poly', box(0.15, 0.007, 0.018, 0.003), M(0, 0.037, 0));
    mount(p, [0, 0.118, 0]);
  }

  // =====================================================================
  // HEAD: pan/tilt neck, sensor bar with one main lens, two depth eyes, status light
  // =====================================================================
  const neck = new THREE.Group();
  neck.position.set(0.196, 0.047, 0);
  root.add(neck);
  reg('head', neck, [0.13, 0.03, 0]);
  const pan = new THREE.Group();
  const tilt = new THREE.Group();
  const pupil = new THREE.Group();
  {
    const n = new Part('head');
    n.add('graph', box(0.05, 0.012, 0.058, 0.004), M(-0.018, -0.002, 0));
    n.add('alu', lathe([[0, 0.002], [0.022, 0.002], [0.022, 0.01], [0.0195, 0.0115], [0.0195, 0.014], [0.016, 0.016], [0, 0.016]], 40));
    screws(n, [[-0.034, 0.004, 0.022], [-0.034, 0.004, -0.022]], [0, 0, 0]);
    neck.add(n.build(mats));
    neck.add(pan);

    const y = new Part('head'); // yoke
    y.add('graph', box(0.03, 0.007, 0.052, 0.003), M(0.002, 0.0195, 0));
    for (const s of [-1, 1]) {
      const yk = linkShape(0.002, 0.021, 0.011, 0.016, 0.047, 0.0095);
      y.add('graph', plate(yk, 0.005), M(0, 0, s * 0.0275));
      y.add('steel', cyl(0.0055, 0.003, 20), M(0.016, 0.047, s * 0.0306, HALF, 0, 0));
    }
    pan.add(y.build(mats));
    tilt.position.set(0.016, 0.047, 0);
    pan.add(tilt);

    const h = new Part('head');
    // housing: rounded wedge, split by a seam into front and rear halves
    const prof = (x0, x1, y0a, y1a, y0b, y1b, r) => fillet([[x0, y0a], [x1, y0b], [x1, y1b], [x0, y1a]], r);
    h.add('shell', plate(prof(-0.026, 0.0185, -0.019, 0.026, -0.027, 0.0305, 0.011), 0.05, 0.004), M(0, 0.002, 0));
    for (const s of [-1, 1]) {
      h.add('shell', plate(prof(-0.014, 0.0185, -0.017, 0.022, -0.026, 0.0295, 0.012), 0.032, 0.0085), M(0, 0.002, s * 0.046));
    }
    h.add('shell', box(0.019, 0.059, 0.134, 0.0092), M(0.0305, 0.0035, 0));
    // face: black glass, inset
    h.add('poly', box(0.008, 0.0485, 0.1235, 0.0038), M(0.0387, 0.0035, 0));
    h.add('glass', box(0.0046, 0.0415, 0.1165, 0.0022), M(0.042, 0.0035, 0));
    // main lens barrel
    const lx = 0.0435;
    h.add('alu', lathe([[0.0185, 0], [0.0185, 0.006], [0.0172, 0.0078], [0.0156, 0.0078], [0.0148, 0.004], [0.0148, 0]], 48), M(lx, 0.0035, 0, 0, 0, -HALF));
    h.add('graph', lathe([[0.0149, 0.0045], [0.0125, 0.0022], [0.0118, 0.001], [0, 0.001]], 40), M(lx, 0.0035, 0, 0, 0, -HALF));
    // depth pair and illuminator
    for (const s of [-1, 1]) {
      h.add('graph', lathe([[0.0082, 0], [0.0082, 0.0022], [0.0066, 0.0032], [0.006, 0.0012], [0, 0.0012]], 32), M(0.0438, 0.0035, s * 0.0415, 0, 0, -HALF));
      h.add('lens', new THREE.SphereGeometry(0.0062, seg(20), 10, 0, Math.PI * 2, 0, 1.0), M(0.0432, 0.0035, s * 0.0415, 0, 0, -HALF));
    }
    h.add('signal', box(0.0014, 0.0026, 0.03, 0.0007), M(0.0445, 0.0195, 0.0415));
    // rear vents, side bosses
    for (let i = 0; i < 5; i++) h.add('poly', box(0.004, 0.0024, 0.034, 0.001), M(-0.0255, 0.018 - i * 0.0065, 0));
    for (const s of [-1, 1]) {
      h.add('graph', cyl(0.0125, 0.003, 32), M(0.006, 0.0035, s * 0.0615, HALF, 0, 0));
      ringPts(5, 0.0088).forEach(([a, b]) => h.add('steel', screwHead, M(0.006 + a, 0.0035 + b, s * 0.063, s * HALF, 0, 0, 0.65, 0.65, 0.65)));
    }
    tilt.add(h.build(mats));
    const pg = new Part('head');
    pg.add('lens', new THREE.SphereGeometry(0.0155, seg(36), 14, 0, Math.PI * 2, 0, 0.86), M(-0.0062, 0, 0, 0, 0, -HALF));
    pupil.add(pg.build(mats));
    pupil.position.set(lx + 0.001, 0.0035, 0);
    tilt.add(pupil);
  }

  // =====================================================================
  // LEGS
  // =====================================================================
  const legs = LEGS.map(({ id, sx, sz }) => {
    const abd = new THREE.Group(); // rotates about x
    abd.position.set(sx * DIM.hipX, 0, sz * DIM.hipZ);
    root.add(abd);
    const abdEx = new THREE.Group();
    abd.add(abdEx);
    reg('hips', abdEx, [sx * 0.03, 0, sz * 0.085]);

    // hip carrier with pitch actuator (inboard) and knee actuator (outboard)
    const h = new Part('hips');
    h.add('graph', lathe([[0, -0.006], [0.03, -0.006], [0.031, 0.002], [0.026, 0.006], [0, 0.006]], 40), M(-sx * 0.012, 0, 0, 0, 0, -sx * HALF));
    const arm = fillet([[-0.03, -0.031], [0.024, -0.031], [0.032, 0], [0.024, 0.031], [-0.03, 0.031]], 0.012);
    h.add('graph', plate(arm, 0.014, 0.002), M(0, 0, sz * 0.012));
    h.add('graph', box(0.018, 0.046, 0.034, 0.005), M(-sx * 0.004, 0, sz * 0.004));
    actuator(h, 0.0465, 0.046, M(0, 0, sz * 0.044, sz * HALF, 0, 0), { connector: false });
    h.add('poly', box(0.017, 0.013, 0.015, 0.002), M(-sx * 0.022, 0.044, sz * 0.036, 0, 0, sx * 0.46));
    h.add('brass', cyl(0.004, 0.005, 12), M(-sx * 0.0295, 0.0515, sz * 0.036, 0, 0, sx * 0.46));
    abdEx.add(h.build(mats));

    // thigh frame: origin on the pitch axis, in the leg plane
    const thigh = new THREE.Group();
    thigh.position.set(0, 0, sz * DIM.abd);
    abd.add(thigh);
    const thighEx = new THREE.Group();
    thigh.add(thighEx);
    reg('legs', thighEx, [0, -0.02, sz * 0.21]);

    const t = new Part('legs');
    const L = DIM.thigh;
    const outline = linkShape(0, 0, 0.044, 0, -L, 0.0225);
    const pk = (y0, y1, w0, w1) => fillet([[-w0, y0], [w0, y0], [w1, y1], [-w1, y1]], 0.006, THREE.Path);
    outline.holes.push(pk(-0.058, -0.1, 0.024, 0.02), pk(-0.109, -0.148, 0.019, 0.0155), pk(-0.157, -0.184, 0.0145, 0.012));
    for (const z of [-0.0105, 0.0105]) t.add('alu', plate(outline, 0.005, 0.0012, 20), M(0, 0, z));
    // spacers between plates
    for (const [x, y] of [[-0.021, -0.104], [0.021, -0.104], [-0.016, -0.1525], [0.016, -0.1525], [0.033, -0.032], [-0.033, -0.032]]) {
      t.add('graph', cyl(0.0038, 0.017, 12), M(x, y, 0, HALF, 0, 0));
      for (const s of [-1, 1]) t.add('steel', screwHead, M(x, y, s * 0.013, s * HALF, 0, 0, 1.1, 1.1, 1.1));
    }
    // hub and coaxial knee actuator on the outside
    t.add('graph', cyl(0.036, 0.018, 40), M(0, 0, 0, HALF, 0, 0));
    actuator(t, 0.0415, 0.03, M(0, 0, sz * 0.028, sz * HALF, 0, 0), { connector: false, fins: 3 });
    // knee bearing caps
    for (const s of [-1, 1]) {
      t.add('graph', lathe([[0, 0.0045], [0.0125, 0.0045], [0.0155, 0.003], [0.0165, 0]], 32), M(0, -L, s * 0.0128, s * HALF, 0, 0));
      t.add('steel', cyl(0.0062, 0.0022, 6), M(0, -L, s * 0.0182, HALF, 0, 0));
    }
    // knee stop bumper + cable clipped to the rear edge
    t.add('rubber', box(0.008, 0.016, 0.015, 0.003), M(0.0205, -L + 0.034, 0));
    t.add('rubber', tube([[-0.036, 0.022, sz * 0.006], [-0.045, -0.02, sz * 0.004], [-0.0375, -0.075, 0], [-0.0315, -0.13, 0], [-0.026, -0.172, 0], [-0.0215, -0.196, sz * 0.002]], 0.0029));
    for (const [x, y] of [[-0.0365, -0.082], [-0.0292, -0.146]]) t.add('poly', box(0.01, 0.007, 0.011, 0.002), M(x + 0.002, y, 0, 0, 0, 0.12));
    thighEx.add(t.build(mats));

    // knee drive: crank at the hip, push rod down the thigh, lever on the shank (a true parallelogram)
    const crank = new THREE.Group();
    thighEx.add(crank);
    const rod = new THREE.Group();
    thighEx.add(rod);
    const rp = new Part('legs');
    rp.add('steel', cyl(0.0032, L - 0.022, 12), M(0, -L / 2, 0));
    for (const y of [0, -L]) {
      rp.add('graph', cyl(0.0068, 0.0072, 20), M(0, y, 0, HALF, 0, 0));
      rp.add('steel', cyl(0.0032, 0.0115, 12), M(0, y, 0, HALF, 0, 0));
      rp.add('graph', cyl(0.0046, 0.014, 6), M(0, y + (y ? 0.013 : -0.013), 0));
    }
    rod.add(rp.build(mats));

    // shank frame: origin on the knee axis
    const knee = new THREE.Group();
    knee.position.y = -L;
    thighEx.add(knee);
    const k = new Part('legs');
    const S = DIM.shank;
    // forged shank: slight forward bow, lever behind the knee
    const s = new THREE.Shape();
    s.moveTo(-0.0125, 0.0125);
    s.bezierCurveTo(-0.004, 0.0215, 0.0135, 0.0165, 0.0165, 0.002);
    s.bezierCurveTo(0.0205, -0.03, 0.0175, -0.08, 0.0105, -0.13);
    s.lineTo(0.0072, -S + 0.036);
    s.lineTo(-0.0072, -S + 0.036);
    s.bezierCurveTo(-0.0085, -0.13, -0.0105, -0.09, -0.0125, -0.05);
    s.bezierCurveTo(-0.014, -0.03, -0.0165, -0.018, -0.0165, -0.004);
    s.closePath();
    const slot = new THREE.Path();
    slot.moveTo(0.0088, -0.03);
    slot.bezierCurveTo(0.0118, -0.06, 0.0092, -0.09, 0.0052, -0.122);
    slot.bezierCurveTo(-0.001, -0.128, -0.0036, -0.122, -0.0042, -0.112);
    slot.bezierCurveTo(-0.0052, -0.08, -0.0072, -0.055, -0.0068, -0.034);
    slot.bezierCurveTo(-0.003, -0.024, 0.0068, -0.022, 0.0088, -0.03);
    s.holes.push(slot);
    k.add('graph', plate(s, 0.0145, 0.0028, 16));
    k.add('poly', plate(s.clone().holes.length ? new THREE.Shape(slot.getPoints(10)) : s, 0.006, 0), M(0, 0, 0));
    const lever = linkShape(0, 0, 0.0125, -0.0215, 0.0125, 0.0066);
    for (const z of [-0.0058, 0.0058]) k.add('graph', plate(lever, 0.0036, 0.0008), M(0, 0, z));
    k.add('steel', cyl(0.0085, 0.0158, 28), M(0, 0, 0, HALF, 0, 0));
    // polymer shin guard
    const guard = new THREE.Shape();
    guard.moveTo(0.0175, -0.028);
    guard.bezierCurveTo(0.0225, -0.055, 0.0195, -0.09, 0.013, -0.132);
    guard.lineTo(0.0095, -0.131);
    guard.bezierCurveTo(0.0148, -0.09, 0.0175, -0.06, 0.0142, -0.03);
    guard.closePath();
    k.add('shell', plate(guard, 0.0215, 0.0018), M(0.0008, 0, 0));
    knee.add(k.build(mats));

    // foot: aluminium ferrule, load cell collar, rubber pad
    const footEx = new THREE.Group();
    knee.add(footEx);
    reg('feet', footEx, [0, -0.065, 0]);
    const f = new Part('feet');
    const R = DIM.foot;
    f.add('alu', lathe([[0, -S + 0.052], [0.0098, -S + 0.052], [0.0112, -S + 0.05], [0.0112, -S + 0.036], [0.0128, -S + 0.034], [0.0128, -S + 0.026], [0.0165, -S + 0.0155], [0.0165, -S + 0.009], [0, -S + 0.009]], 32));
    f.add('steel', lathe([[0.0118, -S + 0.0455], [0.0118, -S + 0.0425]], 32));
    for (const z of [-1, 1]) f.add('steel', screwHead, M(0, -S + 0.042, z * 0.011, z * HALF, 0, 0, 0.9, 0.9, 0.9));
    f.add('rubber', new THREE.SphereGeometry(R, seg(30), seg(20)), M(0, -S, 0));
    for (let i = -1; i <= 1; i++) f.add('rubber', new THREE.TorusGeometry(Math.sqrt(R * R - (i * 0.0075) ** 2) - 0.0004, 0.0013, 6, seg(30)), M(0, -S, i * 0.0075));
    footEx.add(f.build(mats));

    return { id, sx, sz, abd, thigh, knee, crank, rod, footEx };
  });

  // Each subsystem gets its own material clones so it can be lit independently.
  const matSets = {};
  root.traverse((o) => {
    if (!o.isMesh) return;
    const id = o.userData.system;
    const set = (matSets[id] = matSets[id] || {});
    const k = o.userData.mat;
    if (k === 'signal') o.material = mats.signal;
    else o.material = set[k] = set[k] || mats[k].clone();
    o.material.userData.base = o.material.userData.base || o.material.color.clone();
  });

  return {
    root, legs, neck, pan, tilt, pupil, systems, mats, matSets,
    setKnee(leg, q) {
      leg.knee.rotation.z = q;
      // lever pin in thigh frame: rotates with the shank; the rod keeps its orientation
      const a = Math.atan2(0.0125, -0.0215) + q, r = 0.02487;
      leg.rod.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
      leg.crank.rotation.z = q;
    },
    /** e: 0..1. reach: per-subsystem multiplier, so an inspected part can come further out. */
    setExplode(e, reach = {}) {
      for (const [id, list] of Object.entries(systems)) for (const s of list) s.g.position.copy(s.home).addScaledVector(s.dir, e * (reach[id] ?? 1));
    },
    dispose() {
      root.traverse((o) => o.isMesh && o.geometry.dispose());
      Object.values(matSets).forEach((s) => Object.values(s).forEach((m) => m.dispose()));
      mats.textures.forEach((t) => t.dispose());
      Object.values(mats).forEach((m) => m.dispose && m.dispose());
    },
  };
}
