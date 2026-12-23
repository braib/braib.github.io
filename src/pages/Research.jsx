import React from 'react';
import { patents, publications, talks } from '../data';
import { posters } from '../content';
import { youTubeId } from '../lib/scroll';
import Stage from '../os/Stage';

const Authors = ({ text }) => {
  const [a, b] = text.split('Bhavish Rai B');
  return <p className="authors">{a}<strong>Bhavish Rai B</strong>{b}</p>;
};
const Research = () => (
  <section id="research" className="research split">
    <Stage name="track" className="track-stage" alt="The robot crossing uneven blocks" />
    <div className="split-copy panel">
      <h2>Research</h2>
      <h3>Publications</h3>
      <ol className="papers">
        {publications.map((p) => (
          <li key={p.id}>
            <h4>{p.link ? <a href={p.link} target="_blank" rel="noopener noreferrer">{p.title}</a> : p.title}</h4>
            <Authors text={p.authors} />
            <p>{p.venue}, {p.year}</p>
          </li>
        ))}
      </ol>
      {talks.map((t) => (
        <div className="talk" key={t.id}>
          <h3>Talk</h3>
          <a className="talk-img" href={t.link} target="_blank" rel="noopener noreferrer" aria-label={`Watch the talk: ${t.title}`}><img src={posters[youTubeId(t.link)]} alt="" loading="lazy" width="960" height="540" /></a>
          <h4><a href={t.link} target="_blank" rel="noopener noreferrer">{t.title}</a></h4>
          <Authors text={t.speakers} />
          <p>{t.event}, {t.date}</p>
          {t.secondLink && <p><a href={t.secondLink} target="_blank" rel="noopener noreferrer">Second recording of this talk</a></p>}
        </div>
      ))}
      {patents.map((t) => (
        <div className="patent" key={t.id}>
          <h3>Patent</h3>
          <h4>{t.title}</h4>
          <Authors text={t.inventors} />
          <p>{t.status} {t.filingDate}</p>
        </div>
      ))}
    </div>
  </section>
);
export default Research;
