// Music theory helpers: note names, scales, instrument tunings.
// Labels are given in Greek (el) and English (en).
const Theory = (function () {
  const SHARPS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const FLATS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
  // Roots that read more naturally with flats.
  const FLAT_ROOTS = new Set([1, 3, 5, 8, 10]); // D♭ E♭ F A♭ B♭

  // Greek uses fixed-do solfège for note names.
  const SOLFEGE = { C: 'Ντο', D: 'Ρε', E: 'Μι', F: 'Φα', G: 'Σολ', A: 'Λα', B: 'Σι' };
  const localize = (name, lang) => (lang === 'el' ? SOLFEGE[name[0]] + name.slice(1) : name);

  const roots = (lang) => SHARPS.map((s, i) => ({
    value: String(i),
    label: s === FLATS[i] ? localize(s, lang) : `${localize(s, lang)} / ${localize(FLATS[i], lang)}`,
  }));

  // Scales are written as degree labels; the label sets both the pitch and the letter used to spell it.
  const DEG = { '1': 0, '♭2': 1, '2': 2, '♯2': 3, '♭3': 3, '3': 4, '♭4': 4, '4': 5, '♯4': 6, '♭5': 6, '5': 7, '♯5': 8, '♭6': 8, '6': 9, '♭7': 10, '7': 11 };
  const def = (label, family, degrees, note) => ({ label, family, degrees: degrees.split(' '), steps: degrees.split(' ').map((d) => DEG[d]), note });

  // Greek dromoi use microtones in traditional practice; these are the equal-tempered
  // forms played on fretted instruments.
  const SCALES = {
    ousak:      def({ el: 'Ουσάκ', en: 'Ousak (Ουσάκ)' }, 'greek', '1 ♭2 ♭3 4 5 ♭6 ♭7',
                    { el: 'Στην παραδοσιακή πρακτική η ♭2 παίζεται λίγο ψηλότερα.', en: 'The ♭2 is played slightly high in traditional practice.' }),
    kiourdi:    def({ el: 'Κιουρντί', en: 'Kiourdi (Κιουρντί)' }, 'greek', '1 ♭2 ♭3 4 5 ♭6 ♭7',
                    { el: 'Ίδιες νότες με το Ουσάκ στο συγκερασμένο σύστημα· οι δύο δρόμοι διαφέρουν στη φράση και την κατάληξη.', en: 'Same notes as Ousak in equal temperament; the dromoi differ in phrasing and cadence.' }),
    hijaz:      def({ el: 'Χιτζάζ', en: 'Hijaz / Hitzaz (Χιτζάζ)' }, 'greek', '1 ♭2 3 4 5 ♭6 ♭7',
                    { el: 'Στη δυτική ορολογία οι ίδιες νότες λέγονται Phrygian dominant.', en: 'The Western name for these notes is Phrygian dominant.' }),
    hijazkar:   def({ el: 'Χιτζασκιάρ', en: 'Hijazkar / Hitzaskiar (Χιτζασκιάρ)' }, 'greek', '1 ♭2 3 4 5 ♭6 7',
                    { el: 'Χιτζάζ με μεγάλη 7η· λέγεται και διπλή αρμονική.', en: 'Hijaz with a major 7th; also called double harmonic.' }),
    pireotikos: def({ el: 'Πειραιώτικος', en: 'Pireotikos (Πειραιώτικος)' }, 'greek', '1 ♭2 3 ♯4 5 ♭6 7'),
    nikriz:     def({ el: 'Νικρίζ', en: 'Nikriz (Νικρίζ)' }, 'greek', '1 2 ♭3 ♯4 5 6 ♭7'),
    niavent:    def({ el: 'Νιαβέντ', en: 'Niavent (Νιαβέντ)' }, 'greek', '1 2 ♭3 ♯4 5 ♭6 7',
                    { el: 'Γνωστός και ως ουγγρική ελάσσονα.', en: 'Also known as Hungarian minor.' }),
    sabah:      def({ el: 'Σαμπάχ', en: 'Sabah (Σαμπάχ)' }, 'greek', '1 2 ♭3 ♭4 5 ♭6 ♭7',
                    { el: 'Παραδοσιακά η 2η βρίσκεται ένα τέταρτο του τόνου χαμηλότερα, ανάμεσα στη ♭2 και τη 2.', en: 'Traditionally the 2nd sits a quarter tone low, between ♭2 and 2.' }),
    karsigar:   def({ el: 'Καρσιγάρ', en: 'Karsigar (Καρσιγάρ)' }, 'greek', '1 ♭2 ♭3 4 ♭5 6 ♭7'),
    houzam:     def({ el: 'Χουζάμ', en: 'Houzam (Χουζάμ)' }, 'greek', '1 ♭2 ♭3 ♭4 5 ♭6 7',
                    { el: 'Παραδοσιακά η τονική βρίσκεται ένα τέταρτο του τόνου χαμηλότερα.', en: 'Traditionally the root sits a quarter tone low.' }),

    major:         def({ el: 'Μείζονα (Ιωνικός)', en: 'Major (Ionian)' }, 'western', '1 2 3 4 5 6 7'),
    minor:         def({ el: 'Φυσική ελάσσονα (Αιολικός)', en: 'Natural minor (Aeolian)' }, 'western', '1 2 ♭3 4 5 ♭6 ♭7'),
    harmonicMinor: def({ el: 'Αρμονική ελάσσονα', en: 'Harmonic minor' }, 'western', '1 2 ♭3 4 5 ♭6 7'),
    melodicMinor:  def({ el: 'Μελωδική ελάσσονα (ανιούσα)', en: 'Melodic minor (ascending)' }, 'western', '1 2 ♭3 4 5 6 7'),
    majorPent:     def({ el: 'Μείζονα πεντατονική', en: 'Major pentatonic' }, 'western', '1 2 3 5 6'),
    minorPent:     def({ el: 'Ελάσσονα πεντατονική', en: 'Minor pentatonic' }, 'western', '1 ♭3 4 5 ♭7'),
    blues:         def({ el: 'Μπλουζ', en: 'Blues' }, 'western', '1 ♭3 4 ♭5 5 ♭7'),
    dorian:        def({ el: 'Δώριος', en: 'Dorian' }, 'western', '1 2 ♭3 4 5 6 ♭7'),
    phrygian:      def({ el: 'Φρύγιος', en: 'Phrygian' }, 'western', '1 ♭2 ♭3 4 5 ♭6 ♭7'),
    lydian:        def({ el: 'Λύδιος', en: 'Lydian' }, 'western', '1 2 3 ♯4 5 6 7'),
    mixolydian:    def({ el: 'Μιξολύδιος', en: 'Mixolydian' }, 'western', '1 2 3 4 5 6 ♭7'),
    locrian:       def({ el: 'Λόκριος', en: 'Locrian' }, 'western', '1 ♭2 ♭3 4 ♭5 ♭6 ♭7'),
    chromatic:     def({ el: 'Χρωματική', en: 'Chromatic' }, 'western', '1 ♭2 2 ♭3 3 4 ♯4 5 ♭6 6 ♭7 7'),
  };

  const FAMILIES = [
    { value: 'greek', label: { el: 'Δρόμοι', en: 'Greek dromoi' } },
    { value: 'western', label: { el: 'Δυτικές κλίμακες', en: 'Western' } },
  ];

  // Spell a scale with one letter per degree, e.g. D Hijaz = D E♭ F♯ G A B♭ C.
  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
  const ROOT_SPELL = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const ACC = { '-2': '𝄫', '-1': '♭', '0': '', '1': '♯', '2': '𝄪' };
  function spell(root, scaleKey) {
    const rootLetter = LETTERS.indexOf(ROOT_SPELL[root][0]);
    const map = {};
    SCALES[scaleKey].degrees.forEach((d) => {
      const n = parseInt(d.replace(/[♭♯]/g, ''), 10);
      const li = (rootLetter + n - 1) % 7;
      const p = (root + DEG[d]) % 12;
      let acc = (p - LETTER_PC[li] + 12) % 12;
      if (acc > 6) acc -= 12;
      map[p] = { name: LETTERS[li] + ACC[acc], acc };
    });
    return map;
  }

  const DEGREE_NAMES = { 0: '1', 1: '♭2', 2: '2', 3: '♭3', 4: '3', 5: '4', 6: '♭5', 7: '5', 8: '♭6', 9: '6', 10: '♭7', 11: '7' };

  // Strings listed high → low (top of the diagram is the highest-pitched string, like tab).
  // Each course lists the MIDI pitches of its strings. Order here is the order in the UI.
  const INSTRUMENTS = {
    tetrachordo: {
      label: { el: 'Τετράχορδο', en: 'Tetrachordo' },
      frets: 18,
      tunings: {
        cfad: { label: { el: 'Τετράχορδο μπουζούκι', en: 'Tetrachordo bouzouki' }, courses: [[62, 62], [57, 57], [53, 65], [48, 60]],
                note: { el: 'Τα ζεύγη Ντο και Φα είναι σε οκτάβα (Ντο3+Ντο4, Φα3+Φα4)· τα Λα και Ρε είναι σε ταυτοφωνία.',
                        en: 'The C and F courses are octave pairs (C3+C4, F3+F4); the A and D courses are unison.' } },
        gdad: { label: { el: 'Ιρλανδικό κούρδισμα', en: 'Irish tuning' }, courses: [[62, 62], [57, 57], [50, 50], [43, 43]],
                note: { el: 'Και τα τέσσερα ζεύγη είναι σε ταυτοφωνία.', en: 'All four courses are unison pairs.' } },
        gdae: { label: { el: 'Ιρλανδικό κούρδισμα', en: 'Irish tuning' }, courses: [[64, 64], [57, 57], [50, 50], [43, 43]],
                note: { el: 'Και τα τέσσερα ζεύγη είναι σε ταυτοφωνία, κουρδισμένα σε πέμπτες όπως η μαντόλα.',
                        en: 'All four courses are unison pairs, tuned in fifths like an octave mandolin.' } },
      },
    },
    guitar: {
      label: { el: 'Κιθάρα', en: 'Guitar' },
      frets: 15,
      tunings: {
        standard: { label: { el: 'Κανονικό', en: 'Standard' }, courses: [[64], [59], [55], [50], [45], [40]] },
        dropD:    { label: { el: 'Drop D', en: 'Drop D' }, courses: [[64], [59], [55], [50], [45], [38]] },
      },
    },
    mandolin: {
      label: { el: 'Μαντολίνο', en: 'Mandolin' },
      frets: 17,
      tunings: {
        gdae: { label: { el: 'Κανονικό', en: 'Standard' }, courses: [[76, 76], [69, 69], [62, 62], [55, 55]],
                note: { el: 'Τέσσερα ζεύγη σε ταυτοφωνία, κουρδισμένα σε πέμπτες, με τις ίδιες νότες με το βιολί.',
                        en: 'Four unison courses tuned in fifths, the same notes as a violin.' } },
      },
    },
    trichordo: {
      label: { el: 'Τρίχορδο / Τζουράς / Μπαγλαμάς', en: 'Trichordo / Tsouras / Baglamas' },
      frets: 18,
      tunings: {
        trichordo: { label: { el: 'Τρίχορδο ή τζουράς', en: 'Trichordo or tsouras' }, courses: [[62, 62], [57, 57], [50, 62]],
                     note: { el: 'Το χαμηλό Ρε είναι σε οκτάβα (Ρε3+Ρε4)· τα Λα και το ψηλό Ρε σε ταυτοφωνία. Ο τζουράς είναι μικρότερος αλλά κουρδίζεται το ίδιο.',
                             en: 'The low D course is an octave pair (D3+D4); the A and top D courses are unison. The tsouras is smaller but tuned the same.' } },
        baglamas:  { label: { el: 'Μπαγλαμάς', en: 'Baglamas' }, courses: [[74, 74], [69, 69], [62, 74]],
                     note: { el: 'Κουρδίζεται μια οκτάβα πάνω από το τρίχορδο, με το χαμηλό Ρε σε οκτάβα (Ρε4+Ρε5).',
                             en: 'Tuned an octave above the trichordo, with the low D course in octaves (D4+D5).' } },
      },
    },
  };

  const pc = (midi) => ((midi % 12) + 12) % 12;

  function noteName(midi, root, withOctave, lang) {
    const names = FLAT_ROOTS.has(root) ? FLATS : SHARPS;
    const n = localize(names[pc(midi)], lang);
    return withOctave ? n + (Math.floor(midi / 12) - 1) : n;
  }

  // "Tetrachordo bouzouki (C F A D)": the tuning's name plus its open courses, low to high.
  function tuningLabel(t, lang) {
    const notes = [...t.courses].reverse().map((c) => localize(SHARPS[pc(c[0])], lang)).join(' ');
    return `${t.label[lang]} (${notes})`;
  }

  function scalePcs(root, scaleKey) {
    return SCALES[scaleKey].steps.map((s) => (root + s) % 12);
  }

  // One octave up and back down, starting from the root nearest middle C (C4 = 60).
  function practiceSequence(root, scaleKey) {
    const start = 60 + root - (root > 6 ? 12 : 0);
    const up = SCALES[scaleKey].steps.map((s) => start + s).concat([start + 12]);
    return up.concat(up.slice(0, -1).reverse());
  }

  return { roots, SCALES, FAMILIES, spell, localize, INSTRUMENTS, DEGREE_NAMES, pc, noteName, tuningLabel, scalePcs, practiceSequence };
})();

export default Theory;
