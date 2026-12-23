import React, { useEffect, useRef, useState } from 'react';
import { parts } from '../content';
import { onDirector } from '../os/RobotCanvas';
import Stage from '../os/Stage';

const Column = ({ side, focus, set, hold, held }) => (
  <ul className={side < 0 ? 'parts left' : 'parts right'}>
    {parts.filter((p) => p.side === side).map((p) => (
      <li key={p.id} data-part={p.id} className={focus === p.id ? 'on' : ''} onPointerEnter={(e) => e.pointerType === 'mouse' && set(p.id)} onPointerLeave={(e) => e.pointerType === 'mouse' && set(null)}>
        <button type="button" aria-pressed={held === p.id} onFocus={() => set(p.id)} onBlur={() => set(null)} onClick={() => hold(p.id)}>
          <h3>{p.group}</h3><span className="part">{p.part}</span>
        </button>
        <p className="items">{p.items.join(', ')}</p>
        {p.note && <p className="note">{p.note}</p>}
      </li>
    ))}
  </ul>
);

const Skills = () => {
  const wrap = useRef(null);
  const svg = useRef(null);
  const [hover, setHover] = useState(null);
  const [held, setHeld] = useState(null);
  const focus = hover || held;
  const dir = useRef(null);

  useEffect(() => { if (dir.current) dir.current.focus(focus); }, [focus]);

  // leader lines: from each label to the part it names, following the robot
  useEffect(() => {
    let off = () => {};
    const stop = onDirector((d) => {
      dir.current = d;
      off = d.subscribe(() => {
        const g = svg.current;
        if (!g || d.S.current !== 'skills') return;
        const a = Math.max(0, d.rig.explode.x * 1.6 - 0.6);
        g.style.opacity = a;
        if (!a || !g.clientWidth) return;
        const o = g.getBoundingClientRect();
        parts.forEach((p, i) => {
          const li = wrap.current.querySelector(`[data-part="${p.id}"] button`);
          const t = d.anchor(p.id, p.side);
          if (!li || !t) return;
          const r = li.getBoundingClientRect();
          const x0 = (p.side < 0 ? r.right + 10 : r.left - 10) - o.left, y0 = r.top + 14 - o.top;
          g.children[i * 2].setAttribute('d', `M${x0} ${y0}H${x0 - p.side * 26}L${t.x - o.left} ${t.y - o.top}`);
          g.children[i * 2 + 1].setAttribute('cx', t.x - o.left);
          g.children[i * 2 + 1].setAttribute('cy', t.y - o.top);
        });
      });
    });
    return () => { off(); stop(); if (dir.current) dir.current.focus(null); };
  }, []);

  const hold = (id) => setHeld(held === id ? null : id);
  return (
    <section id="skills" className="skills dark" data-explode ref={wrap}>
      <div className="bg" />
      <div className="skills-pin">
        <div className="skills-title"><h2>Skills, part by part</h2><p>Each group is wired to the part it relates to. Pick one to inspect it.</p></div>
        <Stage name="skills" alt="Exploded view of the robot: head, shell, compute, boards, battery, hips, legs and feet" />
        <svg ref={svg} className="leaders" aria-hidden="true">
          {parts.map((p) => (
            <React.Fragment key={p.id}>
              <path className={focus === p.id ? 'on' : ''} /><circle r="3" className={focus === p.id ? 'on' : ''} />
            </React.Fragment>
          ))}
        </svg>
        <div className="parts-wrap">
          <Column side={-1} {...{ focus, held, hold }} set={setHover} />
          <Column side={1} {...{ focus, held, hold }} set={setHover} />
        </div>
      </div>
    </section>
  );
};
export default Skills;
