// Instruments built from recorded strings in public/samples (see CREDITS.md there).
//
// RECORDINGS maps each recorded MIDI pitch to how many cents sharp the recording is.
export const RECORDINGS = {
  steel: { 40: -4, 45: 2, 50: -2, 55: 6, 59: -2, 64: 2, 69: 2, 71: 4, 76: 6 },
  nylon: { 38: -6, 41: 4, 45: 2, 48: 0, 52: 4, 55: 6, 58: 10, 61: 16, 64: 0, 67: 4, 70: 0, 73: 10, 76: 4, 79: -2, 82: 4 },
  piano: { 33: -30, 36: -28, 39: -10, 42: -14, 45: -8, 48: -4, 51: -6, 54: -6, 57: -2, 60: -2, 63: -4, 66: -2, 69: 0, 72: -2, 75: 4, 78: 2, 81: 2, 84: -2, 87: 0, 90: -8, 93: 2 },
};

// strings: the strings sounded together, as [detune in cents, level, delay in ms]
// octave:  below this pitch the course is an octave pair, so the second string sounds an octave up
// size:    use a string recorded this many semitones lower, sped up; higher sounds like a smaller body
// eq:      filters as [type, Hz, gain in dB, sharpness]
// release: seconds to fade once the key is let go
const bouzouki = {
  set: 'steel', strings: [[-3, 0.75, 0], [3, 0.65, 7]], octave: 57, size: 4,
  eq: [['highpass', 150, 0, 0.7], ['peaking', 2600, 5, 0.9]], release: 0.35,
};
export const SAMPLED = {
  bouzouki,
  irish: { ...bouzouki, octave: 0, size: 1, eq: [['highpass', 90, 0, 0.7], ['peaking', 2200, 3, 0.9]] },
  baglamas: { ...bouzouki, octave: 69, size: 10, eq: [['highpass', 300, 0, 0.7], ['peaking', 3400, 5, 0.9]], release: 0.25 },
  mandolin: { ...bouzouki, octave: 0, size: 7, eq: [['highpass', 180, 0, 0.7], ['peaking', 3000, 3, 0.9]], release: 0.25 },
  guitar: { set: 'nylon', strings: [[0, 1, 0]], octave: 0, size: 0, eq: [], release: 0.3 },
  piano: { set: 'piano', strings: [[0, 1, 0]], octave: 0, size: 0, eq: [], release: 0.2 },
};

const PEAK = 0.03; // a recording starts once it reaches this level

// Loads a set and returns [{ pitch, buffer, start }]; pitch is the recording's true pitch in semitones.
// start skips the padding that MP3 adds, which some browsers leave in.
export function loadRecordings(set) {
  const decoder = new OfflineAudioContext(1, 1, 44100); // decodes without waiting for a click
  return Promise.all(Object.entries(RECORDINGS[set]).map(async ([midi, cents]) => {
    const res = await fetch(`samples/${set}/${midi}.mp3`);
    if (!res.ok) throw new Error(`${res.status} for ${res.url}`);
    const buffer = await decoder.decodeAudioData(await res.arrayBuffer());
    const first = buffer.getChannelData(0).findIndex((v) => Math.abs(v) > PEAK);
    return { pitch: Number(midi) + cents / 100, buffer, start: Math.max(0, first / buffer.sampleRate - 0.002) };
  }));
}

// Which recordings to play, and how fast, for one key press.
export function layersFor(instrument, recordings, midi) {
  return instrument.strings.map(([cents, level, delayMs], i) => {
    const pitch = midi + (i === 1 && midi < instrument.octave ? 12 : 0);
    const byDistance = [...recordings].sort((a, b) => Math.abs(a.pitch - pitch + instrument.size) - Math.abs(b.pitch - pitch + instrument.size));
    // The second string of a unison pair uses the next closest recording: two copies of the
    // same one sound like an echo rather than two strings.
    const rec = byDistance[i === 1 && pitch === midi ? 1 : 0];
    return { ...rec, level, delay: delayMs / 1000, rate: 2 ** ((pitch + cents / 100 - rec.pitch) / 12) };
  });
}
