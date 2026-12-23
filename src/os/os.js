// BhaviOS state: boot clock, motion and sound preferences, and what the robot is doing.
// A tiny store is enough here, so no state library.
import { useSyncExternalStore } from 'react';

const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const read = (store, k) => { try { return window[store].getItem(k); } catch { return null; } };
const write = (store, k, v) => { try { window[store].setItem(k, v); } catch { /* private mode */ } };

const root = document.documentElement;
const storedMotion = read('localStorage', 'bhavios-motion');
const motion = storedMotion ? storedMotion === 'on' : !reducedQuery.matches;

window.__booted = true; // the inline early-skip listeners stand down

let state = {
  phase: root.classList.contains('booting') && motion ? 'boot' : 'ready',
  step: -1, // index of the boot line reached
  motion,
  sound: false, // off by default on every visit
  robot: 'idle',
  section: 'home',
  gl: 'loading', // loading | live | none
};
const subs = new Set();
export const os = {
  get: () => state,
  set(patch) {
    if (Object.keys(patch).every((k) => state[k] === patch[k])) return;
    state = { ...state, ...patch };
    subs.forEach((f) => f());
  },
  subscribe(f) { subs.add(f); return () => subs.delete(f); },
};
export const useOS = (pick) => useSyncExternalStore(os.subscribe, () => pick(state));

export const BOOT = [
  { id: 'POWER', at: 0.6, text: 'Cells on' },
  { id: 'JOINTS', at: 1.1, text: 'Twelve joints, moving one by one' },
  { id: 'SENSORS', at: 1.8, text: 'Head up, lens open' },
  { id: 'BALANCE', at: 2.3, text: 'Body level' },
  { id: 'MEMORY', at: 2.7, text: '' }, // real project names
];
export const READY_AT = 4.2;

// ---------- boot clock ----------
let t0 = window.__bootT0 || 0;
let raf = 0;
export const bootTime = () => (performance.now() - t0) / 1000;
const listeners = new Set();
export const onBootTick = (f) => { listeners.add(f); return () => listeners.delete(f); };
export const onReady = new Set();

function tick() {
  const t = bootTime();
  let step = -1;
  BOOT.forEach((b, i) => { if (t >= b.at) step = i; });
  if (step !== state.step) os.set({ step });
  listeners.forEach((f) => f(t));
  if (t >= READY_AT) return finishBoot();
  raf = requestAnimationFrame(tick);
}

export function finishBoot() {
  if (state.phase !== 'boot') return;
  cancelAnimationFrame(raf);
  write('sessionStorage', 'bhavios-booted', '1');
  onReady.forEach((f) => f()); // measured before the layout changes
  root.classList.remove('booting');
  os.set({ phase: 'ready', step: BOOT.length - 1 });
  ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach((e) => window.removeEventListener(e, finishBoot));
}

function listen() {
  ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach((e) => window.addEventListener(e, finishBoot, { passive: true }));
}

export function startBoot() {
  if (state.phase !== 'boot') return;
  listen();
  cancelAnimationFrame(raf);
  tick();
}

export function reboot() {
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (!state.motion) return;
  t0 = performance.now();
  root.classList.add('booting');
  os.set({ phase: 'boot', step: -1 });
  startBoot();
}

export function setMotion(on) {
  write('localStorage', 'bhavios-motion', on ? 'on' : 'off');
  if (!on) finishBoot();
  root.classList.toggle('still', !on);
  os.set({ motion: on });
}
root.classList.toggle('still', !motion);
if (!motion) root.classList.remove('booting');
if (state.phase === 'boot') listen();
if (state.phase === 'ready') write('sessionStorage', 'bhavios-booted', '1');
