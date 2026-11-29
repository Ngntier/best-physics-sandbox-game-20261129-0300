// TUMBLEWORKS sounds: everything is synthesized with WebAudio, no audio files.
// A thud is a low sine burst, a snap is a short noise burst, a boom is a filtered
// rumble. The context only starts after the first user gesture.
export function createAudio() {
  let ctx = null;
  let enabled = true;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const c = ensure();
    if (!c || !enabled) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, gain, lowpass) {
    const c = ensure();
    if (!c || !enabled) return;
    const t = c.currentTime;
    const len = Math.floor(c.sampleRate * dur);
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(c.destination);
    src.start(t);
  }

  return {
    unlock() { ensure(); },
    get enabled() { return enabled; },
    toggle() { enabled = !enabled; return enabled; },
    thud(strength) {
      tone(90 + strength * 40, 0.12, 'sine', 0.15 + strength * 0.2, 45);
      noise(0.06, 0.08 + strength * 0.1, 900);
    },
    snap() {
      noise(0.09, 0.22, 2400);
      tone(320, 0.07, 'square', 0.06, 140);
    },
    boom() {
      tone(70, 0.7, 'sine', 0.5, 28);
      noise(0.5, 0.4, 500);
    },
    pop() {
      tone(520, 0.09, 'triangle', 0.18, 880);
    },
    click() {
      tone(660, 0.04, 'square', 0.05, 660);
    },
    fanfare() {
      tone(523, 0.12, 'triangle', 0.16);
      setTimeout(() => tone(659, 0.12, 'triangle', 0.16), 110);
      setTimeout(() => tone(784, 0.22, 'triangle', 0.2), 220);
    },
  };
}
