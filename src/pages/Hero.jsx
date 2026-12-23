import React from 'react';
import { Link } from 'react-router-dom';
import { personalInfo } from '../data';
import Stage from '../os/Stage';

const Hero = () => (
  <section id="home" className="hero">
    <div className="bg" />
    <Stage name="hero" eager alt="A quadruped robot standing, looking at you" />
    <div className="hero-copy">
      <p className="role">Robotics engineer</p>
      <h1><span>Bhavish</span> <span>Rai B</span></h1>
      <div className="hero-more">
        <p className="lede">{personalInfo.tagline}</p>
        <p className="actions">
          <Link className="btn primary" to="/project/comuros">See my main project, CoMuRoS</Link>
          <a className="btn" href={`mailto:${personalInfo.email}`}>Email me</a>
        </p>
      </div>
    </div>
  </section>
);
export default Hero;
