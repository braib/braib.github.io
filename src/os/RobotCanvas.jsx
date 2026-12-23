import React, { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { os, useOS, onBootTick, bootTime } from './os';
import { sfx } from './sound';

/** The live director, once loaded. Components subscribe through onDirector. */
let director = null;
const waiting = new Set();
export const onDirector = (f) => {
  if (director) f(director);
  waiting.add(f);
  return () => waiting.delete(f);
};
export const getDirector = () => director;

const webgl = () => {
  if (new URLSearchParams(window.location.search).get('gl') === 'off') return false;
  try {
    const c = document.createElement('canvas');
    return !!c.getContext('webgl2');
  } catch { return false; }
};

const RobotCanvas = () => {
  const ref = useRef(null);
  const { pathname } = useLocation();
  const motion = useOS((s) => s.motion);

  useEffect(() => {
    if (!webgl()) { os.set({ gl: 'none' }); return undefined; }
    let dead = false, offBoot = () => {}, offPhase = () => {}, offIdle = () => {};
    const load = () => import(/* webpackChunkName: "robot" */ '../robot/director').then(({ createDirector }) => {
      if (dead) return;
      const lite = window.matchMedia('(max-width: 820px)').matches || (navigator.hardwareConcurrency || 8) <= 4;
      const d = createDirector(ref.current, {
        lite,
        motion: os.get().motion,
        onFirstFrame: () => os.set({ gl: 'live' }),
        onLost: () => os.set({ gl: 'none' }),
        onStep: () => sfx.step(),
        onTap: () => sfx.servo(0.12),
      });
      director = d;
      window.__director = d;
      d.on.state = (robot) => os.set({ robot });
      if (os.get().phase === 'boot') d.setBoot(bootTime());
      else if (os.get().motion && pathname === '/' && window.scrollY < 40) d.wake();
      offBoot = onBootTick((t) => d.setBoot(t));
      let phase = os.get().phase;
      offPhase = os.subscribe(() => {
        const p = os.get().phase;
        if (p === phase) return;
        phase = p;
        if (p === 'ready') d.setBoot(null);
        else d.wake();
      });
      waiting.forEach((f) => f(d));
      d.start();
    }).catch(() => os.set({ gl: 'none' }));
    // text and navigation paint first, then the robot loads
    const id = requestAnimationFrame(() => setTimeout(load, 0));
    offIdle = () => cancelAnimationFrame(id);
    return () => {
      dead = true;
      offIdle(); offBoot(); offPhase();
      if (director) { director.dispose(); director = null; }
    };
  }, []);

  useEffect(() => { if (director) director.refresh(); }, [pathname]);
  useEffect(() => { if (director) director.setMotion(motion); }, [motion]);

  return <canvas ref={ref} className="robot-canvas" aria-hidden="true" />;
};
export default RobotCanvas;
