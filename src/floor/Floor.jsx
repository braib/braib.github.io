import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Send } from 'lucide-react';
import { Sim } from './sim';

const JOBS = {
  carry: { label: 'Bring the ball', words: /ball|bring|carry|fetch|deliver|comuros|team|multi/, to: '/project/comuros', end: 'See the real robots do this' },
  patrol: { label: 'Find the sick hen', words: /hen|chick|sick|farm|poultry|bird|patrol/, to: '/project/poultry-patrol-robot', end: 'See it on a real farm' },
  build: { label: 'Help me build a tower', words: /tower|build|block|stack|teach|tutor|learn|help me|assembl/, to: '/project/tutorbot', end: 'See the real TutorBot' },
};
const PLACES = [[/\bcv\b|resume|résumé/, '/cv', 'Opening the CV.'], [/contact|email|mail|hire|call/, '#contact', 'Contact details are at the end of the page.'], [/video|watch|footage/, '#footage', 'Going to the videos.'], [/research|paper|publi|patent|talk/, '#research', 'Going to the research.'], [/skill|tool|ros|python/, '#skills', 'Going to the skills.'], [/about|who|bhavish/, '#about', 'Going to About.'], [/project|work/, '#projects', 'Going to the projects.']];
const WHO = { tm: 'Task Manager', you: 'You', go2: 'Go2', waffle: 'Waffle', burger: 'Burger', patrol: 'Poultry Patrol', tutor: 'TutorBot' };
const HELLO = 'Give the team a job, then get in the way: drag the crate into their path.';
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const WRITERS = ['burger', 'burger2', 'burger3', 'waffle'];

const Floor = ({ children }) => {
  const canvas = useRef(null), text = useRef(null), tip = useRef(null), sim = useRef(null), stage = useRef(null);
  const [state, setState] = useState('loading'), [said, setSaid] = useState(null), [plan, setPlan] = useState({ who: null, text: HELLO }), [ask, setAsk] = useState(null), [knock, setKnock] = useState(false), [end, setEnd] = useState(null), [job, setJob] = useState(null), [typed, setTyped] = useState('');

  useEffect(() => {
    let gone = false, ro, size = [0, 0];
    const lite = window.innerWidth < 900 || navigator.hardwareConcurrency <= 4, c = canvas.current;
    const set = () => {
      const st = stage.current; if (sim.current) sim.current.destroy();
      const L = st.layout(); size = [c.clientWidth, c.clientHeight];
      text.current.style.top = `${L.textAt + 16}px`;
      setSaid(null); setPlan({ who: null, text: HELLO }); setAsk(null); setKnock(false); setEnd(null); setJob(null);
      const s = new Sim(L, {
        still: still(), onInk: st.ink, onSkip: st.fillName, onAsk: setAsk, onKnock: setKnock, onEnd: (j) => { setEnd(j); setJob(null); },
        onLog: (m) => { if (m.who === 'tm' || m.who === 'you') { setPlan(m); if (m.who === 'tm') setSaid(null); } else setSaid(m); },
      });
      sim.current = s; st.start(s);
      if (s.still) st.fillName();
      else { const by = {}; L.strokes.forEach((p) => { const id = WRITERS[p.letter % WRITERS.length]; (by[id] = by[id] || []).push(p); }); s.write(by); }
      return s;
    };
    import('./stage').then(({ createStage }) => {
      if (gone) return;
      const st = createStage(c, { lite, still: still() }); stage.current = st;
      st.onFrame = () => { const t = tip.current; if (!t || !t.dataset.who) return; const [x, y] = st.where(t.dataset.who), w = t.offsetWidth / 2 + 10; t.style.transform = `translate(${Math.max(w, Math.min(c.clientWidth - w, x)).toFixed(1)}px, ${Math.max(70, y).toFixed(1)}px) translate(-50%, -100%)`; };
      set(); setState('ready');
      // phones change height when the address bar hides; only a real change starts over
      ro = new ResizeObserver(() => { if (Math.abs(c.clientWidth - size[0]) > 1 || Math.abs(c.clientHeight - size[1]) > 130) set(); }); ro.observe(c);
    }).catch(() => { if (!gone) { setState('flat'); setPlan({ who: null, text: 'Pick a job to see the real robots that do it.' }); } });
    return () => { gone = true; if (ro) ro.disconnect(); if (sim.current) sim.current.destroy(); if (stage.current) stage.current.dispose(); sim.current = stage.current = null; };
  }, []);

  const run = (j, words) => { if (!sim.current) { window.location.href = JOBS[j].to; return; } setEnd(null); setJob(j); setSaid(null); setPlan({ who: 'you', text: words || `${JOBS[j].label}.` }); stage.current.clearTrails(); sim.current.start(j); };
  const submit = (e) => {
    e.preventDefault(); const words = typed.trim(), q = words.toLowerCase(); if (!q) return; setTyped('');
    const j = Object.keys(JOBS).find((k) => JOBS[k].words.test(q)); if (j) { run(j, words); return; }
    const p = PLACES.find(([re]) => re.test(q));
    setPlan({ who: 'tm', text: p ? p[2] : `“${words}” is infeasible. No robot here has the skills for that. Try the ball, the hens or the tower.` });
    if (p) setTimeout(() => { if (p[1][0] === '#') document.querySelector(p[1])?.scrollIntoView({ behavior: still() ? 'auto' : 'smooth' }); else window.location.href = p[1]; }, 700);
  };
  const at = useCallback((e) => { const r = canvas.current.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; }, []);
  const move = (e) => {
    const st = stage.current, s = sim.current, c = canvas.current; if (!s) return; const [u, v] = at(e), p = st.pick(u, v);
    if (c.drag) { s.moveCrate(p.x + c.drag.x, p.y + c.drag.y); return; }
    if (e.pointerType === 'mouse') { st.lookAt(p); c.style.cursor = st.onCrate(u, v) ? 'grab' : ''; }
  };
  // The crate can be dragged; everywhere else a touch still scrolls the page.
  useEffect(() => {
    const c = canvas.current, block = (e) => { if (c.drag) e.preventDefault(); }; c.addEventListener('touchmove', block, { passive: false }); return () => c.removeEventListener('touchmove', block);
  }, []);
  const down = (e) => { const st = stage.current, c = canvas.current; if (!sim.current) return; const [u, v] = at(e); if (!st.onCrate(u, v)) return; const p = st.pick(u, v), k = sim.current.crate; c.drag = { x: k.x - p.x, y: k.y - p.y }; c.setPointerCapture(e.pointerId); c.style.cursor = 'grabbing'; };
  const up = () => { canvas.current.drag = null; canvas.current.style.cursor = ''; };
  const nudge = (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || !sim.current) return; e.preventDefault(); const k = sim.current.crate; sim.current.moveCrate(k.x + d[0] * 30, k.y + d[1] * 30); };

  return (
    <section className={`hero is-${state}`} aria-label="Introduction">
      <div className="view">
        <canvas ref={canvas} tabIndex={0} role="img" aria-label="A lab floor with a robot dog, TurtleBots, a farm robot with four hens and two robot arms. The robots have painted the name Bhavish Rai B on the floor. Arrow keys move the crate." onPointerMove={move} onPointerDown={down} onPointerUp={up} onPointerCancel={up} onKeyDown={nudge} />
        <div className="intro" ref={text}><h1>Bhavish Rai B</h1>{children}</div>
        <p className="tip" ref={tip} data-who={said ? said.who : ''} hidden={!said}>{said && <><b>{WHO[said.who]}{said.tag && <em>{said.tag}</em>}</b>{said.text}</>}</p>
      </div>
      <div className="bar">
        <p className="plan">{plan.who && <b>{WHO[plan.who]}</b>} {plan.text}</p>
        <div className="sr" aria-live="polite">{said && `${WHO[said.who]}: ${said.text}`}</div>
        <div className="acts">
          {ask ? ask.map(([v, t]) => <button key={v} type="button" className="hot" onClick={() => sim.current.answer(v)}>{t}</button>)
            : knock ? <button type="button" className="hot" onClick={() => sim.current.knock()}>Knock the ball off!</button>
              : end ? <a className="hot" href={JOBS[end].to}>{JOBS[end].end} <ArrowRight size={19} aria-hidden="true" /></a> : null}
          {Object.entries(JOBS).map(([k, j]) => <button key={k} type="button" className="job" aria-pressed={job === k} onClick={() => run(k)}>{j.label}</button>)}
          <form onSubmit={submit}><label className="sr" htmlFor="job">Type a job for the robots</label><input id="job" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="or type: make coffee" autoComplete="off" /><button type="submit" aria-label="Send"><Send size={19} aria-hidden="true" /></button></form>
        </div>
      </div>
    </section>
  );
};
export default Floor;
