// Interface text in Greek (el, the default) and English (en).
// The language comes from the ?lang= URL parameter.

export const LANGS = ['el', 'en'];

export function langFromUrl() {
  const p = new URLSearchParams(window.location.search).get('lang');
  return p === 'en' ? 'en' : 'el';
}

export function setLangInUrl(lang) {
  const url = new URL(window.location.href);
  url.searchParams.set('lang', lang);
  window.history.replaceState(null, '', url);
}

const plural = (n, one, many) => (n === 1 ? one : many);

export const STRINGS = {
  el: {
    language: 'Γλώσσα',
    evening: 'Βραδινό θέμα',
    daylight: 'Πρωινό θέμα',

    input: 'Είσοδος',
    status: {
      idle: 'Δεν έχει συνδεθεί',
      connected: (n) => `${n} ${plural(n, 'είσοδος συνδεδεμένη', 'είσοδοι συνδεδεμένες')}`,
      nodevice: 'Δεν βρέθηκαν συσκευές',
      denied: 'Η πρόσβαση απορρίφθηκε',
      unsupported: 'Το Web MIDI δεν υποστηρίζεται',
    },
    midiInput: 'Είσοδος MIDI',
    allInputs: 'Όλες οι είσοδοι',
    connect: 'Σύνδεση MIDI',
    refresh: 'Ανανέωση',
    unsupported: 'Αυτός ο browser δεν υποστηρίζει Web MIDI. Χρησιμοποιήστε Chrome, Edge ή Firefox. Τα πλήκτρα στην οθόνη και το πληκτρολόγιο του υπολογιστή λειτουργούν κανονικά.',
    denied: 'Η άδεια για MIDI απορρίφθηκε: ',
    keyLabels: 'Ονόματα πλήκτρων',
    sound: 'Ήχος',
    soundTip: 'Οι ηχογραφημένοι ήχοι είναι αληθινές χορδές· το μπουζούκι, ο μπαγλαμάς και το μαντολίνο φτιάχνονται από ζεύγη μεταλλικών χορδών κιθάρας. Οι συνθετικοί υπολογίζονται στον browser.',
    recorded: 'Ηχογραφημένοι',
    synthesized: 'Συνθετικοί',
    help: 'Βοήθεια',
    sounds: {
      auto: 'Όπως η ταστιέρα', bouzouki: 'Μπουζούκι', irish: 'Ιρλανδικό μπουζούκι', baglamas: 'Μπαγλαμάς',
      guitar: 'Κιθάρα', mandolin: 'Μαντολίνο', piano: 'Πιάνο', synth: 'Απλό συνθεσάιζερ',
    },

    scale: 'Κλίμακα',
    family: 'Οικογένεια κλιμάκων',
    root: 'Τονική',
    dromos: 'Δρόμος',
    practice: 'Εξάσκηση',
    practiceTip: 'Παίξτε την κλίμακα μια οκτάβα πάνω και πάλι κάτω. Η επόμενη νότα έχει λαδί κύκλο.',
    play: 'Παίξτε',
    hit: 'μπράβο',
    miss: 'όχι αυτή',
    restart: 'Από την αρχή',
    listen: 'Ακούστε την κλίμακα',
    stopScale: 'Διακοπή',
    keysTip: 'Χωρίς πληκτρολόγιο MIDI: πατήστε τα πλήκτρα ή γράψτε A W S E D F T G Y H U J K. Τα Z και X αλλάζουν οκτάβα.',
    dromoiTip: 'Οι δρόμοι εμφανίζονται στο συγκερασμένο σύστημα, όπως παίζονται σε όργανα με τάστα.',

    song: 'Τραγούδι',
    openSong: 'Άνοιγμα αρχείου MIDI',
    songIntro: 'Ανοίξτε ή σύρετε εδώ ένα αρχείο .mid για να το μάθετε νότα νότα.',
    songError: 'Αυτό το αρχείο δεν διαβάζεται ως MIDI.',
    closeSong: 'Κλείσιμο τραγουδιού',
    part: 'Το μέρος μου',
    allParts: 'Όλα τα μέρη',
    partName: (n) => `Μέρος ${n}`,
    noteCount: (n) => `${n} ${plural(n, 'νότα', 'νότες')}`,
    songMode: 'Τρόπος εξάσκησης',
    waitMode: 'Με περιμένει',
    timeMode: 'Στον ρυθμό',
    speed: 'Ταχύτητα',
    hearPart: 'Να ακούγεται το μέρος μου',
    heroTip: 'Οι νότες που πετυχαίνετε τρέμουν και εκτοξεύονται.',
    playSong: 'Έναρξη',
    pauseSong: 'Παύση',
    position: 'Θέση στο τραγούδι',

    keyboard: 'Πληκτρολόγιο',
    pianoAria: 'Πλήκτρα πιάνου',
    notInScale: 'εκτός κλίμακας',
    octaveDown: 'Μια οκτάβα κάτω',
    octaveUp: 'Μια οκτάβα πάνω',

    fretboard: 'Ταστιέρα',
    instrument: 'Όργανο',
    tuning: 'Κούρδισμα',
    showScale: 'Κλίμακα',
    anyOctave: 'Κάθε οκτάβα',
    anyOctaveTip: 'Δείχνει όλες τις θέσεις μιας νότας, σε κάθε οκτάβα.',
    pitchTip: 'Οι νότες εμφανίζονται στο πραγματικό τους τονικό ύψος: το Ντο4 του πληκτρολογίου πέφτει εκεί που ηχεί το Ντο4 στο όργανο.',
    legendPlayed: 'Παίζει τώρα',
    legendRoot: 'Τονική',
    legendScale: 'Στην κλίμακα',
    legendNext: 'Επόμενη νότα',
  },

  en: {
    language: 'Language',
    evening: 'Evening theme',
    daylight: 'Daylight theme',

    input: 'Input',
    status: {
      idle: 'Not connected',
      connected: (n) => `${n} ${plural(n, 'input', 'inputs')} connected`,
      nodevice: 'No devices found',
      denied: 'Access blocked',
      unsupported: 'Web MIDI unavailable',
    },
    midiInput: 'MIDI input',
    allInputs: 'All inputs',
    connect: 'Connect MIDI',
    refresh: 'Refresh',
    unsupported: 'This browser has no Web MIDI. Use Chrome, Edge or Firefox. The on-screen keys and computer keyboard still work.',
    denied: 'MIDI permission was refused: ',
    keyLabels: 'Key names',
    sound: 'Sound',
    soundTip: 'Recorded sounds use real strings; bouzouki, baglamas and mandolin are built from pairs of steel guitar strings. Synthesized sounds are computed in the browser.',
    recorded: 'Recorded',
    synthesized: 'Synthesized',
    help: 'Help',
    sounds: {
      auto: 'Same as fretboard', bouzouki: 'Bouzouki', irish: 'Irish bouzouki', baglamas: 'Baglamas',
      guitar: 'Guitar', mandolin: 'Mandolin', piano: 'Piano', synth: 'Simple synth',
    },

    scale: 'Scale',
    family: 'Scale family',
    root: 'Root',
    dromos: 'Dromos',
    practice: 'Practice',
    practiceTip: 'Play the scale up one octave and back down. The next note is ringed in olive.',
    play: 'Play',
    hit: 'nice',
    miss: 'not that one',
    restart: 'Start over',
    listen: 'Listen to the scale',
    stopScale: 'Stop',
    keysTip: 'No MIDI keyboard? Click the keys, or type A W S E D F T G Y H U J K. Z and X shift the octave.',
    dromoiTip: "Dromoi are shown in equal temperament, as they're played on fretted instruments.",

    song: 'Song',
    openSong: 'Open MIDI file',
    songIntro: 'Open a .mid file, or drop one here, to learn it note by note.',
    songError: 'This file could not be read as MIDI.',
    closeSong: 'Close song',
    part: 'My part',
    allParts: 'All parts',
    partName: (n) => `Part ${n}`,
    noteCount: (n) => `${n} ${plural(n, 'note', 'notes')}`,
    songMode: 'Practice mode',
    waitMode: 'Wait for me',
    timeMode: 'In time',
    speed: 'Speed',
    hearPart: 'Hear my part',
    heroTip: 'Notes you hit shake and fly away.',
    playSong: 'Start',
    pauseSong: 'Pause',
    position: 'Position in song',

    keyboard: 'Keyboard',
    pianoAria: 'Piano keyboard',
    notInScale: 'not in scale',
    octaveDown: 'Octave down',
    octaveUp: 'Octave up',

    fretboard: 'Fretboard',
    instrument: 'Instrument',
    tuning: 'Tuning',
    showScale: 'Scale',
    anyOctave: 'Any octave',
    anyOctaveTip: 'Show every position of a note, in any octave.',
    pitchTip: 'Notes are shown at sounding pitch: a keyboard C4 lands where C4 sounds on the instrument.',
    legendPlayed: 'Playing now',
    legendRoot: 'Root',
    legendScale: 'In scale',
    legendNext: 'Next note',
  },
};
