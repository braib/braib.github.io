// Build a tower with the tutor. It never builds for you: it gives a direction, holds up a part, then shows with its own set where it goes.
import { clamp, createWorld, ease, THREE } from './world';
import { createTutor, HEIGHT, PARTS, TOP, TOWER, TWIN } from './tutor';
import { createKit } from '../../robot/kit';
import { createBots } from '../bots';

const K = 440, WAIT = 6, SPOTS = [[0.55, 0.2], [-0.38, 0.5], [0.36, 0.53], [-0.58, 0.28]];
export async function createTutorbot(canvas, { lite, still, emit }) {
  const w = createWorld(canvas, { lite, still, K }), kit = createKit({ lite: true }), B = createBots(kit), tutor = createTutor(B), desk = w.put(new THREE.Group()), v = new THREE.Vector3(); desk.add(tutor.g); desk.scale.setScalar(K);
  const s = { next: 0, idle: 0, level: 0, busy: 0, fly: [], show: null, touched: new Set(), talk: 0, over: false };
  const glow = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#15171c', transparent: true, opacity: 0.75, depthWrite: false })); glow.visible = false; tutor.g.add(glow);
  const slot = (i) => [TOWER[0], TOP + HEIGHT * (i + 0.5), TOWER[1]], rest = (i) => [SPOTS[i][0], TOP + HEIGHT / 2, SPOTS[i][1]];
  const say = (text, tag, mood = 'talk') => { s.talk = clamp(text.length * 0.055, 1.6, 5); tutor.mood(mood); emit({ say: { text, tag } }); };
  const state = () => emit({ next: s.next, left: PARTS.length - s.touched.size });
  function reset(first) { Object.assign(s, { next: 0, idle: 0, level: 0, fly: [], show: null, over: false }); tutor.twins.forEach((b, i) => b.position.set(...tutor.home(i))); s.touched.clear(); tutor.blocks.forEach((b, i) => { b.position.set(...rest(i)); b.rotation.y = [0.4, -0.5, 0.2, 0.7][i]; }); tutor.hold.forEach((h) => h.to.copy(h.home)); glow.visible = false; state(); if (!first) say('Let us build it again. What do you want to put down first?', 'Question'); }
  const fly = (i, to, back) => { const b = tutor.blocks[i]; s.fly.push({ i, b, from: b.position.clone(), r0: b.rotation.y, to: new THREE.Vector3(...to), back, u: 0 }); };
  function placed(i, mine) {
    s.next = i + 1; s.level = 0; s.idle = 0; glow.visible = false; state();
    if (s.next === PARTS.length) { s.over = true; say('You built it! Now tell me: why does it not fall over?', 'Question', 'happy'); emit({ done: true }); } else if (mine) say(['Good. What can stand on the yellow one?', 'Yes. Which one comes next?', 'Nearly there. One part is left.'][i], null, 'happy');
  }
  function choose(i) {
    if (s.over || s.fly.length || i < s.next) return; s.idle = 0; s.touched.add(i); state();
    if (i === s.next) fly(i, slot(i)); else { fly(i, slot(s.next), true); say(`If the ${PARTS[i][0].toLowerCase()} one goes here, where will the wider ones stand?`, 'Question', 'think'); }
  }
  function help(asked) {
    if (s.over || s.show || s.fly.length) return; s.idle = 0; s.level += 1; const i = s.next, name = PARTS[i][0].toLowerCase(); if (asked) emit({ say: { text: 'Which part comes next?', tag: 'You' } });
    if (s.level === 1) { say(i ? 'Look at the parts you have left. Which one is the widest?' : 'Think about the bottom of a tower. Which part should carry all the others?', 'Direction'); return; }
    const h = tutor.home(i), pair = s.level > 2 && i > 0, a = i < 2 ? 1 : 0; glow.position.set(SPOTS[i][0], TOP + 0.004, SPOTS[i][1]); glow.scale.setScalar(PARTS[i][1] * 0.85); glow.visible = s.level > 2;
    say(pair ? `Watch my set. The ${name} one goes on the ${PARTS[i - 1][0].toLowerCase()} one. Now you try.` : s.level > 2 ? `My tower starts with the ${name} one. Now you try.` : i ? 'You have not used this one yet. Where could it go?' : 'Look at this one from my set. What is special about it?', pair || s.level > 2 ? 'Shows it' : 'Hint');
    const over = pair ? tutor.home(i - 1) : [h[0] * 0.7, 0.42, 0.02], on = pair ? [over[0], over[1] + HEIGHT * TWIN, over[2]] : over, up = [h[0], 0.36, h[2]], high = pair ? [on[0], 0.4, on[2]] : on;
    s.show = { i, a, u: 0, key: [[0, up], [0.8, h], [1.4, up], [2.3, high], [2.9, on], [4.6, on], [5.1, high], [5.9, up], [6.5, h], [7.1, up]] };
  }
  w.onLayout = ({ wide, W: pw, H }) => { w.aim.pitch = wide ? 0.6 : 0.68; w.aim.tall = wide ? Math.max(900, (1500 * H) / pw) : (930 * H) / pw; w.snap(); const p = wide ? w.pick(0.46, 0.7) : w.pick(0.5, 0.68); desk.position.set(p.x, 0, p.z); };
  w.onUpdate = (dt) => {
    s.talk -= dt; if (s.talk < 0 && !s.over) tutor.mood(s.idle > WAIT * 0.55 ? 'listen' : 'calm'); if (!s.fly.length && !s.show && !s.over && s.talk < 0) { s.idle += dt; if (s.idle > WAIT && s.started && s.level < 3) help(); }
    s.fly = s.fly.filter((f) => { f.u = still ? 2 : f.u + dt / (f.back ? 1.7 : 0.75); const u = f.back ? ease(1 - Math.abs(clamp(f.u, 0, 1) * 2 - 1)) * 0.8 : ease(f.u); f.b.position.lerpVectors(f.from, f.to, u); f.b.position.y += Math.sin(Math.PI * Math.min(1, u)) * 0.16 + (f.back ? u * 0.07 : 0); f.b.rotation.y = f.r0 * (1 - u); if (f.u < 1) return true; if (f.back) { f.b.position.copy(f.from); f.b.rotation.y = f.r0; } else { f.b.position.copy(f.to); f.b.rotation.y = 0; placed(f.i, true); } return false; });
    let look = 0;
    if (s.show) { // the robot takes a part of its own set, shows it, and puts it back
      const q = s.show, { key } = q, u = (q.u += still ? 0 : dt), b = tutor.twins[q.i], h = tutor.hold[q.a]; if (still) q.u = 3.5; let n = 0; while (n < key.length - 2 && u > key[n + 1][0]) n += 1; const e = ease((u - key[n][0]) / (key[n + 1][0] - key[n][0])), at = key[n][1].map((c, j) => c + (key[n + 1][1][j] - c) * e);
      h.to.set(...at); if (u > 0.4) h.p.lerp(h.to, still ? 1 : 1 - Math.exp(-dt * 16)); if (still) b.position.set(...key[4][1]); else if (u > 0.85 && u < 6.5) b.position.copy(h.p); else b.position.set(...tutor.home(q.i));
      look = clamp(at[0] * 2, -1, 1); if (still ? s.fly.length : u > 7.1) { b.position.set(...tutor.home(q.i)); h.to.copy(h.home); s.show = null; }
    }
    tutor.update(dt, still, look);
    if (api.tip) { const wide = w.size.wide; api.tip(...w.toScreen(v.set(wide ? 0.29 : 0, wide ? 0.78 : 0.43, -0.48).multiplyScalar(K).add(desk.position)), wide); }
  };
  const near = (u, q) => { let best = null; tutor.blocks.forEach((b, i) => { if (i < s.next) return; const [x, y] = w.toScreen(b.getWorldPosition(v)), d = Math.hypot(x - u * w.size.W, y - q * w.size.H); if (d < 62 && (!best || d < best[0])) best = [d, i]; }); return best; };
  const api = {
    world: w, state: s, tip: null, load: w.title('TutorBot'), choose, help: () => help(true), again: () => reset(false),
    start() { s.started = !still; say('Hello! You have four parts, and I have the same four. Which one goes at the bottom of a tower?', 'Question'); },
    pointer(type, u, q) { if (type !== 'down') return false; const b = near(u, q); if (b) choose(b[1]); return Boolean(b); },
    dispose() { B.dispose(); kit.mats.textures.forEach((t) => t.dispose()); w.dispose(); },
  };
  reset(true); w.layout(); w.snap(); w.start(); return api;
}
