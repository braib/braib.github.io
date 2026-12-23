import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { personalInfo } from '../data';
import { scrollToSection } from '../lib/scroll';

const links = [['home', 'Home'], ['projects', 'Projects'], ['skills', 'Skills'], ['about', 'About'], ['research', 'Research'], ['contact', 'Contact']];

const Footer = () => {
  const { pathname } = useLocation();
  return (
    <footer className="footer panel dark">
      <p className="footer-tag">{personalInfo.footerTagline}</p>
      <nav aria-label="Footer">
        {links.map(([id, label]) => (
          <Link key={id} to={`/#${id}`} onClick={(e) => { if (pathname === '/') { e.preventDefault(); scrollToSection(id); } }}>{label}</Link>
        ))}
      </nav>
      <p>
        <a href={personalInfo.github} target="_blank" rel="noopener noreferrer">GitHub</a>
        <a href={personalInfo.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
        <a href={`mailto:${personalInfo.email}`}>Email</a>
      </p>
      <p className="footer-end">© {new Date().getFullYear()} {personalInfo.name}. All rights reserved. {personalInfo.location}</p>
    </footer>
  );
};
export default Footer;
