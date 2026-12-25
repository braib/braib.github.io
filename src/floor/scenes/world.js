// A project scene: the lab from the home page, a camera, paint and one real robot model.
import * as THREE from 'three';
import { pause } from '../queue';
import { createRoom, Trail } from '../stage';

const HALF = Math.PI / 2;
export { THREE, Trail };
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const ease = (s) => { const c = clamp(s, 0, 1); return c * c * (3 - 2 * c); };
export const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Loads a robot made by tools/urdf_to_web.py. Axes stay as in ROS: x forward, y left, z up. */
export async function loadRobot(name, paint = {}) {
  const res = await fetch(`${process.env.PUBLIC_URL || ''}/robots/${name}.bin`); if (!res.ok) throw new Error(`robot ${name}: ${res.status}`);
  const buf = await res.arrayBuffer(), n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  const pos = new Int16Array(buf, 4 + n, h.verts * 3), idx = new Uint32Array(buf.slice(4 + n + Math.ceil((h.verts * 6) / 4) * 4)), root = new THREE.Group(), links = {}, joints = {}, mats = {};
  const link = (id) => { if (!links[id]) links[id] = new THREE.Group(); return links[id]; };
  h.nodes.forEach((j) => { const at = new THREE.Group(), g = link(j.link); at.applyMatrix4(new THREE.Matrix4().fromArray(j.m)); at.add(g); link(j.parent).add(at); const axis = new THREE.Vector3(...j.axis).normalize(); joints[j.name] = { g, at, set(a) { g.quaternion.setFromAxisAngle(axis, a); } }; });
  let t0 = performance.now();
  for (const p of h.parts) { // eslint-disable-line no-restricted-syntax
    if (performance.now() - t0 > 12) { await pause(); t0 = performance.now(); } // eslint-disable-line no-await-in-loop
    const key = p.color.join(), v = new Float32Array(p.v[1] * 3); for (let i = 0; i < v.length; i += 1) v[i] = pos[p.v[0] * 3 + i] * h.scale;
    if (!mats[key]) { const [r, g, b, a] = p.color, c = new THREE.Color(); if (paint[key]) c.set(paint[key]); else c.setRGB(r, g, b, THREE.SRGBColorSpace); mats[key] = new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.05, flatShading: true, transparent: a < 1, opacity: a, side: THREE.DoubleSide }); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(v, 3)); geo.setIndex(new THREE.BufferAttribute(idx.slice(p.i[0], p.i[0] + p.i[1]), 1));
    const m = new THREE.Mesh(geo, mats[key]); m.castShadow = true; m.receiveShadow = true; link(p.link).add(m);
  }
  Object.values(links).forEach((g) => { if (!g.parent) root.add(g); });
  return { root, joints, links };
}

/** `K` is how many floor units one metre takes. The camera shows about 900 units from top to bottom. */
export function createWorld(canvas, { lite, still, K }) {
  const room = createRoom(canvas, { lite }), { renderer, scene, cam } = room; let { ratio } = room, W = 1, H = 1, raf = 0, last = 0, avg = 16, slow = 0, seen = true, alive = true, fresh = 40, odd = 0;
  renderer.shadowMap.autoUpdate = false;
  const eye = { pitch: 0.95, x: 0, y: 0, z: 0, tall: 900 }, aim = { ...eye }, ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), v = new THREE.Vector3(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), junk = [];
  function place() { const d = eye.tall / 2 / Math.tan((13 * Math.PI) / 180); cam.aspect = W / H; cam.position.set(eye.x, eye.y + Math.sin(eye.pitch) * d, eye.z + Math.cos(eye.pitch) * d); cam.lookAt(eye.x, eye.y, eye.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
  const w = {
    scene, cam, K, still, lite, eye, aim, onUpdate: null, onLayout: null, room,
    get size() { return { W, H, wide: W / H > 1.05 }; },
    put(o) { scene.add(o); return o; },
    trail(color, r, n, y, parent = scene) { return new Trail(parent, color, r, n, y); },
    flat(geo, color, y, opacity = 1) { const m = new THREE.Mesh(geo.rotateX(-HALF), new THREE.MeshStandardMaterial({ color, roughness: 0.85, transparent: opacity < 1, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.position.y = y; m.receiveShadow = true; scene.add(m); return m; },
    /** Large painted text that lies on the floor. Its top left corner is at (u, v) on the screen. */
    async title(text) {
      await document.fonts.load('condensed 640 100px Archivo').catch(() => {}); if (!alive) return;
      const c = document.createElement('canvas'), g = c.getContext('2d'), px = 330, font = `condensed 640 ${px}px Archivo, "Arial Narrow", sans-serif`, lines = text.split('\n'); g.font = font;
      c.width = Math.ceil(Math.max(...lines.map((l) => g.measureText(l).width))) + 20; c.height = Math.ceil(px * (0.98 * lines.length + 0.1)); g.font = font; g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; lines.forEach((l, i) => g.fillText(l, 0, px * (0.82 + i * 0.94)));
      const t = new THREE.CanvasTexture(c); t.anisotropy = 8; junk.push(t);
      const m = w.flat(new THREE.PlaneGeometry(1, 1), '#0b0c0f', 0.15); Object.assign(m.material, { alphaMap: null, transparent: true, map: null, roughness: 1, envMapIntensity: 0.25 }); t.colorSpace = THREE.NoColorSpace; m.material.alphaMap = t; m.material.needsUpdate = true;
      w.sign = { m, ratio: c.height / c.width, lines: lines.length }; w.layout();
    },
    /** One line of large text as a plane, one unit high. `ratio` is its width. */
    async text(line, color, lit = true) {
      await document.fonts.load('condensed 640 100px Archivo').catch(() => {}); const c = document.createElement('canvas'), g = c.getContext('2d'), font = 'condensed 640 300px Archivo, "Arial Narrow", sans-serif'; g.font = font;
      c.width = Math.ceil(g.measureText(line).width) + 16; c.height = 330; g.font = font; g.fillStyle = '#fff'; g.fillText(line, 4, 250); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; junk.push(t);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(c.width / c.height, 1), new THREE[lit ? 'MeshStandardMaterial' : 'MeshBasicMaterial']({ color, alphaMap: t, transparent: true, depthWrite: false, ...(lit ? { roughness: 0.9, envMapIntensity: 0.3 } : { toneMapped: false }), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; m.ratio = c.width / c.height; return m;
    },
    /** Moves the sun and the floor along with a camera that travels far. */
    follow(x, z) { const { sun, floor, frame } = room; if (!sun.at) { sun.at = sun.position.clone(); scene.add(sun.target); frame.visible = false; } sun.target.position.set(x, 0, z); sun.position.copy(sun.at).add(sun.target.position); floor.position.set(Math.round(x / 560) * 560, 0, Math.round(z / 560) * 560); },
    pick(u, q, plane = ground) { ray.setFromCamera(ndc.set(u * 2 - 1, 1 - q * 2), cam); return ray.ray.intersectPlane(plane, new THREE.Vector3()); },
    toScreen(p) { v.copy(p).project(cam); return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H]; },
    /** Draws the scene from another camera into a small 2D canvas. Call it from onUpdate, before the main picture. */
    peek(eye2, g) { const c = g.canvas, r = renderer.getPixelRatio(), pw = Math.min(c.width, renderer.domElement.width), ph = Math.min(c.height, renderer.domElement.height); renderer.setScissorTest(true); renderer.setScissor(0, 0, pw / r, ph / r); renderer.setViewport(0, 0, pw / r, ph / r); renderer.render(scene, eye2); g.drawImage(renderer.domElement, 0, renderer.domElement.height - ph, pw, ph, 0, 0, c.width, c.height); renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); },
    snap() { Object.assign(eye, aim); place(); },
    layout() {
      fresh = 40; W = canvas.clientWidth || 1; H = canvas.clientHeight || 1; renderer.setPixelRatio(ratio); renderer.setSize(W, H, false);
      if (w.onLayout) w.onLayout(w.size); 
      if (w.sign) { const keep = { ...eye }; Object.assign(eye, w.home || aim); place(); const wide = W / H > 1.05, a = w.pick(wide ? 0.04 : 0.05, wide ? 0.13 : 0.13), b = w.pick(wide ? 0.04 + (w.sign.lines > 1 ? 0.36 : 0.44) : 0.92, wide ? 0.13 : 0.13); if (a && b) { const deep = 1.42, k = Math.min(b.x - a.x, ((wide ? 250 : 240) * w.sign.lines) / w.sign.ratio / deep), h = k * w.sign.ratio * deep, low = w.toScreen(new THREE.Vector3(a.x, 0, a.z + h)), c = w.pick(wide ? 0.04 : 0.05, low[1] / H), lean = c ? (c.x - a.x) * 0.8 : 0; w.sign.m.matrixAutoUpdate = false; w.sign.m.matrix.set(k, 0, lean, a.x + k / 2 + lean / 2, 0, 1, 0, 0.15, 0, 0, h, a.z + h / 2, 0, 0, 0, 1); w.sign.m.matrixWorldNeedsUpdate = true; } Object.assign(eye, keep); }
      place();
    },
    /** Materials are prepared and one picture is drawn before anybody sees the scene, so it does not stutter on arrival. */
    start() { if (!w.begun) w.begun = warm().then(() => { if (alive) raf = requestAnimationFrame(tick); }); },
    dispose() { alive = false; cancelAnimationFrame(raf); io.disconnect(); junk.forEach((t) => t.dispose()); room.dispose(); },
  };
  /** Shows the graphics card a few materials per frame. All at once would freeze the page. */
  async function warm() {
    const kinds = new Map(), frame = () => new Promise((r) => { setTimeout(r, 24); });
    if (renderer.extensions.has('KHR_parallel_shader_compile')) await renderer.compileAsync(scene, cam).catch(() => {});
    if (!alive) return;
    scene.traverse((o) => { if (!o.isMesh) return; const m = [].concat(o.material)[0]; if (!kinds.has(m)) kinds.set(m, []); kinds.get(m).push([o, o.layers.mask]); o.layers.disableAll(); });
    const all = [...kinds.values()]; renderer.shadowMap.needsUpdate = true;
    for (let i = 0; i < all.length && alive; i += 3) { all.slice(i, i + 3).flat().forEach(([o, mask]) => { o.layers.mask = mask; }); renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); await frame(); } // eslint-disable-line no-await-in-loop
  }
  function tick(n) {
    if (!alive) return; raf = requestAnimationFrame(tick); const dt = Math.min(0.05, (n - (last || n)) / 1000); last = n; if (!seen || document.hidden || !dt) return;
    const k = still ? 1 : 1 - Math.exp(-dt * 2.6); let moved = false; Object.keys(eye).forEach((q) => { const d = aim[q] - eye[q]; if (Math.abs(d) > 1e-3) moved = true; eye[q] += d * k; }); place();
    // onUpdate may return false: nothing moves, so after a few more frames the picture can stay as it is
    if (!w.onUpdate || w.onUpdate(dt) !== false || moved) fresh = 40; if (fresh <= 0) return; fresh -= 1;
    odd ^= 1; if (odd || fresh < 3) renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam);
    avg += (dt * 1000 - avg) * 0.05; slow = avg > 24 ? slow + 1 : 0; if (slow > 60 && ratio > 0.8) { ratio *= 0.82; slow = 0; fresh = 40; renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); }
  }
  const io = new IntersectionObserver((l) => { seen = l[l.length - 1].intersectionRatio >= 0.02; }, { threshold: [0, 0.02, 0.04] }) /* a neighbour that only touches the edge of the screen must not draw */; io.observe(canvas);
  return w;
}
