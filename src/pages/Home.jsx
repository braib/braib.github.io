import React from 'react';
import Hero from './Hero';
import Skills from './Skills';
import Projects from './Projects';
import Balance from './Balance';
import Research from './Research';
import About from './About';
import Contact from './Contact';

const Home = () => (
  <main id="main" className="home">
    <Hero />
    <Skills />
    <Projects />
    <Balance />
    {/* One continuous test track runs under Research and About. */}
    <div data-track className="track">
      <div className="bg" />
      <Research />
      <About />
    </div>
    <Contact />
  </main>
);
export default Home;
