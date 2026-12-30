// Standard MIDI File reader. Turns a .mid file into a flat, time-sorted list of notes in
// milliseconds, grouped into parts (one per track and channel). Percussion is left out.

const DRUM_CHANNEL = 9;
const MIN_NOTE_MS = 30;

function decodeText(bytes) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { return new TextDecoder('windows-1252').decode(bytes); }
}

function readTrack(bytes, view, start, end) {
  let p = start, tick = 0, running = 0, name = '';
  const notes = [], tempos = [];
  const open = new Map(); // channel * 128 + pitch -> note still sounding

  const varLen = () => {
    let v = 0, b;
    do { b = bytes[p++]; v = v * 128 + (b & 0x7f); } while (b & 0x80 && p < end);
    return v;
  };
  const close = (key) => {
    const n = open.get(key);
    if (n) { n.end = tick; open.delete(key); }
  };

  while (p < end) {
    tick += varLen();
    if (p >= end) break;
    let status = bytes[p];
    if (status & 0x80) p++;
    else status = running;

    if (status === 0xff) {
      const type = bytes[p++];
      const len = varLen();
      if (type === 0x2f) break;
      if (type === 0x51 && len === 3) tempos.push({ tick, usPerBeat: (view.getUint16(p) << 8) | bytes[p + 2] });
      if (type === 0x03 && !name) name = decodeText(bytes.subarray(p, Math.min(p + len, end))).replace(/\0/g, '').trim();
      p += len;
    } else if (status === 0xf0 || status === 0xf7) {
      p += varLen();
    } else if (status >= 0x80 && status < 0xf0) {
      running = status;
      const cmd = status & 0xf0, channel = status & 0x0f;
      const d1 = bytes[p++];
      const d2 = cmd === 0xc0 || cmd === 0xd0 ? 0 : bytes[p++];
      const key = channel * 128 + d1;
      if (cmd === 0x90 && d2 > 0) {
        close(key);
        const n = { m: d1, vel: d2, channel, start: tick, end: tick };
        notes.push(n);
        open.set(key, n);
      } else if (cmd === 0x80 || cmd === 0x90) close(key);
    } else throw new Error('Unexpected data in MIDI track');
  }
  [...open.keys()].forEach(close);
  return { name, notes, tempos };
}

// Returns a function from ticks to milliseconds that follows every tempo change.
function tickClock(division, tempos) {
  if (division & 0x8000) { // SMPTE: a fixed number of ticks per second
    const fps = 256 - (division >> 8);
    const msPerTick = 1000 / ((fps === 29 ? 29.97 : fps) * (division & 0xff));
    return (tick) => tick * msPerTick;
  }
  const segments = [{ tick: 0, ms: 0, msPerTick: 500 / division }]; // 120 bpm until told otherwise
  [...tempos].sort((a, b) => a.tick - b.tick).forEach(({ tick, usPerBeat }) => {
    const last = segments[segments.length - 1];
    segments.push({ tick, ms: last.ms + (tick - last.tick) * last.msPerTick, msPerTick: usPerBeat / 1000 / division });
  });
  return (tick) => {
    let lo = 0, hi = segments.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (segments[mid].tick <= tick) lo = mid; else hi = mid - 1;
    }
    return segments[lo].ms + (tick - segments[lo].tick) * segments[lo].msPerTick;
  };
}

// The likeliest melody: a part named like one, or else the highest part with a fair share of the notes.
function guessMelody(parts) {
  const named = parts.find((p) => /melod|vocal|voice|lead|right|μελωδ|φων[ήη]/i.test(p.name));
  if (named) return named.id;
  const most = Math.max(...parts.map((p) => p.count));
  return parts.filter((p) => p.count >= most * 0.2).reduce((a, b) => (b.meanPitch > a.meanPitch ? b : a)).id;
}

export function parseMidi(buffer) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const tag = (p) => String.fromCharCode(...bytes.subarray(p, p + 4));
  if (bytes.length < 14 || tag(0) !== 'MThd') throw new Error('Not a MIDI file');
  const division = view.getUint16(12);
  if (!(division & 0x7fff)) throw new Error('Bad MIDI time division');

  const tracks = [];
  let p = 8 + view.getUint32(4);
  while (p + 8 <= bytes.length) {
    const start = p + 8;
    const end = Math.min(start + view.getUint32(p + 4), bytes.length);
    if (tag(p) === 'MTrk') tracks.push(readTrack(bytes, view, start, end));
    p = end;
  }

  const toMs = tickClock(division, tracks.flatMap((t) => t.tempos));
  const parts = [], notes = [];
  tracks.forEach((track, ti) => {
    const channels = [...new Set(track.notes.map((n) => n.channel))].filter((c) => c !== DRUM_CHANNEL).sort((a, b) => a - b);
    channels.forEach((channel) => {
      const id = `${ti}:${channel}`;
      const own = track.notes.filter((n) => n.channel === channel);
      parts.push({ id, name: track.name, count: own.length, meanPitch: own.reduce((s, n) => s + n.m, 0) / own.length });
      own.forEach((n) => {
        const on = toMs(n.start);
        notes.push({ m: n.m, vel: n.vel, part: id, on, off: Math.max(toMs(n.end), on + MIN_NOTE_MS) });
      });
    });
  });
  if (!notes.length) throw new Error('No notes in this MIDI file');
  notes.sort((a, b) => a.on - b.on || a.m - b.m);
  return { notes, parts, melody: guessMelody(parts) };
}
