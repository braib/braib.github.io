// Small things on tables: each one is a group that stands on y = 0, with a function that moves it.
import { THREE } from './world';

const HALF = Math.PI / 2, std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
export const solid = (geo, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(geo, typeof m === 'string' ? std(m) : m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; return q; };
/** Two equal links to a point in front of the arm. */
export const reach = (arm, L, x, y, z) => { const J = arm.userData, d = Math.hypot(x, z), D = Math.min(L * 1.98, Math.max(0.02, Math.hypot(d, y))), a = Math.atan2(y, d), c = Math.acos(D / (2 * L)); J.yaw.rotation.y = Math.atan2(-z, x); J.up.rotation.z = a + c; J.low.rotation.z = -2 * c; J.hand.rotation.z = c - a; };
class Helix extends THREE.Curve { getPoint(u) { const a = u * Math.PI * 14; return new THREE.Vector3(48 * Math.cos(a), u * 170, 48 * Math.sin(a)); } }
export function spring() {
  const g = new THREE.Group(), coil = solid(new THREE.TubeGeometry(new Helix(), 260, 9, 10), std('#aeb3b9', { metalness: 0.9, roughness: 0.3 }), 0, 9, 0), mass = solid(new THREE.CylinderGeometry(66, 66, 54, 40), '#2b2e35'); g.add(coil, mass);
  return { g, move(t) { const y = 0.78 + 0.2 * Math.cos(t * 3.2); coil.scale.y = y; mass.position.y = 9 + 170 * y + 27; } };
}
export function plant() {
  const g = new THREE.Group(); g.add(solid(new THREE.CylinderGeometry(58, 42, 78, 32), '#b5633c', 0, 39, 0), solid(new THREE.CylinderGeometry(52, 52, 8, 32), '#4a3426', 0, 76, 0), solid(new THREE.TorusGeometry(46, 6, 10, 24, Math.PI), '#2b2e35', 96, 150, 0), solid(new THREE.CylinderGeometry(6, 6, 150, 10), '#2b2e35', 142, 75, 0));
  const leaves = Array.from({ length: 9 }, (_, i) => { const l = new THREE.Group(), m = solid(new THREE.SphereGeometry(1, 14, 10), i % 2 ? '#3c9d55' : '#2f8a48', 0, 62, 0); m.scale.set(17, 64, 5); l.add(m); l.position.y = 78; l.rotation.y = i * 2.4; g.add(l); return l; }), drops = Array.from({ length: 6 }, () => { const m = solid(new THREE.SphereGeometry(6, 12, 8), std('#2f8fe0', { roughness: 0.15 })); g.add(m); return m; });
  return { g, move(t) { const wet = 0.5 + 0.5 * Math.sin(t * 0.7), on = Math.cos(t * 0.7) > 0; leaves.forEach((l, i) => { l.rotation.z = 0.35 + (1 - wet) * 0.55 + (i % 3) * 0.12 + 0.03 * Math.sin(t * 2 + i); }); drops.forEach((d, i) => { const u = (t * 1.5 + i / 6) % 1; d.visible = on; d.position.set(50, 150 - u * 72, 0); }); } };
}
export function doorCam() {
  const g = new THREE.Group(), led = new THREE.Mesh(new THREE.SphereGeometry(6, 12, 8), new THREE.MeshBasicMaterial({ color: '#e6262e' })); led.position.set(38, 172, 44);
  g.add(solid(new THREE.CylinderGeometry(9, 9, 120, 12), '#8b8f96', 0, 60, 0), solid(new THREE.BoxGeometry(110, 74, 84), '#f1f0ea', 0, 150, 0), solid(new THREE.CylinderGeometry(25, 25, 22, 28).rotateX(HALF), '#16171a', 0, 150, 48), led);
  return { g, move(t) { g.rotation.y = 0.6 * Math.sin(t * 0.8); led.visible = t % 1 < 0.6; } };
}
