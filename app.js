import { h, render } from 'preact';
import { useState, useEffect, useLayoutEffect, useRef, useMemo, useId } from 'preact/hooks';
import htm from 'htm';
import T from './theory.js';
import Synth from './audio.js';
import { parseMidi } from './midifile.js';
import { createPlayer } from './player.js';
import { arrange } from './tab.js';
import { ChristmasTree } from './tree.js';
import { Reindeer } from './reindeer.js';
import { SONGS, fetchSong } from './songs.js';
import { STRINGS, langFromUrl, setLangInUrl } from './i18n.js';
import '@fontsource/gfs-didot/greek.css';
import '@fontsource/gfs-didot/latin.css';
import '@fontsource/commissioner/greek-400.css';
import '@fontsource/commissioner/latin-400.css';
import '@fontsource/commissioner/greek-500.css';
import '@fontsource/commissioner/latin-500.css';
import '@fontsource/commissioner/greek-600.css';
import '@fontsource/commissioner/latin-600.css';
import './app.css';

const html = htm.bind(h);

// ---------- Small UI pieces ----------

// A small "?" that explains the control next to it: hover with a mouse, tap or press Enter otherwise.
function Tip({ text, label }) {
  const [open, setOpen] = useState(false);
  const button = useRef(null);
  const bubble = useRef(null);
  const pointer = useRef('');
  const id = useId();

  // Place the bubble under the button, kept inside the window; above it if there's no room.
  useLayoutEffect(() => {
    if (!open) return undefined;
    const at = button.current.getBoundingClientRect();
    const el = bubble.current;
    const left = Math.min(at.left + at.width / 2 - el.offsetWidth / 2, document.documentElement.clientWidth - el.offsetWidth - 12);
    const below = at.bottom + 8;
    el.style.left = `${Math.max(12, left)}px`;
    el.style.top = `${below + el.offsetHeight > window.innerHeight - 8 ? at.top - el.offsetHeight - 8 : below}px`;
    const close = () => setOpen(false);
    const outside = (e) => { if (!button.current.contains(e.target)) close(); };
    const escape = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('pointerdown', outside);
    window.addEventListener('keydown', escape);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('pointerdown', outside);
      window.removeEventListener('keydown', escape);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open, text]);

  const mouse = (e) => e.pointerType === 'mouse';
  return html`
    <span class="tip">
      <button ref=${button} type="button" class="tip-btn" aria-label=${label} aria-expanded=${open} aria-describedby=${open ? id : undefined}
              onPointerEnter=${(e) => { if (mouse(e)) setOpen(true); }} onPointerLeave=${(e) => { if (mouse(e)) setOpen(false); }}
              onPointerDown=${(e) => { pointer.current = e.pointerType; }} onBlur=${() => setOpen(false)}
              onClick=${() => { const byMouse = pointer.current === 'mouse'; pointer.current = ''; setOpen((o) => byMouse || !o); }}>?</button>
      ${open && html`<span ref=${bubble} id=${id} role="tooltip" class="tip-bubble">${text}</span>`}
    </span>`;
}

function Select({ label, value, options, onChange, note, disabled }) {
  const id = useId();
  return html`
    <div class="field">
      <span class="field-head">
        <label class="field-label" for=${id}>${label}</label>
        ${note && html`<${Tip} text=${note} label=${`${STRINGS[langFromUrl()].help}: ${label}`} />`}
      </span>
      <span class="select-wrap">
        <select id=${id} value=${value} disabled=${disabled} onChange=${(e) => onChange(e.currentTarget.value)}>
          ${options.length
            ? options.map((o) => (o.options
              ? html`<optgroup label=${o.label}>${o.options.map((p) => html`<option value=${p.value}>${p.label}</option>`)}</optgroup>`
              : html`<option value=${o.value}>${o.label}</option>`))
            : html`<option value="">—</option>`}
        </select>
      </span>
    </div>`;
}

function Toggle({ label, hint, checked, onChange }) {
  return html`
    <span class="toggle-row"><label class="toggle">
      <input type="checkbox" checked=${checked} onChange=${(e) => onChange(e.currentTarget.checked)} />
      <span class="toggle-track" aria-hidden="true"><span class="toggle-thumb"></span></span>
      <span class="toggle-text">${label}</span>
    </label>${hint && html`<${Tip} text=${hint} label=${`${STRINGS[langFromUrl()].help}: ${label}`} />`}</span>`;
}

function Segmented({ label, options, value, onChange }) {
  return html`
    <div class="segmented" role="radiogroup" aria-label=${label}>
      ${options.map((o) => html`
        <button type="button" role="radio" aria-checked=${o.value === value}
                class=${o.value === value ? 'on' : ''} onClick=${() => onChange(o.value)}>${o.label}</button>`)}
    </div>`;
}

const SunIcon = () => html`
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
  </svg>`;
const MoonIcon = () => html`
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
    <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />
  </svg>`;
const PlayIcon = () => html`
  <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="currentColor"><path d="M7 4.5v15l12.5-7.5z" /></svg>`;
const PauseIcon = () => html`
  <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg>`;
const StopIcon = () => html`
  <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" fill="currentColor"><rect x="5" y="5" width="14" height="14" /></svg>`;
const RestartIcon = () => html`
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" />
  </svg>`;

const Meander = () => html`<div class="meander" aria-hidden="true"></div>`;

// ---------- Song picker: a game-style menu of song cards ----------

const Stars = ({ n, label }) => html`
  <span class="stars" role="img" aria-label=${label}>
    ${Array.from({ length: 5 }, (_, i) => html`<span key=${i} class=${i < n ? 'star on' : 'star'}>★</span>`)}
  </span>`;

// A grid of song cards you move through with the arrow keys and pick with Enter,
// like a song select in a game. The library is paginated, so dozens of songs stay
// a couple of rows tall. The last card opens a file of your own.
const PAGE_SIZE = 6;

const pageOf = (sel) => {
  const pos = sel === 'own' ? SONGS.length : SONGS.findIndex((s) => s.file === sel);
  return pos < 0 ? 0 : Math.floor(pos / PAGE_SIZE);
};

function SongPicker({ lang, selected, t, onPick, onPickOwn }) {
  const [page, setPage] = useState(() => pageOf(selected));
  const [focus, setFocus] = useState(0);
  const cards = useRef([]);
  const refocus = useRef(false); // set when a page change should move focus onto its first card
  const pages = Math.max(1, Math.ceil((SONGS.length + 1) / PAGE_SIZE));
  const start = page * PAGE_SIZE;
  const shown = SONGS.slice(start, start + PAGE_SIZE);
  const ownHere = SONGS.length >= start && SONGS.length < start + PAGE_SIZE;
  const count = shown.length + (ownHere ? 1 : 0);

  // Follow the selection when it changes from outside the picker.
  useEffect(() => { setPage(pageOf(selected)); }, [selected]);
  useLayoutEffect(() => {
    if (refocus.current) { refocus.current = false; cards.current[0]?.focus(); }
  }, [page]);

  const goto = (p) => {
    const next = Math.max(0, Math.min(pages - 1, p));
    if (next === page) return;
    refocus.current = true;
    setPage(next);
    setFocus(0);
  };
  const move = (d) => {
    const next = (focus + d + count) % count;
    setFocus(next);
    cards.current[next]?.focus();
  };
  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'PageDown') { e.preventDefault(); goto(page + 1); }
    else if (e.key === 'PageUp') { e.preventDefault(); goto(page - 1); }
    else if (e.key === 'Home') { e.preventDefault(); setFocus(0); cards.current[0]?.focus(); }
    else if (e.key === 'End') { e.preventDefault(); setFocus(count - 1); cards.current[count - 1]?.focus(); }
  };

  return html`
    <div class="song-picker-wrap">
      ${pages > 1 && html`
        <div class="song-pager">
          <button type="button" class="btn icon" aria-label=${t.prevPage} title=${t.prevPage}
                  disabled=${page === 0} onClick=${() => goto(page - 1)}>‹</button>
          <span class="song-page">${page + 1} / ${pages}</span>
          <button type="button" class="btn icon" aria-label=${t.nextPage} title=${t.nextPage}
                  disabled=${page === pages - 1} onClick=${() => goto(page + 1)}>›</button>
        </div>`}
      <div class="song-picker" role="listbox" aria-label=${t.chosenSong} onKeyDown=${onKeyDown}>
        ${shown.map((s, j) => html`
          <button type="button" role="option" aria-selected=${selected === s.file}
                  class=${'song-card' + (selected === s.file ? ' on' : '')}
                  ref=${(el) => { cards.current[j] = el; }}
                  tabindex=${focus === j ? 0 : -1}
                  onFocus=${() => setFocus(j)}
                  onClick=${() => onPick(s.file)}>
            <img class="song-cover" src=${`songs/${s.cover}`} alt="" width="88" height="88" loading="lazy" />
            <span class="song-card-body">
              <span class="song-card-title">${s.title[lang]}</span>
              <span class="song-card-artist">${s.artist[lang]}</span>
              <span class="song-card-meta">
                <${Stars} n=${s.difficulty} label=${`${t.difficulty}: ${s.difficulty} / 5`} />
                <span>${s.key[lang]}</span>
                <span>${s.tempo} BPM</span>
              </span>
              <span class="song-card-blurb">${s.blurb[lang]}</span>
            </span>
          </button>`)}
        ${ownHere && html`
          <button type="button" role="option" aria-selected=${selected === 'own'}
                  class="song-card own"
                  ref=${(el) => { cards.current[shown.length] = el; }}
                  tabindex=${focus === shown.length ? 0 : -1}
                  onFocus=${() => setFocus(shown.length)}
                  onClick=${onPickOwn}>
            <span class="song-cover own-cover" aria-hidden="true">+</span>
            <span class="song-card-body">
              <span class="song-card-title">${t.ownSong}</span>
              <span class="song-card-blurb">${t.ownSongTip}</span>
            </span>
          </button>`}
      </div>
    </div>`;
}

// ---------- Piano ----------

const WHITE_PCS = [0, 2, 4, 5, 7, 9, 11];
const isBlack = (m) => !WHITE_PCS.includes(T.pc(m));

const WW = 26, BW = 16; // white and black key widths
function keyLayout(low, high) {
  const whites = [], blacks = [];
  let x = 0;
  for (let m = low; m <= high; m++) {
    if (isBlack(m)) blacks.push({ m, x: x - BW / 2 });
    else { whites.push({ m, x }); x += WW; }
  }
  return { whites, blacks, width: x };
}

function Piano({ low, high, active, scalePcs, root, targets, keyLabels, nameOf, ariaLabel, onPress, onRelease }) {
  const WH = 120, BH = 76;
  const { whites, blacks, width } = useMemo(() => keyLayout(low, high), [low, high]);

  const pointers = useRef(new Map());
  const down = (e, m) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, m);
    onPress(m);
  };
  const up = (e) => {
    const m = pointers.current.get(e.pointerId);
    if (m !== undefined) { pointers.current.delete(e.pointerId); onRelease(m); }
  };
  const cls = (base, m) => [base,
    active[m] && 'active', targets.includes(m) && 'target',
    scalePcs.includes(T.pc(m)) && 'inscale', T.pc(m) === root && 'root'].filter(Boolean).join(' ');
  const dot = (m) => scalePcs.includes(T.pc(m)) && !active[m];

  return html`
    <svg class="piano" viewBox=${`0 0 ${width} ${WH + 2}`} role="group" aria-label=${ariaLabel}>
      ${whites.map(({ m, x }) => html`
        <g key=${m} onPointerDown=${(e) => down(e, m)} onPointerUp=${up} onPointerCancel=${up}>
          <rect x=${x + 0.5} y="0.5" width=${WW - 1} height=${WH} rx="2" class=${cls('wkey', m)} />
          ${dot(m) && html`<circle cx=${x + WW / 2} cy=${WH - 28} r="4.5" class=${cls('kdot', m)} />`}
          ${(T.pc(m) === 0 || keyLabels) && html`
            <text x=${x + WW / 2} y=${WH - 9} class="klabel">${nameOf(m, T.pc(m) === 0)}</text>`}
        </g>`)}
      ${blacks.map(({ m, x }) => html`
        <g key=${m} onPointerDown=${(e) => down(e, m)} onPointerUp=${up} onPointerCancel=${up}>
          <rect x=${x} y="0.5" width=${BW} height=${BH} rx="1.5" class=${cls('bkey', m)} />
          ${dot(m) && html`<circle cx=${x + BW / 2} cy=${BH - 14} r="3.5" class=${cls('kdot dark', m)} />`}
        </g>`)}
    </svg>`;
}

// ---------- Song roll: notes fall onto the piano keys below, or scroll along tablature ----------

const ROLL_MS = 3000; // how much of the song is visible

// Meraklis mode: a hit note shakes on the spot, then flies off spinning in a shower of sparks.
const SHAKE_MS = 170, FLY_MS = 650, SPARK_MS = 480;
const FLYING_MAX = 90; // long notes are shortened so they can tumble inside the roll

// at: { x, y, w, h } is the block's centre and size, sparkX/sparkY where it was struck,
// vx, vy and gravity its flight, and course (tablature only) the string that was plucked.
function launch(at) {
  return {
    ...at,
    born: performance.now(),
    spin: (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 4),
    sparks: Array.from({ length: 16 }, () => {
      const angle = -Math.PI * (0.1 + 0.8 * Math.random()), speed = 110 + Math.random() * 210;
      return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, size: 2 + Math.random() * 2.5 };
    }),
  };
}

// Draws one effect at its current age; returns false once it's over.
function drawLaunch(g, fx, now, color) {
  const age = now - fx.born;
  // A note headed for the tree only shakes here; the tree draws its flight.
  if (age > (fx.toTree ? Math.max(SHAKE_MS, SPARK_MS) : SHAKE_MS + FLY_MS)) return false;
  const fly = Math.max(0, age - SHAKE_MS) / 1000;
  const k = (fly * 1000) / FLY_MS;
  const shake = fly ? 0 : Math.sin(age * 0.16) * 5 * (0.4 + age / SHAKE_MS);

  if (!fx.toTree || !fly) {
    g.save();
    g.globalAlpha = 1 - k * k;
    g.translate(fx.x + shake + fx.vx * fly, fx.y + fx.vy * fly + fx.gravity * fly * fly);
    g.rotate(shake * 0.015 + fx.spin * fly);
    g.scale(1 + 0.25 * k, 1 + 0.25 * k);
    g.shadowColor = color.glow;
    g.shadowBlur = 16;
    g.fillStyle = color.block;
    g.fillRect(-fx.w / 2, -fx.h / 2, fx.w, fx.h);
    if (fx.text != null) {
      g.shadowBlur = 0;
      g.fillStyle = color.text;
      g.font = tabFont(fx.size, color.font);
      g.fillText(fx.text, 0, 1);
    }
    g.restore();
  }

  if (age < SPARK_MS) {
    const s = age / 1000;
    g.save();
    g.globalAlpha = 1 - age / SPARK_MS;
    fx.sparks.forEach((p, i) => {
      g.fillStyle = i % 2 ? color.glow : color.spark;
      g.fillRect(fx.sparkX + p.vx * s - p.size / 2, fx.sparkY + p.vy * s + 260 * s * s - p.size / 2, p.size, p.size);
    });
    g.restore();
  }
  return true;
}

const tabFont = (size, family) => `600 ${size}px ${family}`;

// The roll has two layouts. Each one paints the song at its current position, and says where
// a note that was just hit takes off from (or null if it isn't shown).

function keysLayout(low, high) {
  const { whites, blacks, width } = keyLayout(low, high);
  const at = new Map();
  whites.forEach(({ m, x }) => at.set(m, { x: x + 3, w: WW - 6 }));
  blacks.forEach(({ m, x }) => at.set(m, { x: x + 1, w: BW - 2 }));
  const octaves = whites.filter(({ m }) => T.pc(m) === 0).map(({ x }) => x);

  return {
    name: 'keys',
    paint(g, { W, H, s, hero, color }) {
      const kx = W / width, ky = H / ROLL_MS;
      g.fillStyle = color('--rule');
      octaves.forEach((x) => g.fillRect(Math.round(x * kx), 0, 1, H));
      const mine = (n) => s.part === 'all' || n.part === s.part;
      const fills = { hit: color('--olive'), missed: color('--terracotta'), mine: color('--blue') };
      const paint = (own) => {
        for (const n of s.song.notes) {
          if (n.on > s.pos + ROLL_MS) break;
          const key = at.get(n.m);
          if (n.off < s.pos || !key || mine(n) !== own) continue;
          if (hero && n.result === 'hit') continue; // it has flown away
          const bottom = H - (n.on - s.pos) * ky;
          const height = Math.max((n.off - n.on) * ky - 2, 3);
          g.fillStyle = own ? fills[n.result || 'mine'] : color('--rule');
          g.fillRect(key.x * kx, bottom - height, key.w * kx, height);
        }
      };
      paint(false);
      paint(true);
    },
    takeOff(n, { W, H, pos }) {
      const key = at.get(n.m);
      if (!key) return null;
      const kx = W / width, ky = H / ROLL_MS;
      const bottom = Math.min(H, H - (n.on - pos) * ky);
      const w = key.w * kx, h = Math.min(Math.max((n.off - n.on) * ky - 2, 8), FLYING_MAX);
      const x = key.x * kx + w / 2;
      return { x, y: bottom - h / 2, w, h, sparkX: x, sparkY: bottom, vx: (Math.random() - 0.5) * 260, vy: -160, gravity: -420 };
    },
  };
}

const TAB_TOP = 58;               // room above the first course for blocks to fly through
const TAB_LINE = 74;              // where notes are played
const TAB_NAMES = 34;             // column with the names of the open courses
const HEAD_W = 26, HEAD_H = 22;   // block with the fret number
const HEAD_GAP = 2;                // space kept between blocks on the same course
const TAB_MIN_PX = 0.16;          // px per ms at least, so quick notes stay apart on a phone
const TAB_MIN_MS = 1500;          // but always show at least this much of the song
const PLUCK_MS = 600;

// Only the practised part is shown. Notes with no position go on an extra row below the courses,
// by name, since they can still be played on the keys.
function tabLayout({ at, missing }, notes, courses, nameOf) {
  const gap = courses.length > 4 ? 32 : 40;
  const rowY = (i) => TAB_TOP + i * gap;
  const outsideY = rowY(courses.length);
  const labelOf = (n) => (at.has(n) ? String(at.get(n).fret) : nameOf(n.m));

  // Quick notes get narrower blocks. If the tightest ones still wouldn't fit, the whole song is
  // spread out, so that it keeps scrolling at one speed.
  const narrowest = (n) => 7 + labelOf(n).length * 7;
  const room = new Map(); // note -> ms to its nearest neighbour on the same row
  const previous = new Map();
  let tightest = 0; // px per ms
  for (const n of notes) {
    const spot = at.get(n), row = spot?.course ?? 'outside', before = previous.get(row);
    previous.set(row, n);
    if (!before || (n.m === before.m && n.on - before.on <= 40)) continue; // doubled by another part
    const ms = n.on - before.on;
    room.set(before, Math.min(room.get(before) ?? Infinity, ms));
    room.set(n, ms);
    if (ms > 0) tightest = Math.max(tightest, (Math.max(narrowest(before), narrowest(n)) + HEAD_GAP) / ms);
  }
  const scaleX = (W) => {
    const usual = Math.max((W - TAB_LINE) / ROLL_MS, TAB_MIN_PX);
    return Math.max(usual, Math.min(tightest, (W - TAB_LINE) / TAB_MIN_MS));
  };
  // Width of a note's block and size of its text.
  const headOf = (n, kx) => {
    const text = labelOf(n).length * 9;
    const w = Math.max(Math.min(Math.max(HEAD_W, text + 8), (room.get(n) ?? Infinity) * kx - HEAD_GAP), 10);
    return { w, size: Math.max(9, Math.min(14, (14 * (w - 2)) / text)) };
  };

  return {
    name: 'tab',
    height: rowY(courses.length - 1) + 30 + (missing ? gap : 0),
    paint(g, { W, H, s, hero, color, effects, now }) {
      const kx = scaleX(W);
      const x = (ms) => TAB_LINE + (ms - s.pos) * kx;
      const last = rowY(courses.length - 1);

      g.strokeStyle = color('--brass');
      courses.forEach((course, i) => {
        // A plucked course swings between the nut and the right edge, then settles.
        const pluck = effects.reduce((born, fx) => (fx.course === i ? Math.max(born, fx.born) : born), -Infinity);
        const age = now - pluck;
        const swing = age < PLUCK_MS ? Math.sin(age * 0.11) * 6 * (1 - age / PLUCK_MS) ** 2 : 0;
        (course.length > 1 ? [-2, 2] : [0]).forEach((offset) => {
          g.lineWidth = course.length > 1 ? 1 : 1 + i * 0.25;
          g.beginPath();
          g.moveTo(TAB_NAMES, rowY(i) + offset);
          g.quadraticCurveTo((TAB_NAMES + W) / 2, rowY(i) + offset + swing * 2, W, rowY(i) + offset);
          g.stroke();
        });
      });
      g.fillStyle = color('--terracotta');
      g.fillRect(TAB_LINE - 1, rowY(0) - 18, 2, last - rowY(0) + 36);

      const fills = { hit: color('--olive'), missed: color('--terracotta') };
      const shown = [];
      for (const n of s.partNotes) {
        if (x(n.on) - HEAD_W > W) break;
        const end = at.get(n)?.off ?? n.on;
        if (Math.max(x(end), x(n.on) + HEAD_W / 2) < TAB_NAMES || (hero && n.result === 'hit')) continue;
        shown.push(n);
      }
      g.save();
      g.beginPath();
      g.rect(TAB_NAMES, 0, W - TAB_NAMES, H);
      g.clip();
      for (const n of shown) {
        const spot = at.get(n);
        if (!spot) continue;
        g.globalAlpha = 0.45;
        g.fillStyle = fills[n.result] || color('--blue');
        g.fillRect(x(n.on), rowY(spot.course) - 4, Math.max((spot.off - n.on) * kx - 3, 0), 8);
      }
      g.globalAlpha = 1;
      for (const n of shown.reverse()) { // the next note to play ends up on top
        const spot = at.get(n);
        const y = spot ? rowY(spot.course) : outsideY;
        const { w, size } = headOf(n, kx);
        g.font = tabFont(size, color('--sans'));
        if (spot) {
          g.fillStyle = fills[n.result] || color('--blue');
          g.fillRect(x(n.on) - w / 2, y - HEAD_H / 2, w, HEAD_H);
        }
        g.fillStyle = spot ? color('--card') : fills[n.result] || color('--ink');
        g.fillText(labelOf(n), x(n.on), y + 1);
      }
      g.restore();

      g.fillStyle = color('--ink');
      courses.forEach((course, i) => g.fillText(nameOf(course[0], false), TAB_NAMES / 2, rowY(i) + 1));
    },
    takeOff(n, { W, pos }) {
      const spot = at.get(n), kx = scaleX(W);
      const { w, size } = headOf(n, kx);
      const x = TAB_LINE + (n.on - pos) * kx, y = spot ? rowY(spot.course) : outsideY;
      return {
        x, y, w, size, h: HEAD_H, sparkX: x, sparkY: y, text: labelOf(n), course: spot?.course,
        vx: -40 + Math.random() * 160, vy: -260, gravity: 450, // up in an arc, then down across the courses
      };
    },
  };
}

function SongRoll({ player, frameRef, hitRef, treeRef, aimRef, cheerRef, hero, layout, ariaLabel }) {
  const canvasRef = useRef(null);
  const seekRef = useRef(null);
  const effects = useRef([]);
  const effectFrame = useRef(0);

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const s = player.state;
    const dpr = window.devicePixelRatio || 1;
    const W = canvas.clientWidth, H = canvas.clientHeight;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    }
    const css = getComputedStyle(document.documentElement);
    const color = (name) => css.getPropertyValue(name).trim();
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    if (!s.song) return;
    g.font = tabFont(14, color('--sans'));
    g.textAlign = 'center';
    g.textBaseline = 'middle';

    const now = performance.now();
    layout.paint(g, { W, H, s, hero, color, effects: effects.current, now });
    const colors = { block: color('--olive'), glow: color('--terracotta'), spark: color('--brass'), text: color('--card'), font: color('--sans') };
    effects.current = effects.current.filter((fx) => drawLaunch(g, fx, now, colors));
    // The player only sends frames while the song runs; let the last notes finish their flight.
    cancelAnimationFrame(effectFrame.current);
    if (effects.current.length && !s.running) effectFrame.current = requestAnimationFrame(() => frameRef.current?.());
  };
  hitRef.current = (notes) => {
    const canvas = canvasRef.current;
    if (!hero || !canvas) return;
    const view = { W: canvas.clientWidth, H: canvas.clientHeight, pos: player.state.pos };
    const box = canvas.getBoundingClientRect();
    notes.forEach((n) => {
      const at = layout.takeOff(n, view);
      if (!at) return;
      const toTree = !!treeRef.current?.({ x: box.left + at.x, y: box.top + at.y, w: at.w, h: at.h, text: at.text, size: at.size, delay: SHAKE_MS });
      effects.current.push(launch({ ...at, toTree }));
    });
    if (notes.length) cheerRef.current?.();
  };
  // Where the i-th reindeer should fly: the i-th next note to play (wrapping round if there are
  // more reindeer than notes left), kept inside the roll.
  aimRef.current = (i = 0) => {
    const canvas = canvasRef.current;
    if (!canvas || !canvas.getClientRects().length) return null;
    const s = player.state;
    const box = canvas.getBoundingClientRect();
    const view = { W: box.width, H: box.height, pos: s.pos };
    const coming = [];
    for (const n of s.partNotes) {
      if (n.result || n.off < s.pos) continue;
      coming.push(n);
      if (coming.length > i) break;
    }
    const next = coming.length ? coming[i % coming.length] : null;
    const at = next && layout.takeOff(next, view);
    if (!at) return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    return {
      x: box.left + Math.min(Math.max(at.x, 40), box.width - 40),
      y: box.top + Math.min(Math.max(at.y, 50), box.height - 10),
    };
  };
  // Before the redraw below, so nothing flies on in the wrong layout.
  useEffect(() => { effects.current = []; }, [hero, layout.name]);
  const frame = () => {
    draw();
    if (seekRef.current) seekRef.current.value = player.state.pos;
  };
  frameRef.current = frame;
  useEffect(frame); // also after every render: part, theme and range changes
  useEffect(() => {
    const observer = new ResizeObserver(() => frameRef.current?.());
    observer.observe(canvasRef.current);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(effectFrame.current);
      frameRef.current = null;
      hitRef.current = null;
      aimRef.current = null;
    };
  }, []);

  return html`
    <div>
      <input ref=${seekRef} class="seek" style=${{ width: '100%' }} type="range" min=${player.state.start} max=${player.state.end} step="any"
             aria-label=${ariaLabel} onInput=${(e) => player.seek(Number(e.currentTarget.value))} />
      <canvas ref=${canvasRef} class=${`roll ${layout.name}`} style=${{ height: layout.height ? `${layout.height}px` : '' }} aria-hidden="true"></canvas>
    </div>`;
}

// ---------- Fretboard ----------

const INLAYS = [3, 5, 7, 9, 15, 17, 19, 21];

function Fretboard({ courses, frets, active, activePcs, anyOctave, showScale, scalePcs, root, targets, spots, doubled, nameOf, ariaLabel }) {
  const PADL = 44, W = 920, TOP = 22;
  const gap = doubled ? 34 : 28;
  const norm = 1 - Math.pow(2, -frets / 12);
  const fx = (n) => PADL + (W * (1 - Math.pow(2, -n / 12))) / norm;
  const sy = (i) => TOP + i * gap;
  const last = sy(courses.length - 1);
  const height = TOP * 2 + gap * (courses.length - 1) + 18;
  const midY = (sy(0) + last) / 2;
  const mid = (n) => (fx(n - 1) + fx(n)) / 2;
  const fretList = Array.from({ length: frets + 1 }, (_, n) => n);

  const markers = [];
  courses.forEach((course, i) => {
    for (let f = 0; f <= frets; f++) {
      const pitches = course.map((p) => p + f);
      const p0 = pitches[0];
      const pcv = T.pc(p0);
      const played = anyOctave ? activePcs.includes(pcv) : pitches.some((p) => active[p]);
      // spots: the exact positions picked by the tablature, instead of everywhere the note can be played.
      const isTarget = spots ? spots.has(`${i}:${f}`) : targets.some((n) => (anyOctave ? T.pc(n) === pcv : pitches.includes(n)));
      const inScale = showScale && scalePcs.includes(pcv);
      if (!played && !isTarget && !inScale) continue;
      const kind = played ? 'played' : inScale ? (pcv === root ? 'root' : 'scale') : 'ghost';
      markers.push({ key: `${i}:${f}`, x: f === 0 ? PADL - 22 : mid(f), y: sy(i), label: nameOf(p0, false), kind, isTarget });
    }
  });

  return html`
    <svg class="fretboard" viewBox=${`0 0 ${PADL + W + 8} ${height}`} role="img" aria-label=${ariaLabel}>
      <rect x=${PADL} y=${sy(0) - 12} width=${W} height=${last - sy(0) + 24} class="board" />
      ${fretList.filter((n) => INLAYS.includes(n)).map((n) => html`<circle cx=${mid(n)} cy=${midY} r="5" class="inlay" />`)}
      ${frets >= 12 && html`
        <circle cx=${mid(12)} cy=${midY - 17} r="5" class="inlay" />
        <circle cx=${mid(12)} cy=${midY + 17} r="5" class="inlay" />`}
      ${fretList.map((n) => html`
        <line x1=${fx(n)} x2=${fx(n)} y1=${sy(0) - 12} y2=${last + 12} class=${n === 0 ? 'nut' : 'fret'} />`)}
      ${courses.map((_, i) => doubled
        ? html`
          <line x1=${PADL - 6} x2=${PADL + W} y1=${sy(i) - 3} y2=${sy(i) - 3} class="string" />
          <line x1=${PADL - 6} x2=${PADL + W} y1=${sy(i) + 3} y2=${sy(i) + 3} class="string" />`
        : html`<line x1=${PADL - 6} x2=${PADL + W} y1=${sy(i)} y2=${sy(i)} class="string" style=${{ strokeWidth: 1 + i * 0.3 }} />`)}
      ${fretList.slice(1).map((n) => html`<text x=${mid(n)} y=${height - 4} class="fretnum">${n}</text>`)}
      ${markers.map((mk) => html`
        <g key=${mk.key}>
          <circle cx=${mk.x} cy=${mk.y} r="11" class=${'marker ' + mk.kind} />
          ${mk.isTarget && html`<circle cx=${mk.x} cy=${mk.y} r="14.5" class="target-ring" />`}
          <text x=${mk.x} y=${mk.y + 3.5} class=${'mlabel ' + mk.kind + ([...mk.label].length > 3 ? ' long' : [...mk.label].length > 2 ? ' mid' : '')}>${mk.label}</text>
        </g>`)}
    </svg>`;
}

// ---------- App ----------

const KEYMAP = { a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12, o: 13, l: 14, p: 15, ';': 16 };
// The sound that goes with each fretboard and tuning.
const soundOf = (instrument, tuning) => {
  if (instrument === 'tetrachordo') return tuning === 'cfad' ? 'bouzouki' : 'irish';
  if (instrument === 'trichordo') return tuning === 'baglamas' ? 'baglamas' : 'bouzouki';
  return instrument;
};
const clampLow = (v) => Math.min(84, Math.max(24, v));
const firstOf = (family) => Object.keys(T.SCALES).find((k) => T.SCALES[k].family === family);

function App() {
  const [lang, setLang] = useState(langFromUrl);
  const [root, setRoot] = useState(2); // D, the usual home of the dromoi
  const [family, setFamily] = useState('greek');
  const [scale, setScale] = useState(() => firstOf('greek'));
  const [instrument, setInstrument] = useState(() => Object.keys(T.INSTRUMENTS)[0]);
  const [tunings, setTunings] = useState(() => Object.fromEntries(Object.entries(T.INSTRUMENTS).map(([k, v]) => [k, Object.keys(v.tunings)[0]])));
  const [sound, setSound] = useState('auto');
  const [showScale, setShowScale] = useState(true);
  const [anyOctave, setAnyOctave] = useState(false);
  const [keyLabels, setKeyLabels] = useState(true);
  const [pianoLow, setPianoLow] = useState(48);
  const [practice, setPractice] = useState(false);
  const [step, setStep] = useState(0);
  const [misses, setMisses] = useState(0);
  const [lastResult, setLastResult] = useState(null);
  const [night, setNight] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false);
  const [active, setActive] = useState({});
  const [midi, setMidi] = useState({ status: 'idle', inputs: [], error: '' });
  const [selectedInput, setSelectedInput] = useState('all');
  const accessRef = useRef(null);

  // The song player lives outside Preact state; it asks for a render when something visible changes.
  const [, renderSong] = useState(0);
  const rollFrame = useRef(null);
  const rollHit = useRef(null);
  const treeFlight = useRef(null);
  const reindeerAim = useRef(null);
  const reindeerCheer = useRef(null);
  const [treeRound, setTreeRound] = useState(1); // kept here so the tree's size outlasts songs and Meraklis mode
  const [hero, setHero] = useState(true);
  const [rollView, setRollView] = useState('keys'); // or 'tab'
  const [player] = useState(() => createPlayer({
    onChange: () => renderSong((n) => n + 1),
    onFrame: () => rollFrame.current?.(),
    onHit: (notes) => rollHit.current?.(notes),
  }));
  const song = player.state;
  const [songId, setSongId] = useState(''); // a library file, or 'own'
  const [ownSong, setOwnSong] = useState(null); // the last file the player opened: { name, data }
  const [songError, setSongError] = useState(''); // or 'file', 'library'
  const songRequest = useRef(0);
  const speedId = useId();
  const [dropping, setDropping] = useState(false);
  const fileRef = useRef(null);

  const t = STRINGS[lang];
  const scaleDef = T.SCALES[scale];
  const scalePcs = useMemo(() => T.scalePcs(root, scale), [root, scale]);
  const spelling = useMemo(() => T.spell(root, scale), [root, scale]);
  const sequence = useMemo(() => T.practiceSequence(root, scale), [root, scale]);
  const activeList = Object.keys(active).map(Number).sort((a, b) => a - b);
  const activePcs = [...new Set(activeList.map(T.pc))];
  const done = practice && step >= sequence.length;
  const target = practice && !done ? sequence[step] : null;
  const targets = target != null ? [target] : song.song && !practice ? song.targets : [];
  const targetPcs = targets.map(T.pc);
  const inst = T.INSTRUMENTS[instrument];
  const tuning = inst.tunings[tunings[instrument]];
  const scaleOptions = Object.entries(T.SCALES).filter(([, s]) => s.family === family).map(([value, s]) => ({ value, label: s.label[lang] }));
  const { auto, synth, ...instrumentSounds } = t.sounds;
  const soundOptions = [
    { value: 'auto', label: auto },
    { label: t.recorded, options: Object.entries(instrumentSounds).map(([value, label]) => ({ value, label })) },
    { label: t.synthesized, options: [
      ...Object.entries(instrumentSounds).map(([value, label]) => ({ value: `computed:${value}`, label: `${label} (synth)` })),
      { value: 'synth', label: synth },
    ] },
  ];
  const familyOptions = T.FAMILIES.map((f) => ({ value: f.value, label: f.label[lang] }));
  const instrumentOptions = Object.entries(T.INSTRUMENTS).map(([value, s]) => ({ value, label: s.label[lang] }));

  // In-scale notes use the scale's spelling (B♯3 stays B♯3, not C4); others fall back to sharps/flats.
  const nameOf = (m, oct = true) => {
    const sp = spelling[T.pc(m)];
    if (!sp) return T.noteName(m, root, oct, lang);
    const n = T.localize(sp.name, lang);
    return oct ? n + (Math.floor((m - sp.acc) / 12) - 1) : n;
  };
  const degreeOf = (m) => {
    const i = scaleDef.steps.indexOf((T.pc(m) - root + 12) % 12);
    return i >= 0 ? scaleDef.degrees[i] : T.DEGREE_NAMES[(T.pc(m) - root + 12) % 12];
  };

  // Handlers read the latest values through a ref, so MIDI and key listeners never go stale.
  const live = useRef({});
  live.current = { practice, anyOctave, sequence, step: live.current.step ?? step, pianoLow };
  useEffect(() => { live.current.step = step; }, [step]);

  const reset = () => { live.current.step = 0; setStep(0); setMisses(0); setLastResult(null); };
  useEffect(reset, [root, scale, practice]);
  // Before effects run, so the song roll picks up the new colours.
  useLayoutEffect(() => { document.documentElement.classList.toggle('night', night); }, [night]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const soundName = sound === 'auto' ? soundOf(instrument, tunings[instrument]) : sound;
  useLayoutEffect(() => { Synth.setSound(soundName); }, [soundName]);
  const switchLang = (next) => {
    setLangInUrl(next);
    setLang(next);
  };
  const changeFamily = (f) => {
    setFamily(f);
    if (T.SCALES[scale].family !== f) setScale(firstOf(f));
  };

  // --- Song practice ---
  // Show the typing range and all of the practised part, in whole octaves.
  const [viewLow, viewHigh] = useMemo(() => {
    let lo = pianoLow, hi = pianoLow + 36;
    song.partNotes.forEach(({ m }) => { lo = Math.min(lo, m); hi = Math.max(hi, m); });
    return [Math.floor(lo / 12) * 12, Math.min(Math.ceil(hi / 12) * 12, 127)];
  }, [pianoLow, song.partNotes]);
  const keysRoll = useMemo(() => keysLayout(viewLow, viewHigh), [viewLow, viewHigh]);
  const showTab = rollView === 'tab' && !!song.song;
  const tab = useMemo(() => (showTab ? arrange(song.steps, tuning.courses, inst.frets) : null), [showTab, song.steps, tuning, inst]);
  const spots = tab && !practice
    ? new Set(song.due.filter((n) => tab.at.has(n)).map((n) => `${tab.at.get(n).course}:${tab.at.get(n).fret}`))
    : null;
  // Put the part's lowest note in the octave that the computer keyboard plays.
  const showPart = () => {
    const lowest = song.partNotes.reduce((min, n) => Math.min(min, n.m), 127);
    setPianoLow(clampLow(Math.floor(lowest / 12) * 12 - 12));
  };
  // Songs load in the background, so only the latest choice counts.
  async function loadSong(id, read, failure) {
    const request = ++songRequest.current;
    try {
      const data = await read();
      if (request !== songRequest.current) return;
      player.load(parseMidi(data));
      setSongId(id);
      setSongError('');
      setPractice(false);
      showPart();
    } catch (err) {
      if (request !== songRequest.current) return;
      console.warn('Could not open song:', err);
      setSongError(failure);
    }
  }
  const openSong = (file) => file && loadSong('own', async () => {
    const data = await file.arrayBuffer();
    parseMidi(data); // an unreadable file shouldn't replace the last good one
    setOwnSong({ name: file.name.replace(/\.(midi?|kar)$/i, ''), data });
    return data;
  }, 'file');
  const chooseSong = (id) => (id === 'own'
    ? loadSong(id, () => ownSong.data, 'file')
    : loadSong(id, () => fetchSong(id), 'library'));
  const closeSong = () => { songRequest.current += 1; player.unload(); setSongId(''); };
  const toggleSong = () => {
    if (song.running) { player.pause(); return; }
    setPractice(false);
    setPlaying(false);
    player.play();
  };
  const changePractice = (on) => { if (on) player.pause(); setPractice(on); };
  const partOptions = song.song
    ? [...song.song.parts.map((p, i) => ({ value: p.id, label: `${p.name || t.partName(i + 1)} · ${t.noteCount(p.count)}` })),
      ...(song.song.parts.length > 1 ? [{ value: 'all', label: t.allParts }] : [])]
    : [];
  const openSongRef = useRef(null);
  openSongRef.current = openSong;
  useEffect(() => {
    const hasFile = (e) => e.dataTransfer?.types.includes('Files');
    const over = (e) => { if (hasFile(e)) { e.preventDefault(); setDropping(true); } };
    const leave = (e) => { if (!e.relatedTarget) setDropping(false); };
    const drop = (e) => {
      if (!hasFile(e)) return;
      e.preventDefault();
      setDropping(false);
      openSongRef.current(e.dataTransfer.files[0]);
    };
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
      player.pause();
    };
  }, []);

  // fromPlayback: notes from the scale player never count towards practice.
  function noteOn(m, vel = 100, fromPlayback = false) {
    setActive((a) => ({ ...a, [m]: vel }));
    const L = live.current;
    Synth.noteOn(m, vel);
    if (!fromPlayback && player.state.running) player.press(m, L.anyOctave);
    else if (!fromPlayback && L.practice && L.step < L.sequence.length) {
      const tgt = L.sequence[L.step];
      if (L.anyOctave ? T.pc(m) === T.pc(tgt) : m === tgt) {
        L.step += 1; setStep(L.step); setLastResult('hit');
      } else { setMisses((x) => x + 1); setLastResult('miss'); }
    }
  }
  function noteOff(m) {
    setActive((a) => { const n = { ...a }; delete n[m]; return n; });
    Synth.noteOff(m);
  }
  const handlers = useRef({});
  handlers.current = { noteOn, noteOff };


  // --- Scale player: up and down on repeat until stopped ---
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return undefined;
    Synth.ensure();
    const STEP_MS = 420, NOTE_MS = 340;
    let i = 0, current = null, next, release;
    const tick = () => {
      current = sequence[i];
      handlers.current.noteOn(current, 90, true);
      const playingNow = current;
      release = setTimeout(() => { handlers.current.noteOff(playingNow); current = null; }, NOTE_MS);
      i += 1;
      if (i >= sequence.length) i = 1; // the loop ends on the root, so don't play it twice
      next = setTimeout(tick, STEP_MS);
    };
    tick();
    return () => {
      clearTimeout(next);
      clearTimeout(release);
      if (current != null) handlers.current.noteOff(current);
    };
  }, [playing, sequence]);

  // --- Web MIDI ---
  const onMidiMessage = (e) => {
    const [status, d1, d2] = e.data;
    const cmd = status & 0xf0;
    if (cmd === 0x90 && d2 > 0) handlers.current.noteOn(d1, d2);
    else if (cmd === 0x80 || (cmd === 0x90 && d2 === 0)) handlers.current.noteOff(d1);
    else if (cmd === 0xb0 && d1 === 64) Synth.setSustain(d2 >= 64);
    else if (cmd === 0xb0 && (d1 === 120 || d1 === 123)) { setActive({}); Synth.allOff(); }
  };
  const selectedRef = useRef(selectedInput);
  selectedRef.current = selectedInput;
  function bindInputs() {
    const access = accessRef.current;
    if (!access) return;
    const inputs = [];
    let sel = selectedRef.current;
    access.inputs.forEach((input) => inputs.push({ id: input.id, name: input.name || 'MIDI' }));
    if (sel !== 'all' && !inputs.some((i) => i.id === sel)) { sel = 'all'; setSelectedInput('all'); }
    access.inputs.forEach((input) => { input.onmidimessage = sel === 'all' || sel === input.id ? onMidiMessage : null; });
    setMidi({ status: inputs.length ? 'connected' : 'nodevice', inputs, error: '' });
  }
  async function connectMidi() {
    Synth.ensure();
    if (!navigator.requestMIDIAccess) { setMidi((s) => ({ ...s, status: 'unsupported' })); return; }
    try {
      accessRef.current = await navigator.requestMIDIAccess();
      accessRef.current.onstatechange = bindInputs;
      bindInputs();
    } catch (err) {
      setMidi((s) => ({ ...s, status: 'denied', error: err?.message || String(err) }));
    }
  }
  useEffect(bindInputs, [selectedInput]);
  useEffect(() => {
    navigator.permissions?.query({ name: 'midi' })
      .then((p) => { if (p.state === 'granted' && navigator.requestMIDIAccess) connectMidi(); })
      .catch(() => {});
  }, []);

  // --- Computer keyboard ---
  useEffect(() => {
    const held = new Map();
    const typing = (e) => e.target.matches?.('input:not([type=checkbox]):not([type=range]), textarea, select');
    const keydown = (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || typing(e)) return;
      const k = e.key.toLowerCase();
      if (k === 'z') return setPianoLow((v) => clampLow(v - 12));
      if (k === 'x') return setPianoLow((v) => clampLow(v + 12));
      if (k in KEYMAP && !held.has(k)) {
        const m = live.current.pianoLow + 12 + KEYMAP[k];
        held.set(k, m);
        Synth.ensure();
        handlers.current.noteOn(m, 96);
      }
    };
    const keyup = (e) => {
      const k = e.key.toLowerCase();
      if (held.has(k)) { handlers.current.noteOff(held.get(k)); held.delete(k); }
    };
    const blur = () => { held.forEach((m) => handlers.current.noteOff(m)); held.clear(); };
    window.addEventListener('keydown', keydown);
    window.addEventListener('keyup', keyup);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
      window.removeEventListener('blur', blur);
    };
  }, []);

  const midiStatus = midi.status === 'connected'
    ? (selectedInput === 'all' ? t.status.connected(midi.inputs.length) : (midi.inputs.find((i) => i.id === selectedInput) || {}).name)
    : t.status[midi.status];
  const inputOptions = midi.inputs.length
    ? [{ label: t.allInputs, value: 'all' }, ...midi.inputs.map((i) => ({ label: i.name, value: i.id }))]
    : [];

  return html`
    <div class=${'page' + (dropping ? ' dropping' : '')}>
      <header class="masthead">
        <div class="topbar">
          <span class="wordmark">Seikilos</span>
          <nav class="topbar-actions">
            <div class="lang" role="radiogroup" aria-label=${t.language}>
              ${[['el', 'ελ'], ['en', 'en']].map(([code, label]) => html`
                <a href=${'?lang=' + code} lang=${code} role="radio" aria-checked=${lang === code} class=${lang === code ? 'on' : ''}
                   onClick=${(e) => { e.preventDefault(); switchLang(code); }}>${label}</a>`)}
            </div>
            <button type="button" class="icon-btn" aria-label=${night ? t.daylight : t.evening} title=${night ? t.daylight : t.evening}
                    onClick=${() => setNight(!night)}>${night ? html`<${SunIcon} />` : html`<${MoonIcon} />`}</button>
          </nav>
        </div>
        <${Meander} />
      </header>

      <div class="columns">
        <section class="panel">
          <h2>${t.input}</h2>
          <div class="stack">
            <p class=${'status status-' + midi.status}><span class="status-dot"></span>${midiStatus}</p>
            <div class="row end">
              <div class="grow">
                <${Select} label=${t.midiInput} value=${selectedInput} options=${inputOptions}
                           onChange=${setSelectedInput} disabled=${midi.status !== 'connected'} />
              </div>
              <button type="button" class="btn" onClick=${connectMidi}>${midi.status === 'connected' ? t.refresh : t.connect}</button>
            </div>
            ${midi.status === 'unsupported' && html`<p class="notice">${t.unsupported}</p>`}
            ${midi.status === 'denied' && html`<p class="notice">${t.denied}${midi.error}</p>`}
            <${Select} label=${t.sound} value=${sound} note=${t.soundTip}
                       options=${soundOptions}
                       onChange=${(v) => { setSound(v); document.activeElement?.blur(); /* so the letter keys play right away */ }} />
            <${Toggle} label=${t.keyLabels} checked=${keyLabels} onChange=${setKeyLabels} />
          </div>
        </section>

        <section class="panel">
          <h2>${t.scale}</h2>
          <div class="stack">
            <${Segmented} label=${t.family} options=${familyOptions} value=${family} onChange=${changeFamily} />
            <div class="row end">
              <div class="w-root">
                <${Select} label=${t.root} value=${String(root)} options=${T.roots(lang)} onChange=${(v) => setRoot(Number(v))} />
              </div>
              <div class="grow">
                <${Select} label=${family === 'greek' ? t.dromos : t.scale} value=${scale} options=${scaleOptions}
                           onChange=${setScale} note=${[scaleDef.note?.[lang], family === 'greek' && t.dromoiTip].filter(Boolean).join(' ') || undefined} />
              </div>
              <button type="button" class=${'btn icon' + (playing ? ' on' : '')} aria-pressed=${playing}
                      aria-label=${playing ? t.stopScale : t.listen} title=${playing ? t.stopScale : t.listen}
                      onClick=${() => { player.pause(); setPlaying(!playing); }}>${playing ? html`<${StopIcon} />` : html`<${PlayIcon} />`}</button>
            </div>
            <ol class="degrees">
              ${scaleDef.steps.map((s, i) => {
                const p = (root + s) % 12;
                const c = ['degree', p === root && 'isroot', activePcs.includes(p) && 'held', targetPcs.includes(p) && 'next'].filter(Boolean).join(' ');
                return html`<li class=${c} key=${p}><span class="degree-note">${T.localize(spelling[p].name, lang)}</span><span class="degree-num">${scaleDef.degrees[i]}</span></li>`;
              })}
            </ol>
            <${Toggle} label=${t.practice} hint=${t.practiceTip} checked=${practice} onChange=${changePractice} />
            ${practice && html`
              <div class="practice">
                ${!done ? html`
                  <div class="practice-line">
                    <span class="practice-next">${t.play} <strong>${nameOf(target)}</strong></span>
                    <span class="chip">${degreeOf(target)}</span>
                    ${lastResult === 'hit' && html`<span class="chip good" aria-label=${t.hit}>✓</span>`}
                    ${lastResult === 'miss' && html`<span class="chip bad" aria-label=${t.miss}>✕</span>`}
                  </div>
                  <div class="progress"><div class="progress-fill" style=${{ width: `${(100 * step) / sequence.length}%` }}></div></div>
                  <p class="fine">${step + 1} / ${sequence.length}${misses ? html` · <span class="miss-count">✕ ${misses}</span>` : ''}</p>`
                : html`<p class="practice-done">Όπα!${misses ? html` <span class="miss-count">✕ ${misses}</span>` : ''}</p>`}
                <div><button type="button" class="btn icon" aria-label=${t.restart} title=${t.restart} onClick=${reset}><${RestartIcon} /></button></div>
              </div>`}
          </div>
        </section>
      </div>

      <section class="panel song-panel">
        <h2>${t.song}</h2>
        <div class="stack">
          <input ref=${fileRef} type="file" accept=".mid,.midi,.kar,audio/midi,audio/x-midi" hidden
                 onChange=${(e) => { openSong(e.currentTarget.files[0]); e.currentTarget.value = ''; }} />
          <${SongPicker} lang=${lang} selected=${songId} t=${t}
                        onPick=${chooseSong} onPickOwn=${() => fileRef.current.click()} />
          ${songError && html`<p class="notice" role="alert">${songError === 'file' ? t.songError : t.libraryError}</p>`}
          ${!song.song && html`<p class="fine">${t.songIntro}</p>`}
          ${song.song && html`
            <div class="row end wrap">
              <div class="w-part">
                <${Select} label=${t.part} value=${song.part} options=${partOptions} onChange=${(v) => { player.setPart(v); showPart(); }} />
              </div>
              <div class="w-speed field">
                <span class="field-head"><label class="field-label" for=${speedId}>${t.speed}</label></span>
                <span class="number-wrap">
                  <input id=${speedId} type="number" min="1" step="1"
                         value=${Math.round(song.speed * 100)}
                         onChange=${(e) => {
                           if (e.currentTarget.value === '') return; // cleared, mid-typing
                           const v = Number(e.currentTarget.value);
                           if (!Number.isFinite(v)) return;
                           player.setSpeed(Math.max(1, v) / 100);
                         }} />
                  <span class="number-unit" aria-hidden="true">%</span>
                </span>
              </div>
              <${Segmented} label=${t.songMode} value=${song.mode} onChange=${player.setMode}
                            options=${[{ value: 'wait', label: t.waitMode }, { value: 'time', label: t.timeMode }]} />
              ${song.mode === 'time' && html`<${Toggle} label=${t.hearPart} checked=${song.hearPart} onChange=${player.setHearPart} />`}
              <${Toggle} label=${t.hero} hint=${t.heroTip} checked=${hero} onChange=${setHero} />
              <button type="button" class="btn icon" aria-label=${t.closeSong} title=${t.closeSong} onClick=${closeSong}>×</button>
            </div>
            <div class="practice-line song-line">
              <button type="button" class=${'btn icon' + (song.running ? ' on' : '')}
                      aria-label=${song.running ? t.pauseSong : t.playSong} title=${song.running ? t.pauseSong : t.playSong}
                      onClick=${toggleSong}>${song.running ? html`<${PauseIcon} />` : html`<${PlayIcon} />`}</button>
              <button type="button" class="btn icon" aria-label=${t.restart} title=${t.restart}
                      onClick=${() => player.seek(song.start)}><${RestartIcon} /></button>
              ${song.finished
                ? html`<span class="practice-done">Όπα!</span>`
                : song.mode === 'wait' && !practice && targets.length > 0 && html`
                  <span class="practice-next">${t.play} <strong>${targets.map((m) => nameOf(m)).join(' ')}</strong></span>`}
              ${song.last === 'hit' && html`<span class="chip good" aria-label=${t.hit}>✓</span>`}
              ${song.last === 'miss' && html`<span class="chip bad" aria-label=${t.miss}>✕</span>`}
              <span class="fine">✓ ${song.hits} / ${song.partNotes.length}${song.misses ? html` · <span class="miss-count">✕ ${song.misses}</span>` : ''}</span>
            </div>`}
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2>${t.keyboard}<${Tip} text=${t.keysTip} label=${`${t.help}: ${t.keyboard}`} /></h2>
          <div class="row tight">
            ${song.song && html`
              <${Segmented} label=${t.rollView} value=${rollView} onChange=${setRollView}
                            options=${[{ value: 'keys', label: t.keysView }, { value: 'tab', label: t.tabView }]} />`}
            <div class="held">
              ${activeList.length
                ? activeList.map((m) => html`
                    <span key=${m} class=${'chip ' + (scalePcs.includes(T.pc(m)) ? 'good' : 'bad')}>
                      ${nameOf(m)} · ${scalePcs.includes(T.pc(m)) ? degreeOf(m) : t.notInScale}
                    </span>`)
                : ''}
            </div>
            <button type="button" class="btn icon" aria-label=${t.octaveDown} onClick=${() => setPianoLow((v) => clampLow(v - 12))}>‹</button>
            <button type="button" class="btn icon" aria-label=${t.octaveUp} onClick=${() => setPianoLow((v) => clampLow(v + 12))}>›</button>
          </div>
        </div>
        <div class="keys-stage">
          <div class="keys-main">
            ${song.song && html`
              <${SongRoll} player=${player} frameRef=${rollFrame} hitRef=${rollHit} treeRef=${treeFlight}
                           aimRef=${reindeerAim} cheerRef=${reindeerCheer} hero=${hero} ariaLabel=${t.position}
                           layout=${tab ? tabLayout(tab, song.partNotes, tuning.courses, nameOf) : keysRoll} />`}
            ${tab && (tab.octaves !== 0 || tab.missing > 0) && html`
              <p class="fine tab-note">${[tab.octaves !== 0 && t.tabMoved(tab.octaves), tab.missing > 0 && t.tabMissing(tab.missing)].filter(Boolean).join(' ')}</p>`}
            <${Piano} low=${viewLow} high=${viewHigh} active=${active} scalePcs=${scalePcs} root=${root} targets=${targets}
                      keyLabels=${keyLabels} nameOf=${nameOf} ariaLabel=${t.pianoAria}
                      onPress=${(m) => { Synth.ensure(); noteOn(m, 96); }} onRelease=${noteOff} />
          </div>
          ${hero && song.song && html`
            <${ChristmasTree} flightRef=${treeFlight} hits=${song.hits} finished=${song.finished}
                              round=${treeRound} onNextRound=${() => setTreeRound((r) => r + 1)}
                              label=${t.tree} countLabel=${t.ornaments} />`}
          ${hero && song.song && treeRound > 1 && html`<${Reindeer} count=${treeRound - 1} aimRef=${reindeerAim} cheerRef=${reindeerCheer} />`}
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2>${t.fretboard}</h2>
          <${Segmented} label=${t.instrument} options=${instrumentOptions} value=${instrument} onChange=${setInstrument} />
        </div>
        <div class="stack">
          <div class="row end wrap">
            <div class="w-tuning">
              <${Select} label=${t.tuning} value=${tunings[instrument]}
                         options=${Object.entries(inst.tunings).map(([value, tu]) => ({ value, label: T.tuningLabel(tu, lang) }))}
                         onChange=${(v) => setTunings({ ...tunings, [instrument]: v })}
                         note=${[tuning.note?.[lang], t.pitchTip].filter(Boolean).join(' ')} />
            </div>
            <${Toggle} label=${t.showScale} checked=${showScale} onChange=${setShowScale} />
            <${Toggle} label=${t.anyOctave} hint=${t.anyOctaveTip} checked=${anyOctave} onChange=${setAnyOctave} />
          </div>
          <div class="fret-scroll">
            <${Fretboard} courses=${tuning.courses} frets=${inst.frets} active=${active} activePcs=${activePcs}
                          anyOctave=${anyOctave} showScale=${showScale} scalePcs=${scalePcs} root=${root}
                          targets=${targets} spots=${spots} doubled=${tuning.courses.some((c) => c.length > 1)} nameOf=${nameOf}
                          ariaLabel=${t.fretboard} />
          </div>
          <div class="legend">
            <span><i class="sw sw-played"></i>${t.legendPlayed}</span>
            <span><i class="sw sw-root"></i>${t.legendRoot}</span>
            <span><i class="sw sw-scale"></i>${t.legendScale}</span>
            <span><i class="sw sw-target"></i>${t.legendNext}</span>
          </div>
        </div>
      </section>
      <${Meander} />
    </div>`;
}

render(html`<${App} />`, document.getElementById('app'));
