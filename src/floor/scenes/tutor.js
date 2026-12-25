// The tutor: a table, two arms, a face on a screen, and four parts for a tower. Used by the opening and by the story.
import { THREE } from './world';
import { reach, solid } from './props';

const L = 0.34, H = 0.075;
export const PARTS = [['Yellow', 0.31, '#f2b01e'], ['Green', 0.24, '#3c9d55'], ['Blue', 0.17, '#1f77d0'], ['Red', 0.1, '#d5302a']];
/** The robot has a smaller copy of the parts, in a row in front of its arms. */
export const HEIGHT = H, TOP = 0.1, TOWER = [0, 0.3], TWIN = 0.7, ROW = [0.25, 0.02, -0.17, -0.3], ROWZ = -0.13;
export function createTutor(B) {
  const g = new THREE.Group(), arms = [-0.52, 0.52].map((x) => { const m = B.arm(L); m.position.set(x, TOP, -0.28); g.add(m); return m; }); g.add(B.bench());
  const hold = arms.map((m, i) => ({ p: new THREE.Vector3(m.position.x + (i ? -0.12 : 0.12), 0.5, -0.02), to: new THREE.Vector3(m.position.x + (i ? -0.12 : 0.12), 0.5, -0.02), home: new THREE.Vector3(m.position.x + (i ? -0.12 : 0.12), 0.5, -0.02) }));
  const face = new THREE.Group(), blue = new THREE.MeshBasicMaterial({ color: '#8fe3ff' }); face.position.set(0, 0.62, -0.5); face.add(solid(new THREE.BoxGeometry(0.5, 0.32, 0.03), '#1b1d22')); g.add(face, solid(new THREE.BoxGeometry(0.03, 0.5, 0.03), '#1b1d22', 0, 0.32, -0.53), solid(new THREE.BoxGeometry(0.2, 0.02, 0.14), '#1b1d22', 0, 0.11, -0.53));
  const flat = (geo) => { const m = new THREE.Mesh(geo, blue); m.position.z = 0.017; face.add(m); return m; }, eyes = [-0.1, 0.1].map((x) => { const e = flat(new THREE.CircleGeometry(0.042, 28)); e.position.x = x; e.position.y = 0.035; return e; });
  const smile = flat(new THREE.TorusGeometry(0.06, 0.008, 8, 28, Math.PI)), open = flat(new THREE.CircleGeometry(0.03, 24)); smile.rotation.z = Math.PI; smile.position.y = -0.045; open.position.y = -0.075;
  const make = (k) => PARTS.map(([, s, c]) => { const m = solid(new THREE.BoxGeometry(s * k, H * k, s * k), c); g.add(m); return m; }), blocks = make(1), twins = make(TWIN), home = (i) => [ROW[i], TOP + (H * TWIN) / 2, ROWZ]; twins.forEach((m, i) => m.position.set(...home(i))); let mood = 'calm', t = 0;
  return {
    g, arms, blocks, twins, home, face, hold,
    mood(m) { mood = m; },
    /** Puts the fingers of arm i around (x, y, z) at once. */
    touch(i, x, y, z) { const m = arms[i]; reach(m, L, x - m.position.x, y + 0.13 - 0.19, z - m.position.z); },
    update(dt, still, look = 0) {
      t += dt; const wink = !still && Math.sin(t * 1.3) > 0.985 ? 0.1 : 1, k = still ? 1 : 1 - Math.exp(-dt * 7);
      const sy = { calm: 1, listen: 1.25, think: 0.45, talk: 1, happy: 0.55 }[mood], up = mood === 'think' ? 0.02 : 0; eyes.forEach((e, i) => { e.scale.y += (sy * wink - e.scale.y) * (wink < 1 ? 1 : k); e.position.x += ((i ? 0.1 : -0.1) + look * 0.04 + (mood === 'think' ? 0.025 : 0) - e.position.x) * k; e.position.y += (0.035 + up - e.position.y) * k; });
      const talk = mood === 'talk'; smile.visible = !talk; open.visible = talk; smile.scale.set(mood === 'happy' ? 1.25 : mood === 'think' ? 0.5 : 0.85, mood === 'happy' ? 1.1 : mood === 'think' ? 0.1 : 0.5, 1); open.scale.set(1.1, still ? 0.6 : 0.35 + 0.65 * Math.abs(Math.sin(t * 9)), 1);
      hold.forEach((h, i) => { h.p.lerp(h.to, still ? 1 : 1 - Math.exp(-dt * 3.4)); this.touch(i, h.p.x, h.p.y, h.p.z); });
    },
  };
}
