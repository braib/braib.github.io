import React, { useEffect, useRef } from 'react';
import { onDirector } from './RobotCanvas';

/**
 * The OS mark: four foot contacts seen from above, nose up. Once the robot is live a dot is filled
 * only while that foot is really on the ground, and the bar joins the diagonal carrying the weight.
 */
const Mark = ({ live = true, size = 26 }) => {
  const ref = useRef(null);
  useEffect(() => {
    if (!live) return undefined;
    let off = () => {}, prev = '';
    const stop = onDirector((d) => {
      off = d.subscribe(() => {
        const c = d.rig.contacts(), key = c.join();
        if (key === prev || !ref.current) return;
        prev = key;
        ref.current.querySelectorAll('circle').forEach((n, i) => n.classList.toggle('up', !c[i]));
        ref.current.querySelector('path').setAttribute('d', c[0] && c[3] ? 'M8 8 24 24' : 'M24 8 8 24');
      });
    });
    return () => { off(); stop(); };
  }, [live]);
  return (
    <svg ref={ref} className="mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M24 8 8 24" />
      <circle cx="8" cy="8" r="4.4" /><circle cx="24" cy="8" r="4.4" />
      <circle cx="8" cy="24" r="4.4" /><circle cx="24" cy="24" r="4.4" />
    </svg>
  );
};
export default Mark;
