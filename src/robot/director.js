// Connects the page to the robot. Elements marked data-stage="name" are slots: the camera frames the
// robot inside whichever slot is on screen, so layout (and every breakpoint) is decided in CSS.
import * as THREE from 'three';
import { buildRobot, DIM } from './model';
import { Rig, POSES } from './rig';
import { studioEnvironment, createStage } from './studio';
import { createTrack, ground, TRACK, TRACK_END } from './terrain';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const LIGHT = { env: 0.92, key: 2.0, pool: 0, shadow: 1 };
const DARK = { env: 0.7, key: 2.3, pool: 0.5, shadow: 0.9 };
// x: world position. az/el: camera. w/h: metres that must fit in the slot. ty: aim height.
const STAGES = {
  hero: { x: 0, az: -0.62, el: 0.13, w: 0.98, h: 0.62, ty: 0.215, pose: 'stand', look: 'cam', ...LIGHT },
  skills: { x: 0, az: -1.02, el: 0.2, w: 1.24, h: 1.1, ty: 0.225, pose: 'stand', explode: true, ...DARK },
  comuros: { x: 2.2, az: 0.85, el: 0.16, w: 0.98, h: 0.6, ty: 0.2, pose: 'stand', ...LIGHT },
  tutorbot: { x: 4.4, az: -0.42, el: 0.14, w: 0.9, h: 0.6, ty: 0.2, pose: 'curious', ...LIGHT },
  poultry: { x: 6.6, az: 1.05, el: 0.2, w: 1.02, h: 0.62, ty: 0.18, pose: 'sniff', ...LIGHT },
  balance: { x: 9, az: 0.62, el: 0.3, w: 1.75, h: 0.86, ty: 0.2, pose: 'stand', look: 'cam', ...DARK },
  track: { x: 0, az: 1.2, el: 0.2, w: 1.12, h: 0.7, ty: 0.2, pose: 'stand', track: true, ...LIGHT },
  contact: { x: TRACK_END + 1.5, az: -0.55, el: 0.1, w: 0.94, h: 0.62, ty: 0.22, pose: 'sit', look: 'cam', ...DARK },
  module: { x: -6, az: -0.72, el: 0.16, w: 1.0, h: 0.62, ty: 0.2, pose: 'stand', look: 'cam', ...DARK },
};
const NUM = ['x', 'az', 'el', 'w', 'h', 'ty', 'env', 'key', 'pool', 'shadow'];
const FOV = 24;

export function createDirector(canvas, opts = {}) {
  const lite = !!opts.lite;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.capture });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  let dpr = Math.min(window.devicePixelRatio || 1, lite ? 1.5 : 1.75);
  if (opts.dpr) dpr = opts.dpr;

  const scene = new THREE.Scene();
  const env = studioEnvironment(renderer);
  scene.environment = env.texture;
  const model = buildRobot({ lite });
  scene.add(model.root);
  const rig = new Rig(model, ground);
  rig.reach = {};
  const stage = createStage(scene, { lite });
  const track = createTrack();
  scene.add(track);
  const cam = new THREE.PerspectiveCamera(FOV, 1, 0.2, 40);

  const S = {
    W: 0, H: 0, moving: opts.motion !== false, visible: false, current: null, boot: null, rise: 0,
    modulePose: 'stand', focus: null, pointer: null, pointerAt: 0, dirty: true, running: false, first: true,
    cx: 0, cy: 0, ppm: 1, az: 0, el: 0, gy: 0, light: { env: 0, key: 0, pool: 0, shadow: 1 },
  };
  const subs = new Set();
  const listeners = { state: null, slot: null, push: null };
  let slots = [], trackEl = null, explodeEl = null;

  function refresh() {
    slots = [...document.querySelectorAll('[data-stage]')].map((el) => ({ el, cfg: STAGES[el.dataset.stage], name: el.dataset.stage }));
    trackEl = document.querySelector('[data-track]');
    explodeEl = document.querySelector('[data-explode]');
    S.dirty = true;
  }

  function resize() {
    const W = canvas.clientWidth, H = canvas.clientHeight;
    if (!W || !H || (W === S.W && H === S.H)) return;
    S.W = W; S.H = H;
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    cam.aspect = W / H;
    S.dirty = true;
  }

  // ---------- which slots are on screen, and how much ----------
  const mix = {};
  function measure() {
    let sum = 0, best = null, bw = 0;
    for (const s of slots) {
      const r = s.el.getBoundingClientRect();
      s.r = r;
      const o = r.width ? (Math.min(r.bottom, S.H) - Math.max(r.top, 0)) / Math.min(r.height, S.H) : 0;
      s.w = o > 0 ? ss(0, 0.95, o) + 1e-4 : 0;
      sum += s.w;
      if (s.w > bw) { bw = s.w; best = s; }
    }
    if (!best) return null;
    const one = !S.moving; // static mode: no blending between compositions
    for (const k of NUM) mix[k] = 0;
    mix.cx = mix.cy = mix.ppm = 0;
    for (const s of slots) {
      const w = one ? (s === best ? 1 : 0) : s.w / sum;
      if (!w) continue;
      for (const k of NUM) mix[k] += (k === 'x' && s.cfg.track ? trackX() : s.cfg[k]) * w;
      mix.cx += (s.r.left + s.r.width / 2) * w;
      mix.cy += (s.r.top + s.r.height / 2) * w;
      mix.ppm += Math.min(s.r.width / s.cfg.w, s.r.height / s.cfg.h) * w;
    }
    return best;
  }
  function trackX() {
    if (!trackEl) return TRACK.x0;
    const r = trackEl.getBoundingClientRect();
    let p = clamp((S.H * 0.55 - r.top) / Math.max(1, r.height - S.H * 0.3), 0, 1);
    if (!S.moving) p = Math.round(p * 6) / 6;
    return lerp(TRACK.x0 - 0.5, TRACK_END + 0.35, p);
  }
  function explodeAmount() {
    if (!explodeEl) return 0;
    const r = explodeEl.getBoundingClientRect();
    if (!S.moving) return r.top < S.H * 0.6 && r.bottom > S.H * 0.4 ? 1 : 0;
    const span = r.height - S.H;
    const into = -r.top / Math.max(1, span); // 0..1 while the section is pinned
    return span < 80 ? ss(S.H * 0.75, S.H * 0.15, r.top) * ss(-r.height * 0.85, -r.height * 0.55, r.top)
      : ss(-0.16, 0.26, into) * (1 - ss(0.86, 1.12, into));
  }

  // ---------- head: cursor, or the visitor ----------
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), inv = new THREE.Matrix4();
  function lookAt(best) {
    const fresh = S.pointer && performance.now() - S.pointerAt < 6000;
    if (rig.state === 'walking' && !fresh) return (rig.look = null);
    if (fresh) {
      tmp.set((S.pointer.x / S.W) * 2 - 1, 1 - (S.pointer.y / S.H) * 2, 0.5).unproject(cam).sub(cam.position).normalize();
      tmp.multiplyScalar(cam.position.distanceTo(model.root.position) * 0.62).add(cam.position);
    } else if (best.cfg.look === 'cam') tmp.copy(cam.position);
    else return (rig.look = null);
    inv.copy(model.root.matrix).invert();
    tmp.applyMatrix4(inv).sub(tmp2.set(0.21, 0.09, 0));
    const pan = Math.atan2(tmp.z, tmp.x);
    const t = Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z));
    // out of comfortable range: glance that way without straining
    const k = Math.abs(pan) > 1.9 ? 0.25 : 1;
    rig.look = { pan: clamp(pan, -1.05, 1.05) * k, tilt: clamp(t * 0.9, -0.45, 0.5) * k };
  }

  // ---------- boot: drives the robot from the OS clock ----------
  const joints = [];
  for (const i of [0, 1, 2, 3]) for (const k of ['abd', 'hip', 'knee']) joints.push([i, k]);
  const BOOT_LIE = { ...POSES.lie };
  function applyBoot() {
    const t = S.boot;
    if (t === null) return 1;
    const lit = ss(0.55, 1.25, t);
    BOOT_LIE.roll = 0.055 * (1 - ss(2.3, 2.62, t));
    BOOT_LIE.pitch = -0.05 * (1 - ss(2.3, 2.62, t));
    rig.pose = t < 3.2 ? BOOT_LIE : POSES.stand;
    rig.riseW = 6.4;
    joints.forEach(([i, k], n) => {
      const u = (t - 1.12 - n * 0.052) / 0.13;
      const a = u > 0 && u < 1 ? Math.sin(u * Math.PI) * (1 - u * 0.4) : 0;
      rig.joint[i][k] = a * (k === 'abd' ? LEG_SIGN[i] * 0.07 : k === 'hip' ? -0.07 : 0.0);
      if (k === 'knee') rig.joint[i][k] = a * 0.09;
    });
    const up = ss(1.82, 2.2, t);
    rig.headOverride = t < 3.3 ? { pan: 0.35 * ss(2.25, 2.5, t) - 0.35 * ss(2.6, 2.9, t), tilt: lerp(-0.5, 0.04, up) } : null;
    rig.lens.t = t < 1.95 ? 0 : t < 2.12 ? 1 : t < 2.24 ? 0.55 : 1;
    if (S.first) rig.settle();
    return lit;
  }
  const LEG_SIGN = [-1, 1, -1, 1];

  // ---------- frame ----------
  let acc = 0, frames = 0, last = 0, raf = 0, slow = 0, skip = false;
  const base = new THREE.Color();
  function frame(now) {
    raf = S.running ? requestAnimationFrame(frame) : 0;
    // the first rAF timestamp can be earlier than start(), so never step backwards
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    // a phone at rest does not need 60 frames
    if (lite && rig.state === 'idle' && S.boot === null && !S.scrolling && (skip = !skip)) { acc += dt; return; }
    const step = dt + acc;
    acc = 0;
    tick(step, now);
    // adaptive quality: step the pixel ratio down if the machine cannot keep up
    if (S.boot === null && !opts.capture && S.visible) {
      frames++;
      slow += dt;
      if (frames === 90) {
        const ms = (slow / frames) * 1000;
        S.ms = ms;
        if (ms > 21 && dpr > 1) { dpr = Math.max(1, dpr - 0.35); renderer.setPixelRatio(dpr); renderer.setSize(S.W, S.H, false); }
        else if (ms > 26 && renderer.shadowMap.enabled) { stage.key.castShadow = false; }
        frames = slow = 0;
      }
    }
  }

  function tick(dt) {
    resize();
    const best = measure();
    if (!best) {
      if (S.visible) { S.visible = false; renderer.clear(); }
      return;
    }
    const was = S.visible;
    S.visible = true;
    if (best.name !== S.current) {
      S.current = best.name;
      S.dirty = true;
      if (listeners.slot) listeners.slot(best.name);
    }
    if (!S.moving && !S.dirty && S.boot === null) {
      if (Math.abs(mix.cy - S.cy) < 0.5 && Math.abs(mix.x - rig.p.x) < 0.01) return;
    }

    // where the robot should be
    const inBalance = best.name === 'balance';
    if (rig.push && !inBalance) rig.push = null;
    const far = Math.abs(mix.x - rig.p.x) > 3.2;
    const pose = best.name === 'module' ? POSES[S.modulePose] || POSES.stand : POSES[best.cfg.pose];
    const booting = S.boot !== null;
    if (!booting) {
      rig.pose = pose;
      rig.headOverride = null;
      rig.riseW = 9;
      rig.lens.t = 1;
    }
    if (far || S.first || !S.moving || !was) {
      if (far || S.first || !S.moving) rig.teleport(mix.x, 0, 0);
    }
    if (!rig.push) rig.goal.x = mix.x;
    rig.vmax = Math.abs(mix.x - rig.p.x) > 0.7 ? 1.6 : 1.2;
    rig.explode.t = booting ? 0 : explodeAmount();
    rig.quiet = rig.explode.x > 0.05;
    rig.rough = best.cfg.track ? 0.012 : 0;

    const lit = applyBoot();
    // light: one set of numbers blended between slots
    const L = S.light, kk = S.first || !S.moving ? 1 : 1 - Math.exp(-dt * 9);
    for (const k of ['env', 'key', 'pool', 'shadow']) L[k] = lerp(L[k], mix[k] * (booting ? lit : 1), booting ? 1 : kk);
    if (booting) { L.pool = 0.42 * lit * (1 - ss(3.9, 4.6, S.boot)); L.shadow = ss(3.7, 4.4, S.boot); }
    scene.environmentIntensity = L.env;
    stage.key.intensity = L.key;
    const led = booting ? (S.boot > 0.05 ? 1 : 0) : 1;
    model.mats.signal.emissiveIntensity = led;

    if (S.moving || booting) {
      lookAt(best);
      rig.update(dt);
    } else {
      rig.look = null;
      rig.explode.set(rig.explode.t);
      rig.settle();
    }
    if (booting && lit < 1) {
      // the key light travels from tail to nose
      stage.key.position.x = rig.p.x - 1.6 + 2.5 * lit;
    }
    stage.follow(rig, ground, { shadow: L.shadow, flat: best.cfg.track ? 0.25 : 1, pool: L.pool * Math.min(1, L.pool / 0.4), explode: rig.explode.x });
    if (booting && lit < 1) stage.key.position.x = rig.p.x - 2.2 + 3.1 * lit;

    const near = rig.p.x > TRACK.x0 - 3.4 && rig.p.x < TRACK_END + 1.6 && slots.some((s) => s.cfg.track && s.w > 0);
    const R = near ? 1 : 0;
    S.rise = far || !S.moving ? R : lerp(S.rise, R, 1 - Math.exp(-dt * 6));
    track.visible = S.rise > 0.01;
    track.position.y = (S.rise - 1) * 0.2;

    // focus: the chosen subsystem comes out into the light, the rest steps back,
    // and the covers open for anything mounted inside the body
    const inner = ['compute', 'boards', 'chassis', 'harness'].includes(S.focus);
    for (const id of Object.keys(model.systems)) {
      const t = id === 'shell' && inner ? 2.1 : S.focus !== id ? 1 : id === 'boards' ? 2.6 : id === 'compute' ? 1.7 : 1.22;
      rig.reach[id] = lerp(rig.reach[id] ?? 1, t, S.moving ? 1 - Math.exp(-dt * 10) : 1);
    }
    for (const [id, set] of Object.entries(model.matSets)) {
      const on = !S.focus || S.focus === id;
      set.k = lerp(set.k ?? 1, on ? 1 : 0.22, S.moving ? 1 - Math.exp(-dt * 12) : 1);
      for (const [n, m] of Object.entries(set)) if (m.isMaterial) {
        m.color.copy(base.copy(m.userData.base).multiplyScalar(set.k));
        m.envMapIntensity = (n === 'glass' ? 0.4 : 1) * set.k * (S.focus === id ? 1.5 : 1);
      }
    }

    // camera
    const ck = S.first || !S.moving || far ? 1 : 1 - Math.exp(-dt * 7);
    S.az = lerp(S.az, mix.az, ck);
    S.el = lerp(S.el, mix.el, ck);
    S.gy = lerp(S.gy, rig.gy * 0.8, ck);
    S.cx = mix.cx; S.cy = mix.cy; S.ppm = mix.ppm;
    const dist = S.H / (2 * Math.tan((FOV * Math.PI) / 360) * S.ppm);
    const bx = rig.push || inBalance ? lerp(mix.x, rig.p.x, 0.35) : rig.p.x;
    tmp.set(bx, mix.ty + S.gy, inBalance ? rig.p.y * 0.35 : 0);
    cam.position.set(tmp.x + Math.cos(S.el) * Math.cos(S.az) * dist, tmp.y + Math.sin(S.el) * dist, tmp.z + Math.cos(S.el) * Math.sin(S.az) * dist);
    cam.lookAt(tmp);
    cam.near = Math.max(0.1, dist - 4);
    cam.far = dist + 8;
    cam.setViewOffset(S.W, S.H, S.W / 2 - S.cx, S.H / 2 - S.cy, S.W, S.H);
    cam.updateMatrixWorld();
    renderer.render(scene, cam);
    S.dirty = false;
    if (S.first) {
      S.first = false;
      if (opts.onFirstFrame) opts.onFirstFrame();
    }
    const st = rig.state;
    if (st !== S.state && listeners.state) listeners.state((S.state = st));
    subs.forEach((f) => f(api));
  }

  // ---------- input ----------
  const ray = new THREE.Raycaster();
  const onMove = (e) => {
    if (e.pointerType === 'touch') return;
    S.pointer = { x: e.clientX, y: e.clientY };
    S.pointerAt = performance.now();
  };
  const onDown = (e) => {
    if (!S.visible || !S.moving || S.boot !== null || S.current === 'balance') return;
    if (e.target.closest && e.target.closest('a,button,input,dialog,summary,video,iframe')) return;
    ray.setFromCamera({ x: (e.clientX / S.W) * 2 - 1, y: 1 - (e.clientY / S.H) * 2 }, cam);
    const hit = ray.intersectObject(model.root, true)[0];
    if (!hit) return;
    const d = ray.ray.direction;
    const n = Math.hypot(d.x, d.z) || 1;
    rig.nudge(d.x / n, d.z / n);
    S.pointer = { x: e.clientX, y: e.clientY };
    S.pointerAt = performance.now();
    if (opts.onTap) opts.onTap();
  };
  let scrollT = 0;
  const onScroll = () => {
    S.scrolling = true;
    clearTimeout(scrollT);
    scrollT = setTimeout(() => (S.scrolling = false), 160);
  };
  const start = () => {
    if (S.running || document.hidden) return;
    S.running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  const stop = () => { S.running = false; cancelAnimationFrame(raf); };
  const onVis = () => (document.hidden ? stop() : start());
  const onLost = (e) => { e.preventDefault(); stop(); if (opts.onLost) opts.onLost(); };
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onDown, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('visibilitychange', onVis);
  canvas.addEventListener('webglcontextlost', onLost);
  rig.onStep = () => opts.onStep && opts.onStep();
  rig.onPush = (k, P) => listeners.push && listeners.push(k, P);

  const anchorPt = new THREE.Vector3();
  const api = {
    S, rig, model, renderer, scene, cam, refresh, start, stop, tick, on: listeners,
    subscribe(f) { subs.add(f); return () => subs.delete(f); },
    setMotion(m) { S.moving = m; S.dirty = true; if (m) rig.settle(); },
    setBoot(t) { S.boot = t; if (t === null) rig.joint.forEach((j) => (j.abd = j.hip = j.knee = 0)); },
    /** Return visit: wake from the folded pose. */
    wake() { rig.pose = POSES.lie; rig.settle(); },
    setModulePose(p) { S.modulePose = p || 'stand'; S.dirty = true; },
    focus(id) { S.focus = id; S.dirty = true; },
    /** Screen position of a subsystem, for leader lines. side: -1 left, 1 right. */
    anchor(id, side) {
      let out = null;
      for (const { g } of model.systems[id] || []) {
        const m = g.children.find((c) => c.isMesh) || g;
        if (m.isMesh) {
          if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
          m.geometry.boundingBox.getCenter(anchorPt).applyMatrix4(m.matrixWorld);
        } else g.getWorldPosition(anchorPt);
        anchorPt.project(cam);
        const p = { x: (anchorPt.x * 0.5 + 0.5) * S.W, y: (0.5 - anchorPt.y * 0.5) * S.H };
        if (!out || (p.x - out.x) * side > 0) out = p;
      }
      return out;
    },
    /** Push given in screen space: +x right, +y away from the viewer. Speed in m/s. */
    shove(sx, sy, speed) {
      const n = Math.hypot(sx, sy) || 1;
      const fx = -Math.cos(S.az), fz = -Math.sin(S.az); // away from camera
      const rx = Math.sin(S.az), rz = -Math.cos(S.az); // screen right
      rig.shove(((rx * sx + fx * sy) / n) * speed, ((rz * sx + fz * sy) / n) * speed);
    },
    dispose() {
      stop();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVis);
      canvas.removeEventListener('webglcontextlost', onLost);
      subs.clear();
      model.dispose();
      stage.dispose();
      env.dispose();
      renderer.dispose();
    },
  };
  refresh();
  resize();
  return api;
}

export { DIM };
