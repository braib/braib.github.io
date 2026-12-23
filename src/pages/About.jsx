import React from 'react';
import { about, personalInfo } from '../data';
import { experienceNotes, portrait, recognition } from '../content';
import Stage from '../os/Stage';

const About = () => (
  <section id="about" className="about split">
    <Stage name="track" className="track-stage" alt="The robot walking down steps" />
    <div className="split-copy panel">
      <h2>About</h2>
      <div className="bio">
        <img src={portrait} alt="Bhavish Rai B" width="640" height="648" loading="lazy" />
        <div>{about.bio.split('\n\n').map((t) => <p key={t}>{t}</p>)}</div>
      </div>
      <h3>Experience</h3>
      <ol className="log">
        {about.experience.map((e) => (
          <li key={e.role}>
            <span className="when">{e.period}</span>
            <div><h4>{e.role}</h4><p>{e.organization}, {e.location}</p>{experienceNotes[e.role] && <p className="note">{experienceNotes[e.role]}</p>}</div>
          </li>
        ))}
      </ol>
      <h3>Education</h3>
      <ol className="log">
        {about.education.map((e) => (
          <li key={e.degree}>
            <span className="when">{e.year}</span>
            <div><h4>{e.degree}</h4><p>{e.institution}</p><p className="note">{e.marks}</p></div>
          </li>
        ))}
      </ol>
      <h3>Recognition</h3>
      <ul className="log">{recognition.map(([a, b]) => <li key={a}><span className="when">{a}</span><div><p>{b}</p></div></li>)}</ul>
      <p className="actions"><a className="btn" href={personalInfo.resume} target="_blank" rel="noopener noreferrer">Read the full CV (PDF)</a></p>
    </div>
  </section>
);
export default About;
