import React, { useCallback, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Mail, Play } from 'lucide-react';
import { projectOf, shortName } from '../content';
import { Foot, Nav } from './Parts';
import Scene, { Pick } from './Scene';
import { COILS, FREE, load, MAX, WIRE } from './scenes/spring';

const num = (n) => Math.round(n).toLocaleString('en-US');
const Slide = ({ label, value, min, max, step = 1, unit, onChange }) => <label className="slide"><span>{label} <b>{value}{unit}</b></span><input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} /></label>;

/** One early project: a scene that works, what it taught, and the facts. */
const Page = ({ slug, next, children, head, big, text, extra, facts }) => {
  const p = projectOf(slug), report = p.links.find((l) => l.label === 'Report'), many = p.details.team.includes(',');
  return (
    <div className="lab case">
      <Nav />
      <main>
        {children}{extra}
        <section className="brief">
          <div><h2>{head}</h2><p className="big">{big}</p>{text}</div>
          <dl>{facts.map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>)}<dt>When</dt><dd>{p.details.duration}</dd>{many && <><dt>Team</dt><dd>{p.details.team}</dd></>}{report && <><dt>Read more</dt><dd><a href={report.url} target="_blank" rel="noopener noreferrer">Report<ArrowUpRight size={18} aria-hidden="true" /></a></dd></>}</dl>
        </section>
        <a className="next" href={`/project/${next}`}><span>Next project</span><b>{shortName[next]} <ArrowRight aria-hidden="true" /></b></a>
      </main>
      <Foot />
    </div>
  );
};

/* ---------- spring ---------- */
const D0 = 55, D1 = 85, TOP = 700;
const drawCurve = (c, y, D) => {
  const g = c.getContext('2d'), W = c.width, H = c.height, L = 62, B = 40, X = (d) => L + ((d - D0) / (D1 - D0)) * (W - L - 16), Y = (t) => H - B - (t / TOP) * (H - B - 14); g.clearRect(0, 0, W, H); g.font = '24px Atkinson, sans-serif'; g.textBaseline = 'middle';
  g.textAlign = 'right'; [0, 200, 400, 600].forEach((t) => { g.fillStyle = '#d8d9db'; g.fillRect(L, Y(t), W - L, 2); g.fillStyle = '#50545d'; g.fillText(t, L - 8, Y(t)); }); g.textAlign = 'center'; [55, 65, 75, 85].forEach((d) => g.fillText(d, Math.min(W - 16, X(d)), H - 16));
  g.save(); g.beginPath(); g.rect(L, 0, W - L, H - B + 2); g.clip(); g.strokeStyle = '#1f77d0'; g.lineWidth = 5; g.beginPath(); for (let d = D0; d <= D1; d += 1) g[d === D0 ? 'moveTo' : 'lineTo'](X(d), Y(load(y, d).stress)); g.stroke(); g.restore(); g.fillStyle = '#d5302a'; g.beginPath(); g.arc(X(D), Math.max(10, Y(load(y, D).stress)), 10, 0, 7); g.fill();
};
export const Spring = () => {
  const api = useRef(null), plot = useRef(null), out = useRef(null), [s, setS] = useState({ y: 0, D: 70 });
  const emit = useCallback((m) => { if (m.ready) { api.current.chart = (y, D) => { const r = load(y, D), o = out.current; if (plot.current) drawCurve(plot.current, y, D); if (o) { o.children[0].lastChild.textContent = `${num(r.F)} N`; o.children[1].lastChild.textContent = `${num(r.stress)} MPa`; o.children[2].lastChild.textContent = `${num(r.F / 9.81)} kg`; } }; api.current.start(); return; } setS((o) => ({ ...o, ...m })); }, []);
  return (
    <Page slug="helical-spring" next="3dof-robotic-arm" head="Three ways to the same answer" big="We solved the spring by hand, then in a simulation, then in Python." text={<p>By hand, Wahl’s correction factor adds the extra stress on the inside of the curve. The simulation found more stress than the hand calculation, because it also sees the sharp spots. The script changed the width of the spring from 55 to 85 mm. This page uses the same formulas.</p>}
      facts={[['What I did', 'All of it: the design in SolidWorks, the simulation, the check against the hand calculation, and the Python script'], ['Load', '3768.7 N'], ['Wire', `${WIRE} mm thick`], ['Mean diameter', '70 mm'], ['Active coils', String(COILS)], ['Free length', `${FREE} mm`], ['Built with', 'SolidWorks and Python']]}
      extra={<section className="same"><h2>Hand calculation against simulation</h2><table><thead><tr><th scope="col"><span className="sr">Result</span></th><th scope="col">By hand</th><th scope="col">Simulation</th><th scope="col">Difference</th></tr></thead><tbody><tr><th scope="row">How far it is pressed</th><td>35 mm</td><td>35.4 mm</td><td>1.14%</td></tr><tr><th scope="row">Shear stress</th><td>324.59 MPa</td><td>397.2 MPa</td><td>22.36%</td></tr></tbody></table><p>These are the results in our report.</p></section>}>
      <Scene make={() => import('./scenes/spring').then((m) => m.createSpring)} api={api} onEmit={emit} sign title="Helical spring" lede="Press it, and see what the steel feels." label="A steel spring in a blue press. It turns orange and red as the stress grows." flat="The spring needs WebGL to move here. The results are below."
        side={<figure className="plots curve"><figcaption><b>Stress by width</b><span>MPa and mm</span></figcaption><canvas ref={plot} width="560" height="300" role="img" aria-label="Shear stress falls as the spring gets wider, for the same squeeze" /><ul ref={out}><li><span>Force</span><b>0 N</b></li><li><span>Stress</span><b>0 MPa</b></li><li><span>Like a weight of</span><b>0 kg</b></li></ul></figure>}>
        <p className="plan">{s.D < 62 ? 'A narrow spring is stiff, and the steel feels much more stress.' : s.D > 78 ? 'A wide spring is soft. Same squeeze, less stress.' : 'Pull the press down, or use the sliders. Then change the width of the spring.'}</p>
        <div className="acts"><Slide label="Squeeze" value={s.y} min={0} max={MAX} unit=" mm" onChange={(y) => { if (api.current) { api.current.state.demo = false; api.current.set({ y }); } }} /><Slide label="Width" value={s.D} min={D0} max={D1} unit=" mm" onChange={(D) => api.current?.set({ D })} /></div>
      </Scene>
    </Page>
  );
};

/* ---------- 3-DOF arm ---------- */
const deg = (r) => Math.round((r * 180) / Math.PI);
export const Arm = () => {
  const api = useRef(null), out = useRef(null), last = useRef([0, 90, -90]), [s, setS] = useState({ sorting: false, sorted: false, held: -1, mode: 'hand', far: false, q: [0, 90, -90] });
  const emit = useCallback((m) => { if (m.ready) { api.current.chart = (q, p) => { last.current = q.map(deg); const o = out.current; if (o) [...last.current.map((n) => `${n}°`.replace('-', '−')), ...p.map((n) => `${Math.round(n * 100)} cm`.replace('-', '−'))].forEach((t, i) => { o.querySelectorAll('b[data-v]')[i].textContent = t; }); }; api.current.start(); return; } setS((o) => ({ ...o, ...m })); }, []);
  const turn = (i, v) => { const q = s.mode === 'joints' ? [...s.q] : [...last.current]; q[i] = v; setS((o) => ({ ...o, q, mode: 'joints' })); api.current?.joints(q.map((n) => (n * Math.PI) / 180)); }, q = s.mode === 'joints' ? s.q : last.current;
  return (
    <Page slug="3dof-robotic-arm" next="farm-water-pump" head="Points and angles" big="You think in places. A motor only knows its angle." text={<p>Forward kinematics starts with the three angles and finds the hand. Inverse kinematics goes the other way, and that is what makes pick and place possible: choose a spot, and get the angles. The arm on this page is a stand-in, not my original design, but it is solved the same way.</p>} facts={[['Joints', 'Base, shoulder and elbow'], ['What I did', 'The design in SolidWorks, forward and inverse kinematics, and planned paths for pick and place'], ['Built with', 'SolidWorks and Python']]}>
      <Scene make={() => import('./scenes/armbot').then((m) => m.createArmbot)} api={api} onEmit={emit} title="3-DOF arm" lede="Three motors, and maths to turn a place into three angles." label="A red robot arm with three joints moves coloured blocks on the floor." flat="The arm needs WebGL to move here. What it does is described below."
        side={<div className="plots joints" ref={out}><p>Angles</p><ul>{['Base', 'Shoulder', 'Elbow'].map((n) => <li key={n}><span>{n}</span><b data-v>0°</b></li>)}</ul><p>Where the hand is</p><ul>{['Forward', 'Left', 'Up'].map((n) => <li key={n}><span>{n}</span><b data-v>0 cm</b></li>)}</ul></div>}>
        <p className="plan" aria-live="polite">{s.far ? 'The arm cannot put it there. Choose a free spot inside the grey line.' : s.mode === 'joints' ? 'Forward: you turn the joints, and the hand goes where it goes.' : s.held >= 0 && !s.sorting ? 'It has the block. Click where it should go.' : s.sorting ? 'Inverse: the hand knows where to go, and the maths finds the angles.' : 'Click a block to pick it up, then click a spot inside the grey line.'}</p>
        <div className="acts"><button type="button" className="hot" disabled={s.sorting} onClick={() => api.current?.sort()}><Play size={18} fill="currentColor" aria-hidden="true" />Sort the blocks</button><Slide label="Base" value={q[0]} min={-90} max={90} unit="°" onChange={(v) => turn(0, v)} /><Slide label="Shoulder" value={q[1]} min={20} max={130} unit="°" onChange={(v) => turn(1, v)} /><Slide label="Elbow" value={q[2]} min={-140} max={-20} unit="°" onChange={(v) => turn(2, v)} /></div>
      </Scene>
    </Page>
  );
};

/* ---------- pump ---------- */
const drawSoil = (c, past, lo, hi) => { const g = c.getContext('2d'), W = c.width, H = c.height, L = 62, X = (t) => W - (t / 24) * (W - L), Y = (m) => H - 10 - (m / 100) * (H - 22); g.clearRect(0, 0, W, H); g.font = '24px Atkinson, sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle'; let t = 0; g.fillStyle = '#cfe5ff'; for (let i = past.length - 1; i > 0; i -= 1) { const n = t + past[i].dt; if (past[i].on) g.fillRect(X(n), 0, X(t) - X(n) + 1, H); t = n; } [[lo, '#c42f29'], [hi, '#1f7336']].forEach(([m, col]) => { g.fillStyle = col; g.fillText(`${m}%`, L - 8, Y(m)); g.fillRect(L, Y(m) - 1, W - L, 3); }); t = 0; g.strokeStyle = '#15171c'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); for (let i = past.length - 1; i >= 0; i -= 1) { g.lineTo(Math.max(L, X(t)), Y(past[i].m)); t += past[i].dt; } g.stroke(); };
export const Pump = () => {
  const api = useRef(null), plot = useRef(null), now = useRef(null), [s, setS] = useState({ sky: 'sun', on: false, mails: [] });
  const emit = useCallback((m) => { if (m.ready) { const past = []; let sum = 0; api.current.chart = (v, on, dt) => { past.push({ m: v, on, dt }); sum += dt; while (sum > 24) sum -= past.shift().dt; if (plot.current) drawSoil(plot.current, past, 35, 60); if (now.current) now.current.textContent = `${Math.round(v)}%`; }; return; } setS((o) => ({ ...o, ...m, mails: m.mail ? [{ ...m.mail, id: o.mails.length ? o.mails[0].id + 1 : 1 }, ...o.mails].slice(0, 3) : o.mails })); }, []);
  return (
    <Page slug="farm-water-pump" next="home-security-system" head="No more walking to the field" big="The soil decides when the pump runs. The farmer gets an email." text={<p>A sensor in the soil tells an ESP32 how wet it is. When the soil is dry, the ESP32 starts the pump through a motor driver, and it stops the pump when there is enough water. The readings go to a live dashboard. The switching points and the speed on this page are chosen for the animation.</p>} facts={[['What I did', 'The whole system: sensor, pump control, live dashboard and emails'], ['Sensor', 'Soil moisture'], ['Controller', 'ESP32 with a motor driver'], ['Dashboard', 'Adafruit IO'], ['Emails', 'IFTTT, each time the pump starts or stops']]}>
      <Scene make={() => import('./scenes/pump').then((m) => m.createPump)} api={api} onEmit={emit} title="Farm water pump" lede="A field that asks for water by itself." label="A field with three rows of plants, a blue pump and a soil sensor on a pole. The plants droop when the soil is dry." flat="The field needs WebGL to grow here. How it works is described below."
        side={<div className="plots soil"><figure><figcaption><b>Soil moisture</b><b ref={now}>58%</b></figcaption><canvas ref={plot} width="560" height="220" role="img" aria-label="Live soil moisture. The blue areas are the times when the pump runs." /></figure><ul className="mails" aria-label="Emails to the farmer" aria-live="polite">{s.mails.length ? s.mails.map((m) => <li key={m.id}><Mail size={18} aria-hidden="true" /><span><b>{m.on ? 'Pump started' : 'Pump stopped'}</b>Soil moisture is {m.m}%.</span></li>) : <li><Mail size={18} aria-hidden="true" /><span>Emails to the farmer appear here.</span></li>}</ul></div>}>
        <p className="plan" aria-live="polite">{s.on ? 'The soil was dry, so the pump is running.' : s.sky === 'rain' ? 'It rains, so the pump can rest.' : 'The soil is drying. Watch what happens at 35%.'}</p>
        <div className="acts"><Pick name="Weather" value={s.sky} options={[['sun', 'Sunny'], ['heat', 'Very hot'], ['rain', 'Rain']]} onPick={(id) => api.current?.sky(id)} /></div>
      </Scene>
    </Page>
  );
};

/* ---------- home security ---------- */
const WHO = { friend: 'A friend is at the door', stranger: 'Someone I do not know is at the door', robot: 'Something is at the door, but I see no face' };
export const Security = () => {
  const api = useRef(null), screen = useRef(null), far = useRef(null), [s, setS] = useState({ who: null, shot: false, notes: [] });
  const emit = useCallback((m) => { if (m.ready) { api.current.screen = screen.current?.getContext('2d'); api.current.far = (t) => { if (far.current) far.current.textContent = t; }; return; } setS((o) => ({ ...o, ...m, notes: m.note ? [{ ...m.note, id: o.notes.length ? o.notes[0].id + 1 : 1 }, ...o.notes].slice(0, 3) : o.notes })); }, []);
  return (
    <Page slug="home-security-system" next="comuros" head="See who is at the door" big="You are not at home, and somebody comes to the door. Your phone shows you who." text={<p>An ultrasonic sensor measures how far away the visitor is. When somebody is close, the Raspberry Pi takes a picture and looks for a face it knows. Then a Telegram bot sends the picture and the distance to your phone.</p>} facts={[['What I did', 'The Raspberry Pi 4 setup, the Telegram bot, and connecting its API to our Python script'], ['Computer', 'Raspberry Pi 4 with a camera'], ['Distance', 'HC-SR04 ultrasonic sensor'], ['Messages', 'Telegram bot'], ['Built with', 'Python and OpenCV'], ['Course', 'IoT Skill Lab, Sahyadri College']]}>
      <Scene make={() => import('./scenes/door').then((m) => m.createDoor)} api={api} onEmit={emit} sign title="Home security" lede="It sees who comes, and tells your phone." label="A house door with a camera and a distance sensor. Visitors walk up to it." flat="The door needs WebGL to open here. How it works is described below."
        side={<div className="plots phone"><figure><figcaption><b>Your phone</b><span ref={far}>nobody there</span></figcaption><div className={s.shot ? 'shot' : 'shot none'}><canvas ref={screen} width="480" height="300" role="img" aria-label="The picture that the door camera took" />{!s.shot && <span>The next picture appears here.</span>}</div></figure><ul className="mails" aria-live="polite">{s.notes.map((n) => <li key={n.id}><span><b>{WHO[n.who]}</b>{n.cm} cm away</span></li>)}</ul></div>}>
        <p className="plan">Who should come to the door?</p>
        <div className="acts"><Pick name="Send" value={s.who} options={[['friend', 'A friend'], ['stranger', 'A stranger'], ['robot', 'A robot']]} onPick={(id) => api.current?.visit(id)} /></div>
      </Scene>
    </Page>
  );
};
