// The song library. To add a song, put its .mid file in public/songs, its cover art in
// public/songs/covers, and list it here.
//
// Tempo and difficulty are derived from the MIDI notes, not guessed:
//   - tempo: the file's own tempo meta event, or the median inter-onset interval
//     if the file has none (in BPM).
//   - difficulty: 1–5 stars from a weighted score over the melody part — the part
//     you actually practise — over note density (notes per minute), pitch span in
//     semitones, the share of wide leaps, and the share of awkward moves (minor and
//     augmented seconds): 0.3*density + 0.25*span + 0.2*leaps + 0.25*awkward,
//     mapped to 1–5.
export const SONGS = [
  {
    file: 'deck-the-halls',
    title: { el: 'Deck the Halls', en: 'Deck the Halls' },
    artist: { el: 'Παραδοσιακό', en: 'Traditional' },
    difficulty: 3,
    key: { el: 'Φα μείζονα', en: 'F major' },
    tempo: 150,
    cover: 'covers/deck-the-halls.svg',
    blurb: {
      el: 'Το τραγούδι που στολίζει το σπίτι με κλαδιά και στολές.',
      en: 'The song that decks the house with bows of green.',
    },
  },
  {
    file: 'jingle-bells',
    title: { el: 'Jingle Bells', en: 'Jingle Bells' },
    artist: { el: 'Παραδοσιακό', en: 'Traditional' },
    difficulty: 3,
    key: { el: 'Σολ μείζονα', en: 'G major' },
    tempo: 190,
    cover: 'covers/jingle-bells.svg',
    blurb: {
      el: 'Το πιο γνωστό χριστουγεννιάτικο τραγούδι στον κόσμο.',
      en: 'The best-known Christmas song in the world.',
    },
  },
  {
    file: 'o-christmas-tree',
    title: { el: 'O Christmas Tree', en: 'O Christmas Tree' },
    artist: { el: 'Παραδοσιακό', en: 'Traditional' },
    difficulty: 3,
    key: { el: 'Φα μείζονα', en: 'F major' },
    tempo: 104,
    cover: 'covers/o-christmas-tree.svg',
    blurb: {
      el: 'Η αγγλική εκδοχή του γερμανικού "O Tannenbaum".',
      en: 'The English version of the German "O Tannenbaum".',
    },
  },
  {
    file: 'silent-night',
    title: { el: 'Silent Night', en: 'Silent Night' },
    artist: { el: 'Παραδοσιακό', en: 'Traditional' },
    difficulty: 3,
    key: { el: 'Ντο μείζονα', en: 'C major' },
    tempo: 88,
    cover: 'covers/silent-night.svg',
    blurb: {
      el: 'Ο πιο διάσημος χριστουγεννιάτικος ύμνος του κόσμου.',
      en: "The world's best-known Christmas hymn.",
    },
  },
  {
    file: 'wheels-on-the-bus',
    title: { el: 'Wheels on the Bus', en: 'Wheels on the Bus' },
    artist: { el: 'Παραδοσιακό', en: 'Traditional' },
    difficulty: 3,
    key: { el: 'Φα μείζονα', en: 'F major' },
    tempo: 120,
    cover: 'covers/wheels-on-the-bus.svg',
    blurb: {
      el: 'Το αγαπημένο παιδικό τραγούδι του λεωφορείου.',
      en: 'The favourite bus song for little ones.',
    },
  },
];

export async function fetchSong(file) {
  const res = await fetch(`songs/${file}.mid`);
  if (!res.ok) throw new Error(`${res.status} for ${res.url}`);
  return res.arrayBuffer();
}