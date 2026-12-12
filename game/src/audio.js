// Tiny WebAudio synth: footsteps, pickups, gates, stings. No audio files.
let ctx = null, muted = false;
export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }
function ac() {
  if (typeof window === 'undefined') return null;
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', gain = 0.12, slide = 0, delay = 0) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  step() { tone(180 + Math.random() * 40, 0.05, 'triangle', 0.03); },
  bump() { tone(90, 0.09, 'square', 0.05, -30); },
  gem() { tone(880, 0.12, 'sine', 0.1); tone(1318, 0.18, 'sine', 0.09, 0, 0.07); },
  key() { tone(659, 0.12, 'triangle', 0.12); tone(988, 0.2, 'triangle', 0.12, 0, 0.09); },
  gate() { tone(392, 0.25, 'triangle', 0.13); tone(587, 0.35, 'triangle', 0.13, 0, 0.12); },
  locked() { tone(220, 0.14, 'square', 0.07); tone(196, 0.18, 'square', 0.07, 0, 0.12); },
  hurt() { tone(320, 0.3, 'sawtooth', 0.1, -220); },
  flare() { tone(520, 0.35, 'sine', 0.12, 700); },
  chalk() { tone(1200, 0.06, 'triangle', 0.05, -500); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, 'triangle', 0.13, 0, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.12, 0, i * 0.16)); },
};
