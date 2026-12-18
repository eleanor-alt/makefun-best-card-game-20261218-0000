// audio.js — tiny synthesized sound effects (WebAudio, no audio files).

let ctx = null;
let muted = false;

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, { type = 'sine', dur = 0.12, gain = 0.08, delay = 0, slide = null } = {}) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  select() { tone(660, { type: 'triangle', dur: 0.06, gain: 0.05 }); },
  play() { tone(320, { type: 'triangle', dur: 0.1, slide: 520 }); tone(880, { dur: 0.07, gain: 0.04, delay: 0.05 }); },
  flip() { tone(440, { type: 'square', dur: 0.05, gain: 0.03 }); tone(587, { type: 'square', dur: 0.06, gain: 0.03, delay: 0.06 }); },
  hit(big = false) {
    tone(big ? 140 : 200, { type: 'sawtooth', dur: big ? 0.3 : 0.16, gain: 0.09, slide: 60 });
    if (big) tone(90, { type: 'sine', dur: 0.35, gain: 0.12, delay: 0.02 });
  },
  shatter() { tone(1200, { type: 'square', dur: 0.08, gain: 0.04, slide: 300 }); tone(900, { type: 'square', dur: 0.1, gain: 0.03, delay: 0.05, slide: 200 }); },
  draw() { tone(520, { type: 'triangle', dur: 0.05, gain: 0.03 }); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.22, gain: 0.09, delay: i * 0.11 })); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.26, gain: 0.08, delay: i * 0.13 })); },
};
