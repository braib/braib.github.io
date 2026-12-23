import React, { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { allProjects } from '../data';
import { modulePose, shortName } from '../content';
import { MediaItem } from '../components/Media';
import { onDirector } from '../os/RobotCanvas';
import Stage from '../os/Stage';

/** The descriptions in data.js use "## " headings and "- " lists. */
const Description = ({ text }) => text.split('\n\n').map((block) => {
  const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
  const head = lines[0].startsWith('## ') ? lines.shift().slice(3) : null;
  const out = [];
  lines.forEach((l) => {
    if (l.startsWith('- ')) {
      const last = out[out.length - 1];
      if (Array.isArray(last)) last.push(l.slice(2));
      else out.push([l.slice(2)]);
    } else out.push(l);
  });
  return (
    <section key={block}>
      {head && <h3>{head}</h3>}
      <div>{out.map((o) => (Array.isArray(o) ? <ul key={o[0]}>{o.map((x) => <li key={x}>{x}</li>)}</ul> : <p key={o}>{o}</p>))}</div>
    </section>
  );
});

const ProjectDetail = () => {
  const { slug } = useParams();
  const i = allProjects.findIndex((p) => p.slug === slug);
  const p = allProjects[i];
  useEffect(() => onDirector((d) => d.setModulePose(modulePose[slug])), [slug]);

  if (!p) {
    return (
      <main id="main" className="module"><section className="module-head panel dark"><h1>Project not found</h1><p><Link className="btn" to="/#projects">All projects</Link></p></section></main>
    );
  }
  const next = allProjects[(i + 1) % allProjects.length];
  const { metrics: m, details: d } = p;
  const facts = [['Performance', m.performance], ['Accuracy', m.accuracy], ...m.custom.map((c) => [c.label, c.value])].filter((f) => f[1]);
  return (
    <main id="main" className="module" key={slug}>
      <section className="module-head dark">
        <div className="bg" />
        <Stage name="module" eager alt="" />
        <div className="module-copy">
          <Link className="link" to="/#projects">All projects</Link>
          <h1>{p.title}</h1>
          <p className="lede">{p.shortDesc}</p>
          <p className="actions">{p.links.map((l, n) => <a key={l.url} className={`btn ${n ? '' : 'primary'}`} href={l.url} target="_blank" rel="noopener noreferrer">{l.label}</a>)}</p>
        </div>
      </section>
      <div className="module-body panel">
        <dl className="spec">
          <div><dt>Status</dt><dd>{d.status}</dd></div>
          <div><dt>Duration</dt><dd>{d.duration}</dd></div>
          <div><dt>Team</dt><dd>{d.team}</dd></div>
          <div><dt>Category</dt><dd>{p.category.join(', ')}</dd></div>
          <div><dt>Built with</dt><dd>{p.tech.join(', ')}</dd></div>
          <div><dt>Tags</dt><dd>{d.tags.join(', ')}</dd></div>
        </dl>
        <section className="results"><h2>Results</h2>
          <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </section>
        {p.media.length > 0 && <section className="gallery"><h2>Media</h2><div>{p.media.map((x) => <MediaItem key={x.url} item={x} />)}</div></section>}
        <div className="overview"><h2>Overview</h2><Description text={p.fullDescription} /></div>
        <p className="next"><Link to={`/project/${next.slug}`}><span>Next project</span>{shortName[next.slug]}</Link></p>
      </div>
    </main>
  );
};
export default ProjectDetail;
