// Scenes are built one at a time, with a pause in between, so that scrolling stays smooth.
let last = Promise.resolve();
const breath = () => new Promise((r) => { if (window.requestIdleCallback) window.requestIdleCallback(r, { timeout: 250 }); else setTimeout(r, 60); });
export const inTurn = (job) => { const run = last.then(breath).then(job); last = run.catch(() => {}); return run; };
/** A short stop inside a long job, so the page can draw in between. */
export const pause = () => new Promise((r) => { setTimeout(r, 16); });
