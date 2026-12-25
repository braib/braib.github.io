import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Play } from 'lucide-react';
import { cases, projectOf, sections } from '../content';
import ComurosDiagram from './ComurosDiagram';
import { Film, Foot, Nav } from './Parts';
import Scene, { Pick } from './Scene';
import Story from './Story';

/** Plain lines become paragraphs, "- " lines become a list. */
const Lines = ({ text }) => {
  const rows = (text || '').split('\n').filter(Boolean), li = rows.filter((r) => r.startsWith('- '));
  return <>{rows.filter((r) => !r.startsWith('- ')).map((r) => <p key={r}>{r}</p>)}{li.length > 0 && <ul className="ticks">{li.map((r) => <li key={r}>{r.slice(2)}</li>)}</ul>}</>;
};

const TITLES = ['The full demo', 'Object recovery, first trial video', 'Object recovery, second trial video', 'A person interrupts in a hospital', 'Disaster relief, in simulation'];

const GOALS = {
  carry: { label: 'Carry an object', robots: ['go2', 'waffle', 'burger'], hint: 'Go2 carries, Waffle drives to the bottle, Burger has no task. Give the goal, then get in the way.' },
  ball: { label: 'Deliver a ball', robots: ['form', 'xarm'], hint: 'Three small robots move a box, and an arm drops a ball into it. Give the goal, then make it go wrong.' },
};
const NAMES = { tm: 'Task Manager', you: 'You', go2: 'Go2', waffle: 'Waffle', burger: 'Burger', form: 'Formation', xarm: 'X-arm' };
const EVENTS = { drop: 'Knock the object off!', red: 'Throw a red object at Burger', miss: 'Make the ball miss the box!', help: 'Put the ball in the box' };
const FRESH = { status: {}, log: [], gate: null, end: null, on: false };

const Team = () => {
  const api = useRef(null), tip = useRef(null), feed = useRef(null), [goal, setGoal] = useState('carry'), [s, setS] = useState(FRESH), G = GOALS[goal], last = [...s.log].reverse().find((m) => m.who !== 'tm' && m.who !== 'you');
  const emit = useCallback((m) => {
    if (m.ready) { api.current.tip = (id, x, y) => { const t = tip.current; if (!t) return; t.hidden = !id; if (!id) return; const w = t.offsetWidth / 2 + 10, r = t.parentNode.clientWidth; t.style.transform = `translate(${Math.max(w, Math.min(r - w, x)).toFixed(1)}px, ${Math.max(150, y).toFixed(1)}px) translate(-50%, -100%)`; }; return; }
    setS((o) => ({ ...o, ...(m.log ? { log: [...o.log, m.log] } : {}), ...(m.status ? { status: { ...o.status, ...m.status } } : {}), ...(m.gate !== undefined ? { gate: m.gate } : {}), ...(m.end ? { end: m.end, on: false, gate: null } : {}) }));
  }, []);
  useEffect(() => { if (feed.current) feed.current.scrollTop = 1e6; }, [s.log.length]);
  const choose = (id) => { setGoal(id); setS(FRESH); api.current?.pick(id); }, run = () => { setS({ ...FRESH, on: true }); api.current?.run(); };
  return (
    <Scene make={() => import('./scenes/comuros').then((m) => m.createComuros)} api={api} onEmit={emit} title="CoMuRoS" lede="One plan for a team of different robots, rewritten when something goes wrong." label="A robot dog, two TurtleBots and a robot arm carry out a goal on the lab floor." flat="The team needs WebGL to move here. The videos below show the real robots."
      tag={<p className="tip" ref={tip} hidden>{last && <><b>{NAMES[last.who]}{last.tag && <em className={last.tag[0] === 'I' ? 'low' : ''}>{last.tag}</em>}</b>{last.text}</>}</p>}
      side={<div className="talk"><ul>{G.robots.map((id) => <li key={id}><b>{NAMES[id]}</b><span className={`st ${(s.status[id] || 'waiting').split(' ')[0].toLowerCase()}`}>{(s.status[id] || 'WAITING').toLowerCase()}</span></li>)}</ul>
        <ol ref={feed} tabIndex={0} aria-live="polite" aria-label="Messages between the robots">{!s.log.length && <li className="hint">Messages between the robots appear here.</li>}{s.log.map((m, i) => <li key={i} className={`m-${m.who}`}><b>{NAMES[m.who]}{m.tag && <em className={m.tag[0] === 'I' ? 'low' : ''}>{m.tag}</em>}</b>{m.text}</li>)}</ol></div>}>
      <p className="plan" aria-live="polite">{s.end || (s.gate ? (s.gate[0] === 'help' ? 'The team is waiting for you.' : 'Now is your chance.') : s.on ? 'The team is working.' : G.hint)}</p>
      <div className="acts">
        {s.gate?.map((g) => <button key={g} type="button" className="hot" onClick={() => api.current?.event(g)}>{EVENTS[g]}</button>)}
        {!s.on && <button type="button" className="hot" onClick={run}><Play size={18} fill="currentColor" aria-hidden="true" /> {s.end ? 'Give it again' : 'Give this goal'}</button>}
        <Pick name="Goal" value={goal} options={Object.entries(GOALS).map(([id, g]) => [id, g.label])} onPick={choose} />
      </div>
    </Scene>
  );
};

const HOW = [
  { id: 'plan', body: <><h2>One planner, many robots</h2><p>You type a goal in plain words. The Task Manager, a language model, gives each robot its own task. Each robot then writes its own small program from ROS 2 skills.</p></> },
  { id: 'event', body: <><h2>Every robot watches its own work</h2><p>When something important happens, the robot tells the Task Manager and everyone gets a new plan. Things that do not matter are ignored.</p></> },
  { id: 'recovery', body: <><h2>The object falls off</h2><p><b>9 of 10 trials.</b> On real robots, the team picked it up and carried on. The one failure was a plan with its steps in the wrong order.</p></> },
  { id: 'transport', body: <><h2>Carry a box together</h2><p><b>8 of 8 trials.</b> Three small robots kept formation while an arm put the ball in.</p></> },
  { id: 'help', body: <><h2>Ask a person for help</h2><p><b>5 of 5 trials.</b> The ball missed and no robot could reach it, so the team asked a person and then continued.</p></> },
];

const Comuros = () => {
  const p = projectOf('comuros'), c = cases.comuros, s = sections(p), d = p.details;
  return (
    <div className="lab case">
      <Nav />
      <main>
        <Team />
        <Story className="how" make={() => import('./scenes/comuros-story').then((m) => m.createComurosStory)} label="A planner sends tasks to three robots. Then every real trial is shown as one small robot run." steps={HOW} />
        <section className="films real"><h2>Now the real robots</h2><div>{[1, 0, 2, 3, 4].map((i) => <Film key={i} item={p.media[i]} label={TITLES[i]} />)}</div><p>In the lanes above, one robot is one real trial. The paths are drawn, the counts are real. In a separate benchmark: {c.result}</p></section>
        <section className="brief">
          <div><h2>The problem</h2><p className="big">{c.problem}</p></div>
          <dl><dt>My part</dt><dd>{c.role}</dd><dt>Team</dt><dd>{d.team}</dd><dt>Dates</dt><dd>{d.duration}</dd><dt>Status</dt><dd>{d.status}</dd><dt>Read more</dt><dd>{p.links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer">{l.label}<ArrowUpRight size={18} aria-hidden="true" /></a>)}</dd></dl>
        </section>
        <section className="inside"><h2>Who decides what</h2><ComurosDiagram />
          <div className="deep">{['Task Manager LLM', 'Local Robot LLMs', 'Key Capabilities', 'Stack'].map((k) => <details key={k}><summary>{k}</summary><Lines text={s[k]} /></details>)}</div></section>
        <a className="next" href="/project/tutorbot"><span>Next project</span><b>TutorBot <ArrowRight aria-hidden="true" /></b></a>
      </main>
      <Foot />
    </div>
  );
};
export default Comuros;
