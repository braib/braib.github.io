import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';

const Lab = lazy(() => import('./floor'));
const PAGES = { '/': 'home', '/cv': 'cv', '/project/comuros': 'comuros', '/project/hexapod': 'hexapod', '/project/omni-wheel-controller': 'omni', '/project/tutorbot': 'tutorbot', '/project/poultry-patrol-robot': 'poultry', '/project/helical-spring': 'spring', '/project/3dof-robotic-arm': 'arm', '/project/farm-water-pump': 'pump', '/project/home-security-system': 'security' };
// Addresses of the earlier sites. They are parts of the home page now.
const MOVED = { projects: 'projects', project: 'projects', research: 'research', publications: 'research', skills: 'skills', about: 'about', contact: 'contact', settings: '' };

const Entry = () => {
  const { pathname } = useLocation(), path = pathname.replace(/(.)\/+$/, '$1'), [, top, sub] = path.split('/');
  if (!PAGES[path] && top in MOVED && !(top === 'project' && sub)) return <Navigate to={MOVED[top] ? `/#${MOVED[top]}` : '/'} replace />;
  return <Suspense fallback={null}><Lab key={path} page={PAGES[path] || 'missing'} /></Suspense>;
};
const App = () => <BrowserRouter><Routes><Route path="*" element={<Entry />} /></Routes></BrowserRouter>;
export default App;
