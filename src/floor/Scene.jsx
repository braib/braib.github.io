import React, { useEffect, useRef, useState } from 'react';

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const KEYS = { ArrowLeft: [-1, 0, 0], ArrowRight: [1, 0, 0], ArrowUp: [0, 1, 0], ArrowDown: [0, -1, 0], q: [0, 0, 1], e: [0, 0, -1] };

/** A project's opening: one robot scene, with its controls in the bar below. `make` loads the scene. */
const Scene = ({ make, api, onEmit, title, lede, label, side, tag, flat, sign, children }) => {
  const canvas = useRef(null), send = useRef(onEmit), [state, setState] = useState('loading'); send.current = onEmit;
  useEffect(() => {
    let gone = false, ro, one; const c = canvas.current, held = new Set();
    const push = () => { const v = [0, 0, 0]; held.forEach((k) => KEYS[k].forEach((n, i) => { v[i] += n; })); one?.keys?.(...v); };
    const key = (e) => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (!KEYS[k] || !one?.keys || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); if (e.type === 'keydown') held.add(k); else held.delete(k); push(); }, blur = () => { if (held.size) { held.clear(); push(); } };
    const point = (type) => (e) => {
      if (!one) return; const r = c.getBoundingClientRect(), hit = one.pointer(type, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      if (type === 'down') { c.held = hit; if (hit) c.setPointerCapture(e.pointerId); } if (type === 'up') c.held = false;
    };
    const down = point('down'), move = point('move'), up = point('up'), block = (e) => { if (c.held) e.preventDefault(); };
    const all = [['keydown', key], ['keyup', key], ['blur', blur], ['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up]]; all.forEach(([n, f]) => c.addEventListener(n, f)); c.addEventListener('touchmove', block, { passive: false });
    make().then((create) => create(c, { lite: window.innerWidth < 900 || navigator.hardwareConcurrency <= 4, still: calm(), emit: (m) => { if (!gone) send.current(m); } })).then((a) => {
      if (gone) { a.dispose(); return; } one = a; api.current = a; setState('ready'); send.current({ ready: true });
      let size = [c.clientWidth, c.clientHeight]; ro = new ResizeObserver(() => { if (Math.abs(c.clientWidth - size[0]) > 1 || Math.abs(c.clientHeight - size[1]) > 130) { size = [c.clientWidth, c.clientHeight]; a.world.layout(); } }); ro.observe(c);
    }).catch((e) => { if (!gone) { console.warn(e); setState('flat'); } }); // eslint-disable-line no-console
    return () => { gone = true; if (ro) ro.disconnect(); all.forEach(([n, f]) => c.removeEventListener(n, f)); c.removeEventListener('touchmove', block); if (one) one.dispose(); api.current = null; };
  }, []);
  return (
    <section className={`hero scene is-${state} ${sign ? 'sign' : ''}`} aria-label={title}>
      <div className="view">
        <canvas ref={canvas} tabIndex={0} role="img" aria-label={label} />
        <div className="intro"><h1>{title}</h1><p>{lede}</p></div>
        {tag}{state !== 'flat' && side}
      </div>
      <div className="bar">{state === 'flat' ? <p className="plan">{flat}</p> : children}</div>
    </section>
  );
};
export default Scene;
/** A group of buttons where one is on. */
export const Pick = ({ name, value, options, onPick, disabled }) => <div className="pick" role="group" aria-label={name}><span aria-hidden="true">{name}</span>{options.map(([id, text]) => <button key={id} type="button" className="job" aria-pressed={value === id} disabled={disabled} onClick={() => onPick(id)}>{text}</button>)}</div>;
