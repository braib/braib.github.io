import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { SlidersHorizontal } from 'lucide-react';
import { personalInfo } from '../data';
import { bootNames } from '../content';
import { scrollToSection } from '../lib/scroll';
import { BOOT, finishBoot, onReady, os, reboot, setMotion, startBoot, useOS } from '../os/os';
import { enableSound, sfx } from '../os/sound';
import Mark from '../os/Mark';

const NAV = [
  { id: 'projects', label: 'Projects' },
  { id: 'research', label: 'Research' },
  { id: 'about', label: 'About' },
  { id: 'contact', label: 'Contact' },
];
const SECTIONS = { home: 'Home', skills: 'Skills', projects: 'Projects', balance: 'Balance', research: 'Research', about: 'About', contact: 'Contact' };

/** Which section is under the reading line. */
function useSection() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (pathname !== '/') {
      os.set({ section: 'projects' });
      return undefined;
    }
    let raf = 0;
    const run = () => {
      raf = 0;
      let cur = 'home';
      for (const id of Object.keys(SECTIONS)) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.4) cur = id;
      }
      os.set({ section: cur });
    };
    const on = () => { raf = raf || requestAnimationFrame(run); };
    run();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
    };
  }, [pathname]);
}

const Header = () => {
  const { pathname } = useLocation();
  const phase = useOS((s) => s.phase);
  const step = useOS((s) => s.step);
  const section = useOS((s) => s.section);
  const list = useRef(null);
  const from = useRef(null);
  const [names, setNames] = useState(0);
  useSection();

  useEffect(() => { startBoot(); }, []);

  // The boot rows ARE the navigation. At READY each row travels from its place in the boot list to
  // its place in the header (FLIP), while the boot text rolls out and the link rolls in.
  useEffect(() => {
    const grab = () => { from.current = [...list.current.children].map((li) => li.getBoundingClientRect()); };
    onReady.add(grab);
    return () => onReady.delete(grab);
  }, []);
  useLayoutEffect(() => {
    if (phase !== 'ready' || !from.current) return;
    const old = from.current;
    from.current = null;
    [...list.current.children].forEach((li, i) => {
      const a = old[i], b = li.getBoundingClientRect();
      if (!a || !a.width || !b.width) return;
      const o = { duration: 720, delay: i * 45, easing: 'cubic-bezier(.3,.05,.1,1)', fill: 'backwards' };
      li.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: 'none' }], o);
      // the plate only becomes solid once the row has left the name behind
      li.querySelector('.tick').animate([
        { width: `${a.width}px`, background: 'transparent' },
        { background: 'transparent', offset: 0.3 },
        { width: `${b.width}px` },
      ], o);
    });
    sfx.relay();
  }, [phase]);

  useEffect(() => {
    if (phase !== 'boot') return undefined;
    if (step >= 0) (step === 0 ? sfx.power : step === 1 ? sfx.servo : sfx.relay)();
    if (step < 4) { setNames(0); return undefined; }
    const t = setInterval(() => setNames((n) => Math.min(n + 1, bootNames.length)), 60);
    return () => clearInterval(t);
  }, [step, phase]);

  const go = (e, id) => {
    if (pathname === '/') { e.preventDefault(); scrollToSection(id); }
  };
  const row = (i) => (
    <span className={`bootline ${step >= i ? 'on' : ''}`} aria-hidden="true">
      <b>{BOOT[i].id}</b>
      <i>{i === 4 ? bootNames.slice(0, names).join(', ') : BOOT[i].text}</i>
    </span>
  );

  return (
    <header className="hdr">
      <a className="skip-link" href="#main">Skip to content</a>
      <Link to="/" className="brand plate" onClick={(e) => go(e, 'home')} aria-label="Bhavish Rai B, home">
        <Mark />
        <span className="brand-roll"><span>Bhavish Rai B</span><span aria-hidden="true">BhaviOS</span></span>
      </Link>
      <nav aria-label="Main">
        <ul ref={list} className="nav plate">
          {NAV.map((n, i) => (
            <li key={n.id}>
              <span className="tick" />
              {row(i)}
              <Link to={`/#${n.id}`} aria-current={section === n.id ? 'true' : undefined} onClick={(e) => go(e, n.id)}>{n.label}</Link>
            </li>
          ))}
          <li className="nav-cv">
            <span className="tick" />
            {row(4)}
            <a href={personalInfo.resume} target="_blank" rel="noopener noreferrer">CV<span className="sr"> (PDF, opens in a new tab)</span></a>
          </li>
        </ul>
      </nav>
      {phase === 'boot' && <button type="button" className="btn skip" onClick={finishBoot}>Skip</button>}
    </header>
  );
};

/** Real information only: where you are, what the robot is doing, and the controls for it. */
export const StatusPlate = () => {
  const { section, robot, motion, sound, gl, phase } = useOS((s) => s);
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  if (phase === 'boot') return null;
  const state = gl === 'live' ? robot : gl === 'loading' ? 'loading' : 'still image';
  return (
    <aside className={`status plate ${open ? 'open' : ''}`} aria-label="Site status and controls">
      <button type="button" className="status-toggle" aria-expanded={open} aria-controls="status-controls" onClick={() => setOpen(!open)}>
        <span className="sr">Site controls. </span><span className="status-robot">Robot {state}</span><SlidersHorizontal size={16} aria-hidden="true" />
      </button>
      <p><span>{pathname === '/' ? SECTIONS[section] : 'Project'}</span><span className="status-robot">Robot {state}</span></p>
      <div id="status-controls">
        <button type="button" aria-pressed={motion} onClick={() => setMotion(!motion)}>Motion {motion ? 'on' : 'off'}</button>
        <button type="button" aria-pressed={sound} onClick={() => { enableSound(!sound); os.set({ sound: !sound }); }}>Sound {sound ? 'on' : 'off'}</button>
        {pathname === '/' && motion && <button type="button" onClick={() => { setOpen(false); reboot(); }}>Reboot</button>}
      </div>
    </aside>
  );
};

export default Header;
