// Papers lie on the floor. The TurtleBot with the arm fetches the one that is chosen.
import { pause } from '../queue';
import { clamp, createWorld, THREE, turn } from './world';
import { solid } from './props';
import { PATHS } from '../paths';
import { createKit } from '../../robot/kit';
import { createBots } from '../bots';

const HALF = Math.PI / 2, SPEED = 560;
function sheet(title, kind, color) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 620; c.height = 840; g.fillStyle = '#fff'; g.fillRect(0, 0, 620, 840); g.fillStyle = color; g.fillRect(0, 0, 620, 92); g.fillStyle = '#fff'; g.font = '700 38px Atkinson, sans-serif'; g.fillText(kind, 40, 60);
  g.fillStyle = '#15171c'; g.font = 'condensed 640 66px Archivo, "Arial Narrow", sans-serif'; let line = '', y = 176; title.split(' ').forEach((q) => { if (g.measureText(line + q).width > 540) { g.fillText(line, 40, y); y += 68; line = ''; } line += `${q} `; }); g.fillText(line, 40, y); y += 50;
  g.fillStyle = '#c9cbce'; for (let i = 0; y < 790; i += 1) { g.fillRect(40, y, i % 5 === 4 ? 330 : 540, 11); y += 29; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export async function createPapers(canvas, { still }, items) {
  await Promise.all([document.fonts.load('condensed 640 66px Archivo'), document.fonts.load('700 38px Atkinson')]).catch(() => {});
  const w = createWorld(canvas, { lite: true, still, K: 330 }); await pause();
  const B = createBots(createKit({ lite: true })), bot = w.put(B.waffle(PATHS.waffle)); bot.scale.setScalar(440);
  await pause();
  const tex = [], pages = items.map((p) => { const t = sheet(p.short, p.kind, p.color); tex.push(t); const g = w.put(new THREE.Group()), white = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.9 }), m = new THREE.Mesh(new THREE.BoxGeometry(200, 271, 3), [white, white, white, white, new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, envMapIntensity: 0.5, emissive: '#fff', emissiveMap: t, emissiveIntensity: 0.28 }), white]); m.castShadow = m.receiveShadow = true; g.add(m); return { g, home: new THREE.Vector3(), flat: new THREE.Quaternion(), mode: 'home' }; });
  const easel = w.put(solid(new THREE.BoxGeometry(330, 16, 40), '#2b2e35')), spot = new THREE.Vector3(), face = new THREE.Quaternion(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3();
  const r = { x: 0, z: 0, a: 0, to: null }; let rest = 0, now = -1, job = null, big = 1.7;
  w.onLayout = ({ wide, W, H }) => {
    rest = 0; Object.assign(w.aim, { pitch: 0.62, tall: wide ? 900 : (690 * H) / W, z: 0, y: 0 }); w.snap(); big = wide ? 1.75 : 1.32; const at = wide ? [[0.42, 0.3], [0.52, 0.18], [0.93, 0.32], [0.9, 0.62], [0.41, 0.66], [0.55, 0.9]] : [[0.12, 0.2], [0.36, 0.1], [0.68, 0.11], [0.9, 0.24], [0.1, 0.42], [0.9, 0.45]];
    pages.forEach((p, i) => { const q = w.pick(...at[i % at.length]); p.home.set(q.x, 3 + i, q.z); p.flat.setFromEuler(new THREE.Euler(-HALF, 0, [0.3, -0.2, 0.42, -0.35, 0.16, -0.12][i % 6])); if (p.mode === 'home') { p.g.position.copy(p.home); p.g.quaternion.copy(p.flat); p.g.scale.setScalar(wide ? 1 : 0.8); } });
    const s = w.pick(wide ? 0.72 : 0.5, wide ? 0.72 : 0.56); spot.set(s.x, 0, s.z); easel.position.set(s.x, 8, s.z + 14); easel.scale.setScalar(big / 1.75); face.setFromEuler(new THREE.Euler(-0.42, 0, 0)); if (!r.set) { r.set = true; r.x = s.x - 260; r.z = s.z + 60; }
  };
  const drive = (dt) => { if (!r.to) return true; const dx = r.to[0] - r.x, dz = r.to[1] - r.z, d = Math.hypot(dx, dz); if (d < 6 || still) { [r.x, r.z] = r.to; r.to = null; return true; } const e = turn(Math.atan2(-dz, dx) - r.a); r.a += clamp(e, -7 * dt, 7 * dt); const v = Math.abs(e) > 0.6 ? 0 : SPEED * clamp(d / 90, 0.2, 1); r.x += (dx / d) * Math.min(d, v * dt); r.z += (dz / d) * Math.min(d, v * dt); return false; };
  const glide = (p, pos, q, s, k) => { p.g.position.lerp(pos, k); p.g.quaternion.slerp(q, k); p.g.scale.lerp(S.setScalar(s), k); };
  w.onUpdate = (dt) => {
    const k = still ? 1 : 1 - Math.exp(-dt * 6), small = w.size.wide ? 1 : 0.8;
    if (job) {
      const p = pages[now];
      if (job === 'go') { r.to = r.to || [p.home.x - 60, p.home.z + 20]; if (drive(dt)) { job = 'bring'; p.mode = 'ride'; r.to = [spot.x - 40, spot.z + 40]; } }
      else if (job === 'bring') { if (drive(dt)) { job = 'park'; p.mode = 'show'; r.to = [spot.x - (w.size.wide ? 330 : 210), spot.z + 90]; } }
      else if (drive(dt)) { job = null; }
    }
    bot.position.set(r.x, 0, r.z); bot.rotation.y = r.a;
    pages.forEach((p) => { if (p.mode === 'home') glide(p, p.home, p.flat, small, k); else if (p.mode === 'ride') { Q.setFromEuler(new THREE.Euler(-HALF, 0, r.a - HALF)); glide(p, P.set(r.x, 112, r.z), Q, 0.9 * small, still ? 1 : 1 - Math.exp(-dt * 12)); } else glide(p, P.set(spot.x, 16 + (271 * big * Math.cos(0.42)) / 2, spot.z - 6), face, big, k); });
    if (job) rest = 0; else rest += dt; return rest < 2; // papers have settled two seconds after the robot parks
  };
  const api = { world: w, show(i) { if (i === now) return; if (now >= 0) pages[now].mode = 'home'; now = i; rest = 0; job = 'go'; r.to = null; }, dispose() { tex.forEach((t) => t.dispose()); B.dispose(); w.dispose(); } };
  w.layout(); w.snap(); w.start(); return api;
}
