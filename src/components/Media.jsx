import React, { useRef, useState } from 'react';
import { Play, X } from 'lucide-react';
import { localImages, posters } from '../content';
import { youTubeId } from '../lib/scroll';

/** One video or image. Opens in a native dialog, so focus and Escape are handled by the browser. */
export const MediaItem = ({ item, className = '', caption = true, sizes }) => {
  const dlg = useRef(null);
  const [open, setOpen] = useState(false);
  const id = item.type === 'youtube' ? youTubeId(item.url) : null;
  const src = id ? posters[id] || `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : localImages[item.url] || item.url;
  const show = () => { setOpen(true); dlg.current.showModal(); };
  const label = item.caption || 'Project media';
  return (
    <figure className={`media ${className}`}>
      <button type="button" onClick={show} aria-label={`${id ? 'Play video' : 'Enlarge image'}: ${label}`}>
        <img src={src} alt="" loading="lazy" decoding="async" width="960" height="540" sizes={sizes} />
        {id && <span className="play" aria-hidden="true"><Play size={18} fill="currentColor" /></span>}
      </button>
      {caption && <figcaption>{label}</figcaption>}
      <dialog ref={dlg} className="lightbox" aria-label={label} onClose={() => setOpen(false)} onClick={(e) => e.target === dlg.current && dlg.current.close()}>
        {open && (
          <div>
            <button type="button" className="btn" onClick={() => dlg.current.close()}><X size={16} aria-hidden="true" /> Close</button>
            {id
              ? <iframe src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1`} title={label} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
              : <img src={src} alt={label} />}
            <p>{label}. <a href={item.url} target="_blank" rel="noopener noreferrer">{id ? 'Open on YouTube' : 'Open the original'}</a></p>
          </div>
        )}
      </dialog>
    </figure>
  );
};
export default MediaItem;
