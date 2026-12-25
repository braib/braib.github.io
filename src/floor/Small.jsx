import React, { useEffect } from 'react';
import { ArrowRight } from 'lucide-react';
import { personalInfo as me } from '../data';
import { Foot, Nav } from './Parts';

const Plain = ({ title, children }) => <div className="lab"><Nav /><main className="plain"><h1>{title}</h1>{children}</main><Foot /></div>;

/** /cv opens the PDF. */
export const Cv = () => {
  useEffect(() => { window.location.replace(me.resume); }, []);
  return <Plain title="Opening the CV"><a className="go" href={me.resume}>Open the PDF <ArrowRight aria-hidden="true" /></a></Plain>;
};
export const Missing = () => <Plain title="No robot lives here"><p>This page does not exist. Maybe the link is old.</p><a className="go" href="/#projects">See the projects <ArrowRight aria-hidden="true" /></a></Plain>;
