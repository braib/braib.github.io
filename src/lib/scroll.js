import { os } from '../os/os';

export const scrollToSection = (id) => {
  const el = document.getElementById(id);
  if (!el) return;
  const far = Math.abs(el.getBoundingClientRect().top) > window.innerHeight * 3;
  el.scrollIntoView({ behavior: os.get().motion && !far ? 'smooth' : 'instant', block: 'start' });
  // move the reading position for keyboard and screen reader users
  const h = el.querySelector('h1,h2');
  if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
};
export const youTubeId = (url) => {
  const m = url.match(/(?:youtu\.be\/|shorts\/|embed\/|[?&]v=)([\w-]{11})/);
  return m ? m[1] : null;
};
