import React, { useCallback, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, RotateCcw } from 'lucide-react';
import { cases, projectOf } from '../content';
import { Film, Foot, Nav } from './Parts';
import Scene from './Scene';
import Story from './Story';

const HOW = [
  { id: 'inside', body: <><h2>What is inside</h2><p>We designed it in SolidWorks and built it from sheet metal, acrylic and 3D prints, for about ₹28,600.</p></> },
  { id: 'look', body: <><h2>What it looks for</h2><p>A sick bird has weak legs and moves less. Droppings give it away too: watery ones can mean Salmonella, and blood can mean Coccidiosis. The detector reached about 0.9 mAP@50.</p></> },
  { id: 'nodes', body: <><h2>Four small programs</h2><p>Each one is a ROS 2 node with one job. The camera sends pictures, the detector finds birds, the follower steers, and the last one turns the wheels.</p></> },
  { id: 'mark', body: <><h2>A spot of colour</h2><p>The robot cannot treat a bird. So a servo turns a sprayer and marks it, and the farmer can find it in the flock.</p></> },
];
const Farm = () => {
  const api = useRef(null), [s, setS] = useState({ found: 0, near: false, auto: false, done: false, drove: false, marking: false }), screen = useRef(null);
  const emit = useCallback((m) => { if (m.ready) { api.current.screen = screen.current?.getContext('2d'); if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) api.current.auto(true); return; } setS((o) => ({ ...o, ...m })); }, []);
  const hold = (x, y) => ({ onPointerDown: (e) => { e.currentTarget.setPointerCapture(e.pointerId); api.current?.keys(x, y, 0); }, onPointerUp: () => api.current?.keys(0, 0, 0), onPointerCancel: () => api.current?.keys(0, 0, 0), onKeyDown: (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); api.current?.keys(x, y, 0); } }, onKeyUp: () => api.current?.keys(0, 0, 0), onBlur: () => api.current?.keys(0, 0, 0) });
  return (
    <Scene make={() => import('./scenes/poultry').then((m) => m.createPoultry)} api={api} onEmit={emit} title="Poultry Patrol" lede="A robot that finds sick chickens and marks them with colour." label="A farm pen with nine hens and a black four-wheeled robot. Arrow keys drive the robot. Two of the hens are sick." flat="The farm needs WebGL to run here. How the robot works is described below."
      side={<figure className="plots eyeview"><figcaption><b>What the robot sees</b><span>{s.found} of 2 marked</span></figcaption><canvas ref={screen} width="480" height="300" role="img" aria-label="View from the robot’s camera, with a frame around each hen" /></figure>}>
      <p className="plan" aria-live="polite">{s.done ? 'Both sick hens are marked. The farmer can find them now.' : s.marking ? 'Marking the bird.' : s.near && !s.auto ? 'This one hardly moves. Mark it!' : s.auto ? 'The robot is on patrol. Click the ground to drive it yourself.' : 'Two hens are sick. Click the ground or use the arrow keys, and drive close to them.'}</p>
      <div className="acts">
        {s.done ? <button type="button" className="hot" onClick={() => api.current?.again()}><RotateCcw size={18} aria-hidden="true" />New flock</button> : <button type="button" className="hot" disabled={!s.near || s.auto} onClick={() => api.current?.mark()}>Mark this hen</button>}
        <button type="button" className="job" aria-pressed={s.auto} disabled={s.done} onClick={() => api.current?.auto(!s.auto)}>Patrol by itself</button>
        <div className="pick" role="group" aria-label="Hold to drive"><span aria-hidden="true">Hold to drive</span>{[['Left', -1, 0], ['Forward', 0, 1], ['Back', 0, -1], ['Right', 1, 0]].map(([n, x, y]) => <button key={n} type="button" className="job" {...hold(x, y)}>{n}</button>)}</div>
      </div>
    </Scene>
  );
};
const Poultry = () => {
  const p = projectOf('poultry-patrol-robot'), c = cases['poultry-patrol-robot'], report = p.links.find((l) => l.label === 'Report');
  return (
    <div className="lab case">
      <Nav />
      <main>
        <Farm />
        <Story className="how" make={() => import('./scenes/poultry-story').then((m) => m.createPoultryStory)} label="The farm robot comes apart, then shows what it looks for, how its programs talk, and how it marks a hen." steps={HOW} />
        <section className="films real"><h2>Now on my farm</h2><div><Film item={p.media[0]} label="Poultry Patrol among real chickens" className="tall" /><Film item={p.media[1]} label="The SolidWorks design, taken apart" /></div><p>The pen above is a small game made for this page. The video is the real robot, on my own farm in Beliyurukatte, Puttur, in the same year we built it.</p></section>
        <section className="brief">
          <div><h2>The problem</h2><p className="big">One sick bird can infect the whole shed before anyone notices.</p><p>Checking every bird by hand takes a lot of time, and it is easy to miss one. A robot can keep looking all day.</p></div>
          <dl><dt>What it was</dt><dd>My final-year project at Sahyadri College of Engineering and Management, May to December 2024</dd><dt>Team</dt><dd>{p.details.team.replace(' — guided by', ', guided by')}</dd>{c.bom.map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd>{v.replace('~', 'about ')}</dd></React.Fragment>)}{report && <><dt>Read more</dt><dd><a href={report.url} target="_blank" rel="noopener noreferrer">Project report<ArrowUpRight size={18} aria-hidden="true" /></a></dd></>}</dl>
        </section>
        <a className="next" href="/project/hexapod"><span>Next project</span><b>Hexapod <ArrowRight aria-hidden="true" /></b></a>
      </main>
      <Foot />
    </div>
  );
};
export default Poultry;
