import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import { onDirector } from '../os/RobotCanvas';
import { useOS } from '../os/os';
import { scrollToSection } from '../lib/scroll';
import Stage from '../os/Stage';

const DIRS = [['Push left', -1, 0, ArrowLeft], ['Push away from you', 0, 1, ArrowUp], ['Push towards you', 0, -1, ArrowDown], ['Push right', 1, 0, ArrowRight]];
const PX = 150; // pixels of drag for 1 m/s
const MAX = 2.4;

const Balance = () => {
  const live = useOS((s) => s.gl === 'live' && s.motion);
  const dir = useRef(null);
  const drag = useRef(null);
  const [arrow, setArrow] = useState(null);
  const [power, setPower] = useState(1.1);
  const [msg, setMsg] = useState('');

  useEffect(() => onDirector((d) => {
    dir.current = d;
    d.on.push = (k, P) => setMsg(k === 'down'
      ? 'Too far to step. It goes down, then gets back up.'
      : `Pushed at ${P.dv.toFixed(1)} m/s. Recovered in ${Math.round(P.steps)} ${Math.round(P.steps) === 1 ? 'step' : 'steps'}.`);
  }), []);

  const push = (x, y, v) => {
    if (!dir.current || v < 0.15) return;
    setMsg(`Pushed at ${v.toFixed(1)} m/s.`);
    dir.current.shove(x, y, v);
  };
  const down = (e) => {
    if (!live || e.target.closest('button,input,a')) return;
    drag.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e) => {
    const s = drag.current;
    if (!s) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y, v = Math.min(Math.hypot(dx, dy) / PX, MAX);
    const r = e.currentTarget.getBoundingClientRect();
    setArrow({ x: s.x - r.left, y: s.y - r.top, dx, dy, v });
  };
  const up = () => {
    drag.current = null;
    if (arrow) push(arrow.dx, -arrow.dy, arrow.v);
    setArrow(null);
  };

  return (
    <section id="balance" className="balance dark" aria-labelledby="balance-h">
      <div className="bg" />
      <div className="balance-area" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; setArrow(null); }}>
        <Stage name="balance" alt="The robot standing on open floor" />
        {arrow && (
          <svg className="shove" aria-hidden="true">
            <line x1={arrow.x} y1={arrow.y} x2={arrow.x + arrow.dx} y2={arrow.y + arrow.dy} />
            <circle cx={arrow.x} cy={arrow.y} r="5" />
            <text x={arrow.x + arrow.dx + 14} y={arrow.y + arrow.dy}>{arrow.v.toFixed(1)} m/s</text>
          </svg>
        )}
      </div>
      <div className="balance-copy">
        <h2 id="balance-h">Push it</h2>
        <p>{live ? 'Drag across the floor and let go, or use the buttons. It steps to where its weight is heading and catches itself.' : 'This part needs live 3D with motion on.'}</p>
        <p className="note">A small hand-written balance controller running in your browser. It is not a trained policy.</p>
      </div>
      {live && (
        <div className="balance-controls">
          <label htmlFor="power">Push speed <output htmlFor="power">{power.toFixed(1)} m/s</output></label>
          <input id="power" type="range" min="0.4" max={MAX} step="0.1" value={power} onChange={(e) => setPower(+e.target.value)} />
          <div>{DIRS.map(([label, x, y, Icon]) => <button type="button" className="btn" key={label} aria-label={label} title={label} onClick={() => push(x, y, power)}><Icon size={18} aria-hidden="true" /></button>)}</div>
          <p role="status">{msg}</p>
        </div>
      )}
      <button type="button" className="link balance-skip" onClick={() => scrollToSection('research')}>Skip to research</button>
    </section>
  );
};
export default Balance;
