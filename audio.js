// Tiny Web Audio synth so notes are audible without a sound module.
const Synth = (function () {
  let ctx = null;
  let master = null;
  const voices = new Map(); // midi -> { osc, gain }
  const sustained = new Set();
  let sustain = false;

  function ensure() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.25;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  const freq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  function noteOn(midi, velocity = 100) {
    ensure();
    stop(midi, 0.01);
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
    voices.set(midi, { osc, osc2, gain });
    sustained.delete(midi);
  }

  function stop(midi, release = 0.25) {
    const v = voices.get(midi);
    if (!v) return;
    const t = ctx.currentTime;
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setValueAtTime(v.gain.gain.value, t);
    v.gain.gain.exponentialRampToValueAtTime(0.0001, t + release);
    v.osc.stop(t + release + 0.02);
    v.osc2.stop(t + release + 0.02);
    voices.delete(midi);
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

  return { ensure, noteOn, noteOff, setSustain, allOff };
})();

export default Synth;
