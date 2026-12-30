// Plays notes through Web Audio, so they're audible without a sound module.
// Sounds are either modelled instruments (see instruments.js) or a plain oscillator synth.
import { MODELS, renderNote } from './instruments.js';

const Synth = (function () {
  let ctx = null;
  let master = null;
  let room = null;
  let sound = 'synth';
  let warming = 0;
  const buffers = new Map(); // "sound:pitch" -> AudioBuffer
  const voices = new Map(); // key -> { sources, gain, release }; the key is the MIDI pitch unless the caller gives its own
  const sustained = new Set();
  let sustain = false;

  function ensure() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.25;
      // Songs can stack many notes; the compressor keeps them from clipping.
      master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
      room = makeRoom();
      warm();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // A small room around the modelled instruments: a short tail of fading noise.
  function makeRoom() {
    const length = Math.round(ctx.sampleRate * 0.8);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const data = impulse.getChannelData(c);
      let soft = 0;
      for (let i = 0; i < length; i++) {
        soft += 0.4 * (Math.random() * 2 - 1 - soft);
        data[i] = soft * Math.exp((-7 * i) / length);
      }
    }
    const reverb = ctx.createConvolver();
    reverb.buffer = impulse;
    const wet = ctx.createGain();
    wet.gain.value = 0.14;
    reverb.connect(wet).connect(master);
    return reverb;
  }

  function bufferFor(name, midi) {
    const id = `${name}:${midi}`;
    let buffer = buffers.get(id);
    if (!buffer) {
      const data = renderNote(MODELS[name], midi, ctx.sampleRate);
      buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
      buffer.copyToChannel(data, 0);
      buffers.set(id, buffer);
    }
    return buffer;
  }

  // Compute the common notes in the background, middle of the keyboard first,
  // so that a first press doesn't have to wait.
  function warm() {
    clearTimeout(warming);
    if (!ctx || !MODELS[sound]) return;
    const name = sound;
    const todo = Array.from({ length: 49 }, (_, i) => 40 + i)
      .filter((m) => !buffers.has(`${name}:${m}`))
      .sort((a, b) => Math.abs(a - 64) - Math.abs(b - 64));
    const next = () => {
      if (!todo.length) return;
      bufferFor(name, todo.shift());
      warming = setTimeout(next, 15);
    };
    warming = setTimeout(next, 15);
  }

  function setSound(name) {
    if (name === sound) return;
    sound = name;
    // Only the current sound is kept; a full set is tens of megabytes.
    [...buffers.keys()].forEach((id) => { if (!id.startsWith(`${name}:`)) buffers.delete(id); });
    warm();
  }

  const freq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  function noteOn(midi, velocity = 100, key = midi) {
    ensure();
    stop(key, 0.01);
    voices.set(key, MODELS[sound] ? pluck(midi, velocity) : beep(midi, velocity));
    sustained.delete(key);
  }

  function pluck(midi, velocity) {
    const source = ctx.createBufferSource();
    source.buffer = bufferFor(sound, midi);
    // Softer playing is duller as well as quieter.
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.Q.value = 0;
    tone.frequency.value = 1200 + 14000 * (velocity / 127) ** 2;
    const gain = ctx.createGain();
    gain.gain.value = 0.25 + 1.35 * (velocity / 127) ** 1.5;
    source.connect(tone).connect(gain);
    gain.connect(master);
    gain.connect(room);
    source.start();
    return { sources: [source], gain, release: MODELS[sound].release };
  }

  function beep(midi, velocity) {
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
    return { sources: [osc, osc2], gain, release: 0.25 };
  }

  function stop(key, release) {
    const v = voices.get(key);
    if (!v) return;
    const fade = release ?? v.release;
    const t = ctx.currentTime;
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setValueAtTime(v.gain.gain.value, t);
    v.gain.gain.exponentialRampToValueAtTime(0.0001, t + fade);
    v.sources.forEach((s) => s.stop(t + fade + 0.02));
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

  return { ensure, setSound, noteOn, noteOff, stop, setSustain, allOff };
})();

export default Synth;
