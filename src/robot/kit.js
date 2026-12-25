// The shared parts kit. Every robot is built from the same materials, fasteners, actuators, cables and
// electronics, so all four hold up in a close-up. Units: metres. Axes: +x forward, +y up, +z right.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const HALF = Math.PI / 2;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
/** 0 before a, 1 after b, eased in between. */
export const ramp = (t, a, b) => { const u = clamp((t - a) / (b - a), 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); };

/** Critically damped spring: quick attack, no overshoot. */
export class Damp {
  constructor(v = 0, w = 10) { this.x = v; this.t = v; this.v = 0; this.w = w; }
  step(dt, w = this.w) {
    const f = 1 + 2 * dt * w, oo = w * w, d = 1 / (f + dt * dt * oo);
    const x = (f * this.x + dt * this.v + dt * dt * oo * this.t) * d;
    this.v = (this.v + dt * oo * (this.t - this.x)) * d;
    this.x = x;
    return x;
  }
  set(v) { this.x = this.t = v; this.v = 0; }
}

/** Transform helper: position, rotation, scale. */
export const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz)
  );

// ---------- surface textures (drawn once on small canvases, no downloads) ----------
const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, repeat = 1, srgb = false) => {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
export const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) % 10000) / 10000;

function speckle(size, lo, hi, repeat) {
  const [c, g] = canvas(size), im = g.createImageData(size, size), r = rng(7);
  for (let i = 0; i < im.data.length; i += 4) { im.data[i] = im.data[i + 1] = im.data[i + 2] = lo + r() * (hi - lo); im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0);
  return tex(c, repeat);
}
/** Turned and brushed metal: fine parallel lines along one axis. */
function brushed(repeat) {
  const [c, g] = canvas(256), r = rng(19);
  g.fillStyle = '#b4b4b4'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) { const v = 140 + r() * 100; g.fillStyle = `rgba(${v},${v},${v},.55)`; g.fillRect(0, y, 256, 1); }
  return tex(c, repeat);
}
/** Solder mask with traces, vias, pads and component outlines. */
function pcbTexture(base, trace) {
  const [c, g] = canvas(1024), r = rng(41);
  g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
  g.strokeStyle = trace; g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 0; i < 90; i++) {
    let x = Math.round(r() * 64) * 16, y = Math.round(r() * 64) * 16;
    const bus = 1 + Math.floor(r() * 5), hor = r() > 0.5, len = 60 + r() * 260, off = (r() > 0.5 ? 1 : -1) * (20 + r() * 70);
    g.lineWidth = bus === 1 ? 7 : 2.6;
    for (let b = 0; b < bus; b++) {
      const o = b * 8;
      g.beginPath();
      if (hor) { g.moveTo(x, y + o); g.lineTo(x + len, y + o); g.lineTo(x + len + Math.abs(off), y + o + off); g.lineTo(x + len + Math.abs(off) + 60, y + o + off); }
      else { g.moveTo(x + o, y); g.lineTo(x + o, y + len); g.lineTo(x + o + off, y + len + Math.abs(off)); g.lineTo(x + o + off, y + len + Math.abs(off) + 60); }
      g.stroke();
    }
  }
  for (let i = 0; i < 420; i++) {
    const x = r() * 1024, y = r() * 1024;
    g.fillStyle = '#9d8a5a'; g.beginPath(); g.arc(x, y, 3.4, 0, 7); g.fill();
    g.fillStyle = '#0c0f0e'; g.beginPath(); g.arc(x, y, 1.5, 0, 7); g.fill();
  }
  g.strokeStyle = 'rgba(226,230,226,.55)'; g.lineWidth = 2;
  for (let i = 0; i < 36; i++) g.strokeRect(r() * 980, r() * 980, 14 + r() * 40, 10 + r() * 22);
  return tex(c, 1, true);
}

/** One canvas holds every printed label on a robot. */
class Labels {
  constructor(size) {
    [this.c, this.g] = canvas(size);
    this.size = size; this.x = 4; this.y = 4; this.row = 0;
    this.tex = tex(this.c, 1, true);
  }
  /** Returns the uv rectangle and the aspect ratio of the printed text. */
  add(text, { color = '#e9e9e4', px = 40, weight = 600, box } = {}) {
    const g = this.g, lines = text.split('\n');
    g.font = `${weight} ${px}px Martian, monospace`;
    const pad = box ? px * 0.4 : 3;
    const w = Math.ceil(Math.max(...lines.map((l) => g.measureText(l).width)) + pad * 2), h = Math.ceil(px * 1.24 * lines.length + pad * 2);
    if (this.x + w > this.size) { this.x = 4; this.y += this.row + 6; this.row = 0; }
    if (box) { g.fillStyle = box; g.fillRect(this.x, this.y, w, h); }
    g.fillStyle = color; g.textBaseline = 'middle';
    lines.forEach((l, i) => g.fillText(l, this.x + pad, this.y + pad + px * 1.24 * (i + 0.52)));
    const s = this.size, uv = [this.x / s, 1 - (this.y + h) / s, (this.x + w) / s, 1 - this.y / s];
    this.x += w + 6; this.row = Math.max(this.row, h);
    this.tex.needsUpdate = true;
    return { uv, aspect: w / h };
  }
}

export function createMaterials(lite) {
  const grain = speckle(128, 150, 255, 9), brush = brushed(2), labels = new Labels(lite ? 1024 : 2048);
  const pcb = pcbTexture('#14231f', '#1f3a32');
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const bump = lite ? {} : { bumpMap: grain, bumpScale: 0.1 };
  const phys = (o) => (lite ? std({ color: o.color, roughness: o.roughness, metalness: o.metalness }) : new THREE.MeshPhysicalMaterial(o));
  return {
    textures: [grain, brush, pcb, labels.tex], labels,
    shell: phys({ color: 0xdfdfd9, roughness: 0.46, metalness: 0, clearcoat: 0.22, clearcoatRoughness: 0.42, ...bump }),
    shell2: phys({ color: 0x3b4145, roughness: 0.5, metalness: 0.05, clearcoat: 0.2, clearcoatRoughness: 0.4, ...bump }),
    alu: std({ color: 0xa4a9ac, roughness: 0.45, metalness: 1, roughnessMap: lite ? null : brush }),
    graph: std({ color: 0x4b5156, roughness: 0.46, metalness: 0.9, roughnessMap: lite ? null : grain }),
    poly: std({ color: 0x212426, roughness: 0.66, metalness: 0, ...bump }),
    rubber: std({ color: 0x151617, roughness: 0.93, metalness: 0 }),
    steel: std({ color: 0xb0b4b6, roughness: 0.3, metalness: 1 }),
    brass: std({ color: 0xb8935a, roughness: 0.32, metalness: 1 }),
    copper: std({ color: 0xc07a4e, roughness: 0.3, metalness: 1 }),
    pcb: std({ color: 0xffffff, map: pcb, roughness: 0.5, metalness: 0.12 }),
    chip: std({ color: 0x141517, roughness: 0.42, metalness: 0.1 }),
    red: std({ color: 0xa5301a, roughness: 0.5, metalness: 0 }),
    glass: phys({ color: 0x07080a, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, reflectivity: 0.6, envMapIntensity: 0.5 }),
    lens: std({ color: 0x14202b, roughness: 0.04, metalness: 0.85 }),
    decal: std({ color: 0xffffff, map: labels.tex, transparent: true, roughness: 0.6, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false }),
    signal: std({ color: 0x20100a, roughness: 0.4, emissive: 0xff4a1c, emissiveIntensity: 0, toneMapped: false }),
  };
}

// ---------- part builder: collects geometry by material, then merges ----------
export class Part {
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
      mesh.castShadow = !['signal', 'lens', 'decal', 'glass', 'pcb', 'chip', 'brass', 'copper'].includes(k);
      mesh.receiveShadow = true;
      mesh.userData.system = this.system;
      mesh.userData.mat = k;
      grp.add(mesh);
      list.forEach((g) => g.dispose());
    }
    return grp;
  }
}

/** Everything needed to build one robot at one quality level. */
export function createKit({ lite = false } = {}) {
  const mats = createMaterials(lite);
  const Q = lite ? 0.55 : 1;
  const seg = (n) => Math.max(8, Math.round(n * Q));
  // ---------- geometry vocabulary ----------
  const box = (w, h, d, r = 0.003) => new RoundedBoxGeometry(w, h, d, lite ? 1 : 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
  const cyl = (r, h, n = 32, r2 = r) => new THREE.CylinderGeometry(r2, r, h, seg(n), 1); // axis y
  // a profile that starts on the axis may run either way: it is turned so that the faces point outwards
  const lathe = (p0, n = 48) => { const pts = p0[0][0] === 0 && p0[p0.length - 1][1] < p0[0][1] ? [...p0].reverse() : p0; return new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg(n)); }; // axis y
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
    const k = Math.max(1, R / 0.046);
    ringPts(8, R * 0.6).forEach(([x, z]) => add('steel', screwHead, M(x, H / 2 + 0.0025, z, 0, 0, 0, k, k, k)));
    ringPts(lite ? 6 : 12, R * 0.92, 0.13).forEach(([x, z]) => add('steel', screwHead, M(x, H / 2 - 0.0016, z, 0, 0, 0, 0.7 * k, 0.7 * k, 0.7 * k)));
    // back cover
    add('poly', lathe([[0, -H / 2 - 0.004], [R * 0.6, -H / 2 - 0.004], [R * 0.72, -H / 2 - 0.0015], [R * 0.74, -H / 2 + 0.001]], 40));
    if (connector) {
      add('poly', box(0.016, 0.012, 0.012, 0.002), M(R + 0.004, -H * 0.18, 0));
      add('brass', cyl(0.0035, 0.004, 12), M(R + 0.0125, -H * 0.18, 0, 0, 0, HALF));
    }
  };

  /** Printed label. h = text height in metres; lies in the xy plane facing +z before m is applied. */
  const label = (part, text, h, m, o) => {
    const { uv, aspect } = mats.labels.add(text, o), n = text.split('\n').length;
    const g = new THREE.PlaneGeometry(h * n * aspect, h * n), a = g.attributes.uv;
    for (let i = 0; i < 4; i++) a.setXY(i, a.getX(i) ? uv[2] : uv[0], a.getY(i) ? uv[3] : uv[1]);
    part.add('decal', g, m);
  };
  /** Curved cover swept along x. sec(x) = {w, h, y, z, n}: a superelliptic arch over the span (span: the share of the arch to build, -1..1); full = closed limb with end caps. */
  const loft = (a, b, sec, { t = 0.0025, nx = 14, nu = 28, full = false, span = [-1, 1] } = {}) => {
    nx = Math.max(4, Math.round(nx * (lite ? 0.6 : 1))); nu = Math.max(12, Math.round(nu * (lite ? 0.6 : 1)));
    const pos = [], uv = [], idx = [], c = (v, e) => Math.sign(v) * Math.abs(v) ** e;
    const grid = (o, flip) => {
      const base = pos.length / 3;
      for (let i = 0; i <= nx; i++) {
        const x = a + ((b - a) * i) / nx, q = sec(x);
        for (let j = 0; j <= nu; j++) {
          const th = full ? (j / nu) * Math.PI * 2 : HALF * (span[0] + (j / nu) * (span[1] - span[0])), e = 2 / (q.n || 3);
          pos.push(x, (q.y || 0) + c(Math.cos(th), e) * (q.h - o), (q.z || 0) + c(Math.sin(th), e) * (q.w - o));
          uv.push((i / nx) * 2, (j / nu) * 2);
        }
      }
      for (let i = 0; i < nx; i++) for (let j = 0; j < nu; j++) {
        const p0 = base + i * (nu + 1) + j, p1 = p0 + 1, q0 = p0 + nu + 1, q1 = q0 + 1;
        if (flip) idx.push(p0, q0, p1, p1, q0, q1); else idx.push(p0, p1, q0, p1, q1, q0);
      }
      return base;
    };
    const out = grid(0, false), inn = full ? 0 : grid(t, true);
    const quad = (A, B, C, D) => {
      const k = pos.length / 3;
      for (const v of [A, B, C, D]) { pos.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); uv.push(0, 0); }
      idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
    for (const [i, f] of [[0, 1], [nx, 0]]) {
      if (full) {
        const q = sec(i ? b : a), k = pos.length / 3;
        pos.push(i ? b : a, q.y || 0, q.z || 0); uv.push(0, 0);
        for (let j = 0; j <= nu; j++) { const v = (out + i * (nu + 1) + j) * 3; pos.push(pos[v], pos[v + 1], pos[v + 2]); uv.push(0, 0); }
        for (let j = 0; j < nu; j++) idx.push(k, ...(f ? [k + 2 + j, k + 1 + j] : [k + 1 + j, k + 2 + j]));
      } else for (let j = 0; j < nu; j++) {
        const o = i * (nu + 1) + j;
        if (f) quad(out + o, inn + o, inn + o + 1, out + o + 1); else quad(out + o + 1, inn + o + 1, inn + o, out + o);
      }
    }
    if (!full) for (let i = 0; i < nx; i++) for (const [j, f] of [[0, 0], [nu, 1]]) {
      const o0 = i * (nu + 1) + j, o1 = o0 + nu + 1;
      if (f) quad(out + o0, inn + o0, inn + o1, out + o1); else quad(out + o1, inn + o1, inn + o0, out + o0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    if (full) { // hide the seam: average the first and last column
      const N = g.attributes.normal;
      for (let i = 0; i <= nx; i++) {
        const A = i * (nu + 1), B = A + nu, v = [0, 1, 2].map((k) => N.array[A * 3 + k] + N.array[B * 3 + k]), l = Math.hypot(...v) || 1;
        for (const q of [A, B]) N.setXYZ(q, v[0] / l, v[1] / l, v[2] / l);
      }
    }
    return g;
  };
  /** Ball bearing seen from the side: two races, a shield and balls. Axis +y. */
  const bearing = (part, r, h, m) => {
    const add = (k, g, mm = new THREE.Matrix4()) => part.add(k, g, new THREE.Matrix4().multiplyMatrices(m, mm));
    add('steel', lathe([[r * 0.86, -h / 2], [r, -h / 2 + 0.0006], [r, h / 2 - 0.0006], [r * 0.86, h / 2], [r * 0.83, h / 2 - 0.0012]], 48));
    add('poly', lathe([[r * 0.84, h / 2 - 0.0014], [r * 0.62, h / 2 - 0.0014]], 40));
    add('steel', lathe([[r * 0.63, h / 2 - 0.0012], [r * 0.6, h / 2], [r * 0.45, h / 2], [r * 0.45, -h / 2]], 40));
  };
  /** Circular cable connector with a knurled ring. Axis +y, cable leaves at +y. */
  const connector = (part, r, m) => {
    const add = (k, g, mm = new THREE.Matrix4()) => part.add(k, g, new THREE.Matrix4().multiplyMatrices(m, mm));
    add('steel', lathe([[0, 0], [r, 0], [r, r * 0.5], [r * 0.9, r * 0.6]], 24));
    add('graph', cyl(r * 1.12, r * 1.1, lite ? 10 : 18), M(0, r * 1.2, 0));
    add('poly', lathe([[r * 0.95, r * 1.75], [r * 0.8, r * 2.5], [r * 0.55, r * 3.2], [0, r * 3.2]], 20));
  };

  return { lite, mats, seg, box, cyl, lathe, tube, plate, poly, fillet, circle, linkShape, screwHead, screws, ringPts, actuator, label, loft, bearing, connector, THREE, M };
}
