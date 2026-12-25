import React, { useEffect, useRef, useState } from 'react';
import { inTurn } from './queue';

/** A piece of the lab behind normal page content. The scene is made when the reader gets close. */
const Room = ({ make, onReady, label, className = '', children }) => {
  const box = useRef(null), canvas = useRef(null), ready = useRef(onReady), [state, setState] = useState('loading'); ready.current = onReady;
  useEffect(() => {
    let gone = false, one = null, asked = false, ro; const c = canvas.current;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || asked) return; asked = true; io.disconnect();
      inTurn(() => (gone ? null : make().then((create) => create(c, { still: window.matchMedia('(prefers-reduced-motion: reduce)').matches, box: box.current })).then(async (a) => { await a.world.begun; return a; }))).then((a) => {
        if (gone) { a?.dispose(); return; } one = a; setState('ready'); if (ready.current) ready.current(a); let size = [c.clientWidth, c.clientHeight];
        ro = new ResizeObserver(() => { if (Math.abs(c.clientWidth - size[0]) > 1 || Math.abs(c.clientHeight - size[1]) > 90) { size = [c.clientWidth, c.clientHeight]; a.world.layout(); } }); ro.observe(c);
      }).catch((e2) => { if (!gone) { console.warn(e2); setState('flat'); } }); // eslint-disable-line no-console
    }, { rootMargin: '150% 0px' });
    io.observe(box.current);
    return () => { gone = true; io.disconnect(); if (ro) ro.disconnect(); if (one) one.dispose(); if (ready.current) ready.current(null); };
  }, []); // the scene is made once
  return <div ref={box} className={`room is-${state} ${className}`}><canvas ref={canvas} role="img" aria-label={label} />{children}</div>;
};
export default Room;
