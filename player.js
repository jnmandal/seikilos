// Song practice engine. It keeps the song position, sounds the notes the player isn't
// responsible for, and checks what the player presses. It knows nothing about the UI.
//
// Two modes:
//   'wait'  the song stops at each note or chord of the practised part until it is played.
//   'time'  the song runs at a steady tempo and presses are matched against it.
import T from './theory.js';
import Synth from './audio.js';

const CHORD_MS = 40;      // notes starting this close together count as one chord
const HIT_MS = 220;       // how early or late a press can be in 'time' mode
const LEAD_IN_MS = 2000;  // empty run-up before the first note
const RING_OUT_MS = 600;  // how long the backing rings on while the song is waiting

const voice = (m) => `song:${m}`;
const firstFrom = (list, ms) => { const i = list.findIndex((x) => x.on >= ms); return i < 0 ? list.length : i; };

export function createPlayer({ onChange = () => {}, onFrame = () => {}, onHit = () => {} } = {}) {
  const s = {
    song: null, part: 'all', mode: 'wait', speed: 1, hearPart: true,
    running: false, finished: false,
    pos: 0, start: 0, end: 0,
    partNotes: [], steps: [], step: 0,
    hits: 0, misses: 0, last: null, targets: [],
  };
  const sounding = new Map(); // pitch -> note sounded by the player
  let cursor = 0;   // next song note to sound
  let judged = 0;   // next part note to be marked as missed in 'time' mode
  let waited = 0;
  let raf = 0, lastFrame = 0;

  const mine = (n) => s.part === 'all' || n.part === s.part;

  function silence() {
    sounding.forEach((_, m) => Synth.stop(voice(m)));
    sounding.clear();
  }
  function sound(n) {
    if (mine(n) && (s.mode === 'wait' || !s.hearPart)) return;
    Synth.noteOn(n.m, n.vel * 0.7, voice(n.m));
    sounding.set(n.m, n);
  }

  // Move to a later position. When skipping, only sound what would still be ringing there.
  function advance(to, skip = false) {
    sounding.forEach((n, m) => { if (n.off <= to) { Synth.stop(voice(m)); sounding.delete(m); } });
    const { notes } = s.song;
    while (cursor < notes.length && notes[cursor].on < to) {
      const n = notes[cursor++];
      if (!skip || n.off > to + 100) sound(n);
    }
    s.pos = to;
  }

  function findTargets() {
    if (s.mode === 'time') {
      const now = s.partNotes.filter((n) => n.on <= s.pos && n.off > s.pos);
      if (now.length) return [...new Set(now.map((n) => n.m))];
      const next = s.steps[firstFrom(s.steps, s.pos)];
      return next ? [...new Set(next.notes.map((n) => n.m))] : [];
    }
    const step = s.steps[s.step];
    return step ? [...new Set(step.notes.filter((n) => !n.result).map((n) => n.m))] : [];
  }
  function refresh(force) {
    const targets = findTargets();
    const changed = targets.join() !== s.targets.join();
    if (changed) s.targets = targets;
    if (changed || force) onChange();
  }

  function seek(ms) {
    if (!s.song) return;
    silence();
    s.pos = Math.min(Math.max(ms, s.start), s.end);
    s.partNotes.forEach((n) => { n.result = null; });
    cursor = firstFrom(s.song.notes, s.pos);
    judged = firstFrom(s.partNotes, s.pos);
    s.step = firstFrom(s.steps, s.pos);
    s.hits = 0; s.misses = 0; s.last = null; s.finished = false;
    waited = 0;
    refresh(true);
    onFrame();
  }

  function buildPart() {
    s.song.notes.forEach((n) => { n.result = null; });
    s.partNotes = s.song.notes.filter(mine);
    s.steps = [];
    s.partNotes.forEach((n) => {
      const step = s.steps[s.steps.length - 1];
      if (step && n.on - step.on <= CHORD_MS) step.notes.push(n);
      else s.steps.push({ on: n.on, notes: [n] });
    });
  }

  function load(song) {
    pause();
    s.song = song;
    s.part = song.melody;
    s.start = song.notes[0].on - LEAD_IN_MS;
    s.end = song.notes.reduce((max, n) => Math.max(max, n.off), 0) + 300;
    buildPart();
    seek(s.start);
  }
  function unload() {
    pause();
    Object.assign(s, { song: null, partNotes: [], steps: [], targets: [], finished: false });
    onChange();
  }

  // One step of the clock; dt is real milliseconds.
  function tick(dt) {
    if (!s.running) return;
    let to = s.pos + dt * s.speed;
    let changed = false;
    const step = s.mode === 'wait' ? s.steps[s.step] : null;
    if (step && to >= step.on) {
      to = step.on;
      waited += dt;
      if (waited > RING_OUT_MS) silence();
    }
    advance(to);
    if (s.mode === 'time') {
      while (judged < s.partNotes.length && s.partNotes[judged].on < s.pos - HIT_MS * s.speed) {
        const n = s.partNotes[judged++];
        if (!n.result) n.result = 'missed';
      }
    }
    if (s.pos >= s.end) { s.running = false; s.finished = true; silence(); changed = true; }
    refresh(changed);
  }

  // The player pressed a key.
  function press(m, anyOctave = false) {
    if (!s.running) return;
    const same = (n) => (anyOctave ? T.pc(n.m) === T.pc(m) : n.m === m);
    let matched = [];
    if (s.mode === 'wait') {
      const step = s.steps[s.step];
      if (!step) return;
      matched = step.notes.filter((n) => same(n) && !n.result);
      if (!matched.length && step.notes.some(same)) return; // already played in this chord
    } else {
      const near = s.partNotes.filter((n) => same(n) && n.result !== 'hit' && Math.abs(n.on - s.pos) <= HIT_MS * s.speed);
      if (near.length) {
        const best = near.reduce((a, b) => (Math.abs(b.on - s.pos) < Math.abs(a.on - s.pos) ? b : a));
        matched = near.filter((n) => Math.abs(n.on - best.on) <= CHORD_MS);
      }
    }
    if (matched.length) {
      matched.forEach((n) => { n.result = 'hit'; });
      s.hits += matched.length;
      s.last = 'hit';
      onHit(matched); // before the song moves on, so the notes are still where they were hit
      if (s.mode === 'wait' && s.steps[s.step].notes.every((n) => n.result)) {
        if (s.pos < s.steps[s.step].on) advance(s.steps[s.step].on, true); // played ahead: catch up
        s.step += 1;
        waited = 0;
      }
    } else { s.misses += 1; s.last = 'miss'; }
    refresh(true);
  }

  function frame(now) {
    // A hidden tab stops the frames; cap the gap so the song resumes where it was.
    tick(Math.min(now - lastFrame, 100));
    lastFrame = now;
    onFrame();
    raf = s.running ? requestAnimationFrame(frame) : 0;
  }
  function play() {
    if (!s.song || s.running) return;
    if (s.pos >= s.end) seek(s.start);
    Synth.ensure();
    s.running = true;
    lastFrame = performance.now();
    raf = requestAnimationFrame(frame);
    onChange();
  }
  function pause() {
    if (!s.running) return;
    s.running = false;
    cancelAnimationFrame(raf);
    silence();
    onChange();
  }

  return {
    state: s, load, unload, play, pause, seek, tick, press,
    setPart(id) { s.part = id; buildPart(); seek(s.finished ? s.start : s.pos); },
    setMode(mode) { s.mode = mode; seek(s.finished ? s.start : s.pos); },
    setSpeed(v) { s.speed = v; onChange(); },
    setHearPart(on) { s.hearPart = on; if (!on) silence(); onChange(); },
  };
}
