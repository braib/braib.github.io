// The helical spring from the report, under a press. Sizes are in millimetres; the sums are the ones in the report's script.
import { clamp, createWorld, THREE } from './world';
import { solid } from './props';

export const WIRE = 14, COILS = 10, FREE = 200, SHEAR = 79000, MAX = 45;
/** Force in newtons and shear stress in MPa for a squeeze y and a mean diameter D, both in mm. */
export function load(y, D) { const F = (y * SHEAR * WIRE ** 4) / (8 * D ** 3 * COILS), C = D / WIRE, k = (4 * C - 1) / (4 * C - 4) + 0.615 / C; return { F, stress: (8 * F * C * k) / (Math.PI * WIRE ** 2) }; }
const S = 2.15, SEG = 460, RIM = 14;
export async function createSpring(canvas, { lite, still, emit }) {
  const w = createWorld(canvas, { lite, still, K: 330 }), g = w.put(new THREE.Group()), geo = new THREE.BufferGeometry(), pos = new Float32Array((SEG + 1) * RIM * 3), nor = new Float32Array(pos.length), idx = []; g.scale.setScalar(S);
  for (let i = 0; i < SEG; i += 1) for (let j = 0; j < RIM; j += 1) { const a = i * RIM + j, b = i * RIM + ((j + 1) % RIM), c = a + RIM, d = b + RIM; idx.push(a, b, c, b, d, c); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setIndex(idx);
  const steel = new THREE.MeshStandardMaterial({ color: '#aeb3b9', metalness: 0.55, roughness: 0.32, side: THREE.DoubleSide }), coil = new THREE.Mesh(geo, steel); coil.castShadow = coil.receiveShadow = true; coil.frustumCulled = false; g.add(coil);
  const dark = '#2b2e35', head = new THREE.Group(); g.add(head, solid(new THREE.CylinderGeometry(74, 78, 16, 48), dark, 0, 8, 0), solid(new THREE.BoxGeometry(250, 10, 150), '#1f77d0', 0, -1, 0)); head.add(solid(new THREE.CylinderGeometry(70, 70, 14, 48), dark, 0, 7, 0), solid(new THREE.CylinderGeometry(20, 20, 160, 32), '#c9ccd0', 0, 94, 0)); [-108, 108].forEach((x) => g.add(solid(new THREE.CylinderGeometry(8, 8, 330, 20), '#8b8f96', x, 165, 0))); g.add(solid(new THREE.BoxGeometry(250, 34, 90), '#1f77d0', 0, 322, 0));
  const s = { y: 0, D: 70, to: { y: 0, D: 70 }, t: 0, v: 0, held: null, key: '' }, cold = new THREE.Color('#aeb3b9'), warm = new THREE.Color('#f0a02c'), hot = new THREE.Color('#d5302a'), col = new THREE.Color();
  function shape(y, D) {
    const H = FREE - y, R = D / 2, r = WIRE / 2, turns = COILS + 1; for (let i = 0; i <= SEG; i += 1) { const a = (i / SEG) * turns, th = a * Math.PI * 2, cy = a < 0.5 ? r : a > turns - 0.5 ? H - r : r + ((a - 0.5) / COILS) * (H - 2 * r), c = Math.cos(th), q = Math.sin(th); for (let j = 0; j < RIM; j += 1) { const f = (j / RIM) * Math.PI * 2, u = Math.cos(f), v = Math.sin(f), n = (i * RIM + j) * 3; nor[n] = c * u; nor[n + 1] = v; nor[n + 2] = q * u; pos[n] = c * (R + r * u); pos[n + 1] = 16 + cy + r * v; pos[n + 2] = q * (R + r * u); } }
    geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true; head.position.y = 16 + H;
  }
  w.onLayout = ({ wide, W, H }) => { Object.assign(w.aim, { pitch: 0.3, y: wide ? 350 : 460, tall: wide ? 1080 : Math.max(1350, (900 * H) / W) }); w.snap(); const p = w.pick(wide ? 0.5 : 0.5, 0.86); g.position.set(p ? p.x : 0, 0, 0); };
  w.onUpdate = (dt) => {
    s.t += dt; if (s.demo && s.t > 1.2) { s.demo = false; api.set({ y: 35 }); }
    const k = still ? 1 : 1 - Math.exp(-dt * 6), a = s.to.y - s.y, b = s.to.D - s.D; s.y += a * k; s.D += b * k; if (Math.abs(a) < 0.01) s.y = s.to.y; if (Math.abs(b) < 0.01) s.D = s.to.D; const key = `${s.y.toFixed(2)}|${s.D.toFixed(2)}`; if (key === s.key) return s.demo ? undefined : false; s.key = key; shape(s.y, s.D);
    const q = load(s.y, s.D).stress / 420; col.copy(cold).lerp(warm, clamp(q * 1.6, 0, 1)).lerp(hot, clamp(q * 1.7 - 0.9, 0, 1)); steel.color.copy(col); if (api.chart) api.chart(s.y, s.D); return true;
  };
  const api = {
    world: w, state: s, chart: null, start() { s.demo = !still; if (still) this.set({ y: 35 }); else this.set({ y: 0 }); },
    set(o) { Object.assign(s.to, o); s.to.y = clamp(s.to.y, 0, MAX); emit({ y: Math.round(s.to.y), D: s.to.D }); },
    pointer(type, u, v) { if (type === 'up') { s.held = null; return false; } if (type === 'down') { const x = w.toScreen(new THREE.Vector3(g.position.x, 300, 0))[0] / w.size.W; if (Math.abs(u - x) > (w.size.wide ? 0.15 : 0.34)) return false; s.held = [v, s.to.y]; s.demo = false; return true; } if (!s.held) return false; api.set({ y: s.held[1] + (v - s.held[0]) * 150 }); return true; },
    dispose() { w.dispose(); },
  };
  w.layout(); w.snap(); w.start(); return api;
}
