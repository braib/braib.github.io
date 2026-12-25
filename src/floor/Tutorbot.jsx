import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { cases, projectOf } from '../content';
import { Film, Foot, Nav } from './Parts';
import Scene from './Scene';
import Story from './Story';

const PARTS = [['Yellow', '#f2b01e'], ['Green', '#3c9d55'], ['Blue', '#1f77d0'], ['Red', '#d5302a']];
const HOW = [
  { id: 'sets', body: <><h2>Two sets of the same parts</h2><p>The student builds with one set, and the robot has the other. So it can show which part goes with which, and the student still builds everything alone.</p></> },
  { id: 'face', body: <><h2>You ask, it gives a direction</h2><p>You talk to it with your voice. It answers with a direction, not with the solution. A small screen shows its expression, so you can see that it is listening.</p></> },
  { id: 'team', body: <><h2>Two arms, one team</h2><p>For CoMuRoS, each arm is a robot of its own. The same Task Manager that runs a team of robots shares the work between them.</p></> },
  { id: 'learn', body: <><h2>It learned to pick things up</h2><p>I built 3 LeRobot arms, recorded example movements, and fine-tuned NVIDIA’s GR00T model. Then the arm did pick and place on its own.</p></> },
];
const Tower = () => {
  const api = useRef(null), tip = useRef(null), feed = useRef(null), [s, setS] = useState({ next: 0, left: 4, log: [], done: false }), last = s.log[s.log.length - 1];
  const emit = useCallback((m) => {
    if (m.ready) {
      api.current.tip = (x, y, beside) => { const t = tip.current; if (t) t.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)${beside ? '' : ' translate(-50%, 0)'}`; };
      api.current.start(); return;
    }
    setS((o) => ({ ...o, ...m, log: m.say ? [...o.log, m.say].slice(-30) : o.log, done: m.done || (m.next === 0 ? false : o.done) }));
  }, []);
  useEffect(() => { if (feed.current) feed.current.scrollTop = 1e6; }, [s.log.length]);
  return (
    <Scene make={() => import('./scenes/tutorbot').then((m) => m.createTutorbot)} api={api} onEmit={emit} title="TutorBot" lede="A robot tutor with two arms and a face. It gives directions, not answers." label="A robot with two red arms and a face on a screen sits behind a table. The student and the robot each have the same four coloured parts. Choose your parts with the buttons below." flat="The tutor needs WebGL to build with you here. How it works is described below."
      tag={<p className="tip" ref={tip} hidden={!last}>{last && <>{last.tag && <b>{last.tag}</b>}{last.text}</>}</p>}
      side={<div className="talk"><ul><li><b>Parts not touched</b><span className="st">{s.left}</span></li></ul>
        <ol ref={feed} tabIndex={0} aria-live="polite" aria-label="What the tutor says">{!s.log.length && <li className="hint">What the tutor says appears here.</li>}{s.log.map((m, i) => <li key={i}>{m.tag && <b>{m.tag}</b>}{m.text}</li>)}</ol></div>}>
      <p className="plan">{s.done ? 'The tower stands. Build it again, or scroll down to see how the tutor works.' : 'Click your parts in the right order to build a tower. If you get stuck, ask the tutor.'}</p>
      <div className="acts">
        <div className="pick" role="group" aria-label="Put down a part"><span aria-hidden="true">Put down</span>{PARTS.map(([n, c], i) => <button key={n} type="button" className="job part" disabled={i < s.next} onClick={() => api.current?.choose(i)}><i style={{ background: c }} />{n}</button>)}</div>
        {s.done ? <button type="button" className="hot" onClick={() => { setS((o) => ({ ...o, log: [], done: false })); api.current?.again(); }}><RotateCcw size={18} aria-hidden="true" />Build it again</button> : <button type="button" className="hot" onClick={() => api.current?.help()}>Ask for help</button>}
      </div>
    </Scene>
  );
};
const Tutorbot = () => {
  const p = projectOf('tutorbot'), c = cases.tutorbot;
  return (
    <div className="lab case">
      <Nav />
      <main>
        <Tower />
        <Story className="how" make={() => import('./scenes/tutor-story').then((m) => m.createTutorStory)} label="The tutor up close: it shows with its own set how two parts fit, changes its face, passes a part between its arms, and repeats learned movements." steps={HOW} />
        <section className="films real"><h2>Now the real one</h2><div><Film item={p.media[0]} label="TutorBot helps a student build something" /><Film item={p.media[1]} label="Pick and place with the fine-tuned GR00T model" /></div><p>The tower game above is a small version made for this page, and I wrote its sentences. The real tutor makes its own with a language model. The video also shows cameras that track the student’s hand. That is a separate system, made to watch the student.</p></section>
        <section className="brief">
          <div><h2>Why it does not tell</h2><p className="big">If a tutor gives the answer, the student stops thinking.</p><p>So it helps in small steps, in a Socratic style. It answers a question with a direction. If a part is hard or forgotten, it holds up the same part from its own set. And if that is not enough, it shows where the part goes.</p></div>
          <dl><dt>My part</dt><dd>{c.role}</dd><dt>Where</dt><dd>IIT Gandhinagar, 2025</dd><dt>Built with</dt><dd>2 SO-101 arms, a screen, a microphone, ROS 2, CoMuRoS, a language model, LeRobot and GR00T</dd><dt>Paper</dt><dd>Submitted to IEEE Transactions on Learning Technologies</dd></dl>
        </section>
        <a className="next" href="/project/poultry-patrol-robot"><span>Next project</span><b>Poultry Patrol <ArrowRight aria-hidden="true" /></b></a>
      </main>
      <Foot />
    </div>
  );
};
export default Tutorbot;
