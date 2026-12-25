import React from 'react';
import { ArrowRight } from 'lucide-react';
import { about, allProjects } from '../data';
import { portrait, shortName } from '../content';
import Floor from './Floor';
import { CERTS } from './clips';
import { Foot, Nav } from './Parts';
import { Bench, Cinema, Papers } from './Rooms';
import Story from './Story';

const to = (slug) => `/project/${slug}`;
const go = (slug, text) => <a className="go" href={to(slug)}>{text} <ArrowRight aria-hidden="true" /></a>;
const BAYS = [
  { id: 'bay-comuros', name: 'CoMuRoS', body: <><h3>One plan for a team of robots</h3><p>When something goes wrong, the team makes a new plan by itself. On real robots it recovered a dropped object in 9 of 10 trials.</p>{go('comuros', 'Give the team a goal')}</> },
  { id: 'bay-hexapod', name: 'Hexapod', body: <><h3>It walks on floors, walls and ceilings</h3><p>Six legs, 18 motors and my own walking code. In simulation for now.</p>{go('hexapod', 'Make it climb')}</> },
  { id: 'bay-omni', name: 'Kaya + LeKiwi', body: <><h3>One controller, two robots</h3><p>I wrote a ROS 2 controller for omni wheels. It drives a real LeKiwi, and Kaya in simulation.</p>{go('omni-wheel-controller', 'Drive both at once')}</> },
  { id: 'bay-tutorbot', name: 'TutorBot', body: <><h3>A tutor with two arms and a face</h3><p>A student asks, and it gives a direction, not the answer. It shows the next step with its own set of parts. I built the robot from scratch.</p>{go('tutorbot', 'Meet the tutor')}</> },
  { id: 'bay-poultry', name: 'Poultry Patrol', body: <><h3>It finds the sick chicken</h3><p>Then it marks the bird with colour. Built for about ₹28,600 and tested on my own farm in Puttur the same year.</p>{go('poultry-patrol-robot', 'Visit the farm')}</> },
  { id: 'bay-first', name: 'First builds', body: <><h3>Where I learned to build</h3><ul>{allProjects.filter((p) => !p.featured).map((p) => <li key={p.slug}><a href={to(p.slug)}>{shortName[p.slug]}</a></li>)}</ul></> },
];
const cert = (id) => CERTS[id].map(([t, u]) => <a key={u} href={u} target="_blank" rel="noopener noreferrer">{t}</a>);
const ROAD = [
  { id: 'y2019', year: '2019', body: <><h3>Beliyurukatte, Puttur</h3><p>I finished school at the government high school here. My farm is here too. It later became the test site for Poultry Patrol.</p></> },
  { id: 'y2021', year: '2021', body: <><h3>Robotics at Sahyadri, Mangaluru</h3><p>A Bachelor of Engineering in Robotics and Automation, finished in 2025 with a CGPA of 8.31. I also mentored juniors in Team Challengers.</p></> },
  { id: 'y2023', year: '2023', body: <><h3>A leg for a robot dog</h3><p>My first internship, at Technical Career Education. I designed the platform and built the leg with servo motors.</p></> },
  { id: 'y2024', year: '2024', body: <><h3>A drone, and a robot for chickens</h3><p>All India Rank 22 at SAE AEROTHON, then Poultry Patrol, my final-year project in a team of four. We built it and tested it on my farm in the same year.</p><p className="certs">ROS 2 certificates: {cert('ros2-course')} OpenCV: {cert('opencv')}</p></> },
  { id: 'y2025', year: '2025', body: <><h3>IIT Gandhinagar</h3><p>I joined as a research intern in January and became a Program Assistant in June. CoMuRoS, TutorBot, Go2, TurtleBots, and a talk at ROSCon India.</p></> },
  { id: 'now', year: 'Now', body: <><h3>Robotics research engineer in Pune</h3><p>I work at IRDPL. From my time at IIT Gandhinagar: a paper under review at Frontiers, a workshop paper accepted for ICRA 2026, and a patent application filed.</p><a className="go" href="#contact">Write to me <ArrowRight aria-hidden="true" /></a></> },
];

const Home = () => (
  <div className="lab">
    <Nav />
    <main>
      <Floor><p>Robotics research engineer at IRDPL, Pune. I get teams of robots to finish the job, even when things go wrong.</p></Floor>

      <section id="projects" aria-label="Projects">
        <h2 className="sr">Projects</h2>
        <Story className="bays" make={() => import('./scenes/bays').then((m) => m.createBays)} label="A row of coloured lab bays, one for each project, with its robot at work." steps={BAYS}
          over={(now) => <nav className="rail" aria-label="Projects">{BAYS.map((b, i) => <a key={b.id} href={`#${b.id}`} aria-current={i === now ? 'true' : undefined}>{b.name}</a>)}</nav>} />
      </section>

      <Cinema />
      <Papers />
      <Bench />

      <section id="about" className="who">
        <div className="me-now"><img src={portrait} alt="Bhavish Rai B" width="640" height="648" loading="lazy" /><div><h2>From a village school to a robotics lab</h2><p>{about.bio.split('\n\n')[2]}</p></div></div>
        <Story className="road" make={() => import('./scenes/road').then((m) => (c, o) => m.createRoad(c, o, ROAD.map((r) => r.year)))} label="A small robot drives along a painted path, past the robots of each year." steps={ROAD} />
      </section>
    </main>
    <Foot />
  </div>
);
export default Home;
