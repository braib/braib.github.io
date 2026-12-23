import React, { useState } from 'react';
import { personalInfo } from '../data';
import Stage from '../os/Stage';

const Contact = () => {
  const [copied, setCopied] = useState('');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(personalInfo.email);
      setCopied('Copied');
    } catch { setCopied('Select the address to copy it'); }
    setTimeout(() => setCopied(''), 2500);
  };
  const [user, host] = personalInfo.email.split('@');
  return (
    <section id="contact" className="contact dark">
      <div className="bg" />
      <Stage name="contact" alt="The robot sitting down" />
      <div className="contact-copy">
        <h2>Let's build something together</h2>
        <a className="email" href={`mailto:${personalInfo.email}`}>{user}<wbr />@{host}</a>
        <p className="actions">
          <a className="btn primary" href={`mailto:${personalInfo.email}`}>Send an email</a>
          <button type="button" className="btn" onClick={copy}>Copy address</button>
          <a className="btn" href={personalInfo.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
          <a className="btn" href={personalInfo.github} target="_blank" rel="noopener noreferrer">GitHub</a>
        </p>
        <p role="status" className="copied">{copied}</p>
        <p>I'm always open to discussing new projects, research collaborations, or opportunities in robotics and AI. I typically reply within 24-48 hours.</p>
        <p className="note">{personalInfo.location}</p>
      </div>
    </section>
  );
};
export default Contact;
