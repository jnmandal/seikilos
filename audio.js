// Tiny Web Audio synth so notes are audible without a sound module.
const Synth = (function () {
  let ctx = null;
  let master = null;
  const voices = new Map(); // key -> { osc, gain }; the key is the MIDI pitch unless the caller gives its own
  const sustained = new Set();
  let sustain = false;

  function ensure() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.25;
      // Songs can stack many notes; the compressor keeps them from clipping.
      master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  const freq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  function noteOn(midi, velocity = 100, key = midi) {
    ensure();
    stop(key, 0.01);
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc2.type = 'sine';
    osc.frequency.value = freq(midi);
    osc2.frequency.value = freq(midi) * 2;
    const peak = 0.15 + 0.6 * (velocity / 127);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(peak, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(peak * 0.35, t + 1.2);
    const g2 = ctx.createGain();
    g2.gain.value = 0.15;
    osc.connect(gain);
    osc2.connect(g2).connect(gain);
    gain.connect(master);
    osc.start(t);
    osc2.start(t);
    voices.set(key, { osc, osc2, gain });
    sustained.delete(key);
  }

  function stop(key, release = 0.25) {
    const v = voices.get(key);
    if (!v) return;
    const t = ctx.currentTime;
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setValueAtTime(v.gain.gain.value, t);
    v.gain.gain.exponentialRampToValueAtTime(0.0001, t + release);
    v.osc.stop(t + release + 0.02);
    v.osc2.stop(t + release + 0.02);
    voices.delete(key);
  }

  function noteOff(midi) {
    if (!ctx) return;
    if (sustain) sustained.add(midi);
    else stop(midi);
  }

  function setSustain(on) {
    sustain = on;
    if (!on) { sustained.forEach((m) => stop(m)); sustained.clear(); }
  }

  function allOff() { [...voices.keys()].forEach((m) => stop(m, 0.05)); sustained.clear(); }

  return { ensure, noteOn, noteOff, stop, setSustain, allOff };
})();

export default Synth;
