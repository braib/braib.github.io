import React, { useState } from 'react';
import { Play } from 'lucide-react';
import { personalInfo as me } from '../data';
import { posters, youTubeId } from '../content';
import Room from './Room';

export const Nav = () => (
  <header className="nav">
    <a className="sr" href="#projects">Skip to projects</a>
    <a className="me" href="/">Bhavish Rai B</a>
    <nav aria-label="Main"><a href="/#projects">Projects</a><a href="/#research">Research</a><a href="/#skills" className="opt">Skills</a><a href="/#about">About</a><a href="/#contact" className="opt">Contact</a><a href={me.resume} className="cv" target="_blank" rel="noopener noreferrer">CV</a></nav>
  </header>
);
export const Foot = () => {
  const [copied, setCopied] = useState(false), copy = () => navigator.clipboard.writeText(me.email).then(() => setCopied(true), () => {});
  return (
    <footer id="contact" className="contact">
      <Room className="letter" make={() => import('./scenes/letter').then((m) => (c, o) => m.createLetter(c, o, me.email))} label={`Four robots paint ${me.email} on the lab floor.`}><h2>Have a job for a robot?</h2></Room>
      <div className="last"><a className="mail" href={`mailto:${me.email}`}>{me.email}</a><button type="button" onClick={copy} aria-live="polite">{copied ? 'Copied' : 'Copy'}</button>
        <p><a href={me.github}>GitHub</a><a href={me.linkedin}>LinkedIn</a><a href={me.resume}>CV, PDF</a><span>{me.location}</span></p></div>
    </footer>
  );
};
/** Loads the YouTube player only when asked. Posters that are not stored here come from YouTube. */
export const Film = ({ item, id = youTubeId(item.url), label, note, kind, className = '' }) => {
  const [on, setOn] = useState(false);
  return (
    <figure className={`film ${className}`}>
      <div>{on ? <iframe src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`} title={label} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" />
        : <button type="button" onClick={() => setOn(true)} aria-label={`Play video: ${label}`}><img src={posters[id] || `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`} alt="" loading="lazy" /><span><Play size={26} fill="currentColor" aria-hidden="true" /></span></button>}</div>
      <figcaption>{note ? <><b>{label}</b>{note} <i>{kind}</i></> : label}</figcaption>
    </figure>
  );
};
