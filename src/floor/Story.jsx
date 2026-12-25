import React, { useEffect, useRef, useState } from 'react';
import { inTurn } from './queue';

/** A scene that stays on screen while the text scrolls past. It hears how far the reader is: 0 is the first step, 1 the second. */
const Story = ({ make, className = '', label, steps, over }) => {
  const box = useRef(null), canvas = useRef(null), layer = useRef(null), [state, setState] = useState('loading'), [now, setNow] = useState(0);
  useEffect(() => {
    let gone = false, one = null, asked = false, ro, raf = 0; const c = canvas.current, lis = [...box.current.querySelectorAll('ol.steps > li')];
    const read = () => {
      raf = 0; const m = window.innerHeight / 2, mid = lis.map((l) => { const r = l.getBoundingClientRect(); return r.top + r.height / 2; }); let p = 0;
      if (m >= mid[mid.length - 1]) p = mid.length - 1; else for (let i = 0; i < mid.length - 1; i += 1) if (m >= mid[i] && m < mid[i + 1]) p = i + (m - mid[i]) / (mid[i + 1] - mid[i]);
      setNow(Math.round(p)); if (one) one.progress(p);
    };
    const scroll = () => { if (!raf) raf = requestAnimationFrame(read); };
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || asked) return; asked = true; io.disconnect();
      inTurn(() => (gone ? null : make().then((create) => create(c, { lite: window.innerWidth < 900 || navigator.hardwareConcurrency <= 4, still: window.matchMedia('(prefers-reduced-motion: reduce)').matches, layer: layer.current })).then(async (a) => { await a.world.begun; return a; }))).then((a) => {
        if (gone) { a?.dispose(); return; } one = a; setState('ready'); read(); let size = [c.clientWidth, c.clientHeight];
        ro = new ResizeObserver(() => { if (Math.abs(c.clientWidth - size[0]) > 1 || Math.abs(c.clientHeight - size[1]) > 130) { size = [c.clientWidth, c.clientHeight]; a.world.layout(); } }); ro.observe(c);
      }).catch((e2) => { if (!gone) { console.warn(e2); setState('flat'); } }); // eslint-disable-line no-console
    }, { rootMargin: '150% 0px' });
    io.observe(box.current); window.addEventListener('scroll', scroll, { passive: true }); read();
    return () => { gone = true; io.disconnect(); if (ro) ro.disconnect(); cancelAnimationFrame(raf); window.removeEventListener('scroll', scroll); if (one) one.dispose(); };
  }, []); // the scene is made once
  // on a phone the row of buttons is wider than the screen, so it follows the reader
  useEffect(() => { const r = box.current.querySelector('.rail'), on = r?.querySelector('[aria-current]'); if (on) r.scrollTo({ left: on.offsetLeft - 16, behavior: 'smooth' }); }, [now]);
  return (
    <div className={`story is-${state} ${className}`} ref={box}>
      <div className="stick"><canvas ref={canvas} role="img" aria-label={label} /><div ref={layer} className="layer" aria-hidden="true" />{over && over(now)}</div>
      <ol className="steps">{steps.map((s, i) => <li key={s.id} id={s.id} className={i === now ? 'now' : ''}><div className="note">{s.body}</div></li>)}</ol>
    </div>
  );
};
export default Story;
