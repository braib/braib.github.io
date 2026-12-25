import React, { useCallback, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { ROBOTS, WHEEL_COLORS } from './scenes/omni-robots';
import { Foot, Nav } from './Parts';
import Scene, { Pick } from './Scene';
import Story from './Story';

const NOTES = {
  drag: 'Both robots get the same command. Each one works out its own wheel speeds.', flower: 'Neither robot turned. Three wheels are enough to move in any direction.', spin: 'Now they turn all the time, and the flower must stay the same.', spun: 'Same flower, very different wheel speeds. Let go of everything and they stop after 0.5 seconds.',
};
const HELLO = 'Drag anywhere on the floor to push both robots that way. Arrow keys move them, Q and E turn them.';
const HOW = [
  { id: 'wheel', body: <><h2>A wheel that can slide</h2><p>The motor turns the wheel in one direction. Small rollers around the edge let it slide in the other.</p></> },
  { id: 'push', body: <><h2>One push, three speeds</h2><p>Each wheel takes only the part of the push that points its way.</p><p className="math">ω<sub>i</sub> = ( v<sub>x</sub> cos θ<sub>i</sub> + v<sub>y</sub> sin θ<sub>i</sub> + L ω sin(θ<sub>i</sub> − α<sub>i</sub>) ) / r</p></> },
  { id: 'swap', body: <><h2>New robot, same code</h2><p>Only the numbers in one file change: how big the wheels are, how far out they sit, and where they point.</p></> },
  { id: 'sphere', body: <><h2>In simulation, a wheel is a ball</h2><p>Simulating every small roller is slow, and it slips. So each wheel is one sphere that grips in its drive direction and slides along its axle.</p></> },
];
const SPAN = 8, MAX = 9.5;

/** Wheel speeds of one robot over the last eight seconds. */
const Plot = ({ r, set }) => (
  <figure className="plot"><figcaption><b>{r.name}</b><span>wheel speed, rad/s</span></figcaption>
    <canvas ref={set} width="560" height="176" role="img" aria-label={`Live wheel speeds of ${r.name}`} />
    <ul>{r.wheels.map((n, i) => <li key={n}><i style={{ background: WHEEL_COLORS[i] }} />{n} <b data-w={i}>0.0</b></li>)}</ul></figure>
);
const drawPlot = (c, past, now) => {
  const g = c.getContext('2d'), W = c.width, H = c.height, y = (v) => H / 2 - (v / MAX) * (H / 2 - 8), L = 46; g.clearRect(0, 0, W, H); g.font = '25px Atkinson, sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle';
  [-6, 0, 6].forEach((v) => { g.fillStyle = v ? '#d8d9db' : '#8d9097'; g.fillRect(L, Math.round(y(v)), W - L, 2); g.fillStyle = '#50545d'; g.fillText(v < 0 ? `−${-v}` : v, L - 8, y(v)); });
  g.lineWidth = 4; g.lineJoin = 'round'; WHEEL_COLORS.forEach((col, i) => { g.strokeStyle = col; g.beginPath(); past.forEach((p, k) => { const x = W - ((now - p.t) / SPAN) * (W - L); if (x < L) return; g[k ? 'lineTo' : 'moveTo'](x, y(p.w[i])); }); g.stroke(); });
};

const Omni = () => {
  const api = useRef(null), plots = useRef([]), [job, setJob] = useState(null), [note, setNote] = useState(null);
  const emit = useCallback((m) => {
    if (m.job !== undefined) setJob(m.job); if (m.note) setNote(m.note); if (!m.ready) return;
    let t = 0, last = 0; const past = [[], []];
    api.current.chart = (bots, v, dt) => {
      t += dt; if (t - last < 0.045) return; last = t;
      bots.forEach((b, i) => { const c = plots.current[i]; if (!c) return; past[i].push({ t, w: b.w }); while (past[i][0].t < t - SPAN) past[i].shift(); drawPlot(c, past[i], t); c.parentNode.querySelectorAll('b[data-w]').forEach((e, k) => { e.textContent = (Math.abs(b.w[k]) < 0.05 ? 0 : b.w[k]).toFixed(1).replace('-', '−'); }); });
    };
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) api.current.job('flower');
  }, []);
  // on-screen turn buttons work while they are held
  const hold = (r) => ({ onPointerDown: (e) => { e.currentTarget.setPointerCapture(e.pointerId); api.current?.keys(0, 0, r); }, onPointerUp: () => api.current?.keys(0, 0, 0), onPointerCancel: () => api.current?.keys(0, 0, 0), onKeyDown: (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); api.current?.keys(0, 0, r); } }, onKeyUp: () => api.current?.keys(0, 0, 0), onBlur: () => api.current?.keys(0, 0, 0) });
  const R = Object.values(ROBOTS), rows = [['Wheel radius', (r) => `${(r.radius * 1000).toFixed(1)} mm`], ['Centre to wheel', (r) => `${(r.base * 1000).toFixed(1)} mm`], ['Where the wheels sit', (r) => r.alpha.map((a) => `${a}°`).join(', ')], ['Where they push', (r) => r.theta.map((a) => `${a}°`).join(', ')], ['Wheel axles point', (r) => (r.name === 'Kaya' ? 'outwards' : 'inwards')]];
  return (
    <div className="lab case">
      <Nav />
      <main>
        <Scene make={() => import('./scenes/omni').then((m) => m.createOmni)} api={api} onEmit={emit} title="One controller, two robots" lede="I wrote a ROS 2 controller for omni wheels, then ran it on a real LeKiwi and a simulated Kaya." label="Two three-wheeled robots, green Kaya and red LeKiwi, move in the same direction and paint their path. Arrow keys move them, Q and E turn them." flat="These robots need WebGL to drive here. How the controller works is described below."
          side={<div className="plots">{R.map((r, i) => <Plot key={r.name} r={r} set={(c) => { plots.current[i] = c; }} />)}</div>}>
          <p className="plan" aria-live="polite">{note ? NOTES[note] : HELLO}</p>
          <div className="acts">
            <Pick name="Same command to both" value={job} options={[['flower', 'Draw a flower'], ['spin', 'Draw it while turning']]} onPick={(id) => { setNote(null); api.current?.job(id); }} />
            <div className="pick" role="group" aria-label="Hold to turn"><span aria-hidden="true">Hold to turn</span><button type="button" className="job" {...hold(1)}>Left</button><button type="button" className="job" {...hold(-1)}>Right</button></div>
          </div>
        </Scene>

        <Story className="how" make={() => import('./scenes/omni-story').then((m) => m.createOmniStory)} label="A see-through robot shows how its three omni wheels turn, slide and share one push." steps={HOW} />
        <section className="same">
          <h2>The code is the same. Only these numbers change.</h2>
          <table><thead><tr><th scope="col"><span className="sr">Setting</span></th>{R.map((r) => <th scope="col" key={r.name}><i style={{ background: r.color }} />{r.name}</th>)}</tr></thead><tbody>{rows.map(([t, f]) => <tr key={t}><th scope="row">{t}</th>{R.map((r) => <td key={r.name}>{f(r)}</td>)}</tr>)}</tbody></table>
          <p>These are the values in each robot’s <code>controller.yaml</code>. They also drive the two robots above. A new robot with three or more omni wheels, at any angle, needs only its own file.</p>
        </section>
        <section className="brief">
          <div><h2>What else it does</h2><p className="big">It starts gently, and it knows where it went.</p>
            <p>The controller limits the acceleration and smooths each command. Afterwards it solves the same equations backwards, with least squares, to work out how the robot really moved. If commands stop, it stops the robot after 0.5 seconds.</p></div>
          <div>
            <dl><dt>My part</dt><dd>The controller, and the ROS 2 packages that run it on both robots</dd><dt>Tested</dt><dd>LeKiwi: on the real robot and in Gazebo. Kaya: in Gazebo.</dd><dt>Robot designs</dt><dd>Kaya is an NVIDIA design. LeKiwi is an open design that carries the SO-101 arm.</dd>
              <dt>Code</dt><dd>{[['Controller', 'omni_wheel_controller'], ['Kaya', 'kaya'], ['LeKiwi', 'lekiwi']].map(([t, u]) => <a key={u} href={`https://github.com/braib/${u}`} target="_blank" rel="noopener noreferrer">{t}<ArrowUpRight size={18} aria-hidden="true" /></a>)}</dd></dl></div>
        </section>
        <a className="next" href="/project/comuros"><span>Next project</span><b>CoMuRoS <ArrowRight aria-hidden="true" /></b></a>
      </main>
      <Foot />
    </div>
  );
};
export default Omni;
