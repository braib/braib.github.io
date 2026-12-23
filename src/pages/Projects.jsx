import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { allProjects } from '../data';
import { cases, shortName } from '../content';
import { MediaItem } from '../components/Media';
import Stage from '../os/Stage';

const by = (slug) => allProjects.find((p) => p.slug === slug);
const saveScroll = () => sessionStorage.setItem('home-scroll', String(window.scrollY));

const Links = ({ p }) => (
  <p className="actions">
    <Link className="btn primary" to={`/project/${p.slug}`} onClick={saveScroll}>Open {shortName[p.slug]}</Link>
    {p.links.map((l) => <a key={l.url} className="btn" href={l.url} target="_blank" rel="noopener noreferrer">{l.label}</a>)}
  </p>
);
const Case = ({ c }) => (
  <dl className="case">
    <div><dt>Problem</dt><dd>{c.problem}</dd></div>
    <div><dt>Approach</dt><dd>{c.approach}</dd></div>
    <div><dt>My role</dt><dd>{c.role}</dd></div>
    <div><dt>Result</dt><dd>{c.result}</dd></div>
  </dl>
);

/** The CoMuRoS loop, redrawn from the project description. */
const Loop = () => (
  <figure className="loop" aria-label="How CoMuRoS works: a goal goes to the Task Manager LLM, which allocates tasks to each robot's own LLM. Relevant events go back to the Task Manager, which plans again.">
    <div className="node goal">Goal in plain language</div>
    <div className="node hub"><b>Task Manager LLM</b><span>classifies, allocates, replans</span></div>
    <ul>
      {['Unitree Go2', 'TurtleBot3 Burger', 'TurtleBot3 Waffle Pi + arm'].map((r) => <li className="node" key={r}><b>{r}</b><span>robot LLM and VLM</span></li>)}
    </ul>
    <svg viewBox="0 0 600 330" preserveAspectRatio="none" aria-hidden="true">
      <path d="M300 44V92M300 160V196M100 236V196H500V236M300 196V236" />
      <path className="event" d="M560 300H584V126H440" />
    </svg>
    <span className="event-label">Event</span>
  </figure>
);

const Comuros = () => {
  const p = by('comuros'), c = cases.comuros;
  return (
    <article className="station comuros">
      <div className="station-top">
        <div className="station-id">
          <h3>CoMuRoS</h3>
          <p className="lede">Collaborative Multi-Robot System. A language model plans for a mixed team of robots, and plans again when something goes wrong.</p>
          <Links p={p} />
        </div>
        <Stage name="comuros" alt="The robot walking" />
      </div>
      <div className="panel comuros-body">
        <Loop />
        <Case c={c} />
        <div className="trials">
          <h4>Hardware trials</h4>
          {c.trials.map((t) => (
            <div key={t.label}>
              <p><b>{t.ok}/{t.n}</b> {t.label}</p>
              <span aria-hidden="true">{Array.from({ length: t.n }, (_, i) => <i key={i} className={i < t.ok ? 'ok' : ''} />)}</span>
            </div>
          ))}
        </div>
        <div className="reel">{p.media.map((m) => <MediaItem key={m.url} item={m} />)}</div>
      </div>
    </article>
  );
};

const Tutorbot = () => {
  const p = by('tutorbot');
  return (
    <article className="station tutorbot">
      <div className="bg" />
      <div className="station-top flip">
        <Stage name="tutorbot" alt="The robot tilting its head" />
        <div className="station-id">
          <h3>TutorBot</h3>
          <p className="lede">A two-armed tutor that talks a student through an assembly, and reaches in to help.</p>
          <Links p={p} />
        </div>
      </div>
      <div className="panel hands">
        <MediaItem item={p.media[0]} />
        <Case c={cases.tutorbot} />
        <MediaItem item={p.media[1]} />
      </div>
    </article>
  );
};

const Poultry = () => {
  const p = by('poultry-patrol-robot'), c = cases['poultry-patrol-robot'];
  return (
    <article className="station poultry">
      <div className="station-top">
        <div className="station-id">
          <h3>Poultry Patrol</h3>
          <p className="lede">A farm robot that finds sick chickens and marks them.</p>
          <Links p={p} />
        </div>
        <Stage name="poultry" alt="The robot inspecting the ground" />
      </div>
      <div className="panel sheet">
        <MediaItem className="sheet-photo" item={p.media[2]} />
        <MediaItem className="sheet-cad" item={p.media[1]} />
        <MediaItem className="sheet-demo" item={p.media[0]} />
        <table>
          <caption>Bill of materials</caption>
          <tbody>{c.bom.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>)}</tbody>
        </table>
        <Case c={c} />
      </div>
    </article>
  );
};

const filters = ['All', 'AI/ML', 'Multi-Robot', 'Control', 'Vision', 'Embedded', 'Mechanical'];
const Index = () => {
  const [f, setF] = useState('All');
  const nav = useNavigate();
  const list = allProjects.filter((p) => f === 'All' || p.category.includes(f));
  return (
    <div className="index panel">
      <h3>All projects</h3>
      <div className="filters" role="group" aria-label="Filter projects by category">
        {filters.map((x) => <button type="button" key={x} aria-pressed={f === x} onClick={() => setF(x)}>{x}</button>)}
      </div>
      <p className="sr" role="status">{list.length} projects</p>
      <ul>
        {list.map((p) => (
          <li key={p.slug} onClick={(e) => { if (!e.target.closest('a')) { saveScroll(); nav(`/project/${p.slug}`); } }}>
            <Link to={`/project/${p.slug}`} onClick={saveScroll}>{p.title}</Link>
            <span>{p.category.join(', ')}</span>
            <span>{p.details.duration}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

const Projects = () => (
  <section id="projects" className="projects">
    <div className="bg" />
    <div className="projects-intro panel"><h2>Projects</h2><p>Three stations, then the full list.</p></div>
    <Comuros />
    <Tutorbot />
    <Poultry />
    <Index />
  </section>
);
export default Projects;
