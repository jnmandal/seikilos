// Tablature: works out which course and fret to play each note on.
//
// MIDI only gives pitches, so this picks positions that keep the hand from jumping around, with a
// slight preference for low frets. It knows nothing about the UI.

const REACH = 3;         // a hand at fret p covers p to p + REACH without moving
const MAX_SPAN = 4;      // widest stretch allowed in a chord
const SHIFT = 0.7, SHIFT_FRET = 0.4; // cost of moving the hand, and of each fret it travels
const LOW_FRETS = 0.25;  // cost of each fret up the neck
const CROSSING = 0.5;    // cost of moving over by one course
const SKIP_COST = 1000;  // leaving a note out is the last resort
const BEAM = 80, KEPT = 24; // limits on how many chord shapes are considered
const OCTAVES = [0, 1, -1, 2, -2, 3, -3];

// Shapes for a set of pitches: [{ at: [{ course, fret } | null, ...], lo, hi, cost }], cheapest first.
// On octave courses the pitch is that of the first (lower) string.
function shapesFor(pitches, courses, frets) {
  let shapes = [{ at: [], used: 0, lo: Infinity, hi: -Infinity, base: 0, cost: 0 }];
  for (const m of pitches) {
    const next = [];
    for (const s of shapes) {
      courses.forEach((course, i) => {
        const fret = m - course[0];
        if (fret < 0 || fret > frets || s.used & (1 << i)) return;
        const lo = fret ? Math.min(s.lo, fret) : s.lo, hi = fret ? Math.max(s.hi, fret) : s.hi;
        const span = Math.max(0, hi - lo);
        if (span > MAX_SPAN) return;
        const base = s.base + fret * LOW_FRETS;
        next.push({ at: [...s.at, { course: i, fret }], used: s.used | (1 << i), lo, hi, base, cost: base + span * 0.5 });
      });
      next.push({ ...s, at: [...s.at, null], base: s.base + SKIP_COST, cost: s.cost + SKIP_COST });
    }
    shapes = next.sort((a, b) => a.cost - b.cost).slice(0, BEAM);
  }
  return shapes.slice(0, KEPT);
}

// Where the hand ends up (its lowest fret) after moving as little as possible to reach a shape.
function moveHand(hand, { lo, hi }) {
  if (hi < 0) return hand; // open strings only
  if (hand == null || lo < hand) return lo;
  return hi > hand + REACH ? Math.min(lo, hi - REACH) : hand;
}

const shiftCost = (from, to) => (from == null || to == null || from === to ? 0 : SHIFT + SHIFT_FRET * Math.abs(to - from));

const centre = (shape) => {
  const played = shape.at.filter(Boolean);
  return played.length ? played.reduce((sum, p) => sum + p.course, 0) / played.length : null;
};

// steps: [{ notes: [{ m, on, off }] }], each step a note or chord.
// Returns { at: Map(note -> { course, fret, off }), octaves, missing }. The whole part is moved by
// `octaves` when more of it fits that way; `missing` counts the notes that still have no position.
export function arrange(steps, courses, frets) {
  const notes = steps.flatMap((s) => s.notes);
  const fits = (m) => courses.some((c) => m >= c[0] && m <= c[0] + frets);
  let octaves = 0, most = -1;
  for (const o of OCTAVES) {
    const count = notes.filter((n) => fits(n.m + o * 12)).length;
    if (count > most) { most = count; octaves = o; }
  }

  // Cheapest path through the shapes of every step.
  const known = new Map();
  const columns = [];
  let before = [{ cost: 0, hand: null, centre: null, from: null }];
  for (const step of steps) {
    const pitches = [...new Set(step.notes.map((n) => n.m + octaves * 12))].sort((a, b) => b - a);
    const key = pitches.join();
    if (!known.has(key)) known.set(key, shapesFor(pitches, courses, frets));
    const column = known.get(key).map((shape) => {
      const mid = centre(shape);
      let best = null;
      before.forEach((b) => {
        const hand = moveHand(b.hand, shape);
        const cost = b.cost + shape.cost + shiftCost(b.hand, hand)
          + (mid == null || b.centre == null ? 0 : Math.abs(mid - b.centre) * CROSSING);
        if (!best || cost < best.cost) best = { cost, hand, centre: mid ?? b.centre, from: b, shape, pitches };
      });
      return best;
    });
    columns.push(column);
    before = column;
  }

  const at = new Map();
  let node = before.reduce((a, b) => (b.cost < a.cost ? b : a));
  const nextOn = []; // per course: when it is next played, which cuts off whatever rings there
  for (let i = steps.length - 1; i >= 0; i--, node = node.from) {
    const placed = steps[i].notes.map((n) => [n, node.shape.at[node.pitches.indexOf(n.m + octaves * 12)]]).filter(([, p]) => p);
    placed.forEach(([n, p]) => at.set(n, { ...p, off: Math.min(n.off, nextOn[p.course] ?? Infinity) }));
    placed.forEach(([n, p]) => { nextOn[p.course] = n.on; });
  }
  return { at, octaves, missing: notes.length - at.size };
}
