import React, { useEffect } from 'react';
import './floor.css';
import Comuros from './Comuros';
import { Arm, Pump, Security, Spring } from './Firsts';
import Hexapod from './Hexapod';
import Home from './Home';
import Omni from './Omni';
import Poultry from './Poultry';
import Tutorbot from './Tutorbot';
import { Cv, Missing } from './Small';

const PAGES = { home: [Home, 'Bhavish Rai B | Robotics engineer'], comuros: [Comuros, 'CoMuRoS | Bhavish Rai B'], hexapod: [Hexapod, 'Hexapod | Bhavish Rai B'], omni: [Omni, 'One controller, two robots | Bhavish Rai B'], tutorbot: [Tutorbot, 'TutorBot | Bhavish Rai B'], poultry: [Poultry, 'Poultry Patrol | Bhavish Rai B'], spring: [Spring, 'Helical spring | Bhavish Rai B'], arm: [Arm, '3-DOF arm | Bhavish Rai B'], pump: [Pump, 'Farm water pump | Bhavish Rai B'], security: [Security, 'Home security | Bhavish Rai B'], cv: [Cv, 'CV | Bhavish Rai B'], missing: [Missing, 'Page not found | Bhavish Rai B'] };
const Lab = ({ page }) => {
  const [Page, title] = PAGES[page];
  useEffect(() => {
    document.title = title;
    const id = { '#featured': 'projects', '#publications': 'research' }[window.location.hash] || window.location.hash.slice(1);
    const goal = id && document.getElementById(id);
    if (!goal) return undefined;
    // Rooms above can change height while they load, so hold the place until the visitor moves.
    const go = () => goal.scrollIntoView({ behavior: 'instant' }), watch = new ResizeObserver(go), moves = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
    const stop = () => { watch.disconnect(); clearTimeout(timer); moves.forEach((m) => window.removeEventListener(m, stop)); }, timer = setTimeout(stop, 4000);
    go(); watch.observe(document.body); moves.forEach((m) => window.addEventListener(m, stop, { passive: true }));
    return stop;
  }, [title]);
  return <Page />;
};
export default Lab;
