// Tiny WebAudio bleeps for Emberfall Isle — no files, no network.
// Sound starts only after the first user gesture, so it never blocks load.
export function createAudio() {
  let context = null;
  function ensure() {
    if (!context) {
      try { context = new (window.AudioContext || window.webkitAudioContext)(); } catch { context = null; }
    }
    if (context && context.state === 'suspended') context.resume();
    return context;
  }
  function blip(freq, seconds, type, gain) {
    const ctx = ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain || 0.08, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(amp); amp.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + seconds);
  }
  return {
    gather() { blip(660, 0.09, 'triangle', 0.07); },
    craft() { blip(440, 0.12, 'square', 0.06); blip(660, 0.14, 'square', 0.05); },
    hit() { blip(180, 0.12, 'sawtooth', 0.09); },
    hurt() { blip(120, 0.2, 'sawtooth', 0.1); },
    win() { [523, 659, 784].forEach((f, i) => setTimeout(() => blip(f, 0.2, 'triangle', 0.08), i * 140)); },
  };
}
