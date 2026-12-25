/** Small labels on top of a story. Text goes in as text, never as HTML. */
export function pins(w, layer) {
  return (color, title, text = '') => {
    const e = document.createElement('p'), b = document.createElement('b'), s = document.createElement('span'); e.className = 'pin'; e.style.setProperty('--c', color); e.append(b, s); layer.appendChild(e); let was = '';
    const set = (a, c = '') => { if (was === a + c) return; was = a + c; b.textContent = a; s.textContent = c; }; set(title, text);
    /** The label's middle goes to (x, y) on the screen. */
    return { set, at(on, x = 0, y = 0) { e.style.opacity = on ? 1 : 0; if (!on) return; const m = e.offsetWidth, h = e.offsetHeight; e.style.transform = `translate(${Math.min(w.size.W - m - 10, Math.max(10, x - m / 2)).toFixed(1)}px, ${(y - h / 2).toFixed(1)}px)`; } };
  };
}
