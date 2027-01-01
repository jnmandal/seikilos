# Seikilos

Seikilos is a small web app for practising scales on a MIDI keyboard. It shows each note on the keyboard and on the fretboard of a tetrachordo or trichordo bouzouki, tsouras, baglamas, guitar or mandolin.

It takes its name from the Seikilos epitaph, the oldest complete musical composition that survives, carved on a marble column in the 1st or 2nd century AD.

## Run

Needs Node and Yarn.

```sh
yarn install
yarn dev --port 8765
```

Then open http://localhost:8765 in Chrome, Edge or Firefox. Safari does not support Web MIDI. Click **Connect MIDI** and allow access.

`yarn build` writes a static copy to `dist/`, and `yarn preview` serves it.

## Deploy

Every push to `main` builds the site and publishes it to GitHub Pages at https://jnmandal.github.io/seikilos/, using `.github/workflows/deploy.yml`. You can also run the workflow by hand from the Actions tab.

One-time setup: in the repository's **Settings → Pages**, set **Source** to **GitHub Actions**.

Asset paths are relative (`base: './'` in `vite.config.js`), so the build also works from any other folder or host.

## Features

- Greek by default. Add `?lang=en` to the URL for English, or use the language link next to the day/evening switch, which updates the URL. In Greek, notes use solfège names (Ντο, Ρε, Μι…).
- MIDI input from any connected device, or all of them at once. The sustain pedal works for the built-in synth.
- Greek dromoi (Ousak, Kiourdi, Hijaz, Hijazkar, Pireotikos, Nikriz, Niavent, Sabah, Karsigar, Houzam) and Western scales (major, minor, modes, pentatonics, blues), in any key, spelled with one letter per degree. Dromoi are shown in equal temperament. The page opens on Ousak on D.
- Guided practice: play one octave up and back down. The next note is ringed in olive on the keys and on the fretboard.
- Song practice: choose a song from the library, or open a `.mid` file of your own (or drop one on the page), and pick the part you want to play. Its notes fall onto the keys, and the ones to play are ringed on the keys and the fretboard. **Wait for me** holds the song at each note or chord until you play it, while the other parts accompany you. **In time** runs at a steady tempo and counts what you hit. You can set any speed of 1% or more and drag the slider to any point. Turn on **Any octave** if the song lies outside your instrument's range. Your own files stay in the browser, and drum tracks are skipped.
- Fretboards for tetrachordo bouzouki (C F A D, or Irish G D A D / G D A E), guitar (standard or drop D), mandolin (G D A E), and trichordo / tsouras / baglamas (D A D, with the baglamas an octave higher). Octave courses are drawn as string pairs. The page opens on the tetrachordo.
- Tablature: with a song open, switch the keyboard panel from **Keys** to **Tab** and the part scrolls along the strings of the chosen fretboard as fret numbers. The app picks the positions, and rings just those on the fretboard. A part that doesn't fit is moved by octaves, and any notes still out of reach are named below the strings. You still play on the keys or a MIDI keyboard.
- Meraklis mode (on by default, in the Song panel): the notes you hit shake, then fly onto a Christmas tree beside the keyboard. Each full tree sets off fireworks and comes back bigger, with presents underneath and another reindeer circling the notes.
- Instrument sounds: bouzouki, Irish bouzouki, baglamas, guitar, mandolin, piano, or a simple synth. By default the sound follows the fretboard. The guitar and piano are recordings of those instruments. The bouzoukis, baglamas and mandolin are built from recorded steel guitar strings, paired and tuned like the real courses, because no freely licensed bouzouki samples turned up. Synthesized versions of all six are in the Sound menu too.
- No MIDI keyboard? Click the keys, or type `A W S E D F T G Y H U J K`. `Z` and `X` shift the octave.

## Files

- `public/favicon.svg`: the lyre icon.
- `vite.config.js` and `.github/workflows/deploy.yml`: the build and Pages deploy.
- `index.html`: the page shell. Vite serves it and bundles `app.js`.
- `app.js`: the UI, written in [Preact](https://preactjs.com) with [htm](https://github.com/developit/htm) templates.
- `app.css`: the styling, a minimalist mid-century ouzeri look with whitewash, shutter blue, terracotta and olive, menu-card panels and a Greek key border. There's also an evening theme.
- `theory.js`: note names, scale spelling, scales, dromoi and tunings, with Greek and English labels.
- `i18n.js`: interface text in Greek and English, and the `?lang=` URL handling.
- `midifile.js`: reads Standard MIDI Files into notes and parts.
- `player.js`: the song practice engine (position, accompaniment, checking what you play).
- `songs.js` and `public/songs/`: the song library. To add a song, put its `.mid` file in the folder and list it in `songs.js`.
- `tab.js`: picks a course and fret for each note of a song.
- `samples.js` and `public/samples/`: the recorded sounds, and how each instrument is built from them. Sources and licences are in `public/samples/CREDITS.md`.
- `instruments.js`: computed versions of the instruments, offered in the Sound menu, and used while the recordings load or if they can't be loaded.
- `audio.js`: plays the notes through Web Audio.

Dependencies come from npm through `package.json`: `preact`, `htm`, and the fonts `@fontsource/gfs-didot` (headings) and `@fontsource/commissioner` (text), both with Greek. `node_modules/` and `dist/` are git-ignored.
