// Test track for the Research and About sections. One height function feeds both the mesh and the
// foot planner, so what you see is exactly what the robot steps on.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const CELL = 0.2;
export const TRACK = { x0: 11.6, cells: 27, rows: 6 };
export const TRACK_END = TRACK.x0 + TRACK.cells * CELL;
const Z0 = (-TRACK.rows / 2) * CELL;

const hash = (i, j) => {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
// zones, in cells: plates 0-4, blocks 5-12, ramp 13-17, deck 18-20, steps 21-26
const TOP = 0.13;
function cellHeight(i, j) {
  if (i < 5) return 0.012;
  if (i < 13) return 0.012 + Math.round(hash(i, j) * 4) * 0.0125;
  if (i < 18) return null; // ramp
  if (i < 21) return TOP;
  return Math.max(0.012, TOP - 0.04 * (1 + Math.floor((i - 21) / 2)));
}
const rampH = (u) => 0.012 + (TOP - 0.012) * u;

/** Ground height at world x,z. */
export function ground(x, z) {
  const i = Math.floor((x - TRACK.x0) / CELL), j = Math.floor((z - Z0) / CELL);
  if (i < 0 || i >= TRACK.cells || j < 0 || j >= TRACK.rows) return 0;
  const h = cellHeight(i, j);
  return h === null ? rampH((x - TRACK.x0 - 13 * CELL) / (5 * CELL)) : h;
}
/** Move a foothold off the edge of a block. */
ground.snap = (v) => {
  const i = Math.floor((v.x - TRACK.x0) / CELL);
  if (i < -1 || i > TRACK.cells) return;
  const m = 0.03;
  const lx = v.x - TRACK.x0 - i * CELL;
  if (!(i >= 13 && i < 18)) v.x += lx < m ? m - lx : lx > CELL - m ? CELL - m - lx : 0;
  if (i >= 5 && i < 13) {
    const j = Math.floor((v.z - Z0) / CELL), lz = v.z - Z0 - j * CELL;
    v.z += lz < m ? m - lz : lz > CELL - m ? CELL - m - lz : 0;
  }
};

export function createTrack() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0.05 });
  const cells = [];
  for (let i = 0; i < TRACK.cells; i++) for (let j = 0; j < TRACK.rows; j++) {
    const h = cellHeight(i, j);
    if (h !== null) cells.push([i, j, h]);
  }
  const D = 0.2;
  const mesh = new THREE.InstancedMesh(new RoundedBoxGeometry(CELL - 0.004, D, CELL - 0.004, 2, 0.006), mat, cells.length);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  cells.forEach(([i, j, h], n) => {
    m.makeTranslation(TRACK.x0 + (i + 0.5) * CELL, h - D / 2, Z0 + (j + 0.5) * CELL);
    mesh.setMatrixAt(n, m);
    const v = 0.36 + (h / TOP) * 0.26 + hash(j, i) * 0.05;
    mesh.setColorAt(n, c.setRGB(v, v * 1.015, v * 1.02));
  });
  const s = new THREE.Shape();
  const x0 = TRACK.x0 + 13 * CELL, L = 5 * CELL;
  s.moveTo(0.002, -0.08); s.lineTo(L - 0.002, -0.08); s.lineTo(L - 0.002, TOP); s.lineTo(0.002, 0.012); s.closePath();
  const ramp = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: TRACK.rows * CELL - 0.004, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: 0x8d9293, roughness: 0.85 }));
  ramp.position.set(x0, 0, Z0 + 0.002);
  // grip strips across the ramp
  const strips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.0024, TRACK.rows * CELL - 0.06), new THREE.MeshStandardMaterial({ color: 0x2a2d2f, roughness: 0.95 }), 9);
  const slope = Math.atan2(TOP - 0.012, L);
  for (let k = 0; k < 9; k++) {
    const u = (k + 0.5) / 9;
    m.makeRotationZ(slope).setPosition(x0 + u * L, rampH(u) + 0.0003, 0);
    strips.setMatrixAt(k, m);
  }
  [mesh, ramp, strips].forEach((o) => {
    o.receiveShadow = true;
    o.frustumCulled = false;
    g.add(o);
  });
  return g;
}
