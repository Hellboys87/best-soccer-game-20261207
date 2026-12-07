// Synthesised sound: every effect is a WebAudio oscillator or filtered noise
// built in code. No audio files, no network, and nothing plays until the player
// has pressed a key or clicked (the browser's autoplay rule).

export function createAudio() {
  let ctx = null;
  let crowdGain = null;
  let crowdOn = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      // A low loop of crowd murmur, kept quiet until a goal turns it up.
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buffer; src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass'; filter.frequency.value = 500; filter.Q.value = 0.6;
      crowdGain = ctx.createGain();
      crowdGain.gain.value = 0.015;
      src.connect(filter); filter.connect(crowdGain); crowdGain.connect(ctx.destination);
      src.start();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    const c = ensure();
    if (!c) return;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.15, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(g); g.connect(c.destination);
    osc.start(); osc.stop(c.currentTime + dur);
  }

  return {
    /** Call on the first key/click so the browser unlocks sound. */
    unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume(); },
    kick() { tone(140, 0.09, 'triangle', 0.22, 70); },
    pass() { tone(220, 0.07, 'sine', 0.12, 180); },
    bounce() { tone(90, 0.06, 'sine', 0.08, 60); },
    whistle(long) {
      tone(2350, long ? 0.7 : 0.28, 'square', 0.06);
      setTimeout(() => tone(2350, long ? 0.7 : 0.28, 'square', 0.06), long ? 0 : 320);
    },
    goalCheer() {
      if (!ensure()) return;
      tone(523, 0.5, 'sine', 0.16, 784);
      tone(659, 0.5, 'sine', 0.14, 988);
      if (crowdGain) {
        crowdGain.gain.setTargetAtTime(0.16, ctx.currentTime, 0.1);
        setTimeout(() => crowdGain.gain.setTargetAtTime(0.02, ctx.currentTime, 0.8), 1800);
      }
      crowdOn = true;
    },
    click() { tone(660, 0.05, 'sine', 0.08); },
  };
}
