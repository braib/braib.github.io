// Synthesised servo, relay and power-on sounds. Nothing is created until sound is switched on.
let ctx = null, out = null, noise = null;

export function enableSound(on) {
  if (!on) { if (out) out.gain.setTargetAtTime(0, ctx.currentTime, 0.05); return; }
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    out = ctx.createGain();
    out.gain.value = 0;
    out.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  ctx.resume();
  out.gain.setTargetAtTime(0.5, ctx.currentTime, 0.05);
}
const env = (peak, a, d) => {
  const g = ctx.createGain(), t = ctx.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  g.connect(out);
  return g;
};
const burst = (freq, peak, d) => {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
  s.buffer = noise;
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.4;
  s.connect(f).connect(env(peak, 0.002, d));
  s.start(); s.stop(ctx.currentTime + d + 0.05);
};
const sweep = (type, f0, f1, d, peak) => {
  const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), t = ctx.currentTime;
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + d);
  f.type = 'lowpass'; f.frequency.value = 1400;
  o.connect(f).connect(env(peak, 0.03, d));
  o.start(); o.stop(t + d + 0.1);
};
const live = () => ctx && ctx.state === 'running';
export const sfx = {
  relay() { if (live()) { burst(2600, 0.16, 0.03); burst(700, 0.1, 0.05); } },
  servo(len = 0.18) { if (live()) sweep('sawtooth', 210, 340, len, 0.035); },
  power() { if (live()) { sweep('sine', 60, 180, 0.9, 0.16); burst(900, 0.08, 0.06); } },
  step() { if (live()) burst(240, 0.12, 0.045); },
  stand() { if (live()) sweep('sawtooth', 130, 260, 0.6, 0.045); },
};
