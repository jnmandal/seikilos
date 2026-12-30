// Modelled instrument sounds. Each note is computed as the sum of a string's partials, every
// one with its own strength and decay, then coloured by the resonances of the body.
// The result is plain sample data, so audio.js plays it exactly as it would a recording.
//
// strings:   the strings sounded together, as [detune in cents, level, delay in ms]
// octave:    below this pitch the course is an octave pair, so the second string sounds an octave up
// position:  where the string is struck, as a fraction of its length (small = bright and nasal)
// cutoff:    how hard the pick or hammer is; higher lets more overtones through (Hz)
// damp:      [overall decay, extra decay of the high overtones]
// stiffness: how far the overtones stretch sharp, as in piano wire
// body:      resonances as [Hz, sharpness, gain]; bass: below this the body stops radiating (Hz)
// pick:      level of the short attack noise
// release:   seconds to fade once the key is let go
const bouzouki = {
  strings: [[-2.5, 1, 0], [2.5, 0.85, 4]], octave: 57,
  position: 0.11, cutoff: 3800, damp: [1.5, 0.55], stiffness: 0.00004,
  body: [[210, 5, 1.4], [430, 6, 1.1], [900, 4, 0.8], [2400, 2.5, 1.2]], bass: 130,
  pick: 0.16, release: 0.3, seconds: 4,
};

export const MODELS = {
  bouzouki,
  irish: { ...bouzouki, octave: 0, position: 0.15, cutoff: 3200, damp: [1.2, 0.5], body: [[170, 5, 1.6], [350, 5, 1.1], [1800, 2.5, 0.8]], bass: 100 },
  baglamas: { ...bouzouki, octave: 69, position: 0.13, cutoff: 4800, damp: [3.2, 0.5], body: [[420, 5, 1.5], [880, 5, 1.2], [3000, 2.5, 1.4]], bass: 280, pick: 0.2, seconds: 2.5 },
  guitar: {
    strings: [[0, 1, 0], [0.8, 0.35, 0]],
    position: 0.2, cutoff: 1900, damp: [1.3, 1.1], stiffness: 0.00003,
    body: [[105, 6, 1.6], [205, 7, 1.4], [400, 5, 0.6]], bass: 75,
    pick: 0.06, release: 0.3, seconds: 4,
  },
  mandolin: {
    strings: [[-2, 1, 0], [2, 0.9, 3]],
    position: 0.14, cutoff: 4500, damp: [3, 0.45], stiffness: 0.00005,
    body: [[290, 5, 1.4], [560, 5, 1.1], [2600, 2.5, 0.9]], bass: 200,
    pick: 0.18, release: 0.25, seconds: 2.5,
  },
  piano: {
    strings: [[-0.6, 1, 0], [0.1, 0.9, 0], [0.7, 0.8, 0]],
    position: 0.12, cutoff: 1500, damp: [0.7, 0.45], stiffness: 0.0003,
    body: [[120, 2, 0.5], [500, 1.5, 0.4]], bass: 45,
    pick: 0.03, release: 0.18, seconds: 6,
  },
};

const MAX_HZ = 10000;
const SILENT = 0.0002;

export function renderNote(model, midi, rate) {
  const out = new Float32Array(Math.ceil(model.seconds * rate));
  const { body, bass, damp, position, cutoff, stiffness } = model;
  const radiate = (f) => body.reduce((g, [f0, q, gain]) => g + gain / (1 + (q * (f / f0 - f0 / f)) ** 2), 1) * (f * f) / (f * f + bass * bass);

  model.strings.forEach(([cents, level, delayMs], si) => {
    const pitch = midi + (si === 1 && midi < model.octave ? 12 : 0) + cents / 100;
    const f0 = 440 * 2 ** ((pitch - 69) / 12);
    const begin = Math.round((delayMs * rate) / 1000);
    const top = Math.min(MAX_HZ, rate * 0.45);
    for (let n = 1; ; n++) {
      // Stretched like a stiff string, but scaled so the fundamental stays in tune.
      const f = n * f0 * Math.sqrt((1 + stiffness * n * n) / (1 + stiffness));
      if (f > top) break;
      const amp = (level * Math.sin(n * Math.PI * position) / n) * radiate(f) / (1 + (f / cutoff) ** 2);
      const loss = damp[0] * Math.sqrt(f0 / 220) + damp[1] * (f / 1000) ** 1.5;
      const audible = Math.log(Math.abs(amp) / SILENT) / loss;
      if (!(audible > 0)) continue;
      // A decaying sine from a two-term recurrence, which avoids calling Math.sin per sample.
      const w = (2 * Math.PI * f) / rate, r = Math.exp(-loss / rate);
      const a = 2 * r * Math.cos(w), b = r * r;
      let y2 = 0, y1 = amp * r * Math.sin(w);
      const end = Math.min(out.length, begin + Math.ceil(audible * rate));
      for (let i = begin + 1; i < end; i++) {
        out[i] += y1;
        const y = a * y1 - b * y2;
        y2 = y1; y1 = y;
      }
    }
  });

  // Level: even loudness across the range, without letting the attack clip.
  const span = Math.min(out.length, Math.round(rate * 0.25));
  let sum = 0, peak = 0;
  for (let i = 0; i < span; i++) { sum += out[i] * out[i]; peak = Math.max(peak, Math.abs(out[i])); }
  const gain = Math.min(0.22 / Math.sqrt(sum / span), 0.9 / peak);
  const fade = Math.round(rate * 0.08);
  for (let i = 0; i < out.length; i++) out[i] *= gain * Math.min(1, (out.length - 1 - i) / fade);

  // The click of the pick: a few milliseconds of softened noise.
  let seed = midi * 7919 + 1, soft = 0;
  const click = Math.round(rate * 0.012);
  for (let i = 0; i < click; i++) {
    seed = (seed * 16807) % 2147483647;
    soft += 0.45 * ((seed / 1073741824 - 1) - soft);
    out[i] += model.pick * soft * (1 - i / click) ** 3;
  }
  return out;
}
