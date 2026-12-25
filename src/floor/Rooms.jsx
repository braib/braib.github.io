import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Play } from 'lucide-react';
import { patents, publications, skills, talks, allProjects } from '../data';
import { shortName } from '../content';
import { CLIPS, PLATFORMS } from './clips';
import { PATHS } from './paths';
import Room from './Room';

const to = (slug) => `/project/${slug}`;
const useScene = (send) => { const api = useRef(null); const ready = useCallback((a) => { api.current = a; if (a) send(a); }, [send]); return [api, ready]; };

export const Cinema = () => {
  const [i, setI] = useState(0), [on, setOn] = useState(false), now = useRef(0), c = CLIPS[i], [api, ready] = useScene(useCallback((a) => a.show(now.current), []));
  const pick = (n) => { setI(n); setOn(false); now.current = n; api.current?.show(n); };
  return (
    <section id="footage" aria-label="Videos">
      <Room className="cinema" make={() => import('./scenes/cinema').then((m) => m.createCinema)} onReady={ready} label="A big screen in the lab. A robot dog walks to the chosen film.">
        <div className="show">
          <div className="bigscreen">{on ? <iframe src={`https://www.youtube-nocookie.com/embed/${c.id}?autoplay=1&rel=0`} title={c.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" />
            : <button type="button" onClick={() => setOn(true)} aria-label={`Play video: ${c.title}`}><img src={`https://i.ytimg.com/vi/${c.id}/maxresdefault.jpg`} alt="" loading="lazy" className={c.tall ? 'tall' : ''} /><span><Play size={30} fill="currentColor" aria-hidden="true" /></span></button>}</div>
          <div className="about-film" aria-live="polite"><h2>{c.title}</h2><p><b>My part:</b> {c.part}</p><p>{c.kind}</p></div>
        </div>
        <div className="lane" aria-hidden="true" />
        <div className="reelrow" role="group" aria-label="Choose a video">{CLIPS.map((q, n) => <button key={q.id} type="button" aria-pressed={n === i} aria-label={q.title} title={q.title} onClick={() => pick(n)}><img src={`https://i.ytimg.com/vi/${q.id}/mqdefault.jpg`} alt="" loading="lazy" /></button>)}</div>
      </Room>
    </section>
  );
};

const P = Object.fromEntries(publications.map((p) => [p.id, p])), talk = talks[0], patent = patents[0];
const PAPERS = [
  { short: 'Robots that plan again when something goes wrong', kind: 'Under review', color: PATHS.go2, text: 'A language model gives out the work, each robot watches its own part, and the plan is rewritten when it breaks. Tested with 8 models in 22 scenarios, and on real robots.', ...pub(2) },
  { short: 'One team, many different robots', kind: 'IROS 2025', color: PATHS.burger3, text: 'The first version of CoMuRoS, shown at the LEAPRIDE workshop.', ...pub(1) },
  { short: 'Paths for robots that move in formation', kind: 'ICRA 2026', color: PATHS.burger2, text: 'From a sentence to goal positions, then to paths that a mixed group of robots can really drive together.', ...pub(4) },
  { short: 'When should a robot step in and help?', kind: 'Submitted', color: PATHS.burger, text: 'A study with TutorBot: how a robot can help a student who is building something with their hands.', ...pub(3) },
  { short: 'CoMuRoS on the ROSCon India stage', kind: 'Talk', color: PATHS.waffle, text: 'We showed the ROS 2 community how the package works.', title: talk.title, who: talk.speakers, where: `${talk.event}, ${talk.date}`, links: [['Watch the talk', talk.link], ['Watch from the audience', talk.secondLink]] },
  { short: 'Coordinating many robots', kind: 'Patent', color: PATHS.patrol, text: 'A patent application for the way the system plans and carries out team tasks.', title: patent.title, who: patent.inventors, where: `Filed ${patent.filingDate}`, links: [] },
];
function pub(id) { const p = P[id]; return { title: p.title, who: p.authors, where: `${p.venue}, ${p.year}`, links: p.link ? [['Read the paper', p.link]] : [] }; }
export const Papers = () => {
  const [i, setI] = useState(0), now = useRef(0), p = PAPERS[i], [api, ready] = useScene(useCallback((a) => a.show(now.current), []));
  const pick = (n) => { setI(n); now.current = n; api.current?.show(n); };
  return (
    <section id="research" aria-labelledby="research-h">
      <Room className="papers" make={() => import('./scenes/papers').then((m) => (c, o) => m.createPapers(c, o, PAPERS))} onReady={ready} label="Papers on the lab floor. A small robot with an arm fetches the chosen one.">
        <div className="desk"><h2 id="research-h">Pick a paper. The robot will get it.</h2>
          <div className="picks" role="group" aria-label="Papers, talk and patent">{PAPERS.map((q, n) => <button key={q.short} type="button" aria-pressed={n === i} onClick={() => pick(n)}><i style={{ background: q.color }} />{q.short}</button>)}</div>
          <div className="note" aria-live="polite"><p>{p.text}</p><p className="fine"><b>{p.title}.</b> {p.who}. {p.where}.</p>{p.links.length > 0 && <p className="outs">{p.links.map(([t, u]) => <a key={u} className="go" href={u} target="_blank" rel="noopener noreferrer">{t}<ArrowUpRight size={19} aria-hidden="true" /></a>)}</p>}</div></div>
      </Room>
    </section>
  );
};

const SAME = { 'Raspberry Pi 5': 'Raspberry Pi', 'Gazebo Classic': 'Gazebo', 'Ignition Fortress': 'Gazebo', ROS2: 'ROS 2', LLM: 'LLMs' };
const WORK = [...allProjects.map((p) => [p.slug, shortName[p.slug], [...new Set(p.tech.map((t) => SAME[t] || t))]]), ['hexapod', 'Hexapod', ['Python', 'ROS 2', 'Gazebo', 'ESP32', 'ros2_control', 'MuJoCo']], ['omni-wheel-controller', 'Kaya + LeKiwi', ['C++', 'ROS 2', 'Gazebo', 'ros2_control']]];
const count = {}; WORK.forEach(([, , t]) => t.forEach((q) => { count[q] = (count[q] || 0) + 1; }));
const TOOLS = [...Object.keys(count).filter((q) => count[q] > 1).sort((a, b) => count[b] - count[a]), 'C++'];
const REST = Object.entries(skills).filter(([g]) => g !== 'PLATFORMS').flatMap(([, l]) => l.map((s) => s.name)).filter((n) => !TOOLS.some((t) => t.replace(' ', '').toLowerCase() === n.replace(' ', '').toLowerCase()));
export const Bench = () => {
  const [tool, setTool] = useState('ROS 2'), now = useRef(null), list = WORK.filter(([, , t]) => t.includes(tool)).map(([s]) => s); now.current = list; const [api, ready] = useScene(useCallback((a) => a.light(now.current), []));
  useEffect(() => { api.current?.light(now.current); }, [tool, api]);
  return (
    <section id="skills" aria-labelledby="skills-h">
      <Room className="shelf" make={() => import('./scenes/shelf').then((m) => (c, o) => m.createShelf(c, o, WORK.map(([s]) => s)))} onReady={ready} label="Nine projects on round lifts. The ones that use the chosen tool rise.">
        <div className="desk"><h2 id="skills-h">Pick a tool. See what I built with it.</h2>
          <div className="picks tools" role="group" aria-label="Tools">{TOOLS.map((t) => <button key={t} type="button" aria-pressed={t === tool} onClick={() => setTool(t)}>{t}</button>)}</div>
          <p className="sr" aria-live="polite">{tool}: {list.length} projects</p>
          <p className="also"><b>Also on my bench:</b> {REST.join(', ')}.</p><p className="also"><b>Robots I have worked with:</b> {PLATFORMS.map(([, v]) => v).join(', ')}.</p></div>
        <div className="tags">{WORK.map(([s, n]) => <a key={s} href={to(s)} className={list.includes(s) ? 'on' : ''} tabIndex={list.includes(s) ? undefined : -1} aria-hidden={list.includes(s) ? undefined : true}>{n}</a>)}</div>
      </Room>
    </section>
  );
};
