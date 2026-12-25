// What happens on the lab floor. Positions only: stage.js draws them, Floor.jsx shows the words.
// A job is an async script. Every wait checks its token, so a new job cleanly replaces the old one.
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const turn = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
const HENS = [[47, 114], [-39, -58], [-143, -25], [135, -33]];
const BASES = [{ x: -110, y: 95 }, { x: 110, y: 95 }];
const BLOCKS = [{ x: -75, y: -40, s: 60 }, { x: 105, y: -100, s: 46 }, { x: -55, y: -122, s: 32 }];
const TOWER = { x: 0, y: -20 };

export class Sim {
  constructor(L, { onLog, onAsk, onKnock, onEnd, onInk, onSkip, still }) {
    Object.assign(this, { L, onLog, onAsk, onKnock, onEnd, onInk, onSkip, still });
    this.bots = {};
    const add = (id, p, speed, a) => { this.bots[id] = { id, x: p.x, y: p.y, a, speed, sitTo: 0, step: 0 }; };
    const { farm } = L;
    add('go2', L.go2, 135, -0.5); add('waffle', L.waffle, 200, -0.6); add('burger', L.burger, 170, -1.9); add('burger2', L.burger2, 170, -1.2); add('burger3', L.burger3, 170, -2.4);
    add('patrol', { x: farm.x - 48, y: farm.y + 40 }, 170, -2.4);
    this.home = Object.fromEntries(Object.values(this.bots).map((b) => [b.id, { x: b.x, y: b.y, a: b.a }]));
    this.ball = { ...L.ball, vx: 0, vy: 0, on: 'floor' };
    this.crate = { ...L.crate };
    this.hens = HENS.map(([x, y], i) => ({ x: farm.x + x, y: farm.y + y, a: [2.2, 0.4, 3.6, 1.1][i] }));
    this.arms = BASES.map((b, i) => ({ ...b, hx: b.x + (i ? 45 : -45), hy: -60, lift: 1 }));
    this.blocks = BLOCKS.map((b) => ({ ...b, z: 0, up: 0 }));
    this.jobs = new Set(); this.token = 0; this.t = 0; this.scan = null;
  }
  destroy() { this.token += 1; this.jobs.clear(); }

  /* ---------- waiting ---------- */
  until(tok, test) { return new Promise((ok, no) => { this.jobs.add({ tok, test, ok, no }); }); }
  wait(tok, s) { const end = this.t + s; return this.until(tok, () => this.t >= end); }
  tween(tok, s, f) { const t0 = this.t, d = this.still ? 0.01 : s; return this.until(tok, () => { const u = clamp((this.t - t0) / d, 0, 1); f(u * u * (3 - 2 * u)); return u >= 1; }); }
  /** Drives to a point. A stop test can end the drive early; resolves true on arrival. */
  async go(tok, id, to, stop) {
    const b = this.bots[id]; b.to = { ...to }; b.side = 0; b.told = false;
    if (this.still) { b.a = Math.atan2(to.y - b.y, to.x - b.x); b.x = to.x; b.y = to.y; b.to = null; await this.wait(tok, 1.1); return !(stop && stop()); }
    await this.until(tok, () => !b.to || (stop && stop()));
    const there = !b.to; b.to = null; return there;
  }
  say(tok, who, text, tag) { if (tok === this.token) this.onLog({ who, text, tag }); }

  /* ---------- frame ---------- */
  blockers(b) { return [{ ...this.crate, r: 88, crate: true }, ...(this.ball.on === 'floor' ? [{ x: this.ball.x, y: this.ball.y, r: 50 }] : []), ...Object.values(this.bots).filter((o) => o !== b && !o.to).map((o) => ({ x: o.x, y: o.y, r: 78 }))]; }
  aim(b) {
    const d = dist(b, b.to); if (d < 1) return b.to;
    const ux = (b.to.x - b.x) / d, uy = (b.to.y - b.y) / d;
    let hit = null, near = Infinity;
    for (const o of this.blockers(b)) {
      const rx = o.x - b.x, ry = o.y - b.y, along = rx * ux + ry * uy, off = rx * uy - ry * ux;
      if (along > 0 && along < d && Math.abs(off) < o.r && dist(o, b.to) > o.r && along < near) { near = along; hit = { ...o, off }; }
    }
    if (!hit) { b.side = 0; return b.to; }
    if (!b.side) b.side = hit.off > 0 ? 1 : -1;
    if (hit.crate && !b.told && this.busy && this.cast.includes(b.id)) { b.told = true; this.onLog({ who: b.id, text: 'A crate is in my way. I am going around it.' }); }
    const s = b.side * (hit.r + 34);
    return { x: hit.x - uy * s, y: hit.y + ux * s };
  }
  update(dt) {
    this.t += dt;
    for (const b of Object.values(this.bots)) {
      if (!b.to) continue;
      const a = this.aim(b), err = turn(Math.atan2(a.y - b.y, a.x - b.x) - b.a), left = dist(b, b.to);
      b.via = a === b.to ? null : a;
      b.a += clamp(err, -5 * dt, 5 * dt);
      const v = Math.min(b.speed, left * 3 + 25) * Math.max(0, Math.cos(err));
      b.x += Math.cos(b.a) * v * dt; b.y += Math.sin(b.a) * v * dt; b.step += v * dt;
      const c = dist(b, this.crate);
      if (c < 74 && c > 0) { b.x += ((b.x - this.crate.x) / c) * (74 - c); b.y += ((b.y - this.crate.y) / c) * (74 - c); }
      if (left < 7) b.to = null;
    }
    const { ball, bots, L } = this;
    if (ball.on === 'floor') {
      ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.vx *= 1 - 1.9 * dt; ball.vy *= 1 - 1.9 * dt;
      const [p, q] = L.box;
      if (ball.x < p.x || ball.x > q.x) { ball.x = clamp(ball.x, p.x, q.x); ball.vx *= -0.7; }
      if (ball.y < p.y || ball.y > q.y) { ball.y = clamp(ball.y, p.y, q.y); ball.vy *= -0.7; }
      const c = dist(ball, this.crate);
      if (c < 66 && c > 0) { ball.x = this.crate.x + ((ball.x - this.crate.x) / c) * 66; ball.y = this.crate.y + ((ball.y - this.crate.y) / c) * 66; }
    } else if (ball.on) {
      const b = bots[ball.on], f = ball.on === 'waffle' ? 58 : -4;
      ball.x = b.x + Math.cos(b.a) * f; ball.y = b.y + Math.sin(b.a) * f;
    }
    for (const j of [...this.jobs]) {
      if (j.tok !== this.token) { this.jobs.delete(j); j.no(new Error('replaced')); } else if (j.test()) { this.jobs.delete(j); j.ok(); }
    }
  }
  /** Drives along a drawn line at a steady speed. With the pen down it leaves paint. */
  follow(tok, id, line, pen, v) {
    const b = this.bots[id]; let s = 0, t0 = this.t, k = 0;
    return this.until(tok, () => {
      const dt = this.t - t0; t0 = this.t; s += v * dt;
      while (k < line.length && k * line.gap <= s) { const p = line[k]; b.x = p.x; b.y = p.y; if (pen) this.onInk(p.x, p.y); if (line[k + 1]) b.want = Math.atan2(line[k + 1].y - p.y, line[k + 1].x - p.x); k += 1; }
      if (b.want !== undefined) b.a += clamp(turn(b.want - b.a), -13 * dt, 13 * dt);
      b.moving = true;
      if (k >= line.length) { b.moving = false; return true; }
      return false;
    });
  }
  /** The team paints the name, each robot its own letters, and drives home. */
  write(plan) {
    const tok = this.token; this.writing = true;
    const gap = (a, b) => { const n = Math.max(1, Math.ceil(dist(a, b) / 6)), l = Array.from({ length: n }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n })); l.gap = 6; return l; };
    return Promise.all(Object.entries(plan).map(async ([id, strokes]) => {
      const b = this.bots[id]; b.x = strokes[0][0].x + 40; b.y = strokes[0][0].y - 420; b.a = Math.PI / 2;
      for (const line of strokes) { await this.follow(tok, id, gap(b, line[0]), false, 760); await this.follow(tok, id, line, true, 520); }
    })).then(() => { this.writing = false; return Promise.all(Object.keys(plan).map((id) => this.go(tok, id, this.home[id]))); }).catch(() => {});
  }

  /* ---------- the visitor ---------- */
  moveCrate(x, y) {
    const { L } = this, c = { x, y };
    [{ ...L.goal, r: 165 }, ...Object.values(this.bots).map((b) => ({ ...b, r: 92 })), { ...this.ball, r: this.ball.on === 'floor' ? 90 : 0 }].forEach((o) => {
      const d = dist(c, o); if (d < o.r) { const u = d || 1; c.x = o.x + ((c.x - o.x) / u) * o.r; c.y = o.y + ((c.y - o.y) / u) * o.r; }
    });
    this.crate = { x: clamp(c.x, L.box[0].x - 60, L.box[1].x + 260), y: clamp(c.y, L.box[0].y - 60, L.box[1].y + 30) };
    Object.values(this.bots).forEach((b) => { b.told = false; b.side = 0; });
  }
  knock() {
    const { ball, bots } = this; if (ball.on !== 'go2') return;
    const a = bots.go2.a + (ball.y > (this.L.box[0].y + this.L.box[1].y) / 2 ? 1 : -1) * 1.7;
    Object.assign(ball, { on: 'floor', vx: Math.cos(a) * 430, vy: Math.sin(a) * 430 });
    this.onKnock(false);
  }
  answer(v) { this.reply = v; }

  /* ---------- jobs ---------- */
  start(job) {
    this.token += 1; const tok = this.token;
    this.busy = true; this.cast = { carry: ['go2', 'waffle'], patrol: ['patrol'], build: [] }[job]; this.scanning = false; this.scan = null;
    if (this.writing) { this.writing = false; this.onSkip(); }
    Object.values(this.bots).forEach((b) => { b.moving = false; }); this.reply = null; this.onKnock(false); this.onAsk(null);
    Object.values(this.bots).forEach((b) => { b.to = null; b.via = null; b.sitTo = 0; });
    if (job !== 'carry' || this.ball.on !== 'floor') Object.assign(this.ball, this.L.ball, { on: 'floor', vx: 0, vy: 0 });
    this.hens.forEach((h) => { h.sick = false; h.mark = false; });
    ['burger', 'burger2', 'burger3', ...(job === 'carry' ? [] : ['waffle', 'go2'])].forEach((id) => { if (dist(this.bots[id], this.home[id]) > 12) this.go(tok, id, this.home[id]).catch(() => {}); });
    this[job](tok).then(() => { if (tok === this.token) { this.busy = false; this.onEnd(job); } }).catch((e) => { if (e.message !== 'replaced') throw e; });
  }
  async carry(tok) {
    const { L, ball, bots } = this;
    if (dist(ball, L.goal) < 120) Object.assign(ball, L.ball, { vx: 0, vy: 0 });
    this.moveCrate(this.crate.x, this.crate.y);
    this.say(tok, 'tm', 'Waffle: pick up the ball and put it on Go2. Go2: carry it to the goal. Burger: no task.');
    await this.wait(tok, 0.6);
    this.go(tok, 'go2', { x: (L.go2.x + ball.x) / 2 + 40, y: L.go2.y * 0.8 + ball.y * 0.2 }).catch(() => {});
    for (let round = 0; ; round += 1) {
      await this.until(tok, () => Math.hypot(ball.vx, ball.vy) < 14);
      const w = bots.waffle, g = bots.go2, d = Math.max(1, dist(w, ball));
      await this.go(tok, 'waffle', { x: ball.x + ((w.x - ball.x) / d) * 60, y: ball.y + ((w.y - ball.y) / d) * 60 });
      const want = Math.atan2(ball.y - w.y, ball.x - w.x), from = w.a, by = turn(want - from);
      await this.tween(tok, 0.35, (u) => { w.a = from + by * u; });
      ball.on = 'waffle'; this.say(tok, 'waffle', 'I have the ball.');
      await this.until(tok, () => !g.to); g.sitTo = 1;
      const k = Math.max(1, dist(L.goal, g)), side = { x: g.x - ((L.goal.x - g.x) / k) * 98, y: g.y - ((L.goal.y - g.y) / k) * 98 };
      await this.go(tok, 'waffle', side);
      const a0 = w.a, a1 = turn(Math.atan2(g.y - w.y, g.x - w.x) - a0);
      await this.tween(tok, 0.4, (u) => { w.a = a0 + a1 * u; });
      ball.on = 'go2'; g.sitTo = 0; this.say(tok, 'waffle', 'It is on Go2.');
      this.onKnock(true);
      if (await this.go(tok, 'go2', L.goal, () => ball.on !== 'go2')) break;
      this.say(tok, 'go2', 'The ball fell off my back.', 'Relevant event');
      g.sitTo = 1; await this.wait(tok, 0.9);
      this.say(tok, 'tm', 'New plan. Go2 sits, because Waffle cannot reach it standing. Waffle picks up the ball. Go2 continues to the goal.');
    }
    this.onKnock(false); this.say(tok, 'go2', 'The ball is at the goal.');
    await this.wait(tok, 0.5);
  }
  async patrol(tok) {
    const b = this.bots.patrol, sick = Math.floor(Math.random() * 4), left = this.hens.map((h, i) => i);
    this.hens.forEach((h, i) => { h.sick = i === sick; }); this.scanning = !this.still;
    this.say(tok, 'patrol', 'Starting the patrol. I check every bird with the camera.');
    // The sick bird is never first, so the patrol is worth watching.
    left.sort((p, q) => (p === sick) - (q === sick) || dist(this.hens[p], b) - dist(this.hens[q], b));
    left.splice(left.indexOf(sick), 1); left.splice(2, 0, sick);
    for (const i of left.slice(0, 3)) {
      const h = this.hens[i], d = Math.max(1, dist(b, h)), r = 96;
      await this.go(tok, 'patrol', { x: h.x + ((b.x - h.x) / d) * r, y: h.y + ((b.y - h.y) / d) * r });
      const a0 = b.a, a1 = turn(Math.atan2(h.y - b.y, h.x - b.x) - a0);
      await this.tween(tok, 0.3, (u) => { b.a = a0 + a1 * u; });
      this.scan = { x: h.x, y: h.y, sick: i === sick };
      await this.wait(tok, 0.9);
      if (i === sick) {
        this.say(tok, 'patrol', 'This bird looks sick. Marking it with colour.', 'Detected');
        await this.wait(tok, 0.5); h.mark = true;
        await this.wait(tok, 0.8);
      }
      this.scan = null;
    }
    this.scanning = false; this.say(tok, 'patrol', 'Done. The farmer can now find the marked bird.');
    await this.go(tok, 'patrol', this.home.patrol);
  }
  async build(tok) {
    const hand = (m, x, y, s = 0.7, end = 0) => { const p = { x: m.hx, y: m.hy, l: m.lift }; return this.tween(tok, s, (u) => { m.hx = p.x + (x - p.x) * u; m.hy = p.y + (y - p.y) * u; m.lift = p.l + (end - p.l) * u + Math.sin(u * Math.PI) * 0.4; }); };
    this.blocks.forEach((b, i) => Object.assign(b, BLOCKS[i], { z: 0, up: 0 }));
    this.say(tok, 'tutor', 'Let us build it together. Which block should go at the bottom?');
    this.onAsk([['big', 'The big one'], ['small', 'The small one']]);
    await this.until(tok, () => this.reply);
    const ok = this.reply === 'big'; this.onAsk(null);
    this.say(tok, 'you', ok ? 'The big one.' : 'The small one.');
    this.say(tok, 'tutor', ok ? 'Yes. A wide base keeps the tower steady. Watch.' : 'Could the big one balance on it? Watch what happens with a wide base.');
    for (let i = 0; i < 3; i += 1) {
      const b = this.blocks[i], m = this.arms[i === 1 ? 1 : 0], rest = { x: m.x + (i === 1 ? 45 : -45), y: -60 };
      m.on = i; await hand(m, b.x, b.y); const p = { ...b };
      await this.tween(tok, 1, (u) => { b.x = p.x + (TOWER.x - p.x) * u; b.y = p.y + (TOWER.y - p.y) * u; b.z = i; b.up = u < 1 ? Math.sin(u * Math.PI) : 0; b.stack = u; m.hx = b.x; m.hy = b.y; });
      await hand(m, rest.x, rest.y, 0.55, 1); m.on = undefined;
    }
    this.say(tok, 'tutor', 'Big, medium, small. Now you try the next one.');
    await this.wait(tok, 0.5);
  }
}
