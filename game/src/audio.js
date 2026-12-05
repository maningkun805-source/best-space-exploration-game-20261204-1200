// Synthesised sound effects: plain WebAudio oscillators and filtered noise, no audio files.
// The context is created lazily on the first user gesture, so a quiet page load stays quiet.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return null;
        context = new AudioContext();
      } catch {
        return null;
      }
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  function noise(dur, gain, cutoff) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const amp = ctx.createGain();
    amp.gain.value = gain;
    src.connect(filter).connect(amp).connect(ctx.destination);
    src.start();
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    click() { tone(660, 0.07, 'sine', 0.12); },
    scanTick() { tone(1180, 0.05, 'sine', 0.06); },
    scanDone() {
      tone(523, 0.12, 'sine', 0.14);
      setTimeout(() => tone(784, 0.16, 'sine', 0.14), 110);
      setTimeout(() => tone(1047, 0.24, 'sine', 0.12), 230);
    },
    pickup() { tone(880, 0.09, 'triangle', 0.12, 1320); },
    hit() { noise(0.22, 0.25, 900); tone(110, 0.2, 'sawtooth', 0.16, 55); },
    dock() { tone(392, 0.14, 'sine', 0.1); setTimeout(() => tone(587, 0.2, 'sine', 0.1), 130); },
    victory() {
      [523, 659, 784, 1047].forEach((freq, i) => setTimeout(() => tone(freq, 0.3, 'sine', 0.13), i * 150));
    },
    defeat() { tone(330, 0.5, 'sawtooth', 0.1, 82); },
  };
}
