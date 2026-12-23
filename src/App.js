import React, { useEffect, useLayoutEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import Header, { StatusPlate } from './components/Header';
import Footer from './components/Footer';
import RobotCanvas from './os/RobotCanvas';
import Home from './pages/Home';
import ProjectDetail from './pages/ProjectDetail';
import { finishBoot } from './os/os';
import { scrollToSection } from './lib/scroll';

/** /projects, /skills, /about and /contact stay valid addresses: they open the matching section. */
const RedirectToSection = ({ id }) => <Navigate to={`/#${id}`} replace />;

const ScrollManager = () => {
  const { pathname, hash, key } = useLocation();
  useLayoutEffect(() => {
    if (pathname !== '/') {
      finishBoot();
      window.scrollTo(0, 0);
      return undefined;
    }
    if (hash) {
      const t = requestAnimationFrame(() => {
        const y = hash === '#projects' && sessionStorage.getItem('home-scroll');
        if (y) {
          // coming back from a project: return to where the visitor was
          sessionStorage.removeItem('home-scroll');
          window.scrollTo({ top: +y, behavior: 'instant' });
        } else scrollToSection(hash.slice(1));
      });
      return () => cancelAnimationFrame(t);
    }
    return undefined;
  }, [pathname, hash, key]);
  return null;
};

const NotFound = () => {
  useEffect(() => { finishBoot(); }, []);
  return (
    <main id="main" className="module"><section className="module-head panel dark"><h1>Page not found</h1><p><Link className="btn" to="/">Go to the home page</Link></p></section></main>
  );
};

const App = () => (
  <Router>
    <ScrollManager />
    <RobotCanvas />
    <Header />
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/project/:slug" element={<ProjectDetail />} />
      {['projects', 'skills', 'about', 'contact', 'research'].map((id) => (
        <Route key={id} path={`/${id}`} element={<RedirectToSection id={id} />} />
      ))}
      <Route path="*" element={<NotFound />} />
    </Routes>
    <Footer />
    <StatusPlate />
  </Router>
);

export default App;
