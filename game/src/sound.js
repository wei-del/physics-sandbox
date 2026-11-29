// Synthesised sounds, no audio files: a thud for hard hits, a pop for a
// collected star, a boom for a bomb, a click for the toolbar. The context is
// created on the first user gesture, so it never blocks the page.
export function createSound() {
  let ctx = null;
  let enabled = true;
  let lastThud = 0;

  function ensure() {
    if (ctx === null) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx !== null && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const ac = ensure();
    if (ac === null || !enabled) return;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ac.currentTime + dur);
    amp.gain.setValueAtTime(gain, ac.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(amp).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  function noise(dur, gain, freq) {
    const ac = ensure();
    if (ac === null || !enabled) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const amp = ac.createGain();
    amp.gain.setValueAtTime(gain, ac.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    src.connect(filter).connect(amp).connect(ac.destination);
    src.start();
  }

  return {
    unlock() { ensure(); },
    setEnabled(value) { enabled = value; },
    isEnabled() { return enabled; },
    thud(strength) {
      const now = performance.now();
      if (now - lastThud < 70) return;
      lastThud = now;
      const g = Math.min(0.25, 0.05 + strength * 0.0002);
      noise(0.09, g, 500);
      tone(90, 0.1, 'sine', g * 0.8, 50);
    },
    pop() {
      tone(660, 0.12, 'sine', 0.2, 990);
      tone(990, 0.18, 'sine', 0.15, 1320);
    },
    boom() {
      noise(0.5, 0.4, 900);
      tone(120, 0.45, 'sine', 0.35, 35);
    },
    click() {
      tone(880, 0.05, 'square', 0.06);
    },
  };
}
