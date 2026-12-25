import React, { useCallback, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { CLIMB, GAITS, LEGS } from './scenes/gait';
import { PATHS } from './paths';
import { Foot, Nav } from './Parts';
import Scene, { Pick } from './Scene';
import Story from './Story';

const COLORS = [PATHS.go2, PATHS.burger, PATHS.burger2, PATHS.waffle, PATHS.patrol, PATHS.burger3];
const NOTES = {
  go: 'Feet that are down stay exactly where they are. Only the body moves over them.', there: 'Arrived. Pick another spot, or tilt the floor.', wall: 'On a wall it uses ripple, so four suction cups hold while two feet move.', ceiling: 'On the ceiling, the same gait and the same four cups. Now try turning the suction off.',
  floor: 'Back on the floor. Every gait is open again.', fell: 'It weighs 22 N and nothing holds it any more.', back: 'Suction is on again and it is back on its feet.',
};
const HELLO = 'Click the panel to send it there, or use the arrow keys. Each foot leaves its own colour.';

/** One gait cycle per leg: a bar means the foot is on the ground. The line shows where the robot is in the cycle. */
const Feet = ({ gait, now, count }) => (
  <figure className="feet">
    <figcaption><b>Feet on the ground: <span ref={count}>6</span></b>One step cycle, from left to right</figcaption>
    <svg viewBox="0 0 300 168" role="img" aria-label={`${gait.name} gait. Each foot is on the ground for ${Math.round(gait.duty * 100)} percent of the cycle.`}>
      {LEGS.map(([id, name], i) => { const y = 6 + i * 27, p = gait.phi[id], on = p !== undefined, a = on ? (1 - p) % 1 : 0, w = 190, bars = !on ? [] : a + gait.duty > 1 ? [[a, 1 - a], [0, a + gait.duty - 1]] : [[a, gait.duty]];
        return <g key={id}><text x="0" y={y + 15} opacity={on ? 1 : 0.55}>{name}</text><rect x="104" y={y + 9} width={w} height="2" className="air" />{bars.map(([s, l]) => <rect key={s} x={104 + s * w} y={y + 2} width={Math.max(0, l * w - 2)} height="16" rx="4" fill={COLORS[i]}><title>{`${name}: on the ground for ${Math.round(gait.duty * 100)}% of the cycle`}</title></rect>)}{!on && <text x="199" y={y + 14} className="off">not fitted</text>}</g>; })}
      <line ref={now} y1="2" y2="166" x1="104" x2="104" className="now" />
    </svg>
  </figure>
);

const HOW = [
  { id: 'leg', body: <><h2>One leg, three motors</h2><p>The code picks a spot for the foot. Then inverse kinematics works out the angle of each motor.</p></> },
  { id: 'tripod', body: <><h2>Three feet at a time</h2><p><b>Tripod.</b> The blue area is what the feet on the ground hold up. While the body stays over it, the robot cannot fall.</p></> },
  { id: 'ripple', body: <><h2>Four feet, bigger area</h2><p><b>Ripple.</b> Only two feet swing. It is slower and holds better, so this is the one for climbing.</p></> },
  { id: 'wave', body: <><h2>Five feet, almost a table</h2><p><b>Wave.</b> One foot moves at a time. Nothing is steadier, and nothing is slower.</p></> },
  { id: 'hang', body: <><h2>Upside down</h2><p>Four suction cups pull with up to 100 N together. The robot weighs 22 N, so there is a lot to spare.</p></> },
];

const Hexapod = () => {
  const api = useRef(null), now = useRef(null), count = useRef(null);
  const [s, setS] = useState({ gait: 'tripod', shown: 'tripod', surface: 'floor', suction: true, moving: false, note: null });
  const emit = useCallback((m) => {
    if (m.ready) { api.current.chart = (walk, down, fall) => { const x = 104 + walk.clock * 190; if (now.current) { now.current.setAttribute('x1', x); now.current.setAttribute('x2', x); } if (count.current) { const n = fall ? '0' : String([...down].filter((c) => c === '1').length); if (count.current.textContent !== n) count.current.textContent = n; } }; return; }
    setS((o) => ({ ...o, ...m, ...(m.surface && m.surface !== 'floor' ? { gait: 'ripple' } : {}) }));
  }, []);
  const g = GAITS[s.gait], up = s.surface !== 'floor', legs = String(g.legs), set = (id) => { setS((o) => ({ ...o, gait: id, note: null, told: id })); api.current?.gait(id); };
  const shown = up ? CLIMB : g;
  return (
    <div className="lab case">
      <Nav />
      <main>
        <Scene make={() => import('./scenes/hexapod').then((m) => m.createHexapod)} api={api} onEmit={emit} title="Hexapod" lede="Six legs, 18 motors, and walking code written from scratch. It is learning to climb." label="A six-legged robot walks on a white panel. Arrow keys drive it, Q and E turn it." flat="This robot needs WebGL to walk here. Everything about it is described below."
          side={<Feet gait={shown} now={now} count={count} />}>
          <p className="plan" aria-live="polite">{s.note ? NOTES[s.note] : s.told ? g.text : HELLO}</p>
          <div className="acts">
            <Pick name="Legs" value={legs} options={[['6', '6'], ['4', '4']]} disabled={up} onPick={(n) => set(n === '6' ? 'tripod' : 'crawl')} />
            <Pick name="Gait" value={s.gait} options={Object.entries(GAITS).filter(([, q]) => String(q.legs) === legs).map(([id, q]) => [id, q.name])} disabled={up} onPick={set} />
            <Pick name="Surface" value={s.surface} options={[['floor', 'Floor'], ['wall', 'Wall'], ['ceiling', 'Ceiling']]} onPick={(f) => api.current?.surface(f)} />
            {up && <button type="button" className="hot" disabled={s.moving || s.note === 'fell'} onClick={() => api.current?.suction(false)}>Turn the suction off!</button>}
          </div>
        </Scene>

        <Story className="how" make={() => import('./scenes/hexapod-story').then((m) => m.createHexapodStory)} label="The hexapod up close: one leg, then its gaits, then the forces that hold it on a ceiling." steps={HOW} />
        <section className="status">
          <h2>What works, and what does not yet</h2>
          <dl>
            <div><dt>Walks on six legs</dt><dd>Tripod, ripple and wave, in Gazebo. It keeps within about 5% of the commanded speed at 0.02 to 0.04 m/s.</dd></div>
            <div><dt>Walks on four legs</dt><dd>Without the middle legs it reaches 70 to 80% of the commanded speed with crawl and diagonal pair, because the feet drag a little.</dd></div>
            <div><dt>Climbs with a scripted gait</dt><dd>In MuJoCo it walks on walls and ceilings. It uses the ripple gait.</dd></div>
            <div className="open-end"><dt>Climbs with a learned policy</dt><dd>The Isaac Lab training setup is written. No policy has been trained yet.</dd></div>
            <div className="open-end"><dt>Real hardware</dt><dd>The ESP32 servo driver is written, and tested only with a simulated serial port.</dd></div>
          </dl>
          <p className="with">Built with ROS 2 Jazzy, Gazebo Harmonic, ros2_control, MuJoCo, Isaac Lab, Python and an ESP32. The body is an open design by <a href="https://github.com/MakeYourPet/hexapod" target="_blank" rel="noopener noreferrer">MakeYourPet</a>. The walking code is my own. The animations use the leg sizes and gait timing from the robot’s own controllers.</p>
        </section>
        <a className="next" href="/project/omni-wheel-controller"><span>Next project</span><b>One controller, two robots <ArrowRight aria-hidden="true" /></b></a>
      </main>
      <Foot />
    </div>
  );
};
export default Hexapod;
