import React from 'react';
import { useOS } from './os';
import { small, stills } from './stills';

/**
 * A slot for the robot. While the 3D is loading, or if WebGL is missing, it shows a rendered still
 * framed exactly like the live view, so the swap is invisible.
 */
const Stage = ({ name, still, className = '', eager = false, alt, children, ...rest }) => {
  const gl = useOS((s) => s.gl);
  const src = stills[still || name];
  return (
    <div className={`stage ${className}`} data-stage={name} {...rest}>
      {gl !== 'live' && src && (gl === 'none' || eager) && (
        <img ref={(n) => n && n.complete && n.classList.add('loaded')} onLoad={(e) => e.target.classList.add('loaded')} src={src} srcSet={small[name] && `${small[name]} 720w, ${src} 1400w`} sizes="(max-width: 700px) 50vw, 60vw" alt={gl === 'none' ? alt || 'Rendered quadruped robot' : ''} width="1400" height="886" loading={eager ? 'eager' : 'lazy'} />
      )}
      {children}
    </div>
  );
};
export default Stage;
